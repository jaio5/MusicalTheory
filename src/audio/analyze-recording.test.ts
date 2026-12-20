import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  analyzeRecording,
  oirLaGrabacionEntera,
  ESPERA_BASE_MS,
  NoSeLeyo,
  plazoDelWorker,
} from './analyze-recording';
import { acordesDeUnaGrabacion } from './acordes-de-una-grabacion';
import type * as LoDeLosAcordes from './acordes-de-una-grabacion';
import type { Recording } from './recorder';

/** Los pesos del modelo de acordes que «han bajado»: ninguno, salvo que el test diga otra cosa. */
let pesos: ArrayBuffer | null = null;

vi.mock('./pesos-del-modelo', () => ({
  pesosDelModelo: () => Promise.resolve(pesos),
}));

vi.mock('./acordes-de-una-grabacion', async (original) => {
  const real = await original<typeof LoDeLosAcordes>();
  return { acordesDeUnaGrabacion: vi.fn(real.acordesDeUnaGrabacion) };
});

/** Los pesos se piden antes de arrancar el worker: hasta que no llegan, no existe. */
async function arrancado(): Promise<void> {
  await vi.waitFor(() => expect(WorkerFalso.ultimo).not.toBeNull());
}

/**
 * Analizar la grabación en un worker, o aquí mismo si no llega a arrancar.
 *
 * El respaldo no es pereza: es lo que hace que esto no dependa de que el
 * empaquetador sepa construir el worker, y lo que permite que este mismo test
 * exista sin `Worker`. Pero solo vale cuando el worker no ha empezado: si arrancó
 * y falla o no contesta, se dice y no se repite aquí (adr/0200).
 *
 * **Y hay un fallo concreto que estos tests cuidan**: las muestras se copian al
 * mandarlas, no se ceden. Un buffer transferido deja el array de aquí vacío, y
 * entonces el respaldo analizaría silencio si el worker fallara después de
 * arrancar. Se comprueba mirando que las muestras siguen ahí después.
 */

/** Un la de 110 Hz, que es la sexta cuerda al aire. */
function grabacion(segundos = 1, sampleRate = 8000): Recording {
  const samples = new Float32Array(Math.round(segundos * sampleRate));
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] =
      0.5 * Math.sin((2 * Math.PI * 110 * i) / sampleRate) +
      0.3 * Math.sin((2 * Math.PI * 220 * i) / sampleRate);
  }
  return { samples, sampleRate };
}

class WorkerFalso {
  static ultimo: WorkerFalso | null = null;
  static creable = true;
  readonly mensajes: { samples: Float32Array; options: unknown; pesos?: unknown }[] = [];
  readonly oyentes = new Map<string, ((e: unknown) => void)[]>();
  terminado = false;

  constructor() {
    if (!WorkerFalso.creable) {
      throw new Error('el empaquetador no sabe construirlo');
    }
    WorkerFalso.ultimo = this;
  }

  addEventListener(tipo: string, oyente: (e: unknown) => void) {
    this.oyentes.set(tipo, [...(this.oyentes.get(tipo) ?? []), oyente]);
  }

  postMessage(mensaje: { samples: Float32Array; options: unknown }) {
    this.mensajes.push(mensaje);
  }

  terminate() {
    this.terminado = true;
  }

  /** Lo que hace el worker de verdad cuando termina. */
  contesta(data: unknown) {
    for (const oyente of this.oyentes.get('message') ?? []) {
      oyente({ data });
    }
  }

  revienta() {
    for (const oyente of this.oyentes.get('error') ?? []) {
      oyente({});
    }
  }
}

