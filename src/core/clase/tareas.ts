/**
 * Las tareas: qué unidades valen, para quién son, si están hechas y qué abren.
 *
 * **Una tarea abre sus unidades** aunque el camino no haya llegado a ellas: el
 * camino abre de una en una, y una tarea sobre una unidad posterior saldría con
 * la llave. Abrir no regala nada: la unidad no se marca como hecha.
 */

import { DESTREZAS, LECCIONES_POR_UNIDAD, UNIT_ORDER, isDay, type Destreza } from '../music';

import { porAlias } from './alias';
import type { AvanceDeAlumno, NotasDeSimulacro, Tarea } from './tipos';
import { MAX_UNIDADES_POR_TAREA } from './topes';

/**
 * Las unidades de una tarea, o nulo si no valen: una lista de 1 a
 * `MAX_UNIDADES_POR_TAREA` ids del temario, sin repetir. Llega del cuerpo de una
 * petición, por eso entra como `unknown`. Se devuelven en el orden del camino.
 */
export function leerUnidadesDeTarea(raw: unknown): readonly string[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_UNIDADES_POR_TAREA) {
    return null;
  }
  if (!raw.every((id) => typeof id === 'string' && UNIT_ORDER.includes(id))) {
    return null;
  }
  const unicas = new Set(raw as string[]);
  return unicas.size === raw.length ? UNIT_ORDER.filter((id) => unicas.has(id)) : null;
}

/** Si unas fechas de tarea valen: dos días de verdad, y el límite no antes del principio. */
export function sonFechasDeTareaValidas(desde: unknown, hasta: unknown): boolean {
  return isDay(desde) && isDay(hasta) && desde <= hasta;
}

/** Si una tarea es para un alumno: lo es si va a toda la clase o si le nombra. */
export function esParaElAlumno(tarea: Tarea, alumnoId: string): boolean {
  return tarea.para.length === 0 || tarea.para.includes(alumnoId);
}

/** Si un alumno ya la ve: desde su primer día. */
export function esVisible(tarea: Tarea, hoy: string): boolean {
  return tarea.desde <= hoy;
}

/** Si sigue abierta: hasta su fecha límite, incluida. Cuenta para `MAX_TAREAS_ABIERTAS`. */
export function estaAbierta(tarea: Tarea, hoy: string): boolean {
  return tarea.hasta >= hoy;
}

/** Cómo va una tarea para un alumno. */
export type EstadoDeTarea =
  | {
      readonly estado: 'hecha';
      /** El día en que quedó hecha, o nulo si se hizo antes de que se apuntaran fechas. */
      readonly el: string | null;
    }
  | { readonly estado: 'pendiente'; readonly vencida: boolean };

/**
 * Si un alumno ha hecho una tarea, y cuándo.
 *
 * - **De unidades**: hecha cuando todas sus unidades están superadas. El día es el
 *   de la última lección de la última que cerró, que es cuando quedó hecha; si
 *   alguna se superó sin hito (antes de entrar en la clase), no se inventa.
 * - **Simulacro**: hecha cuando hay nota de esa tarea, el día de la nota.
 */
export function estadoDeLaTarea(
  tarea: Tarea,
  alumno: Pick<AvanceDeAlumno, 'avance' | 'hitos' | 'simulacros'>,
  hoy: string,
): EstadoDeTarea {
  const pendiente: EstadoDeTarea = { estado: 'pendiente', vencida: tarea.hasta < hoy };
  if (tarea.tipo === 'simulacro') {
    const hecho = alumno.simulacros.find((uno) => uno.tareaId === tarea.id);
    return hecho === undefined ? pendiente : { estado: 'hecha', el: hecho.dia };
  }
  if (!tarea.unidades.every((unitId) => alumno.avance.done.includes(unitId))) {
    return pendiente;
  }
  const dias = tarea.unidades.map(
    (unitId) =>
      alumno.hitos.find((hito) => hito.unitId === unitId && hito.leccion === LECCIONES_POR_UNIDAD)
        ?.dia ?? null,
  );
  return {
    estado: 'hecha',
    el: dias.includes(null) ? null : (dias as string[]).sort().at(-1)!,
  };
}

