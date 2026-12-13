/**
 * **La detección no cambia por correr en el worklet** (adr/0186).
 *
 * Lo que prueba este fichero es la condición que se puso al mover el tono:
 * mismos umbrales, misma histéresis, mismas notas. Se pasan las mismas señales
 * por tres caminos y se exige **lo mismo, número a número**:
 *
 * 1. **El motor de antes**, copiado aquí tal como estaba en `1d03433` (la
 *    autocorrelación con su lista de picos y el bucle del motor con su reloj).
 *    Copiado y no importado porque es la vara de medir: si se importara, una
 *    corrección en el código de ahora cambiaría también la vara.
 * 2. **El respaldo de ahora**, el motor leyendo bloques con su reloj.
 * 3. **El worklet de ahora**, ejecutando el texto que se carga del `blob:` con
 *    un `AudioWorkletProcessor` de mentira, bloque a bloque, y el motor
 *    escuchando sus mensajes.
 *
 * Los bloques del worklet son de 120 muestras y no de 128 para que el análisis
 * caiga en la misma muestra que lee el reloj del motor de antes (cada 2400): con
 * 128 cae hasta 127 muestras después, que es otro bloque y otra lectura, no
 * otra detección. En el navegador pasa igual con el `setInterval`, que nunca
 * cayó en una muestra fija.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AutocorrelationPitchEngine } from './autocorrelation-pitch-engine';
import type { PitchDetection, PitchDetectionOptions } from './autocorrelation';
import type { AudioInput, AudioInputState } from './audio-input';
import { filtrar } from './biquad';
import { aleatorio, puntear, rasguear, sumarClic } from './guitarra-sintetica';
import {
  DEFAULT_PITCH_ENGINE_OPTIONS,
  type PitchEngineOptions,
  type PitchFrame,
  type PitchSample,
} from './pitch-engine';
import { CODIGO_DEL_PROCESADOR_DE_TONO, type OrdenAlProcesador } from './procesador-de-tono';
import type { TonoEnElWorklet } from './tono-en-el-worklet';

const SAMPLE_RATE = 48_000;
const FRAME = 2048;
const CADA = 2400;

// El motor de antes, tal cual (src/audio/autocorrelation.ts en 1d03433).

/**
 * Proporción respecto al mejor pico por debajo de la cual un candidato deja de
 * considerarse. Se coge el primer pico que la supere, no el más alto: entre dos
 * picos casi iguales, el de menor desplazamiento es el periodo fundamental y el
 * otro es su múltiplo. Sin esto, una nota limpia se detectaría una octava baja.
 */
const PEAK_TOLERANCE = 0.9;

/**
 * Los búferes de trabajo, **uno de cada para siempre**.
 *
 * Se reservaban nuevos en cada análisis: veinte veces por segundo, dos
 * `Float64Array` de unos dos mil y cuatro mil huecos —más de cuarenta kilobytes—
 * puestos a cero y tirados enseguida. Eso es basura que el recolector tiene que
 * barrer mientras suena la guitarra, y sus pausas caen en el hilo que pinta.
 *
 * Crecen si llega una ventana más grande y nunca encogen: el tamaño lo fija el
 * motor y no cambia mientras escucha. Lo que se lee de ellos va siempre por una
 * vista del tamaño exacto (`subarray`, que no copia), así que un resto de un
 * análisis anterior no puede colarse en el siguiente: fuera de la vista no hay
 * nada que leer, igual que con un búfer recién hecho.
 */
let energiaReservada = new Float64Array(0);
let correlacionReservada = new Float64Array(0);
let centradaReservada = new Float64Array(0);

/**
 * Devuelve la frecuencia fundamental del bloque, o null si no hay señal
 * suficiente, si el pico no es lo bastante claro o si la frecuencia se sale del
 * rango de la guitarra. Devolver null es una respuesta válida: es preferible no
 * decir nada a enseñar una nota inventada.
 */
/** Valor eficaz del bloque: cuánta señal está entrando. */
function rmsViejo(samples: Float32Array): number {
  if (samples.length === 0) {
    return 0;
  }
  let energy = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i]!;
    energy += sample * sample;
  }
  return Math.sqrt(energy / samples.length);
}

