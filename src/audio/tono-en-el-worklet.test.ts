// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AutocorrelationPitchEngine } from './autocorrelation-pitch-engine';
import type { AudioInput, AudioInputState } from './audio-input';
import { DEFAULT_PITCH_ENGINE_OPTIONS, type PitchSample } from './pitch-engine';
import { LARGO_DEL_MENSAJE, MENSAJE, PROCESADOR_DE_TONO } from './procesador-de-tono';
import { SUCESO_NADA, SUCESO_NOTA, SUCESO_SILENCIO } from './seguidor-de-tono';
import {
  escucharElPicoDe,
  montarTonoEnElWorklet,
  tonoEnElWorkletDe,
  type TonoEnElWorklet,
} from './tono-en-el-worklet';

class NodoFalso {
  static ultimo: NodoFalso | null = null;
  readonly enviado: unknown[] = [];
  readonly port = {
    onmessage: null as ((evento: { data: Float64Array }) => void) | null,
    postMessage: (datos: unknown) => this.enviado.push(datos),
  };
  disconnect = vi.fn();
  constructor(
    readonly contexto: unknown,
    readonly nombre: string,
    readonly opciones: AudioWorkletNodeOptions,
  ) {
    NodoFalso.ultimo = this;
  }
}

function nodoDeAudio() {
  return { connect: vi.fn(), disconnect: vi.fn() } as unknown as AudioNode & {
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  };
}

function contexto(addModule = vi.fn(async () => {})) {
  return { sampleRate: 44_100, audioWorklet: { addModule } } as unknown as BaseAudioContext;
}

