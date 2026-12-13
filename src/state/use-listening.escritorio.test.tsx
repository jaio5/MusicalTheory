// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AudioInput, AudioInputState } from '@audio/audio-input';
import type { PitchEngine } from '@audio/pitch-engine';

import { useMicrofono } from './microfono';
import { entradaActiva, ponerAlDiaLasEntradas, useListening } from './use-listening';

/**
 * **Dentro de la ventana de escritorio se abre la entrada del programa** y se
 * lista lo que él conoce (adr/0157). La elección se hace en un solo sitio,
 * `use-listening.ts`, y estas pruebas lo fijan sin Tauri: la marca y la entrada
 * nativa se sustituyen.
 */

const abiertas: Array<{ id: string | undefined }> = [];

vi.mock('@audio/escritorio', () => ({ enEscritorio: () => true }));

vi.mock('@audio/native-audio-input', () => ({
  NativeAudioInput: class implements Partial<AudioInput> {
    state: AudioInputState = 'idle';
    readonly id: string | undefined;
    constructor({ deviceId }: { deviceId?: string }) {
      this.id = deviceId;
      abiertas.push(this);
    }
    async start() {
      this.state = 'running';
    }
    async stop() {
      this.state = 'idle';
    }
    subscribe() {
      return () => {};
    }
  },
  entradasNativas: async () => [
    { deviceId: 'default', label: 'Fifine', kind: 'audioinput', groupId: '' },
    { deviceId: 'wasapi:{1}', label: 'Fifine', kind: 'audioinput', groupId: '' },
    { deviceId: 'wasapi:{2}', label: 'Scarlett', kind: 'audioinput', groupId: '' },
  ],
}));

vi.mock('@audio/web-audio-input', () => ({
  WebAudioInput: class {
    constructor() {
      throw new Error('en el escritorio no se abre la del navegador');
    }
  },
}));

const motor: PitchEngine = {
  options: {} as PitchEngine['options'],
  running: false,
  start: async () => {},
  stop: () => {},
  subscribe: () => () => {},
  subscribeLevel: () => () => {},
};

afterEach(() => {
  abiertas.length = 0;
});

describe('en la ventana de escritorio', () => {
  it('se abre la entrada del programa, con el aparato pedido', async () => {
    const { result, unmount } = renderHook(() => useListening({ createEngine: () => motor }));

    await act(() => result.current.start());

    expect(abiertas).toEqual([expect.objectContaining({ id: undefined })]);
    expect(entradaActiva()).toBe(abiertas[0]);
    await act(() => result.current.stop());

    await act(() => result.current.start('wasapi:{2}'));
    expect(abiertas.at(-1)).toEqual(expect.objectContaining({ id: 'wasapi:{2}' }));
    unmount();
  });

  it('el mando lista las entradas del programa, con la del sistema por su nombre', async () => {
    await ponerAlDiaLasEntradas();

    const { entradas, delSistema } = useMicrofono.getState();
    expect(entradas.map((entrada) => entrada.nombre)).toEqual(['Fifine', 'Scarlett']);
    expect(delSistema).toBe('Fifine');
  });
});
