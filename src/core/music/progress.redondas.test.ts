import { describe, expect, it } from 'vitest';

import { UNIT_ORDER } from './curriculum';
import {
  completeUnit,
  redondearUnidad,
  EMPTY_PROGRESS,
  estaRedonda,
  mergeProgress,
  parseProgress,
} from './progress';

/**
 * Las unidades redondas: hechas y con su reto ganado (adr/0258). Una marca que no
 * da XP ni abre nada, y que solo se cree de una unidad hecha.
 */

const HOY = '2026-12-22';
const PRIMERA = UNIT_ORDER[0]!;
const SEGUNDA = UNIT_ORDER[1]!;
const HECHA = completeUnit(EMPTY_PROGRESS, PRIMERA, HOY);

describe('redondear una unidad', () => {
  it('redondea la que está hecha, sin tocar el XP ni la racha', () => {
    const redonda = redondearUnidad(HECHA, PRIMERA);
    expect(estaRedonda(redonda, PRIMERA)).toBe(true);
    expect(redonda).toEqual({ ...HECHA, redondas: [PRIMERA] });
  });

  it('sin hacer o ya redonda devuelve el mismo avance', () => {
    expect(redondearUnidad(EMPTY_PROGRESS, PRIMERA)).toBe(EMPTY_PROGRESS);
    expect(estaRedonda(EMPTY_PROGRESS, PRIMERA)).toBe(false);
    const redonda = redondearUnidad(HECHA, PRIMERA);
    expect(redondearUnidad(redonda, PRIMERA)).toBe(redonda);
  });

  it('al juntar dos aparatos se quedan las de los dos', () => {
    const una = redondearUnidad(HECHA, PRIMERA);
    const otra = redondearUnidad(completeUnit(HECHA, SEGUNDA, HOY), SEGUNDA);
    expect(mergeProgress(una, otra).redondas).toEqual([PRIMERA, SEGUNDA]);
    expect(mergeProgress(una, una).redondas).toEqual([PRIMERA]);
  });

  it('de lo guardado solo se creen las hechas, una vez cada una', () => {
    const guardado = { ...HECHA, redondas: [PRIMERA, PRIMERA, SEGUNDA, 'no-existe', 7] };
    expect(parseProgress(guardado).redondas).toEqual([PRIMERA]);
    // Lo guardado antes de que hubiera reto no trae el campo.
    const deAntes = Object.fromEntries(
      Object.entries(HECHA).filter(([campo]) => campo !== 'redondas'),
    );
    expect(parseProgress(deAntes).redondas).toEqual([]);
  });
});