beforeEach(() => {
  NodoFalso.ultimo = null;
  vi.stubGlobal('AudioWorkletNode', NodoFalso);
  URL.createObjectURL = vi.fn(() => 'blob:tono');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('montar el tono en el worklet', () => {
  it('carga el procesador del blob y lo cuelga de lo filtrado y de lo crudo', async () => {
    const filtrado = nodoDeAudio();
    const crudo = nodoDeAudio();
    const addModule = vi.fn(async () => {});

    const tono = await montarTonoEnElWorklet(contexto(addModule), filtrado, crudo, 2048);

    expect(tono).not.toBeNull();
    expect(addModule).toHaveBeenCalledWith('blob:tono');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:tono');
    const nodo = NodoFalso.ultimo!;
    expect(nodo.nombre).toBe(PROCESADOR_DE_TONO);
    expect(nodo.opciones).toMatchObject({
      numberOfInputs: 2,
      numberOfOutputs: 0,
      channelCount: 1,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
      processorOptions: {
        sampleRate: 44_100,
        frameSize: 2048,
        opciones: DEFAULT_PITCH_ENGINE_OPTIONS,
      },
    });
    expect(filtrado.connect).toHaveBeenCalledWith(nodo, 0, 0);
    expect(crudo.connect).toHaveBeenCalledWith(nodo, 0, 1);
  });

  it('reparte cada mensaje, manda las órdenes y al soltar se desconecta', async () => {
    const filtrado = nodoDeAudio();
    const crudo = nodoDeAudio();
    const tono = (await montarTonoEnElWorklet(contexto(), filtrado, crudo, 2048))!;
    const nodo = NodoFalso.ultimo!;
    const oidos: Float64Array[] = [];
    const baja = tono.escuchar((mensaje) => oidos.push(mensaje));
    const mensaje = new Float64Array(LARGO_DEL_MENSAJE);

    nodo.port.onmessage!({ data: mensaje });
    baja();
    nodo.port.onmessage!({ data: mensaje });
    tono.ordenar({ tipo: 'reiniciar' });
    tono.soltar();

    expect(oidos).toEqual([mensaje]);
    expect(nodo.enviado).toEqual([{ tipo: 'reiniciar' }]);
    expect(nodo.port.onmessage).toBeNull();
    expect(nodo.disconnect).toHaveBeenCalled();
    expect(filtrado.disconnect).toHaveBeenCalledWith(nodo);
    expect(crudo.disconnect).toHaveBeenCalledWith(nodo);
  });

  it('sin AudioWorklet, nulo: el tono se queda en el hilo principal', async () => {
    vi.stubGlobal('AudioWorkletNode', undefined);

    expect(await montarTonoEnElWorklet(contexto(), nodoDeAudio(), nodoDeAudio(), 2048)).toBeNull();
    expect(
      await montarTonoEnElWorklet(
        { sampleRate: 48_000 } as BaseAudioContext,
        nodoDeAudio(),
        nodoDeAudio(),
        2048,
      ),
    ).toBeNull();
  });

  it('si el módulo no carga, nulo, y el blob se suelta igual', async () => {
    const addModule = vi.fn(async () => {
      throw new Error('CSP');
    });

    expect(
      await montarTonoEnElWorklet(contexto(addModule), nodoDeAudio(), nodoDeAudio(), 2048),
    ).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:tono');
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringMatching(/^audio-worklet: /),
      expect.any(Error),
    );
  });

  it('el pico de cada mensaje, para el medidor; sin worklet, nada', async () => {
    const tono = (await montarTonoEnElWorklet(contexto(), nodoDeAudio(), nodoDeAudio(), 2048))!;
    const picos: number[] = [];
    const baja = escucharElPicoDe(tono, (pico) => picos.push(pico));
    const mensaje = new Float64Array(LARGO_DEL_MENSAJE);
    mensaje[MENSAJE.pico] = 0.42;

    NodoFalso.ultimo!.port.onmessage!({ data: mensaje });
    baja();
    NodoFalso.ultimo!.port.onmessage!({ data: mensaje });
    escucharElPicoDe(null, (pico) => picos.push(pico))();

    expect(picos).toEqual([0.42]);
  });

  it('se sabe si una entrada lo tiene', () => {
    const tono = {} as TonoEnElWorklet;

    expect(tonoEnElWorkletDe(null)).toBeNull();
    expect(tonoEnElWorkletDe('entrada')).toBeNull();
    expect(tonoEnElWorkletDe({})).toBeNull();
    expect(tonoEnElWorkletDe({ tonoEnElWorklet: null })).toBeNull();
    expect(tonoEnElWorkletDe({ tonoEnElWorklet: tono })).toBe(tono);
  });
});

/** Una entrada con worklet de mentira: los mensajes los manda el test. */
function entradaConWorklet() {
  const oyentes = new Set<(mensaje: Float64Array) => void>();
  const ordenes: unknown[] = [];
  const tonoEnElWorklet: TonoEnElWorklet = {
    escuchar: (oyente) => {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    ordenar: (orden) => ordenes.push(orden),
    soltar: () => {},
  };
  const entrada = {
    state: 'running' as AudioInputState,
    sampleRate: 48_000,
    frameSize: 2048,
    spectrumSize: 8192,
    error: null,
    readTimeDomain: () => {
      throw new Error('con worklet no se lee nada');
    },
    readSpectrum: () => false,
    start: async () => {},
    stop: async () => {},
    subscribe: () => () => {},
    tonoEnElWorklet,
  } satisfies AudioInput & { tonoEnElWorklet: TonoEnElWorklet };
  const mandar = (suceso: number, frecuencia = NaN) => {
    const mensaje = new Float64Array(LARGO_DEL_MENSAJE);
    mensaje[MENSAJE.suceso] = suceso;
    mensaje[MENSAJE.frecuencia] = frecuencia;
    mensaje[MENSAJE.claridad] = Number.isNaN(frecuencia) ? 0 : 0.95;
    mensaje[MENSAJE.rmsDeLaNota] = Number.isNaN(frecuencia) ? 0 : 0.1;
    mensaje[MENSAJE.nivel] = 0.11;
    for (const oyente of oyentes) {
      oyente(mensaje);
    }
  };
  return { entrada, ordenes, mandar, oyentes };
}

describe('el motor, escuchando al worklet', () => {
  let reloj = 0;

  beforeEach(() => {
    vi.useFakeTimers();
    reloj = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function arrancado() {
    const motor = new AutocorrelationPitchEngine({ now: () => reloj });
    const conWorklet = entradaConWorklet();
    await motor.start(conWorklet.entrada);
    const notas: (PitchSample | null)[] = [];
    const niveles: number[] = [];
    motor.subscribe((nota) => notas.push(nota));
    motor.subscribeLevel((nivel) => niveles.push(nivel));
    return { motor, notas, niveles, ...conWorklet };
  }

  it('no analiza nada: reparte la nota, el nivel y el silencio que manda el worklet', async () => {
    const { motor, notas, niveles, mandar, ordenes } = await arrancado();
    reloj = 50;
    mandar(SUCESO_NOTA, 220);
    reloj = 100;
    mandar(SUCESO_NADA);
    reloj = 700;
    mandar(SUCESO_SILENCIO);

    expect(motor.running).toBe(true);
    expect(motor.enElWorklet).toBe(true);
    expect(ordenes).toEqual([{ tipo: 'opciones', opciones: DEFAULT_PITCH_ENGINE_OPTIONS }]);
    expect(notas).toEqual([{ frequency: 220, clarity: 0.95, rms: 0.1, at: 50 }, null]);
    expect(niveles).toEqual([0.11, 0.11, 0.11]);
  });

  it('si los mensajes dejan de llegar —el contexto dormido—, apaga la nota y reinicia el worklet', async () => {
    // Dormido, el contexto no corre `process()` y no llega nada: el motor de antes
    // lo veía porque la entrada contestaba que no tenía bloque.
    const { notas, mandar, ordenes } = await arrancado();
    reloj = 50;
    mandar(SUCESO_NOTA, 220);

    reloj = 400;
    vi.advanceTimersByTime(400);
    expect(notas).toHaveLength(1);

    reloj = 700;
    vi.advanceTimersByTime(300);
    expect(notas).toEqual([expect.objectContaining({ frequency: 220 }), null]);
    expect(ordenes.at(-1)).toEqual({ tipo: 'reiniciar' });

    // Y no lo repite.
    reloj = 1400;
    vi.advanceTimersByTime(700);
    expect(notas).toHaveLength(2);
  });

  it('mientras llegan mensajes, el vigilante no se mete', async () => {
    const { notas, mandar } = await arrancado();
    reloj = 50;
    mandar(SUCESO_NOTA, 220);
    for (let at = 100; at <= 1000; at += 50) {
      reloj = at;
      mandar(SUCESO_NADA);
      vi.advanceTimersByTime(50);
    }

    expect(notas).toHaveLength(1);
  });

  it('al parar deja de escuchar y apaga la nota', async () => {
    const { motor, notas, oyentes } = await arrancado();
    motor.stop();

    expect(oyentes.size).toBe(0);
    expect(motor.running).toBe(false);
    expect(motor.enElWorklet).toBe(false);
    expect(notas).toEqual([null]);
  });
});