/**
 * Las unidades que abren a un alumno sus tareas ya visibles. Es lo que recibe
 * `unitAccess` como `abiertasPorTarea`. Las vencidas también: una tarea que no
 * llegó a tiempo se puede seguir haciendo.
 */
export function abiertasPorTarea(
  tareas: readonly Tarea[],
  alumnoId: string,
  hoy: string,
): readonly string[] {
  const abiertas = new Set(
    tareas
      .filter((tarea) => esParaElAlumno(tarea, alumnoId) && esVisible(tarea, hoy))
      .flatMap((tarea) => tarea.unidades),
  );
  return UNIT_ORDER.filter((id) => abiertas.has(id));
}

/** «7 de 12»: cuántos la tienen hecha, de cuántos, y quién la tiene pendiente. */
export interface ResumenDeLaTarea {
  readonly hechas: number;
  readonly de: number;
  /** Los alias de quien la tiene pendiente, **por orden alfabético**. */
  readonly pendientes: readonly string[];
}

/** El resumen de una tarea en la clase, solo entre los alumnos a los que va. */
export function resumenDeLaTarea(
  tarea: Tarea,
  alumnos: readonly AvanceDeAlumno[],
  hoy: string,
): ResumenDeLaTarea {
  const suyos = alumnos.filter((alumno) => esParaElAlumno(tarea, alumno.alumnoId));
  const pendientes = suyos.filter(
    (alumno) => estadoDeLaTarea(tarea, alumno, hoy).estado === 'pendiente',
  );
  return {
    hechas: suyos.length - pendientes.length,
    de: suyos.length,
    pendientes: porAlias(pendientes).map((alumno) => alumno.alias),
  };
}

const DESTREZAS_DEL_SIMULACRO = Object.keys(DESTREZAS) as Destreza[];

function esNota(valor: unknown): valor is number | null {
  return valor === null || (typeof valor === 'number' && valor >= 0 && valor <= 10);
}

/**
 * Las notas de un simulacro, leídas de un cuerpo o de la base, o nulo si no lo
 * son: una nota de 0 a 10, o nula, por cada destreza y para la media. Se guardan
 * con un decimal, como se dan.
 */
export function leerNotasDeSimulacro(raw: unknown): NotasDeSimulacro | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const valores = raw as Record<string, unknown>;
  const claves = [...DESTREZAS_DEL_SIMULACRO, 'media'];
  if (!claves.every((clave) => esNota(valores[clave]))) {
    return null;
  }
  const redondeada = (clave: string): number | null => {
    const nota = valores[clave] as number | null;
    return nota === null ? null : Math.round(nota * 10) / 10;
  };
  return {
    ritmo: redondeada('ritmo'),
    entonacion: redondeada('entonacion'),
    audicion: redondeada('audicion'),
    teoria: redondeada('teoria'),
    media: redondeada('media'),
  };
}

/**
 * Las notas que se guardan de un `NotaDelSimulacro` de `core/music`: la de cada
 * parte por su destreza, y la media. Lo fallado pregunta a pregunta no se guarda.
 */
export function notasDelSimulacro(nota: {
  readonly partes: readonly { readonly destreza: Destreza; readonly nota: number | null }[];
  readonly media: number | null;
}): NotasDeSimulacro {
  const de = (destreza: Destreza): number | null =>
    nota.partes.find((parte) => parte.destreza === destreza)?.nota ?? null;
  return {
    ritmo: de('ritmo'),
    entonacion: de('entonacion'),
    audicion: de('audicion'),
    teoria: de('teoria'),
    media: nota.media,
  };
}
