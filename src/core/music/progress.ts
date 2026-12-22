/**
 * Lo que llevas hecho: qué está desbloqueado, cuánto has sumado y qué medallas
 * tienes.
 *
 * Es dominio puro y sin reloj. El día entra por parámetro como una cadena
 * `AAAA-MM-DD`, igual que el instante entra por parámetro en el ejercicio de
 * escala. Así una racha de treinta días se prueba en un milisegundo, sin
 * simular relojes ni esperar.
 *
 * El desbloqueo era lineal desde la primera unidad, y se defendía aquí mismo con
 * que la escalera se sostiene sobre que cada curso usa solo lo explicado antes. Ese
 * argumento sigue valiendo hacia adelante, y ya no vale hacia atrás: quien lleva
 * diez años tocando y viene a por las sustituciones no hace once unidades de peaje,
 * cierra la pestaña. Ahora se elige el punto de partida —`startCourse`— y desde ahí
 * la escalera funciona igual. El porqué y las alternativas, en
 * [adr/0007](../../../docs/adr/0007-elegir-por-donde-empezar.md).
 */

import {
  COURSES,
  findUnit,
  TOTAL_XP,
  UNIT_ORDER,
  type Course,
  type GradeId,
  type Unit,
  type UnitKind,
} from './curriculum';
import { daysBetween, diaSiguiente, isDay } from './days';
import {
  EMPTY_REVIEW,
  MASTERED_HITS,
  mergeReview,
  recordHit,
  recordMiss,
  type ReviewItem,
  type ReviewQueue,
} from './review';

export type BadgeId =
  | 'primer-paso'
  | 'primera-escala'
  | 'cinco-escalas'
  | 'sin-fallar'
  | 'curso-completo'
  | 'elemental-superado'
  | 'profesional-superado'
  | 'primera-cancion'
  | 'de-oido'
  | 'a-tu-manera'
  | 'ensayo-entero'
  | 'ensayo-limpio'
  | 'racha-siete'
  | 'repaso-al-dia'
  | 'meta-diaria';

export interface Badge {
  readonly id: BadgeId;
  readonly name: string;
  /** Qué hay que hacer para tenerla. Se enseña también cuando no se tiene. */
  readonly how: string;
}

export const BADGES: readonly Badge[] = [
  { id: 'primer-paso', name: 'Primer paso', how: 'Termina tu primera unidad.' },
  {
    id: 'primera-escala',
    name: 'Manos al mástil',
    how: 'Toca una escala entera, subiendo y bajando, validada por el micro.',
  },
  { id: 'cinco-escalas', name: 'Cinco escalas', how: 'Supera cinco unidades de tocar.' },
  {
    id: 'sin-fallar',
    name: 'Sin un fallo',
    how: 'Termina una unidad de teoría o de oído acertando todas a la primera.',
  },
  { id: 'curso-completo', name: 'Curso cerrado', how: 'Termina todas las unidades de un curso.' },
  {
    id: 'elemental-superado',
    name: 'Grado Elemental',
    how: 'Termina los cuatro cursos del Grado Elemental.',
  },
  {
    id: 'profesional-superado',
    name: 'Grado Profesional',
    how: 'Termina los seis cursos del Grado Profesional.',
  },
  {
    id: 'primera-cancion',
    name: 'Primera canción',
    how: 'Guarda tu primera canción.',
  },
  {
    id: 'de-oido',
    name: 'De oído',
    how: 'Mete en una canción un acorde que te oyó el micro.',
  },
  {
    id: 'a-tu-manera',
    name: 'A tu manera',
    how: 'Quédate con una salida que te propuso la IA.',
  },
  {
    id: 'ensayo-entero',
    name: 'De principio a fin',
    how: 'Ensaya una canción entera con el metrónomo, sin pararla.',
  },
  {
    id: 'ensayo-limpio',
    name: 'Clavada',
    how: 'Termina un ensayo con todos los compases a tiempo.',
  },
  { id: 'racha-siete', name: 'Siete días', how: 'Practica siete días seguidos.' },
  {
    id: 'repaso-al-dia',
    name: 'Nada pendiente',
    // «Para hoy» y no «la cola vacía», que es lo que decía y no era: se gana al
    // terminar un repaso sin fallar ninguna, y entonces lo acertado espera al
    // día siguiente pero sigue en la cola. Con el texto de antes, la medalla se
    // encendía en la misma pantalla que decía «tienes una pregunta para
    // repasar».
    how: 'Termina un repaso sin dejarte nada pendiente para hoy.',
  },
  { id: 'meta-diaria', name: 'Meta del día', how: 'Llega a la meta de XP de un día.' },
];

/**
 * Las medallas que hay detrás de una lista de identificadores.
 *
 * **En el orden del catálogo, y no en el que llegaron**, que es la misma regla
 * que sigue `orderBadges` con las que se tienen: una lista que baila según el
 * orden en que se ganaron no se puede leer dos veces igual. Y lo que no existe se
 * cae, para que una medalla retirada no deje un hueco con el nombre vacío.
 *
 * Vive aquí y no en quien la pinta porque lo preguntan dos pantallas —la de fin
 * de unidad y el aviso de componer— y cada una lo estaba resolviendo a su manera:
 * una filtrando el catálogo y la otra buscando de uno en uno, con dos órdenes
 * distintos para la misma pregunta.
 */
export function badgesOf(ids: readonly BadgeId[]): readonly Badge[] {
  return BADGES.filter((badge) => ids.includes(badge.id));
}

