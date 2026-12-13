/**
 * El progreso de una clase, por destreza y trimestre, **sin ranking**.
 *
 * Lo que ve el profesor es la clase: cuántas lecciones se hicieron este trimestre
 * en Ritmo, en Entonación, en Audición y en Teoría, y cuántas unidades del curso
 * tienen a alguien dentro. No hay «quién va primero», ni media de la clase al lado
 * de un alumno, ni XP ni racha, que son de cada uno. La comparación entre alumnos,
 * si el profesor la quiere, vive en su CSV y en su cuaderno, no en la pantalla
 * ([adr/0172](../../../docs/adr/0172-una-clase-tiene-alumnos-sin-correo-y-el-centro-es-el-responsable.md)).
 *
 * Lenguaje Musical se cuenta por sus cuatro destrezas; Armonía, Análisis y
 * Guitarra, que no las tienen, por asignatura. Las dos cosas salen de la propia
 * unidad (`asignatura` y `destreza`, adr/0160), sin tablas nuevas.
 */

import {
  ASIGNATURAS,
  COURSES,
  DESTREZAS,
  findUnit,
  UNIT_ORDER,
  type Asignatura,
  type Destreza,
  type ReviewQueue,
  type Unit,
} from '../music';

import type { HitoFechado } from './hitos';
import type { AvanceDeAlumno } from './tipos';
import { caeEn, type Periodo, type Trimestres } from './trimestres';

/** Por qué se agrupa: una destreza de Lenguaje, o una de las otras asignaturas. */
export type GrupoDeProgreso = Destreza | Exclude<Asignatura, 'lenguaje'>;

/** Los grupos en el orden en que se enseñan: las cuatro destrezas, y debajo lo demás. */
export const GRUPOS_DE_PROGRESO: readonly GrupoDeProgreso[] = [
  'ritmo',
  'entonacion',
  'audicion',
  'teoria',
  'armonia',
  'analisis',
  'guitarra',
];

/** Cómo se llama cada grupo en pantalla y en el CSV. */
export function nombreDelGrupo(grupo: GrupoDeProgreso): string {
  return grupo in DESTREZAS
    ? DESTREZAS[grupo as Destreza].nombre
    : ASIGNATURAS[grupo as Asignatura].nombre;
}

/**
 * El grupo de una unidad: su destreza si es de Lenguaje, y su asignatura si no.
 * Una unidad de Lenguaje sin destreza no la hay: el temario se escribe con
 * `Materia`, que no deja ponerla en Lenguaje sin destreza, y lo vigila su test.
 */
export function grupoDeLaUnidad(unit: Unit): GrupoDeProgreso {
  return unit.asignatura === 'lenguaje' ? (unit.destreza as Destreza) : unit.asignatura;
}

/** El grupo de una unidad por su id, o nulo si ya no está en el temario. */
function grupoDelId(unitId: string): GrupoDeProgreso | null {
  const found = findUnit(unitId);
  return found === null ? null : grupoDeLaUnidad(found.unit);
}

/** Las unidades de un curso de un grupo, en el orden del camino. Ninguna si no hay curso. */
function unidadesDelCurso(curso: string | null, grupo: GrupoDeProgreso): readonly string[] {
  const elCurso = COURSES.find((uno) => uno.id === curso);
  return (elCurso?.units ?? [])
    .filter((unit) => grupoDeLaUnidad(unit) === grupo)
    .map((unit) => unit.id);
}

/** Lo que se cuenta de la clase en un grupo. */
export interface ProgresoDelGrupo {
  readonly grupo: GrupoDeProgreso;
  readonly nombre: string;
  /** Lecciones terminadas en el periodo, entre todos. */
  readonly lecciones: number;
  /** Unidades del curso de la clase en las que alguien terminó una lección en el periodo. */
  readonly unidadesConAlguien: number;
  /** Las unidades de ese grupo en el curso de la clase. Cero si la clase no tiene curso. */
  readonly unidadesDelCurso: number;
}

/** Los hitos de un periodo. */
function enElPeriodo(
  hitos: readonly HitoFechado[],
  periodo: Periodo,
  trimestres: Trimestres,
): readonly HitoFechado[] {
  return hitos.filter((hito) => caeEn(hito.dia, periodo, trimestres));
}

