/**
 * Cuándo terminó un alumno cada lección, que es lo que permite contar por
 * trimestre.
 *
 * `Progress` no tiene fechas: `done` es un conjunto y `lecciones` un contador.
 * Para saber qué se hizo en el segundo trimestre hace falta apuntar el día, y eso
 * lo hace el servidor al fundir lo que sube un alumno: compara el avance de antes
 * con el de después, y cada lección que aparece es un hito con **el día del
 * servidor**, no el del navegador, que lo pone quien quiere
 * ([adr/0172](../../../docs/adr/0172-una-clase-tiene-alumnos-sin-correo-y-el-centro-es-el-responsable.md)).
 */

import { LECCIONES_POR_UNIDAD, UNIT_ORDER, type Progress } from '../music';

/** Una lección terminada: la unidad y su número, de 1 a `LECCIONES_POR_UNIDAD`. */
export interface Hito {
  readonly unitId: string;
  readonly leccion: number;
}

/** Un hito con el día en que se apuntó, `AAAA-MM-DD`. Es una fila de `hitos_de_alumno`. */
export interface HitoFechado extends Hito {
  readonly dia: string;
}

/**
 * Cuántas lecciones tiene hechas un avance de una unidad: todas si la unidad está
 * superada, y si no, las de su contador, que solo apunta las unidades a medias.
 */
export function leccionesHechas(avance: Progress, unitId: string): number {
  if (avance.done.includes(unitId)) {
    return LECCIONES_POR_UNIDAD;
  }
  return Math.min(Math.max(0, Math.floor(avance.lecciones[unitId] ?? 0)), LECCIONES_POR_UNIDAD);
}

/**
 * Las lecciones que hay en `despues` y no había en `antes`, en el orden del
 * temario.
 *
 * - Cada lección cuyo número sube en `lecciones` es un hito.
 * - Una unidad que entra en `done` cuenta como las lecciones que le faltaban.
 * - Lo que baja no quita nada: un hito apuntado se queda, y la base los inserta
 *   con `on conflict do nothing`, así que repetir uno no lo duplica.
 *
 * Solo cuentan las unidades del temario: una que ya no existe no tiene asignatura
 * ni destreza con la que contarla.
 */
export function hitosNuevos(antes: Progress, despues: Progress): readonly Hito[] {
  return UNIT_ORDER.flatMap((unitId) => {
    const habia = leccionesHechas(antes, unitId);
    const hay = leccionesHechas(despues, unitId);
    return Array.from({ length: Math.max(0, hay - habia) }, (_, indice) => ({
      unitId,
      leccion: habia + indice + 1,
    }));
  });
}

/** Los hitos con el día puesto, listos para la base. */
export function fecharHitos(hitos: readonly Hito[], dia: string): readonly HitoFechado[] {
  return hitos.map((hito) => ({ ...hito, dia }));
}
