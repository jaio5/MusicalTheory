import { vi } from 'vitest';

import type { AudioInput, AudioInputState } from '@audio/audio-input';
import type { PitchEngine } from '@audio/pitch-engine';
import type { Recording } from '@audio/recorder';

import type { ListeningDeps } from './use-listening';

/**
 * Una entrada de mentira que sabe grabar, para los tests de las capas: el micro
 * de verdad pide un navegador, y lo que se prueba es qué se hace con él.
 */
export class EntradaQueGraba implements AudioInput {
  state: AudioInputState = 'idle';
  readonly sampleRate = 48_000;
  readonly frameSize = 2048;
  readonly spectrumSize = 8192;
  error: AudioInput['error'] = null;
  alAbrir: AudioInputState = 'running';
  grabando = false;
  latenciaDeEntradaMs: number | null = 15;
  grabado: Recording | null = { samples: new Float32Array(96_000), sampleRate: 48_000 };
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

/** Una entrada que se abre pero no tiene grabadora. */
export class EntradaSorda extends EntradaQueGraba {
  // @ts-expect-error -- se quita a propósito: no sabe grabar.
  override startRecording = undefined;
}

export class MotorFalso implements PitchEngine {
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

export function deps(entrada: AudioInput): ListeningDeps {
  return { createInput: () => entrada, createEngine: () => new MotorFalso() };
}
