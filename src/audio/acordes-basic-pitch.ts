/**
 * PROTOTIPO: los acordes de una grabación, leídos con basic-pitch.
 *
 * basic-pitch (Spotify, Apache-2.0) es una red pequeña —0,9 MB de pesos— que
 * transcribe audio polifónico a notas: cuándo empieza cada una, cuándo acaba y
 * lo segura que está. El diferido de serie (`offline-chords.ts`) lee cada
 * ventana del espectro y se pelea con los armónicos; aquí se los come la red, y
 * de las notas sale el acorde con las reglas de siempre
 * (`core/music/notas-a-acorde.ts`, `readChord`) y **la misma programación
 * dinámica** (`tramosDeLasVentanas`). Así el banco compara la lectura y nada más.
 *
 * **No está conectado a ninguna pantalla.** Existe para medirlo en el banco
 * (`MotorDeAcordes`, en `core/music/medir-por-tiempo.ts`) contra el de serie.
 *
 * **El audio no sale del equipo**: el modelo corre aquí, con tfjs y el backend
 * wasm, y lo que sale son símbolos. El mismo código corre en Node —el banco— y en
 * un worker del navegador: no toca `window`, `AudioContext` ni el disco. El
 * modelo se le da hecho: en Node, los ficheros leídos con `modeloEnMemoria`; en
 * el navegador, una URL de donde servir `model.json`.
 */

import { BasicPitch, noteFramesToTime, outputToNotesPoly } from '@spotify/basic-pitch';
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-wasm';

import { leerVentanasDeNotas, type CapturedChord, type NotaOida } from '@core/music';

import { filtrar } from './biquad';
import { tramosDeLasVentanas, type AnalysisOptions } from './offline-chords';

/** La red se entrenó a esta frecuencia y solo acepta esta. */
export const MUESTREO_DE_BASIC_PITCH = 22_050;

/**
 * Un acorde escrito, con cuándo acaba.
 *
 * Es el `SegmentoDeAcorde` del banco: lo que escribe el diferido y, además,
 * `hasta`. basic-pitch sabe cuándo se calla una nota, y sin `hasta` el banco
 * rellenaría cada silencio con el acorde de antes.
 */
export type AcordeConFinal = CapturedChord & {
  /** Milisegundos desde el principio de la grabación. */
  readonly hasta?: number;
};

export interface OpcionesDeBasicPitch {
  /**
   * Lo que tiene que dar la red en el ataque para que empiece una nota. Los
   * valores de serie son los de basic-pitch en Python.
   */
  readonly umbralDeAtaque?: number;
  /** Lo que tiene que seguir dando para que la nota siga sonando. */
  readonly umbralDeNota?: number;
  /** Fotogramas de la red —11,6 ms cada uno— que tiene que durar una nota. */
  readonly largoMinimo?: number;
  readonly key?: AnalysisOptions['key'];
  readonly accidental?: AnalysisOptions['accidental'];
  readonly minScore?: number;
  readonly minFrames?: number;
}

const DE_SERIE = {
  umbralDeAtaque: 0.5,
  umbralDeNota: 0.3,
  // 127,7 ms en basic-pitch de Python, que son once fotogramas.
  largoMinimo: 11,
  minFrames: 2,
} as const;

/**
 * Baja la grabación a 22 050 Hz.
 *
 * Paso bajo antes de diezmar, o lo que hay por encima de la nueva mitad
 * —11 kHz— vuelve doblado como notas que no existen. Dos pasadas del biquad del
 * proyecto (`biquad.ts`), cuarto orden, con el corte en 9 kHz: el piano más
 * agudo de la red llega a 4,2 kHz, así que el corte no le quita nada que mire.
 * Después, interpolación lineal, que con la señal ya filtrada basta.
 */
export function aMuestreoDeBasicPitch(samples: Float32Array, sampleRate: number): Float32Array {
  if (sampleRate === MUESTREO_DE_BASIC_PITCH) {
    return samples;
  }
  const filtrada = Float32Array.from(samples);
  if (sampleRate > MUESTREO_DE_BASIC_PITCH) {
    filtrar(filtrada, 'paso-bajo', 9000, sampleRate);
    filtrar(filtrada, 'paso-bajo', 9000, sampleRate);
  }
  const razon = sampleRate / MUESTREO_DE_BASIC_PITCH;
  // Multiplicando primero: dividido por la razón, 48 000 muestras daban 22 049.
  const largo = Math.floor((samples.length * MUESTREO_DE_BASIC_PITCH) / sampleRate);
  const salida = new Float32Array(largo);
  for (let i = 0; i < largo; i += 1) {
    const donde = i * razon;
    const antes = Math.floor(donde);
    const peso = donde - antes;
    const a = filtrada[antes]!;
    const b = filtrada[Math.min(antes + 1, filtrada.length - 1)]!;
    salida[i] = a + (b - a) * peso;
  }
  return salida;
}

/**
 * El modelo leído a mano, para Node: `model.json` ya parseado y los pesos.
 *
 * Están en `node_modules/@spotify/basic-pitch/model/`. No se leen aquí para no
 * meter `fs` en un fichero que también va al navegador.
 */
export function modeloEnMemoria(modelJson: tf.io.ModelJSON, pesos: ArrayBuffer): tf.io.IOHandler {
  return tf.io.fromMemory({
    modelTopology: modelJson.modelTopology,
    weightSpecs: modelJson.weightsManifest.flatMap((grupo) => grupo.weights),
    weightData: pesos,
    format: modelJson.format,
    generatedBy: modelJson.generatedBy,
    convertedBy: modelJson.convertedBy,
    signature: modelJson.signature,
    userDefinedMetadata: modelJson.userDefinedMetadata,
  });
}

