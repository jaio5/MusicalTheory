import { describe, expect, it } from 'vitest';

import { findUnit, UNIT_ORDER } from './curriculum';
import {
  comoVaLaRacha,
  completarLeccion,
  completeUnit,
  DAILY_GOAL_XP,
  EMPTY_PROGRESS,
  elegirMetaDiaria,
  goalCompletion,
  isGoalMet,
  isUnitDone,
  LECCIONES_POR_UNIDAD,
  leccionesHechas,
  mergeProgress,
  METAS_DIARIAS,
  parseProgress,
  practiceReview,
  type Progress,
  xpDeLaLeccion,
} from './progress';

/**
 * Lo que el avance aprendió con la lección de tres partes (adr/0161) y la meta a
 * elegir (adr/0162): apuntar lecciones sin romper lo guardado antes, y una meta y
 * una racha que no castigan.
 */

const HOY = '2026-10-30';
const AYER = '2026-10-29';
const PRIMERA = UNIT_ORDER[0]!;
const SEGUNDA = UNIT_ORDER[1]!;

/** Las tres lecciones de una unidad, una detrás de otra. */
function lasTres(progress: Progress, unitId: string, day = HOY): Progress {
  let ahora = progress;
  for (let leccion = 0; leccion < LECCIONES_POR_UNIDAD; leccion += 1) {
    ahora = completarLeccion(ahora, unitId, leccion, day);
  }
  return ahora;
}

describe('las lecciones de una unidad', () => {
  it('se hacen en orden: la primera, luego la segunda', () => {
    const una = completarLeccion(EMPTY_PROGRESS, PRIMERA, 0, HOY);
    expect(leccionesHechas(una, PRIMERA)).toBe(1);
    expect(isUnitDone(una, PRIMERA)).toBe(false);
    // Saltarse una o repetirla no hace nada.
    expect(completarLeccion(EMPTY_PROGRESS, PRIMERA, 1, HOY)).toBe(EMPTY_PROGRESS);
    expect(completarLeccion(una, PRIMERA, 0, HOY)).toBe(una);
    expect(completarLeccion(EMPTY_PROGRESS, 'no-existe', 0, HOY)).toBe(EMPTY_PROGRESS);
  });

  it('la tercera cierra la unidad, con su XP entero y sin dejar rastro a medias', () => {
    const hecha = lasTres(EMPTY_PROGRESS, PRIMERA);
    const unidad = findUnit(PRIMERA)!.unit;
    expect(isUnitDone(hecha, PRIMERA)).toBe(true);
    expect(hecha.xp).toBe(unidad.xp);
    expect(hecha.xpToday).toBe(unidad.xp);
    expect(hecha.lecciones).toEqual({});
    expect(leccionesHechas(hecha, PRIMERA)).toBe(LECCIONES_POR_UNIDAD);
    expect(hecha.badges).toContain('primer-paso');
    // Una unidad hecha no admite más lecciones.
    expect(completarLeccion(hecha, PRIMERA, 2, HOY)).toBe(hecha);
  });

  it('cada lección cuenta como practicar: racha y meta, pero no el XP del temario', () => {
    const ayer = { ...EMPTY_PROGRESS, lastDay: AYER, streak: 3, bestStreak: 3 };
    const una = completarLeccion(ayer, PRIMERA, 0, HOY);
    expect(una.streak).toBe(4);
    expect(una.lastDay).toBe(HOY);
    expect(una.xp).toBe(0);
    expect(una.xpToday).toBe(xpDeLaLeccion(findUnit(PRIMERA)!.unit, 0));
  });

  it('las tres suman lo que vale la unidad, y lo que sobra va a la última', () => {
    for (const id of UNIT_ORDER) {
      const unidad = findUnit(id)!.unit;
      const partes = [0, 1, 2].map((leccion) => xpDeLaLeccion(unidad, leccion));
      expect(
        partes.reduce((a, b) => a + b, 0),
        id,
      ).toBe(unidad.xp);
      expect(partes[2]!, id).toBeGreaterThanOrEqual(partes[0]!);
    }
  });

  it('hacer la unidad de golpe también suelta lo que tenía a medias', () => {
    const media = completarLeccion(EMPTY_PROGRESS, PRIMERA, 0, HOY);
    expect(completeUnit(media, PRIMERA, HOY).lecciones).toEqual({});
    // Y cerrar otra no toca las lecciones de esta.
    const otra = completeUnit(media, SEGUNDA, HOY);
    expect(otra.lecciones).toBe(media.lecciones);
  });
});