beforeEach(() => {
  WorkerFalso.ultimo = null;
  WorkerFalso.creable = true;
  pesos = null;
  vi.mocked(acordesDeUnaGrabacion).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('sin worker', () => {
  it('se calcula aqui mismo, y sale lo mismo', async () => {
    // Es lo que pasa en un test y en cualquier navegador donde el worker no se
    // pueda construir.
    const acordes = await analyzeRecording(grabacion());

    expect(Array.isArray(acordes)).toBe(true);
  });

  it('si el worker no se puede construir, se cae aqui sin avisar a nadie', async () => {
    WorkerFalso.creable = false;
    vi.stubGlobal('Worker', WorkerFalso);

    await expect(analyzeRecording(grabacion())).resolves.toBeInstanceOf(Array);
  });
});

/**
 * **Una grabación entera, con sus acordes y su tono** (adr/0229): lo que hace
 * falta para leer un fichero como una toma.
 */
describe('oir la grabacion entera', () => {
  it('sin worker se calcula aqui: acordes y un analisis cada 50 ms', async () => {
    const oida = await oirLaGrabacionEntera(grabacion());

    expect(Array.isArray(oida.chords)).toBe(true);
    expect(oida.fotogramas.length).toBeGreaterThan(0);
    expect(oida.fotogramas[1]!.at - oida.fotogramas[0]!.at).toBeCloseTo(50, 5);
    // Un seno sostenido de un segundo no tiene tempo que sacar (adr/0230).
    expect(oida.bpm).toBeNull();
  });

  it('con worker le pide el tono y devuelve lo que conteste', async () => {
    vi.stubGlobal('Worker', WorkerFalso);
    const fotograma = { at: 256, midi: 57, clarity: 0.98, rms: 0.2 };
    const promesa = oirLaGrabacionEntera(grabacion());
    await arrancado();

    expect(WorkerFalso.ultimo!.mensajes[0]).toMatchObject({ conTono: true });
    WorkerFalso.ultimo!.contesta({ ok: true, chords: [], fotogramas: [fotograma], bpm: 96 });

    expect(await promesa).toEqual({ chords: [], fotogramas: [fotograma], bpm: 96 });
  });

  it('un worker que no sabe de tono deja los analisis vacios', async () => {
    vi.stubGlobal('Worker', WorkerFalso);
    const promesa = oirLaGrabacionEntera(grabacion());
    await arrancado();
    WorkerFalso.ultimo!.contesta({ ok: true, chords: [] });

    expect(await promesa).toEqual({ chords: [], fotogramas: [], bpm: null });
  });
});

describe('con worker', () => {
  beforeEach(() => {
    vi.stubGlobal('Worker', WorkerFalso);
  });

  it('sin pedir el tono no se lo pide al worker', async () => {
    const promesa = analyzeRecording(grabacion());
    await arrancado();
    WorkerFalso.ultimo!.contesta({ ok: true, chords: [] });
    await promesa;

    expect(WorkerFalso.ultimo!.mensajes[0]).not.toHaveProperty('conTono');
  });

  it('le llegan las muestras y la frecuencia de muestreo', async () => {
    const rec = grabacion();
    const promesa = analyzeRecording(rec, { minFrames: 3 });
    await arrancado();

    WorkerFalso.ultimo!.contesta({ ok: true, chords: [] });
    await promesa;

    const mandado = WorkerFalso.ultimo!.mensajes[0]!;
    expect(mandado.samples).toHaveLength(rec.samples.length);
    expect(mandado.options).toMatchObject({ sampleRate: 8000, minFrames: 3 });
  });

  it('las muestras se copian, no se ceden', async () => {
    // Ceder el buffer ahorraría copiar 34 MB —unos veinte milisegundos— pero
    // dejaría el array de aquí vacío, y el respaldo analizaría silencio.
    const rec = grabacion();
    const promesa = analyzeRecording(rec);
    await arrancado();

    WorkerFalso.ultimo!.contesta({ ok: true, chords: [] });
    await promesa;

    expect(rec.samples.some((v) => v !== 0)).toBe(true);
  });

  it('lo que conteste es lo que sale', async () => {
    const acorde = { symbol: 'Am', startMs: 0, durationMs: 500 };
    const promesa = analyzeRecording(grabacion());
    await arrancado();

    WorkerFalso.ultimo!.contesta({ ok: true, chords: [acorde] });

    expect(await promesa).toEqual([acorde]);
  });

  it('se cierra pase lo que pase', async () => {
    const promesa = analyzeRecording(grabacion());
    await arrancado();
    WorkerFalso.ultimo!.contesta({ ok: true, chords: [] });
    await promesa;

    expect(WorkerFalso.ultimo!.terminado).toBe(true);
  });

  it('si el analisis de dentro falla, no se rehace aqui: se dice', async () => {
    // El análisis es determinista: rehecho en el hilo fallaría igual, después de
    // congelar la pantalla lo que tarde (adr/0200).
    const promesa = analyzeRecording(grabacion());
    await arrancado();

    WorkerFalso.ultimo!.contesta({ ok: false, chords: [] });

    await expect(promesa).rejects.toEqual(new NoSeLeyo('fallo'));
    expect(WorkerFalso.ultimo!.terminado).toBe(true);
  });

  it('si su script no carga, no ha empezado nada y se calcula aqui', async () => {
    const promesa = analyzeRecording(grabacion());
    await arrancado();

    WorkerFalso.ultimo!.revienta();

    expect(await promesa).toBeInstanceOf(Array);
  });

  it('si no contesta en su plazo, se deja de esperar y se dice', async () => {
    // Sin esto la pantalla se quedaría en «Leyendo los acordes…» para siempre; y
    // empezar de cero aquí era congelar otro tanto un equipo que ya iba lento.
    vi.useFakeTimers();
    const rec = grabacion(2);
    const promesa = analyzeRecording(rec);
    const fallo = expect(promesa).rejects.toEqual(new NoSeLeyo('plazo'));

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(plazoDelWorker(rec) - 1);
    expect(WorkerFalso.ultimo!.terminado).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    await fallo;
    expect(WorkerFalso.ultimo!.terminado).toBe(true);
  });
});

/**
 * **Los pesos del modelo de acordes** (adr/0233) se piden una vez aquí y viajan
 * con las muestras: el worker no sabe de red.
 */
describe('los pesos del modelo', () => {
  it('viajan al worker con las muestras', async () => {
    vi.stubGlobal('Worker', WorkerFalso);
    pesos = new ArrayBuffer(24);
    const promesa = analyzeRecording(grabacion());
    await arrancado();
    WorkerFalso.ultimo!.contesta({ ok: true, chords: [] });
    await promesa;

    expect(WorkerFalso.ultimo!.mensajes[0]!.pesos).toBe(pesos);
  });

  it('si no han llegado, el worker lo sabe: nulo', async () => {
    vi.stubGlobal('Worker', WorkerFalso);
    const promesa = oirLaGrabacionEntera(grabacion());
    await arrancado();
    WorkerFalso.ultimo!.contesta({ ok: true, chords: [] });
    await promesa;

    expect(WorkerFalso.ultimo!.mensajes[0]!.pesos).toBeNull();
  });

  it('sin worker, se usan aquí mismo', async () => {
    pesos = new ArrayBuffer(24);
    const rec = grabacion();

    await analyzeRecording(rec);
    await oirLaGrabacionEntera(rec);

    expect(vi.mocked(acordesDeUnaGrabacion).mock.calls.map((llamada) => llamada[2])).toEqual([
      pesos,
      pesos,
    ]);
  });
});

describe('el plazo del worker', () => {
  it('crece con la grabacion: un segundo de espera por segundo de sonido', () => {
    expect(plazoDelWorker(grabacion(0))).toBe(ESPERA_BASE_MS);
    // Cinco minutos, lo más largo que se sube: cinco minutos y medio de espera.
    expect(plazoDelWorker({ samples: new Float32Array(300 * 100), sampleRate: 100 })).toBe(
      ESPERA_BASE_MS + 300_000,
    );
  });

  it('dice por qué no se leyo', () => {
    expect(new NoSeLeyo('fallo').message).toMatch(/falló/);
    expect(new NoSeLeyo('plazo').name).toBe('NoSeLeyo');
  });
});