export interface Progress {
  /** Unidades superadas. El orden no importa: lo que importa es si están. */
  readonly done: readonly string[];
  readonly xp: number;
  /** Días seguidos practicando. Cero si nunca se ha practicado. */
  readonly streak: number;
  /** El día más largo de la racha que se ha alcanzado. */
  readonly bestStreak: number;
  /** Último día con actividad, `AAAA-MM-DD`, o null. */
  readonly lastDay: string | null;
  readonly badges: readonly BadgeId[];
  /**
   * XP ganado el día de `lastDay`. Es el que cuenta para la meta diaria.
   *
   * Este sí se guarda, al contrario que `xp`, que se recalcula desde las
   * unidades hechas. No hay de dónde recalcularlo: un día de solo repaso suma a
   * la meta y no añade ninguna unidad, así que si no se guarda, se pierde.
   */
  readonly xpToday: number;
  /**
   * De ese XP de hoy, cuánto salió de componer.
   *
   * Se guarda aparte por una sola razón: **hay un tope diario para lo que da
   * componer**, y sin este número no hay forma de saber cuánto queda. `xpToday`
   * no sirve porque mezcla las tres procedencias —unidades, repaso y componer— y
   * un día de dos unidades dejaría el tope de componer ya gastado sin haber
   * compuesto nada.
   *
   * El tope existe porque componer no se puede medir como una unidad: una unidad
   * se termina una vez y ya, pero guardar una canción se puede pulsar cincuenta
   * veces seguidas. Sin tope, la racha y la meta diaria se ganan con el ratón, y
   * un marcador que se gana con el ratón no mide nada.
   */
  readonly composeToday: number;
  /** Las preguntas falladas esperando repaso. */
  readonly review: ReviewQueue;
  /**
   * El curso por el que se ha decidido empezar, o nulo para empezar por el
   * principio.
   *
   * Existe porque el desbloqueo lineal, que se defendía aquí mismo, tenía un
   * agujero: quien ya sabe teoría no quiere pasar por «qué es un grado» para
   * llegar a las sustituciones, y obligarle es la forma más rápida de que cierre
   * la aplicación. Con esto elige dónde se pone y desde ahí la escalera sigue
   * funcionando igual, de una en una.
   *
   * Lo que **no** hace es dar por hechas las unidades anteriores: quedan abiertas
   * —se pueden hacer cuando quiera— pero sin XP y sin marcar. Regalar el avance
   * de once unidades por elegir un desplegable convertiría el marcador en una
   * mentira.
   */
  readonly startCourse: string | null;
  /**
   * Cuándo se eligió ese punto de partida, en ISO.
   *
   * **Existe para que se pueda retroceder.** Sin esto, la fusión se quedaba
   * siempre con el punto que abría más camino, y eso convertía el desplegable en
   * uno de sentido único: elegías un curso anterior, se subía al servidor, el
   * servidor comparaba índices, ganaba el de antes y el desplegable volvía solo al
   * de siempre. En un aparato no hay nada que reconciliar —lo de arriba y lo de
   * abajo son la misma persona— así que lo que gana es lo último que dijo.
   *
   * Nulo en lo guardado antes de que esto existiera. Con los dos nulos se decide
   * como se decidía —por el que abre más camino—, y con uno solo gana el que lo
   * tiene: el instante únicamente se escribe al elegir, así que tenerlo significa
   * haber elegido después.
   */
  readonly startCourseAt: string | null;
  /**
   * Cuántas lecciones lleva hechas de cada unidad, de 0 a `LECCIONES_POR_UNIDAD`.
   *
   * Cada unidad se parte en tres lecciones —Aprende, Practica, Úsalo—, que se
   * hacen en orden (`core/music/ejercicios`). **La lección no tiene id propio que
   * guardar**: es la unidad y su número, y la unidad sigue siendo la llave del
   * avance. Una unidad de `done` tiene sus tres hechas aunque aquí no diga nada:
   * lo guardado antes de que existieran las lecciones no pierde nada, y por eso
   * esto solo apunta las unidades **a medias** (adr/0161).
   */
  readonly lecciones: Readonly<Record<string, number>>;
  /** La meta de XP de cada día que eligió quien estudia: 20, 40 o 60. */
  readonly metaDiaria: MetaDiaria;
  /**
   * Cuándo se eligió la meta, en ISO, para que al juntar dos aparatos gane la
   * última que se dijo. Es una preferencia, como el punto de partida
   * (`startCourseAt`), y no un acumulado.
   */
  readonly metaDiariaAt: string | null;
  /**
   * Las unidades **redondas**: hechas y, además, con su reto ganado —todas sus
   * preguntas seguidas y sin un fallo— ([adr/0258](../../../docs/adr/0258-el-reto-de-la-unidad-es-del-tiron.md)).
   *
   * No da XP ni abre nada: es una marca en el camino. Siempre son unidades de
   * `done`; una redonda sin hacer no se cree.
   */
  readonly redondas: readonly string[];
}

/** Las tres metas que se pueden elegir: Suave, Normal e Intensa. */
export type MetaDiaria = 20 | 40 | 60;

export const METAS_DIARIAS: readonly { readonly xp: MetaDiaria; readonly nombre: string }[] = [
  { xp: 20, nombre: 'Suave' },
  { xp: 40, nombre: 'Normal' },
  { xp: 60, nombre: 'Intensa' },
];

/** Las tres lecciones de cada unidad: Aprende, Practica y Úsalo. */
export const LECCIONES_POR_UNIDAD = 3;

export const EMPTY_PROGRESS: Progress = {
  done: [],
  xp: 0,
  streak: 0,
  bestStreak: 0,
  lastDay: null,
  badges: [],
  xpToday: 0,
  composeToday: 0,
  review: EMPTY_REVIEW,
  startCourse: null,
  startCourseAt: null,
  lecciones: {},
  metaDiaria: 40,
  metaDiariaAt: null,
  redondas: [],
};

/**
 * La meta de cada día, en XP, para quien no ha elegido otra.
 *
 * Cuarenta es una unidad de tocar y una de teoría, o dos de teoría: una sesión
 * de las que se hacen sin quitarse la guitarra. Una meta que no se alcanza en un
 * rato deja de ser una meta y pasa a ser un reproche.
 */
export const DAILY_GOAL_XP: MetaDiaria = 40;

/** Lo que se gana por terminar un repaso. No suma al total del temario. */
export const REVIEW_XP = 10;

/**
 * El primer día en que esta aplicación existió: nadie practicó antes.
 *
 * Es el suelo de la racha que se puede creer. Una racha viva no puede ser más
 * larga que los días que han pasado desde aquí, así que un `streak` de `1e308`
 * subido desde la consola se recorta a lo posible en vez de quedarse para siempre
 * ([adr/0116](../../../docs/adr/0116-el-avance-que-sube-se-comprueba.md)).
 */
export const PRIMER_DIA = '2026-07-28';

/**
 * Lo más que se puede llevar ganado en un día.
 *
 * El temario entero, el tope de componer y cincuenta repasos. Lo último no es un
 * tope de verdad —repasar no lo tiene—, es lo que ninguna tarde llega a hacer: a
 * cinco minutos por repaso son cuatro horas. Sin un techo, un `xpToday` de `1e308`
 * guardado una vez ganaba todas las fusiones de ese día. Solo se usa para la meta,
 * que se cumple con cuarenta, así que el techo no le quita nada a nadie.
 */
export const MAX_XP_DEL_DIA = TOTAL_XP + DAILY_GOAL_XP + 50 * REVIEW_XP;

/** Lo ganado en el día, sin pasar del techo de lo posible. */
function alTecho(xp: number): number {
  return Math.min(MAX_XP_DEL_DIA, xp);
}

/**
 * Las cuatro cosas que cuentan como componer.
 *
 * Son cuatro y no una porque componer no tiene final: una unidad se termina, y
 * una canción se deja. Lo que sí tiene son **momentos en los que has decidido
 * algo**, y esos son los que se premian. Ninguno se puede conseguir mirando la
 * pantalla:
 *
 * - `parte`: le has dicho a una parte qué papel hace —estrofa, estribillo, puente—.
 * - `cancion`: has guardado una canción.
 * - `salida`: te has quedado con una de las que propuso la IA.
 * - `oido`: has metido en la canción un acorde que oyó el micro.
 *
 * `parte` premia decir qué es lo que acabas de tocar, y no «tener cuatro
 * compases»: tener compases pasa solo, decidir que eso es el estribillo es una
 * decisión. Además es la que hace que el modelo sepa qué le estás pidiendo
 * —`SectionRole` en `song.ts`—, así que es la que más mejora lo que te devuelve.
 *
 * `oido` vale la mitad que los demás y está a propósito: es el más barato de
 * repetir —se toca un acorde y se confirma— y el que más cerca está de lo que
 * esta aplicación quiere que hagas, así que se premia sin convertirlo en la vía
 * rápida.
 */
