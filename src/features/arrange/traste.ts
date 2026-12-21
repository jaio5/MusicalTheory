import {
  masGraveDe,
  STANDARD_TUNING,
  TRASTES_DE_LA_GUITARRA,
  type GuitarString,
} from '@core/instrument';
import { cabeEnElPunteo, midiOf, type PitchClass } from '@core/music';

/**
 * Escribir un traste, que es como piensa quien toca la guitarra.
 *
 * El punteo guarda **alturas** —semitonos desde la tónica— y la tablatura saca de
 * ahí la cuerda y el traste. Para escribir «el 3 de la segunda» hay que hacer la
 * cuenta al revés: qué altura es ese sitio del mástil, con el capo puesto
 * ([adr/0210](../../../docs/adr/0210-la-tablatura-se-edita-por-trastes.md)).
 */

/** El último traste que se puede escribir con el capo en su sitio. */
export function ultimoTraste(capo: number): number {
  return TRASTES_DE_LA_GUITARRA - capo;
}

/**
 * La altura del punteo que suena en ese traste de esa cuerda, o nulo si ahí no
 * hay nota que quepa: una cuerda que no existe, un traste fuera del mástil o una
 * altura que el punteo no guarda.
 */
export function offsetEnElTraste(
  cuerda: number,
  traste: number,
  tonic: PitchClass,
  capo: number,
  afinacion: readonly GuitarString[] = STANDARD_TUNING,
): number | null {
  const alAire = afinacion.find((candidata) => candidata.number === cuerda);
  if (alAire === undefined || !Number.isInteger(traste) || traste < 0) {
    return null;
  }
  if (traste > ultimoTraste(capo)) {
    return null;
  }
  const offset =
    alAire.midi + capo + traste - midiOf({ id: 'tonica', offset: 0, start: 0, length: 1 }, tonic);
  return cabeEnElPunteo(offset, tonic, masGraveDe(afinacion)) ? offset : null;
}

/**
 * El traste que resulta de teclear una cifra sobre el que ya hay.
 *
 * Los trastes de dos cifras se escriben como en cualquier editor de tablatura:
 * un 1 y luego un 2 es el 12. Solo se junta con la cifra anterior **si esa cifra
 * se acaba de teclear en esta misma nota** (`recienTecleado`) y el resultado
 * cabe en el mástil; si no, la cifra nueva es el traste.
 */
export function trasteTecleado(
  cifra: number,
  actual: number,
  recienTecleado: boolean,
  ultimo: number,
): number {
  const juntas = actual * 10 + cifra;
  return recienTecleado && actual > 0 && juntas <= ultimo ? juntas : cifra;
}
