/**
 * La forma de lo que contestan las rutas del modo clase.
 *
 * Es el contrato entre el servidor (`app/api/clases/*` y `app/api/clase/*`) y las
 * pantallas: viven en `core/` porque los dos lados lo importan, y así las
 * pantallas se escriben contra estos tipos y un `fetch` simulado sin esperar a las
 * rutas. **Nada de aquí lleva la huella del PIN**, y el PIN solo aparece en
 * `TarjetaDeAlumno`, que se enseña una vez.
 */

import type { EstadoDeTarea, ResumenDeLaTarea } from './tareas';
import type { LoQueVuelve, ProgresoDelAlumnoEnElGrupo, ProgresoDelGrupo } from './progreso';
import type { Clase, AlumnoDeClase, Tarea, TipoDeTarea } from './tipos';
import type { Periodo, Trimestres } from './trimestres';

// ─── Del profesor: /api/clases ────────────────────────────────────────────────

/** Una fila de la lista de `/clases` (`GET /api/clases`). */
export interface ClaseEnLaLista {
  readonly id: string;
  readonly nombre: string;
  readonly codigo: string;
  readonly alumnos: number;
  /** La fecha límite de la próxima tarea abierta, o nula. */
  readonly proximaTarea: string | null;
  readonly archivadaEn: string | null;
}

export interface RespuestaDeLasClases {
  readonly clases: readonly ClaseEnLaLista[];
}

/** Lo que se manda para crear una clase (`POST /api/clases`). */
export interface ParaCrearUnaClase {
  readonly nombre: string;
  readonly curso: string | null;
  /** Los alias, uno por elemento, ya leídos de la caja con `leerAliasDeLineas`. */
  readonly alias: readonly string[];
  /** Si no van, los de serie del año escolar de hoy. */
  readonly trimestres?: Trimestres;
}

/**
 * Lo que se enseña **una sola vez** de un alumno: al crearlo y al restablecer su
 * PIN. Es la tarjeta que se imprime y se recorta.
 */
export interface TarjetaDeAlumno {
  readonly alumnoId: string;
  readonly alias: string;
  /** Formateado para leerlo: `K7QM-4XRT`. */
  readonly codigo: string;
  readonly pin: string;
  /** La dirección entera de `/clase`, para escribirla a mano. */
  readonly direccion: string;
}

/** La respuesta de crear una clase o añadirle alumnos: la clase y las tarjetas. */
export interface RespuestaConTarjetas {
  readonly clase: Clase;
  readonly tarjetas: readonly TarjetaDeAlumno[];
}

/** Una tarea con su «7 de 12». */
export interface TareaEnLaClase extends Tarea {
  readonly resumen: ResumenDeLaTarea;
}

/** El detalle de una clase (`GET /api/clases/[id]`). */
export interface DetalleDeLaClase {
  readonly clase: Clase;
  readonly alumnos: readonly AlumnoDeClase[];
  readonly tareas: readonly TareaEnLaClase[];
}

/** Lo que se puede cambiar de una clase (`PATCH /api/clases/[id]`). */
export interface CambiosDeLaClase {
  readonly nombre?: string;
  readonly curso?: string | null;
  readonly entradaAbierta?: boolean;
  readonly trimestres?: Trimestres;
  /** `true` genera un código nuevo; quien ya entró sigue dentro. */
  readonly codigoNuevo?: true;
  /** `true` la archiva: solo lectura y sin entrar. */
  readonly archivar?: true;
}

/** Lo que se manda para una tarea (`POST /api/clases/[id]/tareas`). */
export interface ParaCrearUnaTarea {
  readonly tipo: TipoDeTarea;
  /** Vacío si es un simulacro. */
  readonly unidades: readonly string[];
  readonly desde: string;
  readonly hasta: string;
  /** Vacío es toda la clase. */
  readonly para: readonly string[];
}

/** Lo que se cambia de un alumno (`PATCH /api/clases/[id]/alumnos/[alumno]`). */
export interface CambiosDelAlumno {
  readonly alias?: string;
  /** `true` sube `pin_version` sin cambiar el PIN: echa sus sesiones. */
  readonly cerrarSesiones?: true;
}