export type ComposeDeed = 'parte' | 'cancion' | 'salida' | 'oido' | 'ensayo' | 'ensayo-limpio';

export const COMPOSE_XP: Readonly<Record<ComposeDeed, number>> = {
  parte: 10,
  cancion: 15,
  salida: 10,
  oido: 5,
  // Tocarse la canción entera contra el metrónomo es practicar tanto como
  // escribirla, así que vale lo mismo que una parte. **Y vale igual salga como
  // salga**: quien la toca entera fallando la mitad es justo quien más
  // practicó, y pagarle menos sería poner la nota de corte que este proyecto
  // decidió no tener ([adr/0007](../../../docs/adr/0007-elegir-por-donde-empezar.md)).
  ensayo: 10,
  'ensayo-limpio': 10,
};

/**
 * Lo más que puede dar componer en un día.
 *
 * Es la meta diaria entera, y eso es la decisión: **una tarde componiendo vale
 * tanto como una tarde de unidades.** Decir lo contrario —que solo el temario
 * cuenta de verdad— convertiría la mitad que más importa de esta aplicación en
 * un entretenimiento sin marcador.
 *
 * Que sea un tope y no una barra libre es lo que separa «he compuesto» de «he
 * pulsado guardar». Pasado el tope se sigue componiendo igual y el día sigue
 * contando para la racha: lo único que deja de subir es el número.
 */
export const MAX_COMPOSE_XP = DAILY_GOAL_XP;

export function isUnitDone(progress: Progress, unitId: string): boolean {
  return progress.done.includes(unitId);
}

/** Si la unidad tiene su reto ganado (adr/0258). */
export function estaRedonda(progress: Progress, unitId: string): boolean {
  return progress.redondas.includes(unitId);
}

/**
 * Redondea una unidad: su reto se ha ganado. **Solo una hecha se redondea**, y una vez:
 * con la unidad sin hacer o ya redonda devuelve el mismo avance, para que quien
 * llama sepa que no hay nada que guardar. No toca el XP, la racha ni el día: el
 * reto no se paga, se luce (adr/0258).
 */
export function redondearUnidad(progress: Progress, unitId: string): Progress {
  if (!isUnitDone(progress, unitId) || estaRedonda(progress, unitId)) {
    return progress;
  }
  return { ...progress, redondas: [...progress.redondas, unitId] };
}

/**
 * Dónde se ha puesto quien estudia: el índice de la primera unidad de su curso de
 * partida.
 *
 * Cero si no ha elegido nada, y cero también si eligió un curso que ya no existe:
 * ante la duda, por el principio, que es el único sitio que seguro se entiende.
 */
export function startIndex(progress: Progress): number {
  if (progress.startCourse === null) {
    return 0;
  }
  const course = COURSES.find((candidate) => candidate.id === progress.startCourse);
  const first = course?.units[0]?.id;
  if (first === undefined) {
    return 0;
  }
  const index = UNIT_ORDER.indexOf(first);
  /* v8 ignore next -- la primera unidad de un curso esta siempre en el orden del temario */
  return index < 0 ? 0 : index;
}

/**
 * Elige por dónde empezar. Un curso que no existe deja el avance como estaba.
 *
 * No borra nada ni da nada por hecho: mover el punto de partida solo cambia qué
 * está abierto.
 */
export function startAt(progress: Progress, courseId: string | null, at: string): Progress {
  if (courseId !== null && !COURSES.some((course) => course.id === courseId)) {
    return progress;
  }
  if (progress.startCourse === courseId) {
    return progress;
  }
  // El instante entra por parámetro y no se lee aquí de un reloj, como en el
  // resto del dominio: así esto se prueba sin esperar ni un milisegundo real.
  return { ...progress, startCourse: courseId, startCourseAt: at };
}

/**
 * Si una unidad está abierta.
 *
 * Dos reglas y en este orden:
 *
 * 1. **Tu punto de partida y todo lo que va antes está abierto.** Lo de antes
 *    porque quien empieza en el Profesional tiene que poder bajar a mirar los
 *    grados el día que se pierda, y cerrárselo sería castigarle por haberse
 *    puesto una meta alta.
 * 2. **De tu punto de partida en adelante, una detrás de otra.** Ahí la escalera
 *    sigue intacta: cada curso usa solo lo explicado antes, y dejar entrar a las
 *    sustituciones sin haber visto las funciones no es libertad, es un curso que
 *    no se entiende.
 */
export function isUnitUnlocked(progress: Progress, unitId: string): boolean {
  const index = UNIT_ORDER.indexOf(unitId);
  if (index < 0) {
    return false;
  }
  if (index <= startIndex(progress)) {
    return true;
  }
  return isUnitDone(progress, UNIT_ORDER[index - 1]!);
}

/**
 * La unidad por la que seguir: la primera sin hacer **desde donde te pusiste**.
 *
 * Desde donde te pusiste y no desde el principio: a quien eligió empezar en el
 * Profesional, mandarle a «qué es un grado» sería deshacer su decisión en el
 * primer clic. Cuando ya no queda nada por delante sí se ofrece lo que se saltó,
 * que a esas alturas es lo único que falta.
 */
export function nextUnit(progress: Progress): string | null {
  const desde = startIndex(progress);
  const adelante = UNIT_ORDER.slice(desde).find((id) => !isUnitDone(progress, id));
  return adelante ?? UNIT_ORDER.find((id) => !isUnitDone(progress, id)) ?? null;
}

export function courseCompletion(progress: Progress, course: Course): number {
  if (course.units.length === 0) {
    return 1;
  }
  const done = course.units.filter((unit) => isUnitDone(progress, unit.id)).length;
  return done / course.units.length;
}

export function isCourseDone(progress: Progress, course: Course): boolean {
  return course.units.every((unit) => isUnitDone(progress, unit.id));
}

/** Un curso se abre cuando alguna de sus unidades está abierta. */
export function isCourseUnlocked(progress: Progress, course: Course): boolean {
  return course.units.some((unit) => isUnitUnlocked(progress, unit.id));
}

export function isGradeDone(progress: Progress, grade: GradeId): boolean {
  return COURSES.filter((course) => course.grade === grade).every((course) =>
    isCourseDone(progress, course),
  );
}

/** De 0 a 1 sobre todo el temario. */
export function overallCompletion(progress: Progress): number {
  /* v8 ignore next -- el temario tiene XP; el cero es solo para no dividir por nada si se quedara vacio */
  return TOTAL_XP === 0 ? 0 : Math.min(1, progress.xp / TOTAL_XP);
}

/**
 * Diferencia en días entre dos fechas `AAAA-MM-DD`.
 *
 * Se comparan a mediodía UTC y no a medianoche: así un cambio de horario de
 * verano no convierte dos días seguidos en el mismo día ni en tres.
 */
/**
 * La racha después de practicar en `day`.
 *
 * Practicar dos veces el mismo día no suma: la racha cuenta días, no sesiones.
 * Saltarse uno la reinicia a uno, no a cero, porque hoy sí has practicado.
 */
