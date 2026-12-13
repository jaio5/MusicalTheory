import { describe, expect, it } from 'vitest';

import { findUnit } from './curriculum';
import type { KeyMode } from './keys';
import { unidadDelMovimiento, unidadesQueLaExplican } from './la-unidad-que-lo-explica';
import { lessonNotes } from './lessons';
import type { DegreeSymbol } from './progressions';
import { MOVES, type MoveId } from './salidas/movimientos';

const MODOS: readonly KeyMode[] = ['major', 'minor'];

/** Todo lo que dice una lección, en Do mayor o La menor: puntos, preguntas y porqués. */
function loQueDice(unitId: string, mode: KeyMode): string {
  const found = findUnit(unitId);
  if (found === null || found.unit.kind !== 'theory') {
    throw new Error(`${unitId} no es una unidad de teoría`);
  }
  return JSON.stringify(lessonNotes(found.unit.lesson, mode === 'major' ? 0 : 9, mode));
}

/**
 * Cada movimiento, en un sitio donde cae de verdad, con la unidad a la que tiene
 * que llevar y **lo que esa lección tiene que decir** para que el enlace no mienta.
 *
 * La prueba no es el título de la unidad, que podría prometer algo que la lección no
 * da: es su texto, generado en la tonalidad de quien lee.
 */
const CASOS: ReadonlyArray<
  readonly [move: MoveId, mode: KeyMode, degree: DegreeSymbol, unidad: string, dice: RegExp]
> = [
  ['relativo', 'major', 'vi', 'p4-sustituciones', /comparten .+ y el mismo reposo/],
  ['relativo', 'minor', 'III', 'p4-sustituciones', /comparten .+ y el mismo reposo/],
  ['funcion', 'major', 'ii', 'p4-sustituciones', /Es el II por el IV/],
  ['funcion', 'minor', 'iv', 'p4-sustituciones', /Es el II por el IV/],
  ['tritono', 'major', 'bII', 'p4-sustituciones', /sustituto tritonal/],
  ['tritono', 'minor', 'bII', 'p4-sustituciones', /sustituto tritonal/],
  ['prestamo', 'major', 'bVII', 'p3-prestados', /modo paralelo/],
  ['prestamo', 'minor', 'VI', 'p3-prestados', /modo paralelo/],
  ['intercambio', 'major', 'iv', 'p3-prestados', /iv menor/],
  ['intercambio', 'minor', 'V', 'p1-menor-andaluza', /el v menor, .+, pasa a ser .+ mayor/],
  ['interrumpida', 'major', 'vi', 'p6-cadencias', /rota/],
  ['interrumpida', 'minor', 'VI', 'p6-cadencias', /rota/],
  ['dominante', 'major', 'V/ii', 'p4-secundarias', /dominante secundaria/],
  ['dominante', 'minor', 'V/iv', 'p4-secundarias', /dominante secundaria/],
  ['dominante', 'major', 'V', 'p6-cadencias', /perfecta/],
  ['dominante', 'minor', 'V', 'p6-cadencias', /perfecta/],
  ['modal', 'major', 'bVII', 'p1-plagal-rock', /bVII/],
  ['modal', 'minor', 'VII', 'p1-plagal-rock', /bVII/],
  ['predominante', 'major', 'ii', 'p1-funciones', /subdominante sale de casa/],
  ['predominante', 'minor', 'ii°', 'p1-funciones', /subdominante sale de casa/],
  ['ii-v', 'major', 'ii', 'p6-jazz', /ii relacionado/],
  ['ii-v', 'minor', 'ii°', 'p6-jazz', /ii relacionado/],
  ['frigio', 'major', 'bVI', 'p1-menor-andaluza', /cadencia frigia/],
  ['frigio', 'minor', 'VI', 'p1-menor-andaluza', /cadencia frigia/],
];

describe('unidadDelMovimiento', () => {
  it.each(CASOS)('%s en %s (%s) lleva a %s, que lo explica', (move, mode, degree, unidad, dice) => {
    const encontrada = unidadDelMovimiento(mode, move, degree);
    expect(encontrada?.id).toBe(unidad);
    expect(encontrada?.title).toBe(findUnit(unidad)?.unit.title);
    expect(loQueDice(unidad, mode)).toMatch(dice);
  });

  /*
    Lo que garantiza que no hay un enlace sin comprobar: cada movimiento del
    catálogo, en los dos modos, o no lleva a ninguna parte o lleva a una unidad que
    tiene un caso arriba con lo que su lección dice. Un movimiento nuevo con unidad
    y sin caso falla aquí.
  */
  it.each(MOVES.flatMap((move) => MODOS.map((mode) => [move.id, mode] as const)))(
    '%s en %s: o no se enlaza, o su enlace está comprobado',
    (move, mode) => {
      const casos = CASOS.filter(([m, modo]) => m === move && modo === mode);
      if (casos.length === 0) {
        expect(unidadDelMovimiento(mode, move, mode === 'major' ? 'I' : 'i')).toBeNull();
        return;
      }
      for (const [, , degree, unidad] of casos) {
        expect(unidadDelMovimiento(mode, move, degree)?.id).toBe(unidad);
      }
    },
  );

  it('el cambio rápido del blues y el giro del vamp no tienen unidad que los cuente', () => {
    for (const mode of MODOS) {
      expect(unidadDelMovimiento(mode, 'cambio-rapido', mode === 'major' ? 'IV' : 'iv')).toBeNull();
      expect(unidadDelMovimiento(mode, 'vaiven', mode === 'major' ? 'bVII' : 'VII')).toBeNull();
    }
  });

  it('todas llevan a unidades de teoría que existen en el temario', () => {
    for (const [, , , unidad] of CASOS) {
      expect(findUnit(unidad)?.unit.kind).toBe('theory');
    }
  });
});

describe('unidadesQueLaExplican', () => {
  it('sin movimientos no hay nada que explicar', () => {
    expect(
      unidadesQueLaExplican('major', [
        { degree: 'I', move: null },
        { degree: 'V', move: null },
      ]),
    ).toEqual([]);
  });

  it('una unidad por tema, en el orden en el que aparecen, sin repetir', () => {
    const unidades = unidadesQueLaExplican('major', [
      { degree: 'I', move: null },
      { degree: 'iv', move: 'prestamo' },
      { degree: 'bII', move: 'tritono' },
      { degree: 'bVII', move: 'prestamo' },
      { degree: 'vi', move: 'relativo' },
    ]);
    expect(unidades.map((unidad) => unidad.id)).toEqual(['p3-prestados', 'p4-sustituciones']);
  });

  it('el mismo movimiento lleva a dos unidades si cae en sitios distintos', () => {
    const unidades = unidadesQueLaExplican('major', [
      { degree: 'V/ii', move: 'dominante' },
      { degree: 'ii', move: null },
      { degree: 'V', move: 'dominante' },
      { degree: 'I', move: null },
    ]);
    expect(unidades.map((unidad) => unidad.id)).toEqual(['p4-secundarias', 'p6-cadencias']);
  });

  it('lo que no tiene unidad se calla sin tapar a lo que sí la tiene', () => {
    const unidades = unidadesQueLaExplican('major', [
      { degree: 'IV', move: 'cambio-rapido' },
      { degree: 'vi', move: 'interrumpida' },
    ]);
    expect(unidades).toEqual([{ id: 'p6-cadencias', title: findUnit('p6-cadencias')?.unit.title }]);
  });
});
