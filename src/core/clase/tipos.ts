/**
 * Las piezas del modo clase, tal y como las ve el dominio.
 *
 * Son la forma de las filas de `server/db/schema.ts` **sin lo que no sale del
 * servidor**: la huella del PIN no está en ningún tipo de aquí, para que ninguna
 * pantalla pueda llegar a pintarla. Las fechas van como texto: los días como
 * `AAAA-MM-DD` y los instantes en ISO, que es como viajan en JSON.
 */

import type { Destreza, Progress } from '../music';

import type { HitoFechado } from './hitos';
import type { Trimestres } from './trimestres';

/** Una clase de un profesor. */
export interface Clase {
  readonly id: string;
  readonly profesorId: string;
  readonly nombre: string;
  /** Normalizado, ocho caracteres sin guion (`codigo.ts`). */
  readonly codigo: string;
  /** Si los alumnos pueden entrar. El profesor la cierra y la abre. */
  readonly entradaAbierta: boolean;
  /** El curso del temario que propone por dónde empezar, o nulo. */
  readonly curso: string | null;
  readonly trimestres: Trimestres;
  /** Cuándo se archivó, en ISO, o nulo si sigue viva. */
  readonly archivadaEn: string | null;
  readonly creadaEn: string;
}

/** Un alumno de una clase: sin correo, sin edad y sin nombre real. */
export interface AlumnoDeClase {
  readonly id: string;
  readonly claseId: string;
  readonly alias: string;
  /** Sube al restablecer el PIN o al cerrar sus sesiones, y echa las que hubiera. */
  readonly pinVersion: number;
  readonly creadoEn: string;
}

/** Una tarea manda unidades, o el simulacro de la prueba de acceso. */
export type TipoDeTarea = 'unidades' | 'simulacro';

export const TIPOS_DE_TAREA: readonly TipoDeTarea[] = ['unidades', 'simulacro'];

/** Una tarea, con fecha y para quién. */
export interface Tarea {
  readonly id: string;
  readonly claseId: string;
  readonly tipo: TipoDeTarea;
  /** Ids de `UNIT_ORDER`. Vacío si es un simulacro. */
  readonly unidades: readonly string[];
  /** Desde qué día la ven los alumnos. */
  readonly desde: string;
  /** La fecha límite, incluida. */
  readonly hasta: string;
  /** Los alumnos a los que se manda. **Vacío es toda la clase.** */
  readonly para: readonly string[];
  readonly creadaEn: string;
}

/**
 * La nota de un simulacro mandado como tarea, por destreza y con la media.
 *
 * **Solo se guarda cuando es tarea de clase**: por su cuenta, la nota del
 * simulacro sigue sin guardarse en ningún sitio (adr/0167, matizado por la
 * decisión del 30-10-2026). Nula la parte que no se contestó.
 */
export type NotasDeSimulacro = Readonly<Record<Destreza, number | null>> & {
  readonly media: number | null;
};

/** Un simulacro hecho como tarea: una fila de `simulacros_de_alumno`. */
export interface SimulacroHecho {
  readonly tareaId: string;
  readonly dia: string;
  readonly notas: NotasDeSimulacro;
}

/** Todo lo que el profesor mira de un alumno para contar su progreso. */
export interface AvanceDeAlumno {
  readonly alumnoId: string;
  readonly alias: string;
  readonly avance: Progress;
  readonly hitos: readonly HitoFechado[];
  readonly simulacros: readonly SimulacroHecho[];
}
