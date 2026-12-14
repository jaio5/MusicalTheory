// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AudioInput, AudioInputState } from '@audio/audio-input';
import type { PitchEngine } from '@audio/pitch-engine';
import { MAX_RECORDING_SECONDS, type Recording } from '@audio/recorder';
import { pitchClassFromName, type CapturedChord } from '@core/music';
import { useSessionStore } from '@state/session-store';
import { entradaActiva, useListening, type ListeningDeps } from '@state/use-listening';

import { GrabarlaAhora } from './GrabarlaAhora';
import { NO_SE_LEYO } from './cancion-de-un-audio';
import type { CancionAnalizada } from './Ideas';
import { OIDO_EN_DO } from './oido-de-prueba';

/**
 * Grabarla ahora (adr/0154): el micro único, la grabación de la entrada y la
 * lectura en el equipo, y nada de eso se queda abierto al acabar o al irse.
 */

class EntradaQueGraba implements AudioInput {
  state: AudioInputState = 'idle';
  readonly sampleRate = 48_000;
  readonly frameSize = 2048;
  readonly spectrumSize = 8192;
  error: AudioInput['error'] = null;
  protected alAbrir: AudioInputState = 'running';
  grabando = false;
  /** Lo que devuelve al parar de grabar. */
  grabado: Recording | null = { samples: new Float32Array(8000), sampleRate: 1000 };
  #oyentes = new Set<(state: AudioInputState) => void>();

  async start(): Promise<void> {
    this.#poner(this.alAbrir);
  }
  async stop(): Promise<void> {
    this.#poner('idle');
  }
  readTimeDomain(): boolean {
    return true;
  }
  readSpectrum(): boolean {
    return true;
  }
  subscribe(oyente: (state: AudioInputState) => void): () => void {
    this.#oyentes.add(oyente);
    return () => this.#oyentes.delete(oyente);
  }
  startRecording(): boolean {
    this.grabando = true;
    return true;
  }
  stopRecording = vi.fn(async (): Promise<Recording | null> => {
    this.grabando = false;
    return this.grabado;
  });
  #poner(state: AudioInputState): void {
    this.state = state;
    for (const oyente of this.#oyentes) {
      oyente(state);
    }
  }
}

class MotorFalso implements PitchEngine {
  running = false;
  readonly options = {} as PitchEngine['options'];
  async start(): Promise<void> {}
  stop(): void {}
  subscribe(): () => void {
    return () => {};
  }
  subscribeLevel(): () => void {
    return () => {};
  }
}

function deps(entrada: AudioInput): ListeningDeps {
  return { createInput: () => entrada, createEngine: () => new MotorFalso() };
}

function pintar(
  entrada: AudioInput,
  analizar = vi.fn(async (): Promise<CapturedChord[]> => [...OIDO_EN_DO.acordes]),
) {
  const onLista = vi.fn<(cancion: CancionAnalizada | null) => void>();
  const vista = render(
    <GrabarlaAhora onLista={onLista} escucha={deps(entrada)} analizar={analizar} />,
  );
  return { onLista, analizar, ...vista };
}

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.reset();
  useSessionStore.getState().actions.setTempo(120, 4);
  useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
});

afterEach(async () => {
  vi.useRealTimers();
  const { result, unmount } = renderHook(() => useListening({}));
  await act(() => result.current.stop());
  unmount();
});

describe('con el micro cerrado', () => {
  it('lo abre, graba, lo lee con la tonalidad y lo cierra al parar', async () => {
    const entrada = new EntradaQueGraba();
    const { analizar } = pintar(entrada);
    expect(screen.getByText(/el sonido no sale de él/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    expect(entradaActiva()).toBe(entrada);
    expect(entrada.grabando).toBe(true);
    expect(screen.getByRole('status')).toHaveTextContent('Grabando · 0:00 de 3:00');

    await userEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(analizar).toHaveBeenCalledWith(entrada.grabado, {
      key: { tonic: pitchClassFromName('C'), mode: 'major' },
    });
    expect(entradaActiva()).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Revisa lo que he oído' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Grabarla otra vez' })).toBeInTheDocument();
  });

  it('si el micro no se abre, dice por qué', async () => {
    class Denegada extends EntradaQueGraba {
      override error = { state: 'denied', message: 'Permite el micrófono en el candado.' } as const;
      protected override alAbrir: AudioInputState = 'denied';
    }
    pintar(new Denegada());
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    expect(await screen.findByText('Permite el micrófono en el candado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Grabar' })).toBeInTheDocument();
  });

  it('sin motivo dicho, uno de reserva', async () => {
    class Denegada extends EntradaQueGraba {
      protected override alAbrir: AudioInputState = 'denied';
    }
    pintar(new Denegada());
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    expect(await screen.findByText(/No se ha podido abrir el micrófono/)).toBeInTheDocument();
  });

  it('una entrada que no sabe grabar se cierra y lo dice', async () => {
    const entrada = new EntradaQueGraba();
    entrada.startRecording = () => false;
    pintar(entrada);
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    expect(await screen.findByText(/no sabe grabar el sonido/)).toBeInTheDocument();
    expect(entradaActiva()).toBeNull();
  });
});

