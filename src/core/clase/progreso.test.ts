import { describe, expect, it } from 'vitest';

import { COURSES, findUnit, type ReviewItem } from '../music';

import { alumno } from './clase-para-tests';
import {
  GRUPOS_DE_PROGRESO,
  grupoDeLaUnidad,
  loQueMasVuelve,
  nombreDelGrupo,
  progresoDeLaClase,
  progresoDelAlumno,
  unidadesEnRepaso,
  type GrupoDeProgreso,
} from './progreso';
import { trimestresDeSerie } from './trimestres';

const t = trimestresDeSerie(2026);
const curso = COURSES[0]!;

/** La primera unidad del curso de un grupo, y cuántas tiene. Del temario, no escrito a mano. */
function delGrupo(grupo: GrupoDeProgreso): { primera: string; cuantas: number } {
  const ids = curso.units.filter((unit) => grupoDeLaUnidad(unit) === grupo).map((u) => u.id);
  return { primera: ids[0]!, cuantas: ids.length };
}

const ritmo = delGrupo('ritmo');
const teoria = delGrupo('teoria');

/** Una unidad de un grupo que no está en el primer curso. */
const deArmonia = COURSES.flatMap((c) => c.units).find((u) => u.asignatura === 'armonia')!.id;

describe('los grupos', () => {
  it('son las cuatro destrezas de Lenguaje y las otras tres asignaturas, con su nombre', () => {
    expect(GRUPOS_DE_PROGRESO.map(nombreDelGrupo)).toEqual([
      'Ritmo',
      'Entonación',
      'Audición',
      'Teoría',
      'Armonía',
      'Análisis',
      'Guitarra',
    ]);
  });

  it('todas las unidades del temario caen en uno', () => {
    for (const unit of COURSES.flatMap((c) => c.units)) {
      expect(GRUPOS_DE_PROGRESO).toContain(grupoDeLaUnidad(unit));
    }
    expect(grupoDeLaUnidad(findUnit(deArmonia)!.unit)).toBe('armonia');
  });
});

describe('el progreso de la clase', () => {
  const ana = alumno('Ana', {
    hitos: [
      { unitId: ritmo.primera, leccion: 1, dia: '2026-10-01' },
      { unitId: ritmo.primera, leccion: 2, dia: '2027-01-10' },
      { unitId: deArmonia, leccion: 1, dia: '2026-10-02' },
      { unitId: 'ya-no-existe', leccion: 1, dia: '2026-10-02' },
    ],
  });
  const bea = alumno('Bea', {
    hitos: [{ unitId: ritmo.primera, leccion: 1, dia: '2026-11-01' }],
  });

  it('cuenta lecciones del periodo y unidades del curso con alguien, grupo a grupo', () => {
    const grupos = progresoDeLaClase([ana, bea], 1, t, curso.id);

    expect(grupos.find((g) => g.grupo === 'ritmo')).toEqual({
      grupo: 'ritmo',
      nombre: 'Ritmo',
      lecciones: 2,
      unidadesConAlguien: 1,
      unidadesDelCurso: ritmo.cuantas,
    });
    expect(grupos.find((g) => g.grupo === 'teoria')).toMatchObject({
      lecciones: 0,
      unidadesConAlguien: 0,
      unidadesDelCurso: teoria.cuantas,
    });
    // Armonía no está en el curso, pero alguien hizo algo: sale, sin unidades del curso.
    expect(grupos.find((g) => g.grupo === 'armonia')).toMatchObject({
      lecciones: 1,
      unidadesDelCurso: 0,
    });
    // Análisis, ni en el curso ni hecho: no sale.
    expect(grupos.some((g) => g.grupo === 'analisis')).toBe(false);
  });

  it('cada trimestre cuenta lo suyo, y el curso entero lo de todos', () => {
    const lecciones = (periodo: 1 | 2 | 3 | 'curso') =>
      progresoDeLaClase([ana, bea], periodo, t, curso.id).find((g) => g.grupo === 'ritmo')!
        .lecciones;
    expect([lecciones(1), lecciones(2), lecciones(3), lecciones('curso')]).toEqual([2, 1, 0, 3]);
  });

  it('sin curso, solo salen los grupos con algo hecho', () => {
    expect(progresoDeLaClase([ana], 1, t, null).map((g) => g.grupo)).toEqual(['ritmo', 'armonia']);
    expect(progresoDeLaClase([], 1, t, null)).toEqual([]);
  });
});

describe('la hoja de un alumno', () => {
  it('cuenta sus lecciones del periodo y sus unidades superadas del curso, sin XP ni racha', () => {
    const ana = alumno('Ana', {
      avance: { done: [ritmo.primera, deArmonia], xp: 500, streak: 9 },
      hitos: [{ unitId: ritmo.primera, leccion: 3, dia: '2026-10-01' }],
    });
    const grupos = progresoDelAlumno(ana, 1, t, curso.id);

    expect(grupos.find((g) => g.grupo === 'ritmo')).toEqual({
      grupo: 'ritmo',
      nombre: 'Ritmo',
      lecciones: 1,
      unidadesSuperadas: 1,
      unidadesDelCurso: ritmo.cuantas,
    });
    expect(JSON.stringify(grupos)).not.toMatch(/xp|streak|racha/i);
    expect(progresoDelAlumno(ana, 1, t, null).map((g) => g.grupo)).toEqual(['ritmo']);
  });
});

describe('lo que más vuelve al repaso', () => {
  const item = (unitId: string, index = 0): ReviewItem => ({
    unitId,
    index,
    seenOn: '2026-11-01',
    hits: 0,
  });

  it('cuenta alumnos y no preguntas, y a igualdad va antes la que va antes en el camino', () => {
    const colas = [
      [item(teoria.primera), item(teoria.primera, 1), item(teoria.primera, 2)],
      [item(ritmo.primera), item(deArmonia)],
      [item(ritmo.primera), item(deArmonia), item('ya-no-existe')],
    ];
    const orden = COURSES.flatMap((c) => c.units.map((u) => u.id));
    const [antes, despues] =
      orden.indexOf(ritmo.primera) < orden.indexOf(deArmonia)
        ? [ritmo.primera, deArmonia]
        : [deArmonia, ritmo.primera];

    expect(loQueMasVuelve(colas)).toEqual([
      { unitId: antes, alumnos: 2 },
      { unitId: despues, alumnos: 2 },
      { unitId: teoria.primera, alumnos: 1 },
    ]);
    expect(loQueMasVuelve(colas, 1)).toHaveLength(1);
    expect(loQueMasVuelve([])).toEqual([]);
  });

  it('las unidades de una cola salen una vez y en el orden del camino', () => {
    expect(unidadesEnRepaso([item(deArmonia), item(teoria.primera), item(deArmonia, 1)])).toEqual([
      teoria.primera,
      deArmonia,
    ]);
  });
});
