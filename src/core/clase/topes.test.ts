import { describe, expect, it } from 'vitest';

import { MAX_ALUMNOS_POR_CLASE, TOPES_DE_ENTRAR } from './topes';
import { aliasDePlazas } from './alias';

describe('los topes', () => {
  it('una clase llena cabe en plazas de dos cifras', () => {
    expect(aliasDePlazas(MAX_ALUMNOS_POR_CLASE).at(-1)).toBe('Alumno 40');
  });

  /**
   * Una clase de veinticinco tras un mismo router tiene que poder entrar en el
   * primer minuto, y el tope de PIN por día tiene que seguir siendo un tope.
   */
  it('la clase entera entra por un router, y el PIN no se adivina', () => {
    expect(TOPES_DE_ENTRAR.entrarPorClaseYMinuto).toBeGreaterThanOrEqual(25 * 3);
    const anyos = 1_000_000 / 2 / TOPES_DE_ENTRAR.pinPorDia / 365;
    expect(anyos).toBeGreaterThan(40);
  });
});
