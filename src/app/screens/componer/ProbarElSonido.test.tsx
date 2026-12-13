// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import type { AudioInput, AudioInputState } from '@audio/audio-input';
import type { PitchEngine } from '@audio/pitch-engine';
import { useSessionStore } from '@state/session-store';

import { ProbarElSonido } from './ProbarElSonido';

/**
 * Probar el sonido antes de tocar (adr/0191): un botón que abre el micro y,
 * abierto, el nivel de lo que entra. Lo que se prueba es ese cambio, que es lo
 * único que hace la pieza; el medidor tiene sus propias pruebas.
 */

class EntradaFalsa implements AudioInput {
  state: AudioInputState = 'idle';
  readonly sampleRate = 48_000;
  readonly frameSize = 2048;
  readonly spectrumSize = 8192;
  error: AudioInput['error'] = null;
  readonly #oyentes = new Set<(estado: AudioInputState) => void>();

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

class MotorCallado implements PitchEngine {
  readonly options = {} as PitchEngine['options'];
  running = false;
  async start(): Promise<void> {
    this.running = true;
  }
  stop(): void {
    this.running = false;
  }
  subscribe(): () => void {
    return () => {};
  }
  subscribeLevel(): () => void {
    return () => {};
  }
}

beforeEach(() => {
  useSessionStore.getState().actions.reset();
});

describe('ProbarElSonido', () => {
  it('con el micro cerrado es un botón, y al pulsarlo enseña el nivel', async () => {
    const entrada = new EntradaFalsa();
    const { container } = render(
      <ProbarElSonido
        deps={{ chords: false, createInput: () => entrada, createEngine: () => new MotorCallado() }}
      />,
    );
    expect(container.querySelector('[data-medidor-de-nivel]')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Probar el sonido' }));

    await waitFor(() =>
      expect(container.querySelector('[data-medidor-de-nivel]')).toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: 'Probar el sonido' })).not.toBeInTheDocument();
    // El foco no se pierde al quitarse el botón: pasa al medidor.
    expect(
      screen.getByRole('group', { name: 'El nivel de lo que entra por el micro' }),
    ).toHaveFocus();
  });

  it('con el micro ya abierto, el nivel sin botón', () => {
    useSessionStore.setState({ listening: 'listening' });
    const { container } = render(<ProbarElSonido />);
    expect(container.querySelector('[data-medidor-de-nivel]')).toBeInTheDocument();
    // Abierto desde otro sitio, no se roba el foco.
    expect(document.body).toHaveFocus();
  });
});