export function streakAfter(progress: Progress, day: string): number {
  if (progress.lastDay === null) {
    return 1;
  }
  const gap = daysBetween(progress.lastDay, day);
  if (Number.isNaN(gap) || gap < 0) {
    return progress.streak;
  }
  if (gap === 0) {
    return Math.max(1, progress.streak);
  }
  return gap === 1 ? progress.streak + 1 : 1;
}

export interface CompleteOptions {
  /** Si se acertó todo a la primera, para la medalla de no fallar. */
  readonly flawless?: boolean;
}

/**
 * Cierra una unidad y devuelve el progreso nuevo.
 *
 * Repetir una unidad ya hecha no suma XP ni toca la racha: el temario se
 * puede repasar cuantas veces se quiera, pero el avance se gana una vez.
 */
export function completeUnit(
  progress: Progress,
  unitId: string,
  day: string,
  { flawless = false }: CompleteOptions = {},
): Progress {
  const found = findUnit(unitId);
  if (found === null || isUnitDone(progress, unitId)) {
    return progress;
  }
  return cerrarUnidad(progress, found, day, flawless, found.unit.xp);
}

/**
 * Apunta la unidad como hecha. `xpDeHoy` es lo que suma a la meta del día: la
 * unidad entera si se cierra de golpe, o solo su última lección si las otras dos
 * ya sumaron lo suyo. El XP del temario suma la unidad entera en los dos casos.
 */
function cerrarUnidad(
  progress: Progress,
  found: { readonly course: Course; readonly unit: Unit },
  day: string,
  flawless: boolean,
  xpDeHoy: number,
): Progress {
  const done = [...progress.done, found.unit.id];
  const streak = streakAfter(progress, day);
  const next: Progress = {
    ...progress,
    done,
    xp: progress.xp + found.unit.xp,
    streak,
    bestStreak: Math.max(progress.bestStreak, streak),
    lastDay: day,
    xpToday: alTecho(xpEarnedOn(progress, day) + xpDeHoy),
    // Hecha, sus lecciones ya no se apuntan aparte: una unidad hecha tiene las tres.
    lecciones: sinLaUnidad(progress.lecciones, found.unit.id),
  };

  return { ...next, badges: awardBadges(next, found.course, found.unit.kind, flawless) };
}

function sinLaUnidad(
  lecciones: Readonly<Record<string, number>>,
  unitId: string,
): Readonly<Record<string, number>> {
  if (!(unitId in lecciones)) {
    return lecciones;
  }
  return Object.fromEntries(Object.entries(lecciones).filter(([id]) => id !== unitId));
}

/** Cuántas lecciones lleva hechas de una unidad: las tres si la unidad está hecha. */
export function leccionesHechas(progress: Progress, unitId: string): number {
  if (isUnitDone(progress, unitId)) {
    return LECCIONES_POR_UNIDAD;
  }
  return progress.lecciones[unitId] ?? 0;
}

/**
 * Lo que suma a la meta del día cada lección de una unidad: un tercio para cada
 * una, y lo que sobre de dividir, a la última. Las tres suman lo que vale la
 * unidad, así que hacerla por lecciones o de golpe da lo mismo.
 */
export function xpDeLaLeccion(unit: Unit, leccion: number): number {
  const tercio = Math.floor(unit.xp / LECCIONES_POR_UNIDAD);
  return leccion === LECCIONES_POR_UNIDAD - 1
    ? unit.xp - tercio * (LECCIONES_POR_UNIDAD - 1)
    : tercio;
}

/**
 * Apunta hecha una lección de una unidad (0 Aprende, 1 Practica, 2 Úsalo).
 *
 * **En orden y una vez**: la que no toca —repetir una ya hecha, saltarse una— deja
 * el avance como estaba, igual que repetir una unidad hecha. Hacer una cuenta
 * como practicar: alarga la racha y suma su parte a la meta del día, pero **no**
 * al XP del temario, que sale de las unidades hechas y se recalcula al leer el
 * avance; la unidad entera lo suma al cerrar la tercera.
 */
export function completarLeccion(
  progress: Progress,
  unitId: string,
  leccion: number,
  day: string,
  { flawless = false }: CompleteOptions = {},
): Progress {
  const found = findUnit(unitId);
  if (found === null || leccion !== leccionesHechas(progress, unitId)) {
    return progress;
  }
  const xpDeHoy = xpDeLaLeccion(found.unit, leccion);
  if (leccion === LECCIONES_POR_UNIDAD - 1) {
    return cerrarUnidad(progress, found, day, flawless, xpDeHoy);
  }

  const streak = streakAfter(progress, day);
  const xpToday = alTecho(xpEarnedOn(progress, day) + xpDeHoy);
  const badges = new Set<BadgeId>(progress.badges);
  medallasDelDia(badges, streak, xpToday, progress.metaDiaria);
  return {
    ...progress,
    streak,
    bestStreak: Math.max(progress.bestStreak, streak),
    lastDay: day,
    xpToday,
    lecciones: { ...progress.lecciones, [unitId]: leccion + 1 },
    badges: orderBadges(badges),
  };
}

/**
 * Qué medallas toca dar con el progreso ya actualizado.
 *
 * Se calculan desde el estado y no se acumulan a mano: así una medalla no puede
 * quedarse sin dar porque alguien olvidó comprobarla en un camino concreto.
 */
function awardBadges(
  progress: Progress,
  course: Course,
  kind: UnitKind,
  flawless: boolean,
): readonly BadgeId[] {
  const badges = new Set<BadgeId>(progress.badges);

  badges.add('primer-paso');

  const playsDone = progress.done.filter((id) => findUnit(id)?.unit.kind === 'play').length;
  if (kind === 'play') {
    badges.add('primera-escala');
    if (playsDone >= 5) {
      badges.add('cinco-escalas');
    }
  }
  // «Sin un fallo» la dan también las de oído: es contestar sin errar, y
  // reconocer tres acordes seguidos cuesta más que contestar tres preguntas.
  if (flawless && kind !== 'play') {
    badges.add('sin-fallar');
  }
  if (isCourseDone(progress, course)) {
    badges.add('curso-completo');
  }
  if (isGradeDone(progress, 'elemental')) {
    badges.add('elemental-superado');
  }
  if (isGradeDone(progress, 'profesional')) {
    badges.add('profesional-superado');
  }
  medallasDelDia(badges, progress.streak, progress.xpToday, progress.metaDiaria);

  return orderBadges(badges);
}

/**
 * Las dos medallas que no dependen de qué hiciste, sino de cuánto llevas hoy.
 *
 * **En un solo sitio a propósito.** Las reglas —siete días seguidos, y llegar a
 * la meta del día— estaban escritas tres veces: al terminar una unidad, al
 * repasar y al componer. Tres copias de una regla son tres sitios donde cambiar
 * el siete y olvidarse de uno, y una medalla que deja de saltar donde debería no
 * la echa de menos ningún test.
 */
