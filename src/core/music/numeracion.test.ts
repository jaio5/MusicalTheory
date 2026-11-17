import { describe, expect, it } from 'vitest';

import { enNotacion } from './notacion';
import { describePitch } from './notes';
import {
  conOctava,
  esNumeracion,
  NUMERACION_DE_PARTIDA,
  NUMERACIONES,
  octavaEn,
  octavaMarcada,
  octavasEn,
} from './numeracion';

describe('la octava, como se escribe', () => {
  it('el La del diapasón es La3 en la de conservatorio y La4 en la científica', () => {
    const la = describePitch(440);
    expect(conOctava('La', la.octave, 'conservatorio')).toBe('La3');
    expect(conOctava('La', la.octave, 'cientifica')).toBe('La4');
  });

  it('el Do central es Do3 o Do4, y la sexta al aire, E1 o E2', () => {
    expect(conOctava('Do', 4, 'conservatorio')).toBe('Do3');
    expect(conOctava('Do', 4, 'cientifica')).toBe('Do4');
    expect(conOctava('E', describePitch(82.41).octave, 'conservatorio')).toBe('E1');
    expect(conOctava('E', describePitch(82.41).octave, 'cientifica')).toBe('E2');
  });

  it('por debajo de la octava cero también cuenta', () => {
    expect(octavaEn(0, 'conservatorio')).toBe(-1);
    expect(octavaEn(-1, 'conservatorio')).toBe(-2);
    expect(octavaEn(-1, 'cientifica')).toBe(-1);
  });

  it('las dos numeraciones, con su nombre y para quién, y la de partida es la de conservatorio', () => {
    expect(NUMERACIONES.map((una) => una.id)).toEqual(['conservatorio', 'cientifica']);
    expect(NUMERACIONES.every((una) => una.paraQuien.endsWith('.'))).toBe(true);
    expect(NUMERACION_DE_PARTIDA).toBe('conservatorio');
    expect(esNumeracion('cientifica')).toBe(true);
    expect(esNumeracion('americana')).toBe(false);
    expect(esNumeracion(null)).toBe(false);
  });
});

describe('las octavas dentro de un texto del dominio', () => {
  it('el dominio las marca con la científica en subíndice', () => {
    expect(octavaMarcada('C', 4)).toBe('C₄');
    expect(octavaMarcada('F#', 10)).toBe('F#₁₀');
    expect(octavaMarcada('B', -1)).toBe('B₋₁');
  });

  it('y se escriben en la numeración pedida', () => {
    const texto = `El Do central (${octavaMarcada('C', 4)}) y el de abajo (${octavaMarcada('C', 3)}).`;
    expect(octavasEn(texto, 'conservatorio')).toBe('El Do central (C3) y el de abajo (C2).');
    expect(octavasEn(texto, 'cientifica')).toBe('El Do central (C4) y el de abajo (C3).');
    expect(octavasEn(octavaMarcada('B', -1), 'conservatorio')).toBe('B-2');
    expect(octavasEn(octavaMarcada('F#', 10), 'cientifica')).toBe('F#10');
  });

  /** Lo que no está marcado no se toca: un C5 es un acorde de quinta, no una nota. */
  it('no toca los cifrados con número', () => {
    expect(octavasEn('C5, D6, G7 y Asus4', 'conservatorio')).toBe('C5, D6, G7 y Asus4');
  });

  it('se puede pasar después a Do-Re-Mi', () => {
    const texto = `La sexta cuerda al aire suena ${octavaMarcada('E', 2)}.`;
    expect(enNotacion(octavasEn(texto, 'conservatorio'), 'latina')).toBe(
      'La sexta cuerda al aire suena Mi1.',
    );
  });
});
