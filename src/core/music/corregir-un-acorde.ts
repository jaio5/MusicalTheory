/**
 * Entre qué acordes se elige al corregir uno que el motor leyó.
 *
 * El motor guarda **lo que también pudo ser** (`alternatives`), y la cola de
 * dudas solo ofrecía eso: a menudo un solo acorde, porque lo que no es grado de
 * la tonalidad se descarta (`gradosDe`). Si el motor no lo consideró, no había
 * manera de poner el bueno sin ir al lienzo y saber buscarlo.
 *
 * Así que van **primero los del motor** —es lo más probable— y **detrás los de la
 * tonalidad que más se tocan**, sin repetir y sin el que ya está. Quien no sabe
 * música no tiene que saber qué es un grado: ve los nombres y elige el que sonó.
 *
 * Los de la tonalidad no son los siete de la escala a ciegas:
 *
 * - **En mayor, sin el disminuido** (`vii°`): casi no se toca con guitarra, el
 *   motor no lo distingue bien y a quien empieza solo le confunde.
 * - **En menor, la natural y su dominante mayor** (`V`), que es la que se toca
 *   para volver a casa; el disminuido (`ii°`), por lo mismo que en mayor.
 *
 * Ordenados por lo que se usa, para que lo probable quede a mano.
 */

import type { KeyMode } from './keys';
import type { DegreeSymbol } from './progressions';

/** Los acordes de la tonalidad que se ofrecen al corregir, por lo que se usan. */
export const LOS_DE_LA_TONALIDAD: Readonly<Record<KeyMode, readonly DegreeSymbol[]>> = {
  major: ['I', 'IV', 'V', 'vi', 'ii', 'iii'],
  minor: ['i', 'VI', 'VII', 'III', 'iv', 'V', 'v'],
};

/**
 * Las opciones para cambiar un acorde: las del motor y después las de la
 * tonalidad, sin repetir ninguna y sin el que ya está puesto.
 */
export function opcionesParaCorregir(
  mode: KeyMode,
  actual: DegreeSymbol,
  delMotor: readonly DegreeSymbol[],
): readonly DegreeSymbol[] {
  const vistas = new Set<DegreeSymbol>([actual]);
  const opciones: DegreeSymbol[] = [];
  for (const grado of [...delMotor, ...LOS_DE_LA_TONALIDAD[mode]]) {
    if (!vistas.has(grado)) {
      vistas.add(grado);
      opciones.push(grado);
    }
  }
  return opciones;
}