function medallasDelDia(
  badges: Set<BadgeId>,
  streak: number,
  xpToday: number,
  meta: MetaDiaria,
): void {
  if (streak >= 7) {
    badges.add('racha-siete');
  }
  // La meta que eligió quien estudia, no la de partida: con la Suave se gana con
  // veinte, y con la Intensa pide sesenta.
  if (xpToday >= meta) {
    badges.add('meta-diaria');
  }
}

/**
 * En el orden del catálogo, para que la lista no baile según el orden en que se
 * hayan ganado.
 */
function orderBadges(badges: ReadonlySet<BadgeId>): readonly BadgeId[] {
  return BADGES.filter((badge) => badges.has(badge.id)).map((badge) => badge.id);
}

/**
 * La racha vista hoy, sin tocar nada.
 *
 * La guardada es la del último día que se practicó. Si desde entonces ha pasado
 * más de un día, ya está rota aunque el número siga guardado, y enseñarla como
 * viva sería mentir.
 */
export function currentStreak(progress: Progress, today: string): number {
  if (progress.lastDay === null) {
    return 0;
  }
  const gap = daysBetween(progress.lastDay, today);
  if (Number.isNaN(gap) || gap < 0) {
    return progress.streak;
  }
  return gap <= 1 ? progress.streak : 0;
}

/**
 * Lo ganado en un día concreto.
 *
 * El progreso solo guarda el XP del último día con actividad, no un diario
 * entero. Preguntar por otro día devuelve cero, que es la verdad que se puede
 * afirmar: no hay constancia de nada. Guardar el histórico completo sería
 * guardar un dato que nadie ha pedido enseñar todavía.
 */
export function xpEarnedOn(progress: Progress, day: string): number {
  return progress.lastDay === day ? progress.xpToday : 0;
}

/** Cuánto llevas de la meta de hoy, de 0 a 1. La meta, la elegida si no se dice otra. */
export function goalCompletion(
  progress: Progress,
  day: string,
  goal: number = progress.metaDiaria,
): number {
  if (goal <= 0) {
    return 1;
  }
  return Math.min(1, xpEarnedOn(progress, day) / goal);
}

export function isGoalMet(
  progress: Progress,
  day: string,
  goal: number = progress.metaDiaria,
): boolean {
  return xpEarnedOn(progress, day) >= goal;
}

/**
 * Elige la meta del día. Lo que no es una de las tres deja el avance como estaba.
 *
 * El instante entra por parámetro, como en `startAt`: así se prueba sin reloj, y
 * al juntar dos aparatos gana la meta que se eligió la última.
 */
export function elegirMetaDiaria(progress: Progress, meta: number, at: string): Progress {
  const elegida = asMetaDiaria(meta);
  if (elegida === null || elegida === progress.metaDiaria) {
    return progress;
  }
  return { ...progress, metaDiaria: elegida, metaDiariaAt: at };
}

/** Cómo está la racha vista hoy, para decirla sin castigar. */
export interface ComoVaLaRacha {
  /** Los días seguidos que siguen vivos hoy. */
  readonly dias: number;
  /** La racha más larga que se ha tenido. Perder la de ahora no la toca. */
  readonly record: number;
  /**
   * Si hoy se vuelve tras un hueco: se había practicado, y la última vez fue antes
   * de ayer. La pantalla lo dice como «Has vuelto», no como una racha perdida.
   */
  readonly hasVuelto: boolean;
}

/**
 * La racha de hoy, contada para que **perderla no se castigue**.
 *
 * Sin protector de racha y sin apuestas (adr/0162): lo que se dice al volver tras
 * un hueco es que la racha empieza hoy otra vez y que el récord sigue siendo el
 * mismo. Después de practicar hoy ya no es una vuelta: es el primer día de la
 * racha nueva.
 */
export function comoVaLaRacha(progress: Progress, today: string): ComoVaLaRacha {
  const gap = progress.lastDay === null ? Number.NaN : daysBetween(progress.lastDay, today);
  return {
    dias: currentStreak(progress, today),
    record: progress.bestStreak,
    hasVuelto: gap > 1,
  };
}

/** Apunta que se ha fallado una pregunta, para que vuelva en el repaso. */
export function missQuestion(
  progress: Progress,
  unitId: string,
  index: number,
  day: string,
): Progress {
  return { ...progress, review: recordMiss(progress.review, unitId, index, day) };
}

/**
 * Apunta que se ha acertado una pregunta que estaba pendiente.
 *
 * Acertar algo que no estaba en la cola no cambia nada: la cola es de lo que se
 * falló, no un historial de todo lo contestado.
 */
export function hitQuestion(
  progress: Progress,
  unitId: string,
  index: number,
  day: string,
): Progress {
  return { ...progress, review: recordHit(progress.review, unitId, index, day) };
}

export interface ReviewDoneOptions {
  /** Si al terminar no quedaba nada pendiente para hoy. */
  readonly cleared?: boolean;
}

/**
 * Cierra una sesión de repaso.
 *
 * Repasar cuenta como practicar: mantiene la racha y suma a la meta del día.
 * Lo que no hace es subir el XP del temario, porque repasar no avanza el
 * temario: son diez XP que cuentan para hoy y desaparecen mañana. Si repasar
 * sumase al total, el marcador diría que llevas medio Profesional hecho por
 * haber repasado mucho el Elemental.
 */
export function practiceReview(
  progress: Progress,
  day: string,
  { cleared = false }: ReviewDoneOptions = {},
): Progress {
  const streak = streakAfter(progress, day);
  const xpToday = alTecho(xpEarnedOn(progress, day) + REVIEW_XP);

  const badges = new Set<BadgeId>(progress.badges);
  if (cleared) {
    badges.add('repaso-al-dia');
  }
  medallasDelDia(badges, streak, xpToday, progress.metaDiaria);

  return {
    ...progress,
    streak,
    bestStreak: Math.max(progress.bestStreak, streak),
    lastDay: day,
    xpToday,
    badges: orderBadges(badges),
  };
}

/**
 * Lo que se llevaba ganado componiendo en un día concreto.
 *
 * Misma regla que `xpEarnedOn`: solo se sabe del último día con actividad, y de
 * cualquier otro la única verdad que se puede afirmar es cero.
 */
function composeEarnedOn(progress: Progress, day: string): number {
  return progress.lastDay === day ? progress.composeToday : 0;
}

/** Lo que todavía puede dar componer hoy. Cero cuando ya se llegó al tope. */
function composeRoomOn(progress: Progress, day: string): number {
  return Math.max(0, MAX_COMPOSE_XP - composeEarnedOn(progress, day));
}

/**
 * Apunta que se ha compuesto algo.
 *
 * Componer cuenta como practicar, exactamente igual que repasar: **mantiene la
 * racha y suma a la meta del día, y no toca el XP del temario.** Lo segundo no es
 * un olvido, es lo único que puede ser: `mergeProgress` y `parseProgress`
 * recalculan `xp` desde las unidades hechas, así que cualquier XP que se sumara
 * ahí desaparecería en cuanto alguien entrara en su cuenta desde otro aparato.
 * Y aunque se pudiera, no debería: el temario mide el temario.
 *
 * Pasado el tope del día el hecho sigue valiendo para la racha y ya no suma
 * puntos. Es deliberado: quien lleve cuatro horas componiendo no ha dejado de
 * practicar porque el contador esté lleno, y devolver el progreso sin tocar le
 * rompería la racha por haber compuesto de más.
 */
