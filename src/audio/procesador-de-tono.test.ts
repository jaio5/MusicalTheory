import { describe, expect, it } from 'vitest';

import { crearDetectorDeTono } from './autocorrelation';
import { DEFAULT_PITCH_ENGINE_OPTIONS } from './pitch-engine';
import {
  CODIGO_DEL_PROCESADOR_DE_TONO,
  crearAnalisisDelWorklet,
  LARGO_DEL_MENSAJE,
  MENSAJE,
  PROCESADOR_DE_TONO,
} from './procesador-de-tono';
import { crearSeguidorDeTono, SUCESO_NADA, SUCESO_NOTA, SUCESO_SILENCIO } from './seguidor-de-tono';

const SAMPLE_RATE = 48_000;

function analisis(opciones = DEFAULT_PITCH_ENGINE_OPTIONS) {
  return crearAnalisisDelWorklet(crearDetectorDeTono, crearSeguidorDeTono, {
    sampleRate: SAMPLE_RATE,
    frameSize: 2048,
    opciones,
  });
}

/** Un La de 110 Hz, bloque a bloque, desde la muestra `desde`. */
function la(desde: number, largo: number, amplitud = 0.3): Float32Array {
  return Float32Array.from(
    { length: largo },
    (_, i) => amplitud * Math.sin((2 * Math.PI * 110 * (desde + i)) / SAMPLE_RATE),
  );
}

/** Empuja `segundos` de La y devuelve los mensajes, copiados. */
function tocar(
  worklet: ReturnType<typeof analisis>,
  segundos: number,
  amplitud = 0.3,
  crudo?: (bloque: Float32Array) => Float32Array,
): Float64Array[] {
  const mensajes: Float64Array[] = [];
  const total = Math.round(segundos * SAMPLE_RATE);
  for (let desde = 0; desde < total; desde += 128) {
    const bloque = la(desde, 128, amplitud);
    if (worklet.empujar(bloque, crudo?.(bloque))) {
      mensajes.push(Float64Array.from(worklet.mensaje));
    }
  }
  return mensajes;
}

