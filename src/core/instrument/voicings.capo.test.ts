import { describe, expect, it } from 'vitest';

import { STANDARD_TUNING } from './guitar';
import {
  alteracionBajoElCapo,
  chordVoicings,
  cifradoDesdeElCapo,
  sobreElCapo,
  voicingToText,
} from './voicings';

/**
 * Las formas con capo: **se cuentan desde el capo**, que es para lo que se pone.
 * Con el capo en el 2, la D se coge con la forma de C y se escribe `x32010`.
 */

const MAYOR = [0, 4, 7];
const MENOR = [0, 3, 7];

function primera(root: number, intervalos: readonly number[], capo: number): string {
  return voicingToText(chordVoicings(root as never, intervalos, { capo })[0]!);
}

describe('chordVoicings con capo', () => {
  it('cuenta los trastes desde el capo: la D con capo en el 2 es la forma de C', () => {
    expect(primera(2, MAYOR, 2)).toBe('x32010');
    expect(primera(2, MAYOR, 0)).toBe('xx0232');
  });

  it('da las formas al aire de la tonalidad que queda debajo', () => {
    // A con capo en el 2 es la G; Bm con capo en el 2, la Am; F#m con el 2, Em.
    expect(primera(9, MAYOR, 2)).toBe('320003');
    expect(primera(11, MENOR, 2)).toBe('x02210');
    expect(primera(6, MENOR, 2)).toBe('022000');
  });

  it('acorta el mástil: con el capo en el 9 no se busca más allá del 12', () => {
    const formas = chordVoicings(7, MAYOR, { capo: 9, limit: 10 });
    expect(formas.length).toBeGreaterThan(0);
    for (const forma of formas) {
      for (const traste of forma.frets) {
        expect(traste ?? 0).toBeLessThanOrEqual(3);
      }
    }
  });

  it('sin capo, o con capo cero, busca como siempre', () => {
    expect(chordVoicings(0, MAYOR, { capo: 0 })).toEqual(chordVoicings(0, MAYOR));
  });
});

describe('sobreElCapo', () => {
  it('sube cada cuerda al aire lo que marca el capo', () => {
    expect(sobreElCapo(STANDARD_TUNING, 3).map((cuerda) => cuerda.midi)).toEqual([
      43, 48, 53, 58, 62, 67,
    ]);
  });

  it('sin capo devuelve la misma afinación', () => {
    expect(sobreElCapo(STANDARD_TUNING, 0)).toBe(STANDARD_TUNING);
  });
});

describe('cifradoDesdeElCapo', () => {
  it('baja la fundamental lo que sube el capo y deja el resto', () => {
    expect(cifradoDesdeElCapo('D', 2)).toBe('C');
    expect(cifradoDesdeElCapo('Bm7', 2)).toBe('Am7');
    expect(cifradoDesdeElCapo('F#m', 2)).toBe('Em');
    expect(cifradoDesdeElCapo('Bb', 1)).toBe('A');
    expect(cifradoDesdeElCapo('Cmaj7', 1)).toBe('Bmaj7');
  });

  it('nombra con la alteración del cifrado si no se le dice otra', () => {
    expect(cifradoDesdeElCapo('Eb', 2)).toBe('Db');
    expect(cifradoDesdeElCapo('E', 1)).toBe('D#');
  });

  it('con la alteración de la tonalidad, nombra como en ella', () => {
    expect(cifradoDesdeElCapo('E', 1, 'flat')).toBe('Eb');
    expect(cifradoDesdeElCapo('Eb', 3, 'sharp')).toBe('C');
  });

  it('deja como está lo que no empieza por una nota', () => {
    expect(cifradoDesdeElCapo('?', 2)).toBe('?');
  });
});

describe('alteracionBajoElCapo', () => {
  it('nombra con la tonalidad que queda debajo del capo', () => {
    // Eb mayor con capo en el 1 es D mayor: sostenidos.
    expect(alteracionBajoElCapo(3, 'major', 1)).toBe('sharp');
    // A mayor con capo en el 4 es F mayor: bemoles.
    expect(alteracionBajoElCapo(9, 'major', 4)).toBe('flat');
  });
});