export function practiceCompose(progress: Progress, day: string, deed: ComposeDeed): Progress {
  const ganado = Math.min(COMPOSE_XP[deed], composeRoomOn(progress, day));
  const streak = streakAfter(progress, day);
  const xpToday = alTecho(xpEarnedOn(progress, day) + ganado);

  const badges = new Set<BadgeId>(progress.badges);
  if (deed === 'cancion') {
    badges.add('primera-cancion');
  }
  if (deed === 'oido') {
    badges.add('de-oido');
  }
  if (deed === 'salida') {
    badges.add('a-tu-manera');
  }
  // Un ensayo limpio es también un ensayo entero: se dan las dos, o tener la
  // difícil sin la fácil se lee como que falta una.
  if (deed === 'ensayo' || deed === 'ensayo-limpio') {
    badges.add('ensayo-entero');
  }
  if (deed === 'ensayo-limpio') {
    badges.add('ensayo-limpio');
  }
  medallasDelDia(badges, streak, xpToday, progress.metaDiaria);

  return {
    ...progress,
    streak,
    bestStreak: Math.max(progress.bestStreak, streak),
    lastDay: day,
    xpToday,
    composeToday: composeEarnedOn(progress, day) + ganado,
    badges: orderBadges(badges),
  };
}

/**
 * Junta el avance de la cuenta con el que hubiera en este navegador.
 *
 * Hace falta la primera vez que alguien entra en una cuenta desde un aparato
 * donde ya había estudiado sin cuenta: hay dos avances de verdad y ninguno se
 * puede tirar. Se queda lo mejor de cada uno —la unión de lo hecho, la racha más
 * larga, todas las medallas— porque nadie estudió de menos, y del XP del día se
 * queda el mayor en vez de la suma: sumar dos aparatos que estuvieron abiertos a
 * la vez inventaría trabajo que no se hizo.
 *
 * El XP total no se toca aquí: sale de las unidades hechas, y esas ya están
 * unidas.
 */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const done = [...new Set([...a.done, ...b.done])].filter((id) => findUnit(id) !== null);
  const lastDay =
    a.lastDay === null || (b.lastDay !== null && b.lastDay > a.lastDay) ? b.lastDay : a.lastDay;

  // La racha del que llegue más lejos, pero solo si es el que tiene el último
  // día: una racha de treinta días que se cortó hace un mes no es la racha viva.
  const streak =
    lastDay === null ? 0 : Math.max(currentStreak(a, lastDay), currentStreak(b, lastDay));

  return {
    done,
    /* v8 ignore next -- `done` ya viene filtrado contra el temario */
    xp: done.reduce((total, id) => total + (findUnit(id)?.unit.xp ?? 0), 0),
    streak,
    bestStreak: Math.max(a.bestStreak, b.bestStreak, streak),
    lastDay,
    badges: orderBadges(new Set([...a.badges, ...b.badges])),
    xpToday: lastDay === null ? 0 : Math.max(xpEarnedOn(a, lastDay), xpEarnedOn(b, lastDay)),
    // El mayor y no la suma, igual que `xpToday`: dos aparatos abiertos a la vez
    // sumarían un tope de componer que nadie llegó a gastar dos veces.
    composeToday:
      lastDay === null ? 0 : Math.max(composeEarnedOn(a, lastDay), composeEarnedOn(b, lastDay)),
    review: mergeReview(a.review, b.review),
    startCourse: mergeStartCourse(a, b),
    startCourseAt: mergeStartCourseAt(a, b),
    lecciones: mergeLecciones(a.lecciones, b.lecciones, done),
    ...mergeMeta(a, b),
    // Un acumulado, como lo hecho: lo redondeado en un aparato lo está en los dos.
    redondas: [...new Set([...a.redondas, ...b.redondas])].filter((id) => done.includes(id)),
  };
}

/**
 * Las lecciones a medias de los dos, quedándose con la que más lleva de cada
 * unidad. Lo hecho en uno y a medias en el otro está hecho: se suelta de aquí.
 */
function mergeLecciones(
  a: Readonly<Record<string, number>>,
  b: Readonly<Record<string, number>>,
  done: readonly string[],
): Readonly<Record<string, number>> {
  const juntas: Record<string, number> = {};
  for (const [unitId, hechas] of [...Object.entries(a), ...Object.entries(b)]) {
    if (!done.includes(unitId)) {
      juntas[unitId] = Math.max(juntas[unitId] ?? 0, hechas);
    }
  }
  return juntas;
}

/**
 * La meta que se eligió la última, con la misma regla que el punto de partida:
 * es algo que se dice, no algo que se acumula. Sin instante en ninguno, la de `a`.
 */
function mergeMeta(a: Progress, b: Progress): Pick<Progress, 'metaDiaria' | 'metaDiariaAt'> {
  const reciente = laMasReciente(a, b, (progress) => progress.metaDiariaAt) ?? a;
  return { metaDiaria: reciente.metaDiaria, metaDiariaAt: reciente.metaDiariaAt };
}

/**
 * De los dos puntos de partida, **el último que se eligió**.
 *
 * Antes era «el que abre más camino», y eso convertía el desplegable en uno de
 * sentido único: elegías un curso anterior, se subía, el servidor comparaba
 * índices, ganaba el de antes y el desplegable volvía solo al de siempre. Con la
 * cuenta abierta no había manera de retroceder el punto de partida, y no se veía
 * por qué —la pantalla no decía nada, simplemente se deshacía—.
 *
 * El error era tratar una preferencia como si fuera un acumulado. El XP, las
 * unidades hechas y las medallas son acumulados y ahí «lo mejor de cada lado» es
 * lo correcto: nada de eso se elige, se gana. Un punto de partida se **dice**, y
 * lo que hay que respetar de algo que se dice es lo último.
 *
 * Sin instante en ninguno de los dos —avance guardado antes de que esto
 * existiera— se decide como se decidía, por el que abre más camino: así lo viejo
 * no cambia de sentido por haberse actualizado.
 */
function mergeStartCourse(a: Progress, b: Progress): string | null {
  const reciente = elMasReciente(a, b);
  if (reciente !== null) {
    return reciente.startCourse;
  }
  const ia = startIndex(a);
  const ib = startIndex(b);
  if (ia !== ib) {
    return ia > ib ? a.startCourse : b.startCourse;
  }
  return a.startCourse ?? b.startCourse;
}

/** El instante del punto de partida que gane, para que no se pierda al fusionar. */
function mergeStartCourseAt(a: Progress, b: Progress): string | null {
  const reciente = elMasReciente(a, b);
  if (reciente !== null) {
    return reciente.startCourseAt;
  }
  return a.startCourseAt ?? b.startCourseAt;
}