describe('el análisis del worklet', () => {
  it('manda veinte análisis por segundo aunque 50 ms no sean bloques enteros', () => {
    // 2400 muestras no son un número de bloques de 128: lo que sobra pasa al
    // siguiente, y en un segundo salen veinte, no 18,75.
    const mensajes = tocar(analisis(), 1);

    expect(mensajes).toHaveLength(20);
    expect(mensajes[0]![MENSAJE.instante]).toBeCloseTo((2432 / SAMPLE_RATE) * 1000);
  });

  it('cada mensaje lleva la nota, su claridad, los dos niveles y el reloj', () => {
    const ultimo = tocar(analisis(), 0.5).at(-1)!;

    expect(ultimo).toHaveLength(LARGO_DEL_MENSAJE);
    expect(ultimo[MENSAJE.suceso]).toBe(SUCESO_NOTA);
    expect(ultimo[MENSAJE.frecuencia]).toBeCloseTo(110, 0);
    expect(ultimo[MENSAJE.claridad]).toBeGreaterThan(0.9);
    // El nivel de un seno de 0,3 es 0,3/√2, con y sin la continua.
    expect(ultimo[MENSAJE.nivel]).toBeCloseTo(0.212, 2);
    expect(ultimo[MENSAJE.rmsDeLaNota]).toBeCloseTo(0.212, 2);
    expect(ultimo[MENSAJE.pico]).toBeCloseTo(0.3, 2);
  });

  it('sin nota, la frecuencia va como NaN y la claridad a cero', () => {
    const [primero] = tocar(analisis(), 0.06, 0);

    expect(primero![MENSAJE.suceso]).toBe(SUCESO_NADA);
    expect(primero![MENSAJE.frecuencia]).toBeNaN();
    expect(primero![MENSAJE.claridad]).toBe(0);
    expect(primero![MENSAJE.rmsDeLaNota]).toBe(0);
  });

  it('el pico es de lo crudo, y vuelve a cero en cada mensaje', () => {
    // Lo crudo es lo que satura, no lo filtrado: un golpe fuera de la banda del
    // tono también llega a 0 dBFS.
    const worklet = analisis();
    let golpe = true;
    const mensajes = tocar(worklet, 0.2, 0.3, (bloque) => {
      const crudo = Float32Array.from(bloque);
      if (golpe) {
        crudo[5] = -0.99;
        golpe = false;
      }
      return crudo;
    });

    expect(mensajes[0]![MENSAJE.pico]).toBeCloseTo(0.99);
    expect(mensajes[1]![MENSAJE.pico]).toBeCloseTo(0.3, 2);
  });

  it('un bloque sin canales no cuenta tiempo', () => {
    const worklet = analisis();

    expect(worklet.empujar(undefined, undefined)).toBe(false);
    expect(tocar(worklet, 0.06)[0]![MENSAJE.instante]).toBeCloseTo((2432 / SAMPLE_RATE) * 1000);
  });

  it('el mensaje es siempre el mismo array: en process() no se crea nada', () => {
    const worklet = analisis();
    const antes = worklet.mensaje;
    tocar(worklet, 0.3);

    expect(worklet.mensaje).toBe(antes);
  });

  it('los búferes se reservan al crearlo y al cambiar de umbrales, no al analizar', () => {
    // Si el detector creara uno en el primer análisis, caería en `process()`.
    const worklet = analisis();
    worklet.ordenar({
      tipo: 'opciones',
      opciones: { ...DEFAULT_PITCH_ENGINE_OPTIONS, minFrequency: 40 },
    });
    const bloques = Array.from({ length: 75 }, (_, k) => la(k * 128, 128));
    const reales = [globalThis.Float32Array, globalThis.Float64Array] as const;
    const prohibido = () => {
      throw new Error('un búfer nuevo mientras suena');
    };
    try {
      globalThis.Float32Array = prohibido as unknown as Float32ArrayConstructor;
      globalThis.Float64Array = prohibido as unknown as Float64ArrayConstructor;
      for (const bloque of bloques) {
        worklet.empujar(bloque, undefined);
      }
    } finally {
      [globalThis.Float32Array, globalThis.Float64Array] = reales;
    }

    expect(worklet.mensaje[MENSAJE.frecuencia]).toBeCloseTo(110, 0);
  });

  it('otros umbrales y otra cadencia, si el motor los pide', () => {
    const worklet = analisis();
    worklet.ordenar({
      tipo: 'opciones',
      opciones: { ...DEFAULT_PITCH_ENGINE_OPTIONS, analysisIntervalMs: 100, rmsThreshold: 0.5 },
    });

    const mensajes = tocar(worklet, 1);

    expect(mensajes).toHaveLength(10);
    // Con un umbral de enganche de 0,5, un seno de 0,3 no engancha.
    expect(mensajes.every((mensaje) => mensaje[MENSAJE.suceso] === SUCESO_NADA)).toBe(true);
  });

  it('reiniciar suelta la nota: la siguiente vuelve a pasar el umbral de enganche', () => {
    // Enganchada, se sigue con el de seguimiento (0,0015); reiniciada, hay que
    // volver a pasar el de enganche (0,006), y un La de 0,005 no lo pasa.
    const opciones = { ...DEFAULT_PITCH_ENGINE_OPTIONS, silenceHoldMs: 60_000 };
    const seguida = analisis(opciones);
    tocar(seguida, 0.3);
    const reiniciada = analisis(opciones);
    tocar(reiniciada, 0.3);
    reiniciada.ordenar({ tipo: 'reiniciar' });

    expect(tocar(seguida, 0.2, 0.005).at(-1)![MENSAJE.suceso]).toBe(SUCESO_NOTA);
    expect(tocar(reiniciada, 0.2, 0.005).at(-1)![MENSAJE.suceso]).toBe(SUCESO_NADA);
  });

  it('el silencio llega pasado el margen, una vez', () => {
    const worklet = analisis();
    tocar(worklet, 0.3);
    const callado = tocar(worklet, 1, 0).map((mensaje) => mensaje[MENSAJE.suceso]);

    expect(callado.filter((suceso) => suceso === SUCESO_SILENCIO)).toHaveLength(1);
  });
});

describe('el texto del procesador', () => {
  /**
   * El worklet recibe las funciones como texto, sin el módulo alrededor: si una
   * nombrara algo de fuera —una constante, otra función—, en el worklet sería un
   * `ReferenceError` en el primer bloque, y aquí también.
   */
  it('funciona solo, sin nada de este módulo alrededor', () => {
    const registrados: string[] = [];
    let procesador: { process(entradas: Float32Array[][]): boolean } | null = null;
    const enviados: unknown[] = [];
    class AudioWorkletProcessorFalso {
      readonly port = {
        onmessage: null as ((evento: { data: unknown }) => void) | null,
        postMessage: (datos: unknown) => enviados.push(datos),
      };
    }
    new Function('AudioWorkletProcessor', 'registerProcessor', CODIGO_DEL_PROCESADOR_DE_TONO)(
      AudioWorkletProcessorFalso,
      (nombre: string, Clase: new (opciones: unknown) => typeof procesador) => {
        registrados.push(nombre);
        procesador = new Clase({
          processorOptions: {
            sampleRate: SAMPLE_RATE,
            frameSize: 2048,
            opciones: DEFAULT_PITCH_ENGINE_OPTIONS,
          },
        });
      },
    );
    const instancia = procesador as unknown as {
      process(entradas: Float32Array[][]): boolean;
      port: { onmessage: (evento: { data: unknown }) => void };
    };

    for (let desde = 0; desde < 4800; desde += 128) {
      expect(instancia.process([[la(desde, 128)], []])).toBe(true);
    }
    // Sin entradas conectadas, el navegador da listas vacías.
    expect(instancia.process([[], []])).toBe(true);
    instancia.port.onmessage({ data: { tipo: 'reiniciar' } });

    expect(registrados).toEqual([PROCESADOR_DE_TONO]);
    expect(enviados).toHaveLength(2);
    // El mismo array las dos veces: `postMessage` copia, el procesador no crea.
    expect(enviados[0]).toBe(enviados[1]);
  });
});