describe('con el micro ya abierto por la barra', () => {
  it('graba de ese y lo deja abierto', async () => {
    const entrada = new EntradaQueGraba();
    const barra = renderHook(() => useListening(deps(entrada)));
    await act(() => barra.result.current.start());

    pintar(entrada);
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Parar' }));
    await screen.findByRole('heading', { name: 'Revisa lo que he oído' });

    expect(entradaActiva()).toBe(entrada);
    barra.unmount();
  });

  it('si no sabe grabar, no lo cierra', async () => {
    const entrada = new EntradaQueGraba();
    entrada.startRecording = () => false;
    const barra = renderHook(() => useListening(deps(entrada)));
    await act(() => barra.result.current.start());

    pintar(entrada);
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    expect(await screen.findByText(/no sabe grabar el sonido/)).toBeInTheDocument();
    expect(entradaActiva()).toBe(entrada);
    barra.unmount();
  });
});

describe('lo que no se puede leer', () => {
  it('sin acordes oídos, pide volver a grabar', async () => {
    pintar(
      new EntradaQueGraba(),
      vi.fn(async () => []),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(await screen.findByText(/No he oído ningún acorde/)).toBeInTheDocument();
  });

  it('si el análisis falla, lo dice y deja volver a grabar', async () => {
    pintar(
      new EntradaQueGraba(),
      vi.fn(async () => {
        throw new Error('el worker no contestó a tiempo');
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(await screen.findByText(NO_SE_LEYO)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Grabar' })).toBeEnabled();
  });

  it('sin grabación que devolver, lo mismo', async () => {
    const entrada = new EntradaQueGraba();
    entrada.grabado = null;
    const { analizar } = pintar(entrada);
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(await screen.findByText(/No he oído ningún acorde/)).toBeInTheDocument();
    expect(analizar).not.toHaveBeenCalled();
  });
});

describe('volver a grabar y la revisión', () => {
  it('grabar otra vez retira la canción revisada', async () => {
    const { onLista } = pintar(new EntradaQueGraba());
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Parar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Usar estos acordes' }));
    expect(onLista).toHaveBeenLastCalledWith(expect.objectContaining({ nombre: 'Lo grabado' }));

    await userEvent.click(screen.getByRole('button', { name: 'Grabarla otra vez' }));
    expect(onLista).toHaveBeenLastCalledWith(null);
    expect(
      screen.queryByRole('heading', { name: 'Revisa lo que he oído' }),
    ).not.toBeInTheDocument();
  });
});

describe('irse o pasarse', () => {
  it('irse a mitad para la grabación y cierra el micro que abrió', async () => {
    const entrada = new EntradaQueGraba();
    const { unmount } = pintar(entrada);
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    unmount();

    expect(entrada.stopRecording).toHaveBeenCalled();
    await vi.waitFor(() => expect(entradaActiva()).toBeNull());
  });

  it('irse quieto no toca nada', () => {
    const entrada = new EntradaQueGraba();
    const { unmount } = pintar(entrada);
    unmount();
    expect(entrada.stopRecording).not.toHaveBeenCalled();
  });

  it('irse a mitad con el micro de la barra no lo cierra', async () => {
    const entrada = new EntradaQueGraba();
    const barra = renderHook(() => useListening(deps(entrada)));
    await act(() => barra.result.current.start());
    const { unmount } = pintar(entrada);
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));
    unmount();

    expect(entrada.stopRecording).toHaveBeenCalled();
    expect(entradaActiva()).toBe(entrada);
    barra.unmount();
  });

  it('a los tres minutos se para sola, lo lee y lo dice', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const entrada = new EntradaQueGraba();
    pintar(entrada);
    await userEvent.click(screen.getByRole('button', { name: 'Grabar' }));

    await act(async () => {
      vi.advanceTimersByTime(MAX_RECORDING_SECONDS * 1000 + 600);
    });

    expect(await screen.findByText(/se ha parado sola/)).toBeInTheDocument();
    expect(entrada.stopRecording).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Revisa lo que he oído' })).toBeVisible();
  });
});