/** El progreso de la clase en un periodo (`GET /api/clases/[id]/progreso?trimestre=`). */
export interface ProgresoDeLaClaseRespuesta {
  readonly periodo: Periodo;
  readonly trimestres: Trimestres;
  readonly grupos: readonly ProgresoDelGrupo[];
  /** «Para la próxima clase»: sin nombres. */
  readonly loQueMasVuelve: readonly LoQueVuelve[];
  /** Cada alumno con su hoja, en orden alfabético. Sin XP ni racha. */
  readonly alumnos: readonly HojaDelAlumno[];
}

/** La hoja de un alumno que ve el profesor. */
export interface HojaDelAlumno {
  readonly alumnoId: string;
  readonly alias: string;
  readonly grupos: readonly ProgresoDelAlumnoEnElGrupo[];
  readonly tareas: readonly { readonly tareaId: string; readonly estado: EstadoDeTarea }[];
  /** Las unidades que tiene en el repaso, en el orden del camino. */
  readonly enRepaso: readonly string[];
}

// ─── Del alumno: /api/clase ───────────────────────────────────────────────────

/** Lo que se manda para ver los alias (`POST /api/clase/alias`). */
export interface ParaVerLosAlias {
  readonly codigo: string;
}

/** Los alias de una clase abierta, en orden alfabético. */
export interface RespuestaDeLosAlias {
  readonly clase: string;
  readonly alias: readonly string[];
}

/** Una tarea como la ve el alumno: sin el «para quién». */
export interface TareaDelAlumno {
  readonly id: string;
  readonly tipo: TipoDeTarea;
  readonly unidades: readonly string[];
  readonly desde: string;
  readonly hasta: string;
  readonly estado: EstadoDeTarea;
}

/** Lo del alumno que ha entrado (`GET /api/clase/yo`). */
export interface MiClase {
  readonly alias: string;
  readonly clase: string;
  /** El curso que propone la clase, o nulo. */
  readonly curso: string | null;
  /** Las visibles hoy, por fecha límite. */
  readonly tareas: readonly TareaDelAlumno[];
  /** Lo que sus tareas le abren del camino (`abiertasPorTarea`). */
  readonly abiertasPorTarea: readonly string[];
}

/** Lo que sube el alumno al acabar un simulacro mandado (`POST /api/clase/simulacro`). */
export interface ParaGuardarUnSimulacro {
  readonly tareaId: string;
  /** Lo que da `notasDelSimulacro`. */
  readonly notas: unknown;
}

/**
 * Por qué no se puede entrar en una clase, con un código para cada pantalla de
 * error. Viaja en el campo `error` de la respuesta.
 */
export type ErrorDeClase =
  | 'codigo-desconocido'
  | 'pin-incorrecto'
  | 'demasiados-intentos'
  | 'clase-cerrada'
  | 'tope-de-clases'
  | 'tope-de-alumnos'
  | 'tope-de-tareas'
  | 'alias-repetido'
  | 'tiene-clases';

/** Lo que se enseña de cada error, en una línea. */
export const MENSAJES_DE_CLASE: Readonly<Record<ErrorDeClase, string>> = {
  'codigo-desconocido': 'Ese código no es de ninguna clase abierta.',
  'pin-incorrecto': 'Ese PIN no es. Si no lo recuerdas, tu profe te da uno nuevo.',
  'demasiados-intentos': 'Demasiados intentos. Espera un minuto.',
  'clase-cerrada': 'Esta clase no admite entradas ahora. Pregunta a tu profe.',
  'tope-de-clases': 'Ya tienes el máximo de clases. Archiva o borra alguna para crear otra.',
  'tope-de-alumnos': 'La clase ya tiene el máximo de alumnos.',
  'tope-de-tareas': 'La clase ya tiene el máximo de tareas abiertas.',
  'alias-repetido': 'Ese alias ya está en la clase.',
  'tiene-clases': 'Tienes clases sin archivar. Archívalas o bórralas antes de borrar tu cuenta.',
};
