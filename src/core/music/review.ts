/**
 * Lo que fallaste, para que vuelva.
 *
 * Una pregunta contestada mal y explicada se entiende en el momento y se olvida
 * en tres días. Esta es la cola que la trae de vuelta: dominio puro, sin reloj
 * —el día entra por parámetro, como en el resto del progreso— y sin texto.
 *
 * **Sin texto es la decisión que sostiene el fichero.** Una pregunta no se
 * guarda como frase sino como su sitio: la unidad y el número de pregunta dentro
 * de su lección. Las preguntas se generan en la tonalidad en la que estés, así
 * que guardar «¿Cuál es el V grado de Sol mayor?» daría una cola que no encaja
 * con nada en cuanto cambies de tonalidad. Guardando el sitio, el repaso se
 * vuelve a calcular en la tonalidad de hoy y sigue preguntando por lo mismo.
 *
 * **Y el sitio no se mueve: lo cierra un candado.** Reordenar, borrar o cambiar
 * una pregunta haría que el repaso preguntase otra cosa sin que fallase nada, así
 * que `huellas-del-repaso.test.ts` compara cada lista con la guardada en
 * `huellas-del-repaso.json` y solo deja añadir al final (adr/0173).
 */

import { daysBetween } from './days';

/** Una pregunta esperando repaso. */
export interface ReviewItem {
  readonly unitId: string;
  /** Qué pregunta de esa lección, por su posición. */
  readonly index: number;
  /** Último día en que se vio, `AAAA-MM-DD`. */
  readonly seenOn: string;
  /** Aciertos seguidos desde el último fallo. */
  readonly hits: number;
}

export type ReviewQueue = readonly ReviewItem[];

export const EMPTY_REVIEW: ReviewQueue = [];

/**
 * Cuántos días se espera tras cada acierto: 1, 3, 7, 16 y 35.
 *
 * **Espaciado de verdad**, y no los [0, 1] de antes. Con dos pasos —hoy y
 * mañana— la pregunta salía de la cola al segundo día, y a la semana no volvía
 * nada: era repasar, no recordar. Cada acierto alarga la espera más o menos al
 * doble, que es lo que mide la investigación de la práctica espaciada (Cepeda y
 * otros, 2006; la *half-life regression* de Duolingo, Settles y Meeder, 2016): lo
 * que se recuerda tras una espera larga se recuerda más tiempo.
 *
 * El argumento de antes —«una cola que no se vacía es una deuda»— sigue valiendo,
 * y se resuelve con un **tope diario** (`REPASO_DIARIO`), no acortando la espera.
 * El porqué y las alternativas, en
 * [adr/0162](../../../docs/adr/0162-el-repaso-se-espacia-de-verdad-y-la-practica-del-dia-es-gratis.md).
 */
export const REVIEW_INTERVALS: readonly number[] = [1, 3, 7, 16, 35];

/**
 * La espera según los aciertos que lleve: lo recién fallado, ninguna —toca hoy,
 * como siempre—, y después las de `REVIEW_INTERVALS`.
 */
const ESPERAS: readonly number[] = [0, ...REVIEW_INTERVALS];

/**
 * Con estos aciertos seguidos, la pregunta sale de la cola: uno por cada espera,
 * el último después de cinco semanas.
 *
 * Lo guardado con los dos pasos de antes sigue valiendo: un acierto de entonces
 * es el primero de ahora, y la pregunta vuelve al día siguiente como esperaba.
 */
export const MASTERED_HITS = ESPERAS.length;

/**
 * Tope de la cola.
 *
 * Sin tope, quien contesta a bulto durante un mes acumula cientos de preguntas
 * pendientes y el repaso se vuelve imposible de terminar. Al pasarse, se suelta
 * lo más viejo. Con la espera larga, una pregunta vive en la cola unos dos meses
 * (1 + 3 + 7 + 16 + 35 días), y por eso el tope subió de 60 a 150: con 60, quien
 * falla cinco al día perdía a las dos semanas lo que estaba a medio aprender.
 */
export const REVIEW_LIMIT = 150;

/**
 * Cuántas preguntas de la cola se repasan como mucho en un día.
 *
 * Es lo que deja que la espera sea larga sin que el repaso pese: un día de vuelta
 * tras una semana fuera no son cuarenta preguntas, son diez, y las demás esperan
 * a mañana —lo más viejo primero—.
 */
export const REPASO_DIARIO = 10;

function isSame(item: ReviewItem, unitId: string, index: number): boolean {
  return item.unitId === unitId && item.index === index;
}

/**
 * Apunta un fallo.
 *
 * Volver a fallar una pregunta que ya estaba en la cola no la duplica: la
 * reinicia. Lo que importa es que sigue sin saberse, no cuántas veces se ha
 * fallado.
 */
export function recordMiss(
  queue: ReviewQueue,
  unitId: string,
  index: number,
  day: string,
): ReviewQueue {
  const rest = queue.filter((item) => !isSame(item, unitId, index));
  const next: ReviewItem = { unitId, index, seenOn: day, hits: 0 };
  // El nuevo va al final y el recorte se hace por delante, así que lo que se
  // suelta al llegar al tope es siempre lo más antiguo.
  return [...rest, next].slice(-REVIEW_LIMIT);
}

/**
 * Apunta un acierto en repaso.
 *
 * Acertar algo que no estaba en la cola no hace nada: la cola es de lo que se
 * falló, no un historial de todo lo contestado.
 */