/**
 * Cuál de los dos eligió su punto de partida más tarde, o nulo si no se sabe.
 *
 * **Tener instante gana a no tenerlo**, y no es una preferencia arbitraria: el
 * instante solo se escribe al elegir, así que uno que lo tenga se eligió después
 * de que esto existiera, y uno que no, antes. Está ordenado aunque no lo parezca.
 *
 * Sin esa regla, cada avance ya guardado se llevaba **un primer retroceso
 * fallido**: lo del servidor no tenía instante, lo nuevo sí, no había con qué
 * comparar y volvía a decidir el índice. El desplegable rebotaba una vez y a la
 * segunda funcionaba, que es peor que fallar siempre —parece cosa de suerte—.
 *
 * El precio son dos aparatos con versiones distintas: el viejo elige más tarde y
 * pierde, porque no sabe decir cuándo lo hizo. Dura lo que tarde en actualizarse,
 * y se arregla volviendo a elegir.
 */
function elMasReciente(a: Progress, b: Progress): Progress | null {
  return laMasReciente(a, b, (progress) => progress.startCourseAt);
}

/** De dos avances, el que dijo más tarde lo que mide `instante`, o nulo si no se sabe. */
function laMasReciente(
  a: Progress,
  b: Progress,
  instante: (progress: Progress) => string | null,
): Progress | null {
  const ia = instante(a);
  const ib = instante(b);
  if (ia === null && ib === null) {
    return null;
  }
  if (ia === null) {
    return b;
  }
  if (ib === null) {
    return a;
  }
  const ta = Date.parse(ia);
  const tb = Date.parse(ib);
  return ta === tb ? null : ta > tb ? a : b;
}

function asStrings(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function asCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

/** Cuántos sitios tiene una unidad a los que la cola de repaso puede apuntar. */
export type ContarPosiciones = (unit: Unit) => number;

function asReviewQueue(
  value: unknown,
  posiciones?: ContarPosiciones,
  manana?: string,
): ReviewQueue {
  if (!Array.isArray(value)) {
    return EMPTY_REVIEW;
  }
  return value.flatMap((raw): ReviewItem[] => {
    if (typeof raw !== 'object' || raw === null) {
      return [];
    }
    const item = raw as Record<string, unknown>;
    const unitId = item['unitId'];
    const index = item['index'];
    // Una pregunta de una unidad retirada no se puede volver a generar, así que
    // no se puede repasar: se suelta en vez de quedarse como deuda eterna.
    const unit = typeof unitId === 'string' ? findUnit(unitId)?.unit : undefined;
    if (unit === undefined) {
      return [];
    }
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) {
      return [];
    }
    // Y por lo mismo, una posición que su lección ya no tiene, cuando quien lee
    // sabe contarlas (`posiciones.ts`).
    if (posiciones !== undefined && index >= posiciones(unit)) {
      return [];
    }
    return [
      {
        unitId: unit.id,
        index,
        seenOn: diaCreible(item['seenOn'], manana) ?? '1970-01-01',
        hits: Math.min(asCount(item['hits']), MASTERED_HITS - 1),
      },
    ];
  });
}

/**
 * El avance **sin lo de la cola de repaso que apunta a una pregunta que su lección
 * ya no tiene**. Es lo mismo que suelta `parseProgress` cuando sabe contar, hecho
 * aparte para el navegador: quien lee el avance no puede contar —pesa el temario
 * entero—, pero la pantalla del repaso ya genera las lecciones y sí puede.
 *
 * Devuelve el mismo avance si no hay nada que soltar, para que quien lo llama sepa
 * que no tiene que guardar.
 */
export function sinPosicionesMuertas(progress: Progress, posiciones: ContarPosiciones): Progress {
  const vivas = progress.review.filter((item) => {
    const unit = findUnit(item.unitId)?.unit;
    return unit !== undefined && item.index < posiciones(unit);
  });
  return vivas.length === progress.review.length ? progress : { ...progress, review: vivas };
}

/**
 * Interpreta un avance guardado y lo deja consistente.
 *
 * Vive en el dominio porque protege dos puertas distintas y ninguna de las dos
 * es de fiar: lo que hay en el `localStorage` de un navegador —que cualquiera
 * puede editar— y lo que hay en la base de datos, que pudo escribirlo una
 * versión anterior del temario. La misma función para las dos, o la que se quede
 * sin repasar es por la que entrará la incoherencia.
 *
 * El XP no se lee de lo guardado: se recalcula desde las unidades hechas.
 * Guardarlo y leerlo por separado permite que las dos cosas se contradigan, y
 * entonces la barra de avance dice una cosa y la lista de unidades otra. El XP
 * del día sí se lee, porque no hay de dónde recalcularlo, pero sin pasar de
 * `MAX_XP_DEL_DIA`.
 *
 * `posiciones`, si llega, suelta además lo de la cola de repaso que apunta a una
 * pregunta que su lección ya no tiene. **Es opcional por el peso**: contarlas
 * obliga a generar las lecciones, y eso metía el texto del temario entero en
 * cada pantalla que lee el avance —el camino, la cuenta— sin enseñar ni una
 * pregunta. Lo pasa el servidor, que no viaja al navegador; y como quien tiene
 * cola de repaso tiene plan y cuenta, su navegador recibe la cola ya limpia en
 * cuanto sincroniza.
 *
 * `hoy`, si llega, es el día del servidor en UTC, y con él **ninguna fecha puede
 * ser posterior a mañana** ni una racha más larga que los días que lleva existiendo
 * la aplicación. Lo pasa el servidor por lo mismo que `posiciones`: el dominio no
 * lee relojes, y el navegador no tiene uno del que fiarse. Sin esto, una fecha
 * inventada subida una vez ganaba todas las fusiones siguientes y no había forma de
 * arreglarla ([adr/0116](../../../docs/adr/0116-el-avance-que-sube-se-comprueba.md)).
 * Como lo guardado también pasa por aquí al leerse, lo envenenado antes de esto se
 * repara en la siguiente subida.
 */
export function parseProgress(raw: unknown, posiciones?: ContarPosiciones, hoy?: string): Progress {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return EMPTY_PROGRESS;
  }
  const record = raw as Record<string, unknown>;
  const manana = hoy === undefined ? undefined : diaSiguiente(hoy);

  const known = new Set(UNIT_ORDER);
  const done = [...new Set(asStrings(record['done']).filter((id) => known.has(id)))];
  /* v8 ignore next -- la linea de arriba ya descarta lo que no esta en el temario */
  const xp = done.reduce((total, id) => total + (findUnit(id)?.unit.xp ?? 0), 0);

  const lastDay = diaCreible(record['lastDay'], manana);
  // La racha más larga posible acaba hoy y empezó el primer día. Sin `hoy` no hay
  // con qué medirla: el navegador se cree lo suyo, y el servidor lo recorta al subir.
  const tope = manana === undefined ? Infinity : Math.max(1, daysBetween(PRIMER_DIA, manana) + 1);
  const streak = Math.min(tope, asCount(record['streak']));

  const base: Progress = {
    done,
    xp,
    // Sin último día no puede haber racha: sería una racha que no empezó nunca.
    streak: lastDay === null ? 0 : streak,
    // Ni mejor racha: sin un día practicado no ha habido ninguna.
    bestStreak:
      lastDay === null ? 0 : Math.min(tope, Math.max(asCount(record['bestStreak']), streak)),
    lastDay,
    badges: [],
    // Y sin último día tampoco puede haber XP de hoy.
    xpToday: lastDay === null ? 0 : alTecho(asCount(record['xpToday'])),
    // Acotado al tope: lo guardado viene de un `localStorage` que cualquiera
    // puede editar, y un número mayor que el tope dejaría `composeRoomOn` sin
    // sentido en vez de simplemente a cero.
    composeToday: lastDay === null ? 0 : Math.min(MAX_COMPOSE_XP, asCount(record['composeToday'])),
    review: asReviewQueue(record['review'], posiciones, manana),
    startCourse: asCourseId(record['startCourse']),
    startCourseAt: asInstante(record['startCourseAt'], manana),
    lecciones: asLecciones(record['lecciones'], done),
    metaDiaria: asMetaDiaria(record['metaDiaria']) ?? DAILY_GOAL_XP,
    metaDiariaAt: asInstante(record['metaDiariaAt'], manana),
    // Solo las hechas: lo guardado antes de que hubiera reto no trae el campo.
    redondas: [...new Set(asStrings(record['redondas']).filter((id) => done.includes(id)))],
  };

  return { ...base, badges: medallasCreibles(base, new Set(asStrings(record['badges']))) };
}

