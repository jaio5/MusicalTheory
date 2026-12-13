import { describe, expect, it } from 'vitest';

import {
  aliasDePlazas,
  aliasParaElegir,
  claveDelAlias,
  leerAliasDeLineas,
  limpiarAlias,
  porAlias,
} from './alias';
import { MAX_ALIAS } from './topes';

describe('un alias', () => {
  it('se limpia: sin invisibles, con los espacios juntos y recortado', () => {
    expect(limpiarAlias('  Lucía   M. ')).toBe('Lucía M.');
    expect(limpiarAlias('An​a\u0007')).toBe('Ana');
    // La tilde compuesta se junta y cuenta como una letra.
    expect(limpiarAlias('Lucı́a'.replace('ı', 'i'))).toBe('Lucía');
  });

  it('vale de uno a veinticuatro caracteres, contados como se ven', () => {
    expect(limpiarAlias('')).toBeNull();
    expect(limpiarAlias('   ')).toBeNull();
    expect(limpiarAlias('a'.repeat(MAX_ALIAS))).toBe('a'.repeat(MAX_ALIAS));
    expect(limpiarAlias('a'.repeat(MAX_ALIAS + 1))).toBeNull();
    expect(limpiarAlias('🎸'.repeat(MAX_ALIAS))).not.toBeNull();
  });

  it('se compara sin mayúsculas, como el índice único de la base', () => {
    expect(claveDelAlias('ANA')).toBe(claveDelAlias('ana'));
  });
});

describe('la caja de un alumno por línea', () => {
  it('lee los que valen, aparta los largos y no repite a nadie', () => {
    const largo = 'x'.repeat(MAX_ALIAS + 1);
    const leidos = leerAliasDeLineas(`Ana\r\n\nbea\n  ${largo}  \nANA\nana\nCarla\nBea`, ['Carla']);
    expect(leidos.validos).toEqual(['Ana', 'bea']);
    expect(leidos.largos).toEqual([largo]);
    expect(leidos.repetidos).toEqual(['ANA', 'Carla', 'Bea']);
  });

  it('sin los que ya están, empieza de cero', () => {
    expect(leerAliasDeLineas('Ana').validos).toEqual(['Ana']);
  });
});

describe('las plazas y la lista para elegir', () => {
  it('genera plazas con dos cifras, y sigue la numeración', () => {
    expect(aliasDePlazas(3)).toEqual(['Alumno 01', 'Alumno 02', 'Alumno 03']);
    expect(aliasDePlazas(2, 12)).toEqual(['Alumno 12', 'Alumno 13']);
    expect(aliasDePlazas(0)).toEqual([]);
  });

  it('ordena en español: la Ñ tras la N, las tildes en su sitio y los números como números', () => {
    const lista = ['Óscar', 'Ñuria', 'nora', 'Alumno 10', 'Alumno 2', 'Olga'].map((alias) => ({
      alias,
    }));
    expect(aliasParaElegir(lista)).toEqual([
      'Alumno 2',
      'Alumno 10',
      'nora',
      'Ñuria',
      'Olga',
      'Óscar',
    ]);
    expect(
      porAlias([
        { alias: 'b', n: 1 },
        { alias: 'A', n: 2 },
      ]),
    ).toEqual([
      { alias: 'A', n: 2 },
      { alias: 'b', n: 1 },
    ]);
  });
});
