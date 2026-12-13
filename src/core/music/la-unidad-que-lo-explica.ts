/**
 * Qué unidad del temario explica lo que hace una salida.
 *
 * Es el puente entre las dos mitades: componer propone un préstamo modal y
 * aprender lo enseña, y sin esto la unidad estaba a dos pantallas y había que
 * saber buscarla. Va en `core/` porque lo usa componer y lo tiene que poder
 * comprobar un test sin pantalla: que cada enlace lleva a una unidad que existe
 * **y que habla de eso** (`la-unidad-que-lo-explica.test.ts` lee la lección).
 *
 * **Se enlaza por el movimiento, no por el camino.** El movimiento es lo que la
 * salida declara compás a compás y lo que el dominio ha comprobado (`isMove`): un
 * «prestado del otro modo» es un préstamo de verdad. El camino —seguir, otro final,
 * contrastar— dice qué se ha hecho con la canción, no qué teoría hay dentro, y una
 * unidad elegida por él sería una suposición.
 *
 * **Y lo que no tiene unidad no se enlaza.** Un enlace a una unidad que habla de
 * otra cosa es peor que ninguno: quien lo pulsa busca la explicación y no la
 * encuentra, y deja de pulsar los demás.
 */

import { findUnit } from './curriculum';
import type { KeyMode } from './keys';
import type { DegreeSymbol } from './progressions';
import type { MoveId } from './salidas';

/** Una unidad que explica algo de una salida: adónde llevar y cómo nombrarla. */
export interface UnidadQueLoExplica {
  readonly id: string;
  readonly title: string;
}

/**
 * La unidad de cada movimiento, o nulo si el temario no lo enseña.
 *
 * Una función y no una cadena en dos casos, porque **el mismo movimiento es teoría
 * distinta según dónde caiga**:
 *
 * - `intercambio`, mayor por menor sin mover el bajo, en mayor solo cambia el IV
 *   por el iv —el préstamo del menor paralelo— y en menor la v por la V, que no es
 *   un préstamo sino la dominante de la armónica: lo dice la propia lección de
 *   intercambio modal, y lo enseña la del modo menor.
 * - `dominante`, su dominante delante, delante de la tónica es el V de siempre y
 *   delante de otro grado una secundaria. Mandar a «Dominantes secundarias» a quien
 *   ha recibido un V–I sería enseñarle un nombre que no es el suyo; el V–I es la
 *   cadencia perfecta.
 *
 * Sin unidad, a propósito:
 *
 * - `cambio-rapido`: el temario da la forma del blues —el de jazz trae el IV en el
 *   compás 2— pero ninguna lección dice que ese compás se pueda cambiar, ni por qué.
 * - `vaiven`: el giro del vamp de funk no sale en ninguna lección.
 */
const UNIDAD_DEL_MOVIMIENTO: Readonly<
  Record<MoveId, string | null | ((mode: KeyMode, degree: DegreeSymbol) => string)>
> = {
  relativo: 'p4-sustituciones',
  funcion: 'p4-sustituciones',
  tritono: 'p4-sustituciones',
  prestamo: 'p3-prestados',
  intercambio: (mode) => (mode === 'major' ? 'p3-prestados' : 'p1-menor-andaluza'),
  interrumpida: 'p6-cadencias',
  dominante: (_mode, degree) => (degree.includes('/') ? 'p4-secundarias' : 'p6-cadencias'),
  // El V con sensible por el séptimo grado sin ella: la lección del rock que cierra
  // sin sensible, con el bVII y su vuelta a casa.
  modal: 'p1-plagal-rock',
  predominante: 'p1-funciones',
  // El ii relacionado de cualquier dominante, de la tónica o secundaria, que es lo
  // que parte este movimiento: la lección del ii–V–I solo trae el de la tónica.
  'ii-v': 'p6-jazz',
  // El acorde mayor que baja medio tono al que le sigue: la cadencia frigia y el
  // final de la andaluza.
  frigio: 'p1-menor-andaluza',
  'cambio-rapido': null,
  vaiven: null,
};

/**
 * Qué unidad explica un compás que se ha cambiado con ese movimiento, o nulo.
 *
 * `degree` es el grado en el que ha quedado el compás: es lo que separa el V–I de
 * una dominante secundaria.
 */
export function unidadDelMovimiento(
  mode: KeyMode,
  move: MoveId,
  degree: DegreeSymbol,
): UnidadQueLoExplica | null {
  const cual = UNIDAD_DEL_MOVIMIENTO[move];
  const id = typeof cual === 'function' ? cual(mode, degree) : cual;
  if (id === null) {
    return null;
  }
  const found = findUnit(id);
  // Si el temario cambia y una unidad de la tabla desaparece, no se enlaza a un
  // 404 ni se rompe la pantalla de componer por un enlace.
  /* v8 ignore next 3 -- el test de la tabla comprueba que cada unidad existe; esto es por si se escapara */
  if (found === null) {
    return null;
  }
  return { id: found.unit.id, title: found.unit.title };
}

/** Un compás de una salida, con lo único que hace falta para saber qué lo explica. */
export interface CompasConMovimiento {
  readonly degree: DegreeSymbol;
  readonly move: MoveId | null;
}

/**
 * Las unidades que explican una salida entera, sin repetir y en el orden en el que
 * aparecen sus movimientos.
 *
 * Vacío si no declara ninguno con unidad, que es lo normal en un `seguir` que
 * cierra con los acordes de siempre: no hay nada fuera de lo corriente que
 * explicar.
 */
export function unidadesQueLaExplican(
  mode: KeyMode,
  steps: readonly CompasConMovimiento[],
): readonly UnidadQueLoExplica[] {
  const unidades: UnidadQueLoExplica[] = [];
  for (const step of steps) {
    const unidad = step.move === null ? null : unidadDelMovimiento(mode, step.move, step.degree);
    if (unidad !== null && !unidades.some((ya) => ya.id === unidad.id)) {
      unidades.push(unidad);
    }
  }
  return unidades;
}
