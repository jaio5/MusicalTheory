import { describe, expect, it } from 'vitest';

import { BLOQUE_DEL_TONO, tonoDeUnaGrabacion } from './tono-de-una-grabacion';

const FRECUENCIA = 44_100;

/** Un seno a esa frecuencia, de tantos segundos. */
function seno(hz: number, segundos: number, amplitud = 0.4): Float32Array {
  return Float32Array.from(
    { length: Math.round(FRECUENCIA * segundos) },
    (_, i) => amplitud * Math.sin((2 * Math.PI * hz * i) / FRECUENCIA),
  );
}

/**
 * **Lo mismo que oye el micro, sobre un fichero** (adr/0229): un análisis cada
 * 50 ms, con nota o sin ella y con su nivel.
 */
describe('el tono de una grabacion', () => {
  it('una nota sostenida sale con su altura en cada analisis', () => {
    const fotogramas = tonoDeUnaGrabacion(seno(220, 1), FRECUENCIA);

    // Un segundo menos el primer bloque, a veinte por segundo.
    expect(fotogramas).toHaveLength(20);
    expect(fotogramas.every((f) => f.midi !== null && Math.round(f.midi) === 57)).toBe(true);
    expect(fotogramas[0]!.clarity).toBeGreaterThan(0.9);
    expect(fotogramas[0]!.rms).toBeCloseTo(0.4 / Math.SQRT2, 1);
  });

  it('el instante es el del final del bloque, en milisegundos', () => {
    const [primero, segundo] = tonoDeUnaGrabacion(seno(220, 1), FRECUENCIA);

    expect(primero!.at).toBeCloseTo((BLOQUE_DEL_TONO / FRECUENCIA) * 1000, 5);
    expect(segundo!.at - primero!.at).toBeCloseTo(50, 5);
  });

  it('el silencio sale sin nota y sin claridad', () => {
    const fotogramas = tonoDeUnaGrabacion(new Float32Array(FRECUENCIA), FRECUENCIA);

    expect(fotogramas.every((f) => f.midi === null && f.clarity === 0 && f.rms === 0)).toBe(true);
  });

  it('con menos de un bloque no hay nada que analizar', () => {
    expect(tonoDeUnaGrabacion(new Float32Array(BLOQUE_DEL_TONO - 1), FRECUENCIA)).toEqual([]);
  });
});
