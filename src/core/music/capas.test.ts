import { describe, expect, it } from 'vitest';

import { GOLPES } from './banda';
import {
  capaDesdeElCompasUno,
  mezclaDeLasCapas,
  acotarElAjuste,
  aPcm16,
  dePcm16,
  AJUSTE_MAX_MS,
  compasDeEntradaMs,
  conCompasDeEntrada,
  desfaseDeLaCapa,
  entradaDeLaCapa,
} from './capas';
import type { ScheduledStep } from './playback';

/**
 * Las cuentas de las capas.
 *
 * Lo que se fija es la colocación: una nota tocada **al oír** el compás uno
 * tiene que volver a sonar en el compás uno, con las dos latencias descontadas.
 */

describe('donde cae el compas uno en la grabacion', () => {
  it('es lo que pasa desde que se graba hasta que se oye, mas lo que tarda el micro', () => {
    // Se graba desde el 1000; el reproductor arranca en el 1040, con dos
    // segundos de entrada, 20 ms de altavoz y 15 de micro.
    expect(
      desfaseDeLaCapa({
        grabadaDesde: 1000,
        empezoEn: 1040,
        entradaMs: 2000,
        salidaMs: 20,
        microMs: 15,
      }),
    ).toBe(2075);
  });

  it('nunca es negativo', () => {
    expect(
      desfaseDeLaCapa({
        grabadaDesde: 5000,
        empezoEn: 1000,
        entradaMs: 0,
        salidaMs: 0,
        microMs: 0,
      }),
    ).toBe(0);
  });
});

describe('cuando entra la capa al escuchar', () => {
  it('sin entrada, se salta lo grabado antes del compas uno', () => {
    expect(entradaDeLaCapa(2075, 0, 0)).toBe(-2075);
  });

  it('con otro compas de entrada delante, se corre con la cancion', () => {
    expect(entradaDeLaCapa(2075, 0, 2000)).toBe(-75);
  });

  it('el ajuste a mano la atrasa o la adelanta', () => {
    expect(entradaDeLaCapa(2075, 30, 0)).toBe(-2045);
    expect(entradaDeLaCapa(2075, -30, 0)).toBe(-2105);
  });
});

describe('el ajuste a mano', () => {
  it('no pasa de su tope a ningun lado, y va en milisegundos enteros', () => {
    expect(acotarElAjuste(1000)).toBe(AJUSTE_MAX_MS);
    expect(acotarElAjuste(-1000)).toBe(-AJUSTE_MAX_MS);
    expect(acotarElAjuste(12.4)).toBe(12);
  });

  it('lo que no es un numero es cero', () => {
    expect(acotarElAjuste(Number.NaN)).toBe(0);
  });
});

describe('el compas de entrada', () => {
  const pasos: ScheduledStep[] = [
    { index: 0, startMs: 0, durationMs: 2000, midis: [60, 64, 67] },
    { index: 1, startMs: 2000, durationMs: 2000, midis: [65, 69, 72] },
  ];

  it('pone un clic por pulso delante, el primero mas fuerte', () => {
    const con = conCompasDeEntrada(pasos, 4, 500);
    const clics = con.filter((paso) => paso.claqueta === true);

    expect(clics.map((clic) => clic.startMs)).toEqual([0, 500, 1000, 1500]);
    expect(clics.map((clic) => clic.fuerza)).toEqual([1, 0.6, 0.6, 0.6]);
    expect(clics.every((clic) => clic.index === -1 && clic.midis[0] === GOLPES.aro)).toBe(true);
  });

  it('corre la cancion ese compas, sin tocar sus indices', () => {
    const con = conCompasDeEntrada(pasos, 4, 500).filter((paso) => paso.claqueta !== true);

    expect(con.map((paso) => [paso.index, paso.startMs])).toEqual([
      [0, 2000],
      [1, 4000],
    ]);
  });

  it('dura sus pulsos, y al menos uno', () => {
    expect(compasDeEntradaMs(3, 500)).toBe(1500);
    expect(compasDeEntradaMs(0, 500)).toBe(500);
    expect(conCompasDeEntrada([], 0, 500)).toHaveLength(1);
  });
});