/**
 * Un día de verdad y no posterior a mañana, o nulo.
 *
 * Sin `manana` solo se mira que exista. Con él, además, que no venga del futuro:
 * la fusión se queda con el último día mayor, así que una fecha adelantada ganaba a
 * todas las de verdad mientras no llegara ese día.
 */
function diaCreible(value: unknown, manana: string | undefined): string | null {
  if (!isDay(value)) {
    return null;
  }
  return manana !== undefined && value > manana ? null : value;
}

/**
 * Las medallas que el avance puede tener, en el orden del catálogo.
 *
 * **Se suman las que el avance demuestra** —unidades hechas, cursos y grados
 * cerrados, la racha de siete—: terminar un curso en otro aparato trae su medalla
 * sola. **Y de las que llegan se quedan las posibles**, no solo las que hoy se
 * pueden demostrar:
 *
 * - Todas piden haber practicado algún día (`lastDay`): no hay forma de ganar una
 *   sin que quede apuntado.
 * - Las de unidades y cursos piden alguna unidad hecha, y «sin un fallo» una que no
 *   sea de tocar. **No piden que el curso siga cerrado**, y es a propósito: el
 *   temario se reescribe (adr/0096) y una unidad retirada deja un curso a medias que
 *   se cerró de verdad. Lo que se ganó, se ganó.
 * - La de siete días pide una mejor racha de siete, que nunca baja.
 *
 * Exigir más —que cada medalla se pueda volver a demostrar— borraría las de verdad
 * de quien estudió con el temario de antes, y las que no dejan rastro (componer,
 * ensayar, repasar, la meta de un día) de todo el mundo en la siguiente subida. Una
 * medalla no abre nada ni cuenta para nada: lo que se protege es que el avance no
 * diga algo imposible (adr/0116).
 */
function medallasCreibles(progress: Progress, guardadas: ReadonlySet<string>): readonly BadgeId[] {
  const tocadas = progress.done.filter((id) => findUnit(id)?.unit.kind === 'play').length;
  const demostradas = new Set<BadgeId>();
  if (progress.done.length > 0) {
    demostradas.add('primer-paso');
  }
  if (tocadas > 0) {
    demostradas.add('primera-escala');
  }
  if (tocadas >= 5) {
    demostradas.add('cinco-escalas');
  }
  if (COURSES.some((course) => isCourseDone(progress, course))) {
    demostradas.add('curso-completo');
  }
  if (isGradeDone(progress, 'elemental')) {
    demostradas.add('elemental-superado');
  }
  if (isGradeDone(progress, 'profesional')) {
    demostradas.add('profesional-superado');
  }
  if (progress.bestStreak >= 7) {
    demostradas.add('racha-siete');
  }

  const conUnidades = progress.done.length > 0;
  const posible: Readonly<Record<BadgeId, boolean>> = {
    'primer-paso': conUnidades,
    'primera-escala': conUnidades,
    'cinco-escalas': conUnidades,
    'sin-fallar': progress.done.some((id) => findUnit(id)?.unit.kind !== 'play'),
    'curso-completo': conUnidades,
    'elemental-superado': conUnidades,
    'profesional-superado': conUnidades,
    'primera-cancion': true,
    'de-oido': true,
    'a-tu-manera': true,
    'ensayo-entero': true,
    'ensayo-limpio': true,
    'racha-siete': progress.bestStreak >= 7,
    'repaso-al-dia': true,
    'meta-diaria': true,
  };

  return BADGES.map((badge) => badge.id).filter(
    (id) => demostradas.has(id) || (guardadas.has(id) && progress.lastDay !== null && posible[id]),
  );
}

/**
 * Un instante en ISO, o nulo.
 *
 * Se comprueba que sea una fecha de verdad y no solo que sea texto: esto viene de
 * un `localStorage` que cualquiera puede editar, y una cadena cualquiera haría que
 * la comparación de la fusión devolviera siempre falso sin decir por qué. Con
 * `manana`, además, que no pase de mañana.
 */
function asInstante(value: unknown, manana?: string): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const instante = Date.parse(value);
  if (Number.isNaN(instante)) {
    return null;
  }
  // Y no del futuro, por lo mismo que el último día: el punto de partida elegido
  // «más tarde» gana la fusión, y uno fechado en el año 9999 ganaría siempre.
  return manana !== undefined && instante > Date.parse(`${manana}T23:59:59.999Z`) ? null : value;
}

/**
 * Las lecciones a medias que se pueden creer: de unidades del temario que no
 * estén hechas, y entre una y dos. **Tres sin la unidad hecha no se cree**: la
 * tercera es la que cierra la unidad, y quedarse con un tres suelto sería una
 * unidad hecha sin su XP; se deja en dos y la tercera se vuelve a hacer.
 *
 * Lo guardado antes de que hubiera lecciones no trae el campo y sale vacío, que
 * es lo cierto: las hechas siguen en `done` con sus tres, y las demás no tenían
 * ninguna.
 */
function asLecciones(value: unknown, done: readonly string[]): Readonly<Record<string, number>> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }
  const lecciones: Record<string, number> = {};
  for (const [unitId, hechas] of Object.entries(value as Record<string, unknown>)) {
    const cuantas = Math.min(asCount(hechas), LECCIONES_POR_UNIDAD - 1);
    if (cuantas > 0 && findUnit(unitId) !== null && !done.includes(unitId)) {
      lecciones[unitId] = cuantas;
    }
  }
  return lecciones;
}

/** Una de las tres metas, o nulo. */
function asMetaDiaria(value: unknown): MetaDiaria | null {
  return METAS_DIARIAS.find((meta) => meta.xp === value)?.xp ?? null;
}

/** Un curso del temario, o nulo. Un curso retirado se olvida. */
function asCourseId(value: unknown): string | null {
  return typeof value === 'string' && COURSES.some((course) => course.id === value) ? value : null;
}