function detectPitchViejo(
  samples: Float32Array,
  options: PitchDetectionOptions,
): PitchDetection | null {
  const { sampleRate, minFrequency, maxFrequency, rmsThreshold, clarityThreshold } = options;
  const length = samples.length;
  if (length < 2) {
    return null;
  }

  // **Sin la continua.** Un bloque montado sobre un escalón —la continua de una
  // tarjeta barata, el golpe de la mano en la caja, el retumbar de la sala— tiene
  // la correlación positiva en todos los desplazamientos: el lóbulo del cero no
  // se acaba nunca, no aparece ningún pico y la nota se pierde. Medido con una
  // cuerda sintética con un poco de media: a los 200 ms dejaba de reconocerse.
  // Quitar la media no cambia el periodo de nada que suene.
  let suma = 0;
  for (let i = 0; i < length; i += 1) {
    suma += samples[i]!;
  }
  const media = suma / length;
  if (centradaReservada.length < length) {
    centradaReservada = new Float64Array(length);
  }
  const centrada = centradaReservada.subarray(0, length);
  for (let i = 0; i < length; i += 1) {
    centrada[i] = samples[i]! - media;
  }

  // Energía acumulada: permite sacar la energía de cualquier tramo en tiempo
  // constante, y con ella normalizar cada desplazamiento sin recorrer el bloque
  // otra vez.
  if (energiaReservada.length < length + 1) {
    energiaReservada = new Float64Array(length + 1);
  }
  const cumulativeEnergy = energiaReservada.subarray(0, length + 1);
  // El búfer se reutiliza, así que el cero de partida hay que ponerlo: ya no
  // viene de fábrica.
  cumulativeEnergy[0] = 0;
  for (let i = 0; i < length; i += 1) {
    const sample = centrada[i]!;
    cumulativeEnergy[i + 1] = cumulativeEnergy[i]! + sample * sample;
  }

  const rms = Math.sqrt(cumulativeEnergy[length]! / length);
  if (rms < rmsThreshold) {
    return null;
  }

  const minLag = Math.max(1, Math.floor(sampleRate / maxFrequency));
  const maxLag = Math.min(length - 1, Math.ceil(sampleRate / minFrequency));
  if (minLag >= maxLag) {
    // La ventana es demasiado corta para el rango pedido: no cabe ni un
    // periodo completo de la nota más grave.
    return null;
  }

  if (correlacionReservada.length < maxLag + 1) {
    correlacionReservada = new Float64Array(maxLag + 1);
  }
  // Se escriben todos los huecos de la vista antes de leer ninguno, así que no
  // hace falta ponerlos a cero.
  const correlation = correlacionReservada.subarray(0, maxLag + 1);
  for (let lag = 0; lag <= maxLag; lag += 1) {
    const overlap = length - lag;
    let sum = 0;
    for (let i = 0; i < overlap; i += 1) {
      sum += centrada[i]! * centrada[i + lag]!;
    }
    const energyHead = cumulativeEnergy[overlap]!;
    const energyTail = cumulativeEnergy[length]! - cumulativeEnergy[lag]!;
    const norm = Math.sqrt(energyHead * energyTail);
    correlation[lag] = norm > 0 ? sum / norm : 0;
  }

  const peakLag = choosePeak(correlation, minLag, maxLag);
  if (peakLag === null) {
    return null;
  }

  const { position, value } = interpolatePeak(correlation, peakLag);
  const frequency = sampleRate / position;
  const clarity = Math.min(1, Math.max(0, value));

  if (frequency < minFrequency || frequency > maxFrequency || clarity < clarityThreshold) {
    return null;
  }

  return { frequency, clarity, rms };
}

/**
 * Busca los máximos clave —el punto más alto de cada tramo en que la
 * correlación es positiva— y devuelve el primero que llegue a la altura del
 * mejor de todos.
 */