describe('las muestras, en 16 bits para guardarlas', () => {
  it('van y vuelven sin que se oiga la diferencia', () => {
    const muestras = new Float32Array([0, 0.5, -0.5, 1, -1, 0.123]);

    const vuelta = dePcm16(aPcm16(muestras));

    for (let i = 0; i < muestras.length; i += 1) {
      expect(vuelta[i]).toBeCloseTo(muestras[i]!, 4);
    }
  });

  it('lo que pasa de uno se recorta', () => {
    expect(Array.from(aPcm16(new Float32Array([2, -3])))).toEqual([32767, -32767]);
  });
});

describe('la capa desde el compas uno, para llevarsela', () => {
  // A mil muestras por segundo, una muestra es un milisegundo.
  const grabada = Float32Array.from([1, 2, 3, 4, 5, 6]);

  it('quita lo grabado antes de que empiece la cancion', () => {
    expect([...capaDesdeElCompasUno(grabada, 1000, 2, 0)]).toEqual([3, 4, 5, 6]);
  });

  it('atrasada a mano, empieza mas tarde: se salta menos', () => {
    expect([...capaDesdeElCompasUno(grabada, 1000, 2, 1)]).toEqual([2, 3, 4, 5, 6]);
  });

  it('si queda por detras del compas uno, se rellena con silencio', () => {
    expect([...capaDesdeElCompasUno(grabada, 1000, 1, 3)]).toEqual([0, 0, 1, 2, 3, 4, 5, 6]);
  });

  it('una que acaba antes del compas uno se queda vacia', () => {
    expect(capaDesdeElCompasUno(grabada, 1000, 50, 0)).toHaveLength(0);
  });
});

describe('la mezcla de las capas (adr/0298)', () => {
  const capa = (samples: number[], extra = {}) => ({
    samples: new Float32Array(samples),
    sampleRate: 1000,
    desfaseMs: 0,
    ajusteMs: 0,
    nivel: 1,
    ...extra,
  });
  const redondas = (muestras: Float32Array) => [...muestras].map((m) => Math.round(m * 100) / 100);

  it('sin ninguna que suene no hay mezcla', () => {
    expect(mezclaDeLasCapas([])).toBeNull();
    expect(mezclaDeLasCapas([capa([0.5], { nivel: 0 })])).toBeNull();
  });

  it('suma cada una en su sitio y a su volumen, y dura lo que la más larga', () => {
    const mezcla = mezclaDeLasCapas([
      capa([0.2, 0.2, 0.2]),
      // Entra dos milisegundos después del compás uno, a la mitad.
      capa([0.4, 0.4], { ajusteMs: 2, nivel: 0.5 }),
      capa([0.9, 0.9, 0.9, 0.9, 0.9], { nivel: 0 }),
    ])!;
    expect(mezcla.sampleRate).toBe(1000);
    expect(redondas(mezcla.muestras)).toEqual([0.2, 0.2, 0.4, 0.2]);
  });

  it('si la suma se pasa del tope baja entera, sin recortar los picos', () => {
    const mezcla = mezclaDeLasCapas([capa([0.8, 0.4]), capa([0.8, 0.4])])!;
    expect(redondas(mezcla.muestras)).toEqual([1, 0.5]);
  });

  it('una grabada a otra frecuencia se lleva a la de la primera', () => {
    const mezcla = mezclaDeLasCapas([capa([0, 0, 0, 0]), capa([0.2, 0.6], { sampleRate: 500 })])!;
    expect(mezcla.sampleRate).toBe(1000);
    // Dos muestras a 500 son cuatro a 1000, con las de en medio entre sus vecinas.
    expect(redondas(mezcla.muestras)).toEqual([0.2, 0.4, 0.6, 0.6]);
  });
});
