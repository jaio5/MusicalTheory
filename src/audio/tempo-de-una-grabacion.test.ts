import { describe, expect, it } from 'vitest';

import { curvaDeAtaques, tempoDeLaCurva, tempoDeUnaGrabacion } from './tempo-de-una-grabacion';

const FRECUENCIA = 22_050;

/** Golpes a ese tempo: una nota que decae en cada pulso, con el uno de cada compás más fuerte. */
function golpes(bpm: number, segundos: number): Float32Array {
  const muestras = new Float32Array(Math.round(FRECUENCIA * segundos));
  const pulso = (60 / bpm) * FRECUENCIA;
  for (let i = 0; i < muestras.length; i += 1) {
    const dentro = i % pulso;
    const cual = Math.floor(i / pulso);
    const fuerza = cual % 4 === 0 ? 0.6 : 0.35;
    const hz = cual % 2 === 0 ? 196 : 247;
    muestras[i] =
      fuerza *
      Math.exp(-dentro / (0.08 * FRECUENCIA)) *
      Math.sin((2 * Math.PI * hz * i) / FRECUENCIA);
  }
  return muestras;
}

/**
 * **El tempo sale del audio** (adr/0230): dónde hay ataques y cada cuánto se
 * repiten. Con guitarras de verdad acierta siete de cada diez; aquí, con golpes
 * limpios, tiene que clavarlo.
 */
describe('el tempo de una grabacion', () => {
  it.each([90, 120, 140])('unos golpes a %i salen a %i', (bpm) => {
    const leido = tempoDeUnaGrabacion(golpes(bpm, 12), FRECUENCIA);

    expect(Math.abs(leido! - bpm)).toBeLessThanOrEqual(2);
  });

  it('la curva de ataques sube en cada golpe y se mide cien veces por segundo', () => {
    const curva = curvaDeAtaques(golpes(120, 4), FRECUENCIA);

    // Cuatro segundos menos la primera ventana.
    expect(curva.length).toBeGreaterThan(390);
    expect(curva.length).toBeLessThanOrEqual(400);
    // A 120 hay un golpe cada 50 medidas: justo en él sube más que a mitad de camino.
    expect(Math.max(...curva.slice(95, 105))).toBeGreaterThan(
      Math.max(...curva.slice(120, 130)) * 2,
    );
  });

  it('menos de tres segundos no dan para decir un tempo', () => {
    expect(tempoDeUnaGrabacion(golpes(120, 2), FRECUENCIA)).toBeNull();
  });

  it('con menos de una ventana no hay curva', () => {
    expect(curvaDeAtaques(new Float32Array(500), FRECUENCIA)).toHaveLength(0);
  });

  it('el silencio no tiene tempo', () => {
    expect(tempoDeUnaGrabacion(new Float32Array(FRECUENCIA * 5), FRECUENCIA)).toBeNull();
  });

  it('una curva sin nada que se repita da un tempo igualmente, entre los limites', () => {
    // Un solo golpe: no hay periodo, y lo que sale es la preferencia. No revienta.
    const curva = new Float32Array(600);
    curva[10] = 5;

    const leido = tempoDeLaCurva(curva);

    expect(leido).toBeGreaterThanOrEqual(50);
    expect(leido).toBeLessThanOrEqual(220);
  });

  it('una curva corta mira solo los retardos que le caben', () => {
    // Tres segundos y medio: seis pulsos del tempo más lento no caben.
    const curva = new Float32Array(350);
    for (let i = 0; i < curva.length; i += 50) {
      curva[i] = 4;
    }

    expect(tempoDeLaCurva(curva)).toBe(120);
  });
});