describe('la meta del día se elige', () => {
  it('son tres, Suave, Normal e Intensa, y la de partida es la Normal', () => {
    expect(METAS_DIARIAS.map((meta) => meta.xp)).toEqual([20, 40, 60]);
    expect(EMPTY_PROGRESS.metaDiaria).toBe(DAILY_GOAL_XP);
  });

  it('elegir guarda la meta y cuándo; lo que no es una de las tres no cambia nada', () => {
    const suave = elegirMetaDiaria(EMPTY_PROGRESS, 20, `${HOY}T10:00:00.000Z`);
    expect(suave.metaDiaria).toBe(20);
    expect(suave.metaDiariaAt).toBe(`${HOY}T10:00:00.000Z`);
    expect(elegirMetaDiaria(suave, 20, `${HOY}T11:00:00.000Z`)).toBe(suave);
    expect(elegirMetaDiaria(suave, 35, `${HOY}T11:00:00.000Z`)).toBe(suave);
  });

  it('la barra y la medalla miden la meta elegida', () => {
    const suave = elegirMetaDiaria(EMPTY_PROGRESS, 20, `${HOY}T10:00:00.000Z`);
    const repasado = practiceReview(practiceReview(suave, HOY), HOY);
    expect(goalCompletion(repasado, HOY)).toBe(1);
    expect(isGoalMet(repasado, HOY)).toBe(true);
    expect(repasado.badges).toContain('meta-diaria');
    // Con la Intensa, lo mismo se queda en un tercio.
    const intensa = elegirMetaDiaria(EMPTY_PROGRESS, 60, `${HOY}T10:00:00.000Z`);
    const poco = practiceReview(practiceReview(intensa, HOY), HOY);
    expect(goalCompletion(poco, HOY)).toBeCloseTo(1 / 3);
    expect(poco.badges).not.toContain('meta-diaria');
    // Y una lección suelta también llega a la medalla.
    const empezada: Progress = { ...suave, done: ['e1-notas', 'e2-escala-mayor'] };
    const conLecciones = [0, 1].reduce<Progress>(
      (p, leccion) => completarLeccion(p, 'e1-escala', leccion, HOY),
      empezada,
    );
    expect(conLecciones.badges).toContain('meta-diaria');
  });
});

describe('la racha no castiga', () => {
  it('sin haber practicado nunca, ni racha ni vuelta', () => {
    expect(comoVaLaRacha(EMPTY_PROGRESS, HOY)).toEqual({ dias: 0, record: 0, hasVuelto: false });
  });

  it('con la racha viva, no es una vuelta', () => {
    const viva = { ...EMPTY_PROGRESS, lastDay: AYER, streak: 4, bestStreak: 6 };
    expect(comoVaLaRacha(viva, HOY)).toEqual({ dias: 4, record: 6, hasVuelto: false });
    expect(comoVaLaRacha({ ...viva, lastDay: HOY }, HOY).hasVuelto).toBe(false);
  });

  it('tras un hueco, «has vuelto», y el récord sigue', () => {
    const rota = { ...EMPTY_PROGRESS, lastDay: '2026-10-20', streak: 4, bestStreak: 6 };
    expect(comoVaLaRacha(rota, HOY)).toEqual({ dias: 0, record: 6, hasVuelto: true });
  });
});

describe('juntar dos aparatos', () => {
  it('se queda con la lección más avanzada de cada unidad, y lo hecho en uno manda', () => {
    const a = { ...EMPTY_PROGRESS, lecciones: { [PRIMERA]: 1, [SEGUNDA]: 2 } };
    const b = { ...EMPTY_PROGRESS, lecciones: { [PRIMERA]: 2 }, done: [SEGUNDA] };
    expect(mergeProgress(a, b).lecciones).toEqual({ [PRIMERA]: 2 });
  });

  it('la meta, la que se eligió la última', () => {
    const antes = elegirMetaDiaria(EMPTY_PROGRESS, 20, `${AYER}T10:00:00.000Z`);
    const despues = elegirMetaDiaria(EMPTY_PROGRESS, 60, `${HOY}T10:00:00.000Z`);
    expect(mergeProgress(antes, despues).metaDiaria).toBe(60);
    expect(mergeProgress(despues, antes).metaDiaria).toBe(60);
    // Elegida contra no elegida: gana la elegida.
    expect(mergeProgress(EMPTY_PROGRESS, antes).metaDiaria).toBe(20);
    expect(mergeProgress(antes, EMPTY_PROGRESS).metaDiaria).toBe(20);
    // Sin instante en ninguna, o con el mismo, la primera.
    expect(mergeProgress({ ...EMPTY_PROGRESS, metaDiaria: 60 }, EMPTY_PROGRESS).metaDiaria).toBe(
      60,
    );
    const otraIgual = { ...despues, metaDiaria: 20 as const };
    expect(mergeProgress(despues, otraIgual).metaDiaria).toBe(60);
  });
});

describe('leer un avance guardado', () => {
  it('lo guardado antes de las lecciones no pierde nada: lo hecho tiene sus tres', () => {
    const viejo = { done: [PRIMERA], xp: 0, lastDay: AYER, streak: 1 };
    const leido = parseProgress(viejo);
    expect(leido.lecciones).toEqual({});
    expect(leccionesHechas(leido, PRIMERA)).toBe(LECCIONES_POR_UNIDAD);
    expect(leido.metaDiaria).toBe(40);
    expect(leido.metaDiariaAt).toBeNull();
  });

  it('solo se cree lo posible: unidades que existen, a medias, entre una y dos', () => {
    const leido = parseProgress({
      done: [PRIMERA],
      lecciones: {
        [PRIMERA]: 1,
        [SEGUNDA]: 7,
        'e1-claves': 1,
        'no-existe': 1,
        'e1-ritmo': 0,
        'e1-expresion': 'dos',
      },
    });
    expect(leido.lecciones).toEqual({ [SEGUNDA]: 2, 'e1-claves': 1 });
    expect(parseProgress({ lecciones: [1, 2] }).lecciones).toEqual({});
    expect(parseProgress({ lecciones: null }).lecciones).toEqual({});
  });

  it('una meta que no es una de las tres vuelve a la de partida, y del futuro no se cree', () => {
    expect(parseProgress({ metaDiaria: 1000 }).metaDiaria).toBe(40);
    expect(parseProgress({ metaDiaria: 60 }).metaDiaria).toBe(60);
    const delFuturo = parseProgress({ metaDiariaAt: '2999-01-01T00:00:00.000Z' }, undefined, HOY);
    expect(delFuturo.metaDiariaAt).toBeNull();
  });
});