/**
 * wasm si se puede, y si no la CPU en JavaScript, que da lo mismo y tarda más.
 *
 * En Node el backend wasm encuentra sus `.wasm` solo; en el navegador habrá que
 * decirle dónde están (`setWasmPaths`) cuando esto se conecte.
 */
let backendListo: Promise<string> | null = null;
function prepararBackend(): Promise<string> {
  backendListo ??= (async () => {
    /* v8 ignore next 3 -- la CPU solo entra si wasm no arranca, y en Node arranca */
    if (!(await tf.setBackend('wasm').catch(() => false))) {
      await tf.setBackend('cpu');
    }
    await tf.ready();
    return tf.getBackend();
  })();
  return backendListo;
}

/** Las notas que oye la red, en segundos. Ya a 22 050 Hz. */
async function transcribir(
  modelo: tf.GraphModel,
  muestras: Float32Array,
  opciones: OpcionesDeBasicPitch,
): Promise<NotaOida[]> {
  const frames: number[][] = [];
  const onsets: number[][] = [];
  const red = new BasicPitch(Promise.resolve(modelo));
  // basic-pitch no suelta los tensores intermedios de cada trozo de dos
  // segundos: en un ámbito propio, se sueltan todos al acabar.
  tf.engine().startScope();
  try {
    await red.evaluateModel(
      muestras,
      (f, o) => {
        frames.push(...f);
        onsets.push(...o);
      },
      () => {},
    );
  } finally {
    tf.engine().endScope();
  }
  /* v8 ignore next 3 -- una grabación de menos de un fotograma no llega aquí */
  if (frames.length === 0) {
    return [];
  }
  const eventos = outputToNotesPoly(
    frames,
    onsets,
    opciones.umbralDeAtaque ?? DE_SERIE.umbralDeAtaque,
    opciones.umbralDeNota ?? DE_SERIE.umbralDeNota,
    opciones.largoMinimo ?? DE_SERIE.largoMinimo,
  );
  return noteFramesToTime(eventos).map((nota) => ({
    midi: nota.pitchMidi,
    desde: nota.startTimeSeconds,
    hasta: nota.startTimeSeconds + nota.durationSeconds,
    confianza: nota.amplitude,
  }));
}

/**
 * El contrato del banco (`MotorDeAcordes`): muestras mono y su frecuencia, y si
 * se sabe, la tonalidad, que pesa en la programación dinámica como en el
 * diferido.
 */
export type MotorBasicPitch = (
  samples: Float32Array,
  sampleRate: number,
  pistas?: { readonly tonalidad?: AnalysisOptions['key'] },
) => Promise<AcordeConFinal[]>;

/**
 * Un motor de acordes con basic-pitch, con el contrato del banco:
 * `(samples, sampleRate) => Promise<AcordeConFinal[]>`.
 *
 * El modelo se carga una vez, al crear el motor, y sirve para todas las tomas.
 * `fuente` es la URL de `model.json` en el navegador, o `modeloEnMemoria(...)`
 * en Node.
 */
export function crearMotorBasicPitch(
  fuente: string | tf.io.IOHandler,
  opciones: OpcionesDeBasicPitch = {},
): MotorBasicPitch {
  const modelo = prepararBackend().then(() => tf.loadGraphModel(fuente));

  return async (samples, sampleRate, pistas) => {
    const muestras = aMuestreoDeBasicPitch(samples, sampleRate);
    const duracion = muestras.length / MUESTREO_DE_BASIC_PITCH;
    // Menos de una ventana no da para ningún acorde, como en el diferido.
    // Se espera al modelo antes de llamar: `evaluateModel` crea tensores antes de
    // esperarlo él, y con el backend a medio arrancar revienta.
    const notas = duracion < 0.5 ? [] : await transcribir(await modelo, muestras, opciones);
    return acordesDeLasNotas(notas, duracion, {
      ...opciones,
      key: pistas?.tonalidad ?? opciones.key,
    });
  };
}

/**
 * De las notas a los acordes escritos: ventanas leídas en `core/` y la
 * secuencia elegida con la programación dinámica del diferido.
 *
 * Suelto para probarlo sin red: lo que importa de este fichero que no sea
 * llamar a basic-pitch está aquí.
 */
export function acordesDeLasNotas(
  notas: readonly NotaOida[],
  duracion: number,
  opciones: OpcionesDeBasicPitch = {},
): AcordeConFinal[] {
  const ventanas = leerVentanasDeNotas(notas, duracion, {
    accidental: opciones.accidental,
    minScore: opciones.minScore,
  });
  const salto = ventanas.length > 1 ? ventanas[1]!.at - ventanas[0]!.at : 0;
  return tramosDeLasVentanas(ventanas, {
    key: opciones.key,
    minFrames: opciones.minFrames ?? DE_SERIE.minFrames,
    soloPegaVecinos: true,
  }).map((tramo) => ({
    root: tramo.chord.root,
    notes: tramo.chord.notes,
    at: ventanas[tramo.from]!.at,
    // El centro de la última ventana y medio salto: donde deja de ser suya.
    hasta: ventanas[tramo.hasta]!.at + Math.round(salto / 2),
    score: tramo.score,
    margin: tramo.margin,
  }));
}