function choosePeak(correlation: Float64Array, minLag: number, maxLag: number): number | null {
  // El lóbulo que rodea al desplazamiento cero siempre vale 1 y no significa
  // nada: hay que saltárselo antes de empezar a buscar picos.
  let lag = 1;
  while (lag <= maxLag && correlation[lag]! > 0) {
    lag += 1;
  }

  const peaks: number[] = [];
  let bestValue = 0;

  while (lag <= maxLag) {
    if (correlation[lag]! > 0) {
      let peak = lag;
      while (lag <= maxLag && correlation[lag]! > 0) {
        if (correlation[lag]! > correlation[peak]!) {
          peak = lag;
        }
        lag += 1;
      }
      if (peak >= minLag) {
        peaks.push(peak);
        bestValue = Math.max(bestValue, correlation[peak]!);
      }
    } else {
      lag += 1;
    }
  }

  if (peaks.length === 0 || bestValue <= 0) {
    return null;
  }

  const threshold = bestValue * PEAK_TOLERANCE;
  /* v8 ignore next -- el mejor pico esta entre los picos, asi que siempre hay uno que llega al umbral */
  return peaks.find((candidate) => correlation[candidate]! >= threshold) ?? null;
}

/**
 * Ajusta una parábola por el pico y sus dos vecinos y devuelve el vértice, que
 * cae entre muestras. Sin esto el error en la zona aguda pasa de treinta cents.
 */
function interpolatePeak(
  correlation: Float64Array,
  lag: number,
): { position: number; value: number } {
  const previous = correlation[lag - 1];
  const current = correlation[lag]!;
  const next = correlation[lag + 1];

  /* v8 ignore next 3 -- el pico se busca entre el segundo y el penultimo, asi que tiene vecinos */
  if (previous === undefined || next === undefined) {
    return { position: lag, value: current };
  }

  const curvature = previous - 2 * current + next;
  /* v8 ignore next 3 -- un pico con curvatura cero seria una meseta, y una meseta no es un pico */
  if (curvature === 0) {
    return { position: lag, value: current };
  }

  const offset = (0.5 * (previous - next)) / curvature;
  return {
    position: lag + offset,
    value: current - 0.25 * (previous - next) * offset,
  };
}

/** El bucle de `AutocorrelationPitchEngine` en 1d03433, sin el reloj de verdad. */
function motorViejo(senal: Float32Array, analisis: number, options: PitchEngineOptions) {
  const frames: PitchFrame[] = [];
  const notas: (PitchSample | null)[] = [];
  const buffer = new Float32Array(FRAME);
  let lastSignalAt = 0;
  let silent = true;
  let tracking = false;
  const maybeReportSilence = (at: number) => {
    if (silent || at - lastSignalAt < options.silenceHoldMs) {
      return;
    }
    silent = true;
    tracking = false;
    notas.push(null);
  };
  for (let k = 1; k <= analisis; k += 1) {
    const at = k * 50;
    bloqueQueAcabaEn(senal, k * CADA, buffer);
    const rms = rmsViejo(buffer);
    const detection = detectPitchViejo(buffer, {
      sampleRate: SAMPLE_RATE,
      minFrequency: options.minFrequency,
      maxFrequency: options.maxFrequency,
      rmsThreshold: tracking ? options.releaseRmsThreshold : options.rmsThreshold,
      clarityThreshold: tracking ? options.releaseClarityThreshold : options.clarityThreshold,
    });
    frames.push({
      at,
      frequency: detection?.frequency ?? null,
      clarity: detection?.clarity ?? 0,
      rms,
    });
    if (detection === null) {
      maybeReportSilence(at);
      continue;
    }
    lastSignalAt = at;
    silent = false;
    tracking = true;
    notas.push({ ...detection, at });
  }
  return { frames, notas };
}

// Los dos caminos de ahora.

function bloqueQueAcabaEn(senal: Float32Array, fin: number, destino: Float32Array): void {
  for (let i = 0; i < destino.length; i += 1) {
    destino[i] = senal[fin - destino.length + i] ?? 0;
  }
}

