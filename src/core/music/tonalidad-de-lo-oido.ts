/**
 * En qué tonalidad suena una grabación, sacado de sus acordes.
 *
 * Lo pide Ideas cuando la canción llega de un audio grabado o subido
 * ([adr/0154](../../../docs/adr/0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md)):
 * los acordes se escriben como grados de la tonalidad de la canción, y si el audio
 * está en otra, la mitad no cabe y se cae. Con esto se puede decir «suena más a Sol
 * mayor» en vez de enseñar una progresión mutilada sin explicar por qué.
 *
 * Cada nota de cada acorde pesa **lo que sonó**, hasta el acorde siguiente, y el
 * reparto se compara con los perfiles de siempre (`detectKey`). Es la misma cuenta
 * que hace el micro en vivo con las notas sueltas, pero con acordes: un acorde que
 * suena cuatro compases dice más de la tonalidad que uno de paso.
 */

import type { CapturedChord } from './capture';
import { bestKey, type KeyCandidate } from './keys';

/**
 * La tonalidad que mejor explica lo oído, o nula si no hay nada que pesar.
 *
 * `acabaEn` es cuándo acabó de sonar, en la escala de los `at`: es lo que mide
 * el último acorde.
 */
export function tonalidadDeLoOido(
  acordes: readonly CapturedChord[],
  acabaEn: number,
): KeyCandidate | null {
  const pesos = new Array<number>(12).fill(0);
  acordes.forEach((acorde, i) => {
    const hasta = acordes[i + 1]?.at ?? acabaEn;
    const dura = Math.max(0, hasta - acorde.at);
    for (const nota of acorde.notes) {
      pesos[nota] = pesos[nota]! + dura;
    }
  });
  return bestKey(pesos);
}
