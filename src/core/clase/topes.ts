/**
 * Los números del modo clase, juntos y con su porqué.
 *
 * No son de precio —el modo clase no cobra—: son frenos de uso y límites de lo
 * que se escribe. Viven en `core/` porque los leen las dos mitades: el servidor
 * los hace cumplir y la pantalla los dice antes de que se choque con ellos. El
 * diseño entero, en
 * [adr/0170](../../../docs/adr/0170-una-clase-tiene-alumnos-sin-correo-y-el-centro-es-el-responsable.md).
 */

/** Clases por profesor. Lo normal son unos seis grupos; con doce hay margen. */
export const MAX_CLASES_POR_PROFESOR = 12;

/**
 * Alumnos por clase. Los decretos 158 y 159/2007 dejan Lenguaje Musical en diez
 * por grupo, pero una clase de la aplicación puede juntar dos grupos o los de un
 * profesor de instrumento.
 */
export const MAX_ALUMNOS_POR_CLASE = 40;

/** Tareas abiertas a la vez en una clase: de sobra para un trimestre. */
export const MAX_TAREAS_ABIERTAS = 30;

/** Unidades en una sola tarea. Más que eso no es una tarea, es el curso. */
export const MAX_UNIDADES_POR_TAREA = 12;

/** Crear clases, alumnos o tareas y restablecer PIN, por cuenta y minuto (`frenoPorCuenta`). */
export const CREAR_POR_MINUTO = 30;

/** El nombre de una clase, en caracteres: «2.º EE · grupo B» cabe muchas veces. */
export const MAX_NOMBRE_DE_CLASE = 60;

/** Un alias, en caracteres. Lo bastante para «Lucía M.», no para un nombre completo. */
export const MAX_ALIAS = 24;

/**
 * Los topes de entrar como alumno, **antes** de buscar el alias o comprobar el
 * PIN y sin bloquear a nadie, con la forma del ADR 0054.
 */
export const TOPES_DE_ENTRAR = {
  /** Intentos de PIN de un alumno desde una dirección, por minuto. */
  pinPorMinuto: 5,
  /**
   * Intentos de PIN de un alumno desde cualquier sitio, por día. Al ritmo máximo,
   * acertar uno de un millón lleva de media unos 45 años.
   */
  pinPorDia: 30,
  /** Códigos que no son de ninguna clase, por dirección y minuto. */
  codigosFallidosPorMinuto: 10,
  /**
   * Entradas a una clase desde una dirección, por minuto. Ancho a propósito: una
   * clase de veinticinco sale a internet por el mismo router del centro.
   */
  entrarPorClaseYMinuto: 120,
} as const;

/** Lo que dura la sesión de un alumno, en días. La de una cuenta dura treinta. */
export const DIAS_DE_SESION_DEL_ALUMNO = 14;

/**
 * Los días que se guarda una clase archivada antes de borrarse: tiempo para
 * exportar las notas finales y para las reclamaciones de la evaluación. El
 * contrato con el centro puede fijar otro plazo.
 */
export const DIAS_HASTA_BORRAR_LA_ARCHIVADA = 90;