/** Una entrada que da el bloque que acaba donde marca el reloj, como el analizador. */
class EntradaDeLaSenal implements AudioInput {
  readonly state: AudioInputState = 'running';
  readonly sampleRate = SAMPLE_RATE;
  readonly frameSize = FRAME;
  readonly spectrumSize = 8192;
  readonly error = null;
  constructor(
    readonly senal: Float32Array,
    readonly reloj: () => number,
  ) {}
  readTimeDomain(target: Float32Array<ArrayBuffer>): boolean {
    bloqueQueAcabaEn(this.senal, Math.round((this.reloj() / 1000) * SAMPLE_RATE), target);
    return true;
  }
  readSpectrum(): boolean {
    return false;
  }
  async start(): Promise<void> {}
  async stop(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

function grabar(motor: AutocorrelationPitchEngine) {
  const frames: PitchFrame[] = [];
  const notas: (PitchSample | null)[] = [];
  motor.subscribeFrames((frame) => frames.push(frame));
  motor.subscribe((nota) => notas.push(nota));
  return { frames, notas };
}

async function respaldo(senal: Float32Array, analisis: number, options: PitchEngineOptions) {
  let reloj = 0;
  const motor = new AutocorrelationPitchEngine({ options, now: () => reloj });
  await motor.start(new EntradaDeLaSenal(senal, () => reloj));
  expect(motor.enElWorklet).toBe(false);
  const grabado = grabar(motor);
  for (let k = 1; k <= analisis; k += 1) {
    reloj = k * 50;
    vi.advanceTimersByTime(50);
  }
  motor.stop();
  return grabado;
}

interface ProcesadorFalso {
  process(entradas: Float32Array[][]): boolean;
}

/** El procesador de verdad, cargado del texto del `blob:`, en un hilo de mentira. */
function procesadorDelTexto(options: PitchEngineOptions) {
  const mensajes: Float64Array[] = [];
  const instancias: ProcesadorFalso[] = [];
  class AudioWorkletProcessorFalso {
    readonly port = {
      onmessage: null as ((evento: { data: OrdenAlProcesador }) => void) | null,
      // Lo que copia `postMessage`: el array que se manda es siempre el mismo.
      postMessage: (datos: Float64Array) => mensajes.push(Float64Array.from(datos)),
    };
  }
  new Function('AudioWorkletProcessor', 'registerProcessor', CODIGO_DEL_PROCESADOR_DE_TONO)(
    AudioWorkletProcessorFalso,
    (_nombre: string, Clase: new (opciones: unknown) => ProcesadorFalso) => {
      instancias.push(
        new Clase({
          processorOptions: { sampleRate: SAMPLE_RATE, frameSize: FRAME, opciones: options },
        }),
      );
    },
  );
  return { procesador: instancias[0]!, mensajes };
}

async function enElWorklet(senal: Float32Array, analisis: number, options: PitchEngineOptions) {
  const { procesador, mensajes } = procesadorDelTexto(options);
  const oyentes = new Set<(mensaje: Float64Array) => void>();
  const ordenes: OrdenAlProcesador[] = [];
  const worklet: TonoEnElWorklet = {
    escuchar: (oyente) => {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    ordenar: (orden) => ordenes.push(orden),
    soltar: () => {},
  };
  let reloj = 0;
  const motor = new AutocorrelationPitchEngine({ options, now: () => reloj });
  const entrada = Object.assign(new EntradaDeLaSenal(senal, () => reloj), {
    tonoEnElWorklet: worklet,
  });
  await motor.start(entrada);
  expect(motor.enElWorklet).toBe(true);
  expect(ordenes).toEqual([{ tipo: 'opciones', opciones: options }]);
  const grabado = grabar(motor);

  const quantum = 120;
  const total = analisis * CADA;
  for (let desde = 0; desde < total; desde += quantum) {
    const filtrado = senal.slice(desde, desde + quantum);
    procesador.process([[filtrado], [filtrado]]);
    while (mensajes.length > 0) {
      const mensaje = mensajes.shift()!;
      reloj = mensaje[6]!;
      for (const oyente of oyentes) {
        oyente(mensaje);
      }
    }
  }
  motor.stop();
  return grabado;
}

// Las señales.

/** Como la entrada de verdad: dos pasos bajos a 3 kHz delante del análisis. */
function comoLaOyeElAnalisis(senal: Float32Array): Float32Array {
  return filtrar(
    filtrar(Float32Array.from(senal), 'paso-bajo', 3000, SAMPLE_RATE),
    'paso-bajo',
    3000,
    SAMPLE_RATE,
  );
}

const TOMA = { bpm: 100, antes: 0.5, pulsos: 16 } as const;

const SENALES: Record<string, () => Float32Array> = {
  'un punteo de la sexta a la primera': () =>
    puntear(
      [40, 45, 50, 55, 59, 64, 69, 76, 81, 88].map((midi, i) => ({
        start: i * 1.5,
        length: 1.4,
        midi,
      })),
      TOMA,
    ),
  'un punteo con el clic encima': () => {
    const senal = puntear(
      [52, 55, 57, 59, 62, 64, 67, 69].map((midi, i) => ({ start: i * 2, length: 1, midi })),
      TOMA,
    );
    sumarClic(senal, TOMA, 'ruido');
    return senal;
  },
  'una rítmica, que no tiene una nota': () =>
    rasguear(
      [
        { start: 0, beats: 4, midis: [40, 47, 52, 56, 59, 64] },
        { start: 4, beats: 4, midis: [45, 52, 57, 60, 64] },
        { start: 8, beats: 4, midis: [43, 47, 50, 55, 59, 67] },
      ],
      TOMA,
    ),
  'una nota que se apaga hasta el umbral de seguir': () =>
    puntear([{ start: 0, length: 12, midi: 45 }], TOMA).map((valor) => valor * 0.08),
  'un escalón de continua debajo de una nota': () =>
    puntear([{ start: 2, length: 6, midi: 50 }], TOMA).map(
      (valor, i) => valor + (i > 60_000 ? 0.05 : 0),
    ),
  'ruido de sala y nada más': () => {
    const azar = aleatorio(3);
    return Float32Array.from({ length: 10 * SAMPLE_RATE }, () => azar() * 0.004);
  },
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('el motor de antes, el respaldo y el worklet dicen lo mismo', () => {
  for (const [nombre, hacer] of Object.entries(SENALES)) {
    it(nombre, async () => {
      const senal = comoLaOyeElAnalisis(hacer());
      const analisis = Math.floor(senal.length / CADA);
      const options = DEFAULT_PITCH_ENGINE_OPTIONS;

      const antes = motorViejo(senal, analisis, options);
      const ahora = await respaldo(senal, analisis, options);
      const worklet = await enElWorklet(senal, analisis, options);

      // Al parar, el motor apaga la nota; el bucle de antes no tiene `stop` aquí.
      expect(ahora.notas.pop()).toBeNull();
      expect(worklet.notas.pop()).toBeNull();

      expect(antes.frames).toHaveLength(analisis);
      expect(ahora.frames).toEqual(antes.frames);
      expect(ahora.notas).toEqual(antes.notas);
      expect(worklet.frames).toEqual(antes.frames);
      expect(worklet.notas).toEqual(antes.notas);
    });
  }

  it('con otros umbrales también, que el worklet recibe del motor', async () => {
    const senal = comoLaOyeElAnalisis(
      SENALES['una nota que se apaga hasta el umbral de seguir']!(),
    );
    const analisis = Math.floor(senal.length / CADA);
    const options = { ...DEFAULT_PITCH_ENGINE_OPTIONS, rmsThreshold: 0.02, silenceHoldMs: 300 };

    const antes = motorViejo(senal, analisis, options);
    const worklet = await enElWorklet(senal, analisis, options);
    worklet.notas.pop();

    expect(worklet.frames).toEqual(antes.frames);
    expect(worklet.notas).toEqual(antes.notas);
  });

  it('las señales dan notas, silencios y análisis sin nota', () => {
    // Para que la comparación de arriba no sea de listas vacías.
    const senal = comoLaOyeElAnalisis(SENALES['un punteo de la sexta a la primera']!());
    const { frames, notas } = motorViejo(
      senal,
      Math.floor(senal.length / CADA),
      DEFAULT_PITCH_ENGINE_OPTIONS,
    );

    expect(notas.filter((nota) => nota !== null).length).toBeGreaterThan(100);
    expect(notas.filter((nota) => nota === null).length).toBeGreaterThan(0);
    expect(frames.filter((frame) => frame.frequency === null).length).toBeGreaterThan(10);
  });
});