export function recordHit(
  queue: ReviewQueue,
  unitId: string,
  index: number,
  day: string,
): ReviewQueue {
  const found = queue.find((item) => isSame(item, unitId, index));
  if (found === undefined) {
    return queue;
  }
  const hits = found.hits + 1;
  if (hits >= MASTERED_HITS) {
    return queue.filter((item) => !isSame(item, unitId, index));
  }
  return queue.map((item) => (isSame(item, unitId, index) ? { ...item, seenOn: day, hits } : item));
}

/** Si a esa pregunta le toca hoy. */
export function isDue(item: ReviewItem, day: string): boolean {
  /* v8 ignore next -- el indice va recortado al ultimo de la lista, asi que siempre hay espera */
  const wait = ESPERAS[Math.min(item.hits, ESPERAS.length - 1)] ?? 0;
  const gap = daysBetween(item.seenOn, day);
  // Una fecha imposible no puede dejar una pregunta atrapada para siempre: si no
  // se puede calcular la espera, toca.
  return Number.isNaN(gap) || gap >= wait;
}

/**
 * Lo que toca repasar hoy, lo más viejo primero.
 *
 * Lo más viejo primero y no lo más reciente: lo que llevas más tiempo sin ver es
 * lo que está más cerca de olvidarse del todo.
 */
export function dueReview(queue: ReviewQueue, day: string): readonly ReviewItem[] {
  // Sobre una copia: ordenar la cola en su sitio sería mutar lo que nos han
  // pasado, y esto es dominio puro.
  return [...queue]
    .filter((item) => isDue(item, day))
    .sort((a, b) => (a.seenOn === b.seenOn ? a.index - b.index : a.seenOn < b.seenOn ? -1 : 1));
}

/**
 * Lo que toca repasar hoy **sin pasar del tope diario**: lo más viejo primero, y
 * solo lo que quede del tope.
 *
 * Lo ya repasado hoy se cuenta en la propia cola: es lo acertado hoy que sigue
 * dentro (`seenOn` de hoy y algún acierto). Lo que salió de la cola hoy por
 * dominarlo no se cuenta, y lo fallado hoy tampoco —un fallo de una lección se
 * apunta igual y no es un repaso—: el tope deja pasar alguna de más, nunca de
 * menos. Guardar un contador aparte daría otro número que subir y validar
 * (adr/0116) por una diferencia de dos o tres preguntas.
 */
export function repasoDeHoy(
  queue: ReviewQueue,
  day: string,
  tope: number = REPASO_DIARIO,
): readonly ReviewItem[] {
  const hechasHoy = queue.filter((item) => item.seenOn === day && item.hits > 0).length;
  return dueReview(queue, day).slice(0, Math.max(0, tope - hechasHoy));
}

/**
 * Una unidad está agrietada cuando tiene preguntas esperando repaso.
 *
 * Es lo que hace que el camino no sea una lista de cosas cerradas para siempre:
 * una unidad superada se agrieta y pide volver a pasar por ella.
 */
export function isUnitCracked(queue: ReviewQueue, unitId: string, day: string): boolean {
  return queue.some((item) => item.unitId === unitId && isDue(item, day));
}

export function crackedUnits(queue: ReviewQueue, day: string): readonly string[] {
  return [...new Set(dueReview(queue, day).map((item) => item.unitId))];
}

/**
 * Junta dos colas, quedándose con **lo último que se sabe** de cada pregunta.
 *
 * Se quedaba con lo peor —el mínimo de aciertos— y eso rompía el repaso entero
 * para quien tiene cuenta: al subir el avance, el servidor fusiona lo que llega
 * con lo que tenía guardado, así que **los aciertos volvían siempre al número de
 * antes**. Medido en el navegador: aciertas, la pregunta sube a un acierto, y al
 * terminar el repaso vuelve a cero. Con dos pasos para salir de la cola y un
 * contador que nunca sube, la cola no se vacía nunca, que es justo lo contrario
 * de lo que dice `REVIEW_INTERVALS`: «se puede llegar a tenerlo todo limpio, que
 * es lo que hace que apetezca».
 *
 * Ahora manda **la fecha más reciente**, que es la última vez que se vio de
 * verdad, y con la misma fecha manda el que más aciertos lleve. Es lo mismo que
 * hace el resto de `mergeProgress` —el máximo del XP de hoy, de la racha, la
 * unión de las medallas—; la cola era la única que iba al revés.
 *
 * Lo que se pierde: dos aparatos el mismo día, uno acertando y otro fallando, se
 * quedan con el acierto. Cuesta un día de espera de más, y la pregunta vuelve
 * igual; la regla de antes costaba la función entera.
 */
export function mergeReview(a: ReviewQueue, b: ReviewQueue): ReviewQueue {
  const merged = new Map<string, ReviewItem>();
  for (const item of [...a, ...b]) {
    const clave = `${item.unitId}#${item.index}`;
    const previo = merged.get(clave);
    if (previo === undefined) {
      merged.set(clave, item);
      continue;
    }
    // El que se vio más tarde manda: es el que sabe lo último. Con la misma
    // fecha no hay forma de ordenarlos, y entonces manda el que más lleva.
    const ultimo = item.seenOn > previo.seenOn ? item : previo;
    merged.set(clave, {
      unitId: item.unitId,
      index: item.index,
      seenOn: ultimo.seenOn,
      hits: item.seenOn === previo.seenOn ? Math.max(previo.hits, item.hits) : ultimo.hits,
    });
  }
  return [...merged.values()].slice(-REVIEW_LIMIT);
}
