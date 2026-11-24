// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import type { AudioInput, AudioInputError, AudioInputState } from '@audio/audio-input';
import type { ConMonitor } from '@audio/monitor';
import type { PitchEngine } from '@audio/pitch-engine';

import { useMicrofono } from './microfono';
import { SE_APAGO_SOLO, useOirme } from './oirme';
import { useSessionStore } from './session-store';
import {
  cambiarDeMicro,
  confirmarOirme,
  latenciaDeOirmeMs,
  pulsarOirme,
  useListening,
  type ListeningDeps,
} from './use-listening';

/**
 * **«Oírme» llega a la entrada que suena, y se apaga solo con la del propio
 * ordenador** (adr/0189). En su propio fichero porque el módulo guarda el micro
 * abierto.
 */

/** Una entrada que se oye, con el nombre que da su pista. */
class EntradaQueSeOye implements AudioInput, ConMonitor {
  state: AudioInputState = 'idle';
  readonly sampleRate = 48_000;
  readonly frameSize = 2048;
  readonly spectrumSize = 8192;
  error: AudioInputError | null = null;
  readonly pedidos: Array<[boolean, number]> = [];
  latenciaDeIdaYVueltaMs: number | null = 34;
  readonly stream: { getAudioTracks(): unknown[] };
  readonly #oyentes = new Set<(estado: AudioInputState) => void>();

  constructor(readonly nombre: string | undefined) {
    this.stream = {
      getAudioTracks: () => [
        { getSettings: () => ({ deviceId: 'x' }), readyState: 'live', label: nombre },
      ],
    };
  }

  oirse(encendido: boolean, volumen: number): void {
    this.pedidos.push([encendido, volumen]);
  }

  /** Si alguna vez se le ha pedido sonar. */
  get haSonado(): boolean {
    return this.pedidos.some(([encendido]) => encendido);
  }

  async start(): Promise<void> {
    this.#pasar('running');
  }
  async stop(): Promise<void> {
    this.#pasar('idle');
  }
  readTimeDomain(): boolean {
    return true;
  }
  readSpectrum(): boolean {
    return true;
  }
  subscribe(oyente: (estado: AudioInputState) => void): () => void {
    this.#oyentes.add(oyente);
    return () => this.#oyentes.delete(oyente);
  }
  #pasar(estado: AudioInputState): void {
    this.state = estado;
    for (const oyente of this.#oyentes) {
      oyente(estado);
    }
  }
}

const motor: PitchEngine = {
  options: {} as PitchEngine['options'],
  running: false,
  start: async () => {},
  stop: () => {},
  subscribe: () => () => {},
  subscribeLevel: () => () => {},
};

/** Monta la escucha; cada aparato pedido abre una entrada con el nombre de la tabla. */
function montar(nombres: Record<string, string | undefined>) {
  const abiertas: EntradaQueSeOye[] = [];
  const deps: ListeningDeps = {
    createInput: (id) => {
      const entrada = new EntradaQueSeOye(nombres[id ?? 'sistema']);
      abiertas.push(entrada);
      return entrada;
    },
    createEngine: () => motor,
  };
  return { ...renderHook(() => useListening(deps)), abiertas };
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        enumerateDevices: async () => [
          { deviceId: 'portatil', label: 'Micrófono integrado', kind: 'audioinput' },
          { deviceId: 'tarjeta', label: 'Scarlett Solo USB', kind: 'audioinput' },
        ],
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    },
  });
  useMicrofono.setState({
    elegido: null,
    nombreElegido: '',
    cargado: true,
    entradas: [],
    delSistema: null,
    cayo: false,
    pendiente: false,
    anuncio: '',
  });
  useOirme.setState({
    encendido: false,
    volumen: 0.7,
    porConfirmar: false,
    confirmadoPara: null,
    anuncio: '',
  });
  useSessionStore.getState().actions.reset();
  localStorage.clear();
});

