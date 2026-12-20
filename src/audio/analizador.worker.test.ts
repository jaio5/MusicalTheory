import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * El hilo aparte donde se analiza la grabación.
 *
 * Son nueve líneas y aun así tienen un test, porque la que importa es el `catch`:
 * **que el análisis falle no puede tumbar nada**. Quien llama se queda con lo que
 * el motor oyó en vivo, que es lo que había antes de todo esto. Un worker que
 * lanza y no contesta deja la pantalla esperando hasta el tope de treinta
 * segundos.
 *
 * `self` no existe en Node, así que se pone uno de mentira antes de importar el
 * módulo: el fichero se registra como oyente al cargarse.
 */

const enviados: unknown[] = [];
let recibir: ((evento: { data: unknown }) => void) | null = null;

const chordsOfRecording = vi.fn();

vi.mock('./offline-chords', () => ({
  chordsOfRecording: (...a: unknown[]) => chordsOfRecording(...a),
}));

beforeEach(async () => {
  enviados.length = 0;
  recibir = null;
  chordsOfRecording.mockReset();
  vi.stubGlobal('self', {
    addEventListener: (_tipo: string, oyente: (e: { data: unknown }) => void) => {
      recibir = oyente;
    },
    postMessage: (mensaje: unknown) => enviados.push(mensaje),
  });
  vi.resetModules();
  await import('./analizador.worker');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const PETICION = {
  data: { samples: new Float32Array(16), options: { sampleRate: 8000 } },
};

describe('el analizador de fuera del hilo', () => {
  it('se registra como oyente al cargarse', () => {
    expect(recibir).not.toBeNull();
  });

  it('sin pesos del modelo, lee con las plantillas', () => {
    recibir!(PETICION);

    expect(chordsOfRecording).toHaveBeenCalledWith(PETICION.data.samples, PETICION.data.options);
  });

  it('lo que llegue como pesos y no lo sea no le estorba: las plantillas', () => {
    chordsOfRecording.mockReturnValue([]);

    recibir!({ data: { ...PETICION.data, pesos: new ArrayBuffer(8) } });

    expect(enviados).toEqual([{ ok: true, chords: [] }]);
    expect(chordsOfRecording).toHaveBeenCalledTimes(1);
  });

  it('contesta los acordes que encuentre', () => {
    const acordes = [{ symbol: 'Am', startMs: 0, durationMs: 500 }];
    chordsOfRecording.mockReturnValue(acordes);

    recibir!(PETICION);

    expect(enviados).toEqual([{ ok: true, chords: acordes }]);
  });

  /** Para leer un fichero como una toma hace falta también el tono (adr/0229). */
  it('si se le pide el tono, contesta ademas cada analisis del motor', () => {
    chordsOfRecording.mockReturnValue([]);
    // Medio segundo de un La a 220 Hz: diez análisis, y con nota.
    const samples = Float32Array.from(
      { length: 4000 + 2048 },
      (_, i) => 0.4 * Math.sin((2 * Math.PI * 220 * i) / 8000),
    );

    recibir!({ data: { samples, options: { sampleRate: 8000 }, conTono: true } });

    const [respuesta] = enviados as {
      ok: boolean;
      bpm: number | null;
      fotogramas: { midi: number | null }[];
    }[];
    expect(respuesta!.ok).toBe(true);
    expect(respuesta!.fotogramas).toHaveLength(11);
    expect(Math.round(respuesta!.fotogramas.at(-1)!.midi!)).toBe(57);
    // Y el tempo: medio segundo no da para sacarlo, y lo dice con nulo (adr/0230).
    expect(respuesta!.bpm).toBeNull();
  });

  it('le pasa las muestras y las opciones tal cual', () => {
    chordsOfRecording.mockReturnValue([]);

    recibir!(PETICION);

    expect(chordsOfRecording).toHaveBeenCalledWith(PETICION.data.samples, PETICION.data.options);
  });

  it('si el analisis revienta, contesta que no y no se queda callado', () => {
    // Callarse dejaría a quien espera colgado hasta el tope de treinta segundos.
    chordsOfRecording.mockImplementation(() => {
      throw new Error('vaya');
    });

    recibir!(PETICION);

    expect(enviados).toEqual([{ ok: false, chords: [] }]);
  });
});