/**
 * La clase entera, grupo a grupo, en un periodo. Un grupo sin nada en el periodo
 * y sin unidades en el curso no sale: Análisis en 1.º de Elemental sería una fila
 * de ceros que no dice nada.
 */
export function progresoDeLaClase(
  alumnos: readonly Pick<AvanceDeAlumno, 'hitos'>[],
  periodo: Periodo,
  trimestres: Trimestres,
  curso: string | null,
): readonly ProgresoDelGrupo[] {
  const hitos = alumnos.flatMap((alumno) => enElPeriodo(alumno.hitos, periodo, trimestres));
  return GRUPOS_DE_PROGRESO.flatMap((grupo) => {
    const delGrupo = hitos.filter((hito) => grupoDelId(hito.unitId) === grupo);
    const delCurso = unidadesDelCurso(curso, grupo);
    const tocadas = new Set(delGrupo.map((hito) => hito.unitId));
    if (delGrupo.length === 0 && delCurso.length === 0) {
      return [];
    }
    return [
      {
        grupo,
        nombre: nombreDelGrupo(grupo),
        lecciones: delGrupo.length,
        unidadesConAlguien: delCurso.filter((id) => tocadas.has(id)).length,
        unidadesDelCurso: delCurso.length,
      },
    ];
  });
}

/** Lo que se cuenta de un alumno en un grupo: contra el temario, nunca contra los demás. */
export interface ProgresoDelAlumnoEnElGrupo {
  readonly grupo: GrupoDeProgreso;
  readonly nombre: string;
  /** Lecciones que terminó en el periodo. */
  readonly lecciones: number;
  /** Unidades superadas del curso de la clase, en ese grupo y en cualquier momento. */
  readonly unidadesSuperadas: number;
  readonly unidadesDelCurso: number;
}

/** La hoja de un alumno, grupo a grupo, con la misma regla de qué grupos salen. */
export function progresoDelAlumno(
  alumno: Pick<AvanceDeAlumno, 'hitos' | 'avance'>,
  periodo: Periodo,
  trimestres: Trimestres,
  curso: string | null,
): readonly ProgresoDelAlumnoEnElGrupo[] {
  const hitos = enElPeriodo(alumno.hitos, periodo, trimestres);
  return GRUPOS_DE_PROGRESO.flatMap((grupo) => {
    const lecciones = hitos.filter((hito) => grupoDelId(hito.unitId) === grupo).length;
    const delCurso = unidadesDelCurso(curso, grupo);
    if (lecciones === 0 && delCurso.length === 0) {
      return [];
    }
    return [
      {
        grupo,
        nombre: nombreDelGrupo(grupo),
        lecciones,
        unidadesSuperadas: delCurso.filter((id) => alumno.avance.done.includes(id)).length,
        unidadesDelCurso: delCurso.length,
      },
    ];
  });
}

/** Una unidad que vuelve al repaso, y en cuántas colas está. Sin nombres. */
export interface LoQueVuelve {
  readonly unitId: string;
  readonly alumnos: number;
}

/**
 * «Para la próxima clase»: las unidades que están en el repaso de más alumnos,
 * sacadas de sus colas. Cuenta alumnos y no preguntas: diez fallos de uno pesan
 * menos que un fallo de cinco. A igualdad, la que va antes en el camino.
 */
export function loQueMasVuelve(colas: readonly ReviewQueue[], cuantas = 3): readonly LoQueVuelve[] {
  const enCuantas = new Map<string, number>();
  for (const cola of colas) {
    for (const unitId of new Set(cola.map((item) => item.unitId))) {
      enCuantas.set(unitId, (enCuantas.get(unitId) ?? 0) + 1);
    }
  }
  return UNIT_ORDER.filter((unitId) => enCuantas.has(unitId))
    .map((unitId) => ({ unitId, alumnos: enCuantas.get(unitId)! }))
    .sort((a, b) => b.alumnos - a.alumnos)
    .slice(0, cuantas);
}

/** Las unidades de una cola de repaso, sin repetir y en el orden del camino. */
export function unidadesEnRepaso(cola: ReviewQueue): readonly string[] {
  const en = new Set(cola.map((item) => item.unitId));
  return UNIT_ORDER.filter((unitId) => en.has(unitId));
}