describe('oírse al tocar (adr/0189)', () => {
  it('con una tarjeta se enciende a la primera, con su volumen', async () => {
    const { result, abiertas } = montar({ sistema: 'Scarlett Solo USB' });
    await act(() => result.current.start());
    // Abierta, apagado: nace sin sonar.
    expect(abiertas[0]!.pedidos.at(-1)).toEqual([false, 0.7]);
    expect(abiertas[0]!.haSonado).toBe(false);

    act(() => pulsarOirme());
    expect(abiertas[0]!.pedidos.at(-1)).toEqual([true, 0.7]);

    act(() => useOirme.getState().acciones.ponerVolumen(0.3));
    expect(abiertas[0]!.pedidos.at(-1)).toEqual([true, 0.3]);

    act(() => pulsarOirme());
    expect(abiertas[0]!.pedidos.at(-1)).toEqual([false, 0.3]);
  });

  it('con la del propio ordenador pide confirmarlo, y hasta entonces no suena', async () => {
    const { result, abiertas } = montar({ sistema: 'Micrófono integrado' });
    await act(() => result.current.start());

    act(() => pulsarOirme());
    expect(useOirme.getState()).toMatchObject({ porConfirmar: true, encendido: false });
    expect(abiertas[0]!.haSonado).toBe(false);

    act(() => confirmarOirme());
    expect(useOirme.getState()).toMatchObject({
      encendido: true,
      confirmadoPara: 'Micrófono integrado',
    });
    expect(abiertas[0]!.pedidos.at(-1)).toEqual([true, 0.7]);
  });

  it('si se cae a la del propio ordenador, se apaga solo antes de sonar por ella', async () => {
    useMicrofono.setState({ elegido: 'tarjeta', nombreElegido: 'Scarlett Solo USB' });
    const { result, abiertas } = montar({
      tarjeta: 'Scarlett Solo USB',
      portatil: 'Micrófono integrado',
    });
    await act(() => result.current.start());
    act(() => pulsarOirme());
    expect(abiertas[0]!.haSonado).toBe(true);

    await act(() => cambiarDeMicro('portatil'));

    expect(abiertas[1]!.nombre).toBe('Micrófono integrado');
    expect(abiertas[1]!.haSonado).toBe(false);
    expect(useOirme.getState()).toMatchObject({ encendido: false, anuncio: SE_APAGO_SOLO });
  });

  it('encendido con el micro cerrado, suena al abrirlo', async () => {
    act(() => pulsarOirme());
    const { result, abiertas } = montar({ sistema: 'Scarlett Solo USB' });

    await act(() => result.current.start());

    expect(abiertas[0]!.pedidos[0]).toEqual([true, 0.7]);
  });

  it('sin el nombre de la pista, mira el de la entrada elegida', async () => {
    act(() => {
      useMicrofono
        .getState()
        .acciones.ponerEntradas([
          { deviceId: 'portatil', label: 'Built-in Microphone', kind: 'audioinput' },
        ] as MediaDeviceInfo[]);
      useMicrofono.getState().acciones.elegir('portatil');
    });

    act(() => pulsarOirme());

    expect(useOirme.getState().porConfirmar).toBe(true);
  });

  it('la latencia la da la entrada que suena, y cerrado no hay', async () => {
    expect(latenciaDeOirmeMs()).toBeNull();
    const { result } = montar({ sistema: 'Scarlett Solo USB' });
    await act(() => result.current.start());

    expect(latenciaDeOirmeMs()).toBe(34);
  });

  it('al irse el último deja de mirarlo', async () => {
    const { result, abiertas, unmount } = montar({ sistema: 'Scarlett Solo USB' });
    await act(() => result.current.start());
    const antes = abiertas[0]!.pedidos.length;

    unmount();
    act(() => pulsarOirme());

    expect(abiertas[0]!.pedidos).toHaveLength(antes);
  });
});
