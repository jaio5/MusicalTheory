import { describe, expect, it } from 'vitest';

import {
  MIDI_MAS_GRAVE,
  SEMITONOS_DEL_MODELO,
  VENTANA_DEL_MODELO,
  espectroPorSemitonos,
} from './espectro-por-semitonos';
import { spectrumDb } from './fft';

const SAMPLE_RATE = 44_100;

function tono(hz: number, amplitud = 0.5): Float32Array {
  const x = new Float32Array(VENTANA_DEL_MODELO);
  for (let i = 0; i < x.length; i += 1) {
    x[i] = amplitud * Math.sin((2 * Math.PI * hz * i) / SAMPLE_RATE);
  }
  return x;
}

function elMasAlto(semitonos: Float32Array): number {
  return semitonos.indexOf(Math.max(...semitonos));
}

describe('espectroPorSemitonos', () => {
  it('pone un La de 440 Hz en la casilla del La4', () => {
    const semitonos = espectroPorSemitonos(spectrumDb(tono(440)), SAMPLE_RATE);

    expect(semitonos).toHaveLength(SEMITONOS_DEL_MODELO);
    expect(elMasAlto(semitonos)).toBe(69 - MIDI_MAS_GRAVE);
  });

  it('distingue la octava, que es lo que el croma funde', () => {
    const grave = espectroPorSemitonos(spectrumDb(tono(110)), SAMPLE_RATE);
    const agudo = espectroPorSemitonos(spectrumDb(tono(880)), SAMPLE_RATE);

    expect(elMasAlto(grave)).toBe(45 - MIDI_MAS_GRAVE);
    expect(elMasAlto(agudo)).toBe(81 - MIDI_MAS_GRAVE);
  });

  it('no cuenta lo que suena por debajo del Do2 ni por encima del Si6', () => {
    const subgrave = espectroPorSemitonos(spectrumDb(tono(41.2)), SAMPLE_RATE);
    const silbido = espectroPorSemitonos(spectrumDb(tono(5000)), SAMPLE_RATE);
    const la = espectroPorSemitonos(spectrumDb(tono(440)), SAMPLE_RATE);

    expect(Math.max(...subgrave)).toBeLessThan(Math.max(...la) / 2);
    expect(Math.max(...silbido)).toBeLessThan(Math.max(...la) / 2);
  });

  it('comprime el volumen: diez veces más fuerte no llega a ser el doble', () => {
    const flojo = espectroPorSemitonos(spectrumDb(tono(440, 0.05)), SAMPLE_RATE);
    const fuerte = espectroPorSemitonos(spectrumDb(tono(440, 0.5)), SAMPLE_RATE);
    const casilla = 69 - MIDI_MAS_GRAVE;

    expect(fuerte[casilla]!).toBeGreaterThan(flojo[casilla]!);
    expect(fuerte[casilla]!).toBeLessThan(2 * flojo[casilla]!);
  });

  it('escribe donde se le diga y borra lo que hubiera', () => {
    const destino = new Float32Array(SEMITONOS_DEL_MODELO).fill(99);

    const devuelto = espectroPorSemitonos(spectrumDb(tono(440)), SAMPLE_RATE, destino);

    expect(devuelto).toBe(destino);
    expect(Math.max(...destino)).toBeLessThan(99);
  });
});
