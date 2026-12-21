/**
 * Una hoja de acordes sacada de lo que suena en un vídeo o un sonido propio
 * (adr/0242): lo que el motor oyó, puesto pulso a pulso para que alphaTab lo
 * pinte como una tablatura y corra con el fichero.
 *
 * **El reloj de la hoja es el del fichero.** Cada pulso dura lo que dice el
 * tempo, y en cada uno va el acorde que sonaba en ese momento: así la tablatura
 * coincide con el sonido sin ajustar nada, empiece donde empiece la música. Lo
 * que no se sabe es dónde cae el compás —el uno es el principio del fichero—,
 * así que las barras son una regla para contar y no los compases de la canción.
 */

import { chordVoicings, relativeIntervals } from '@core/instrument';
import { confianzaDe, DUDOSO, type CapturedChord } from '@core/music';
import { cifradoDe } from '@core/music/medir-tomas';

/** A qué tempo se escribe cuando el audio no deja sacar el suyo. */
export const TEMPO_POR_DEFECTO = 120;

/** Los pulsos de un compás de la hoja: no se sabe el de la canción, y cuatro es lo que más hay. */
export const PULSOS_POR_COMPAS = 4;

/** Entre qué tempos se escribe: los que sabe sacar el motor (`audio/tempo-de-una-grabacion`). */
export const TEMPO_MINIMO = 50;
export const TEMPO_MAXIMO = 220;

/**
 * Las fundamentales que delatan una canción de bemoles: Mi, La y Si bemoles, que
 * en un cancionero casi nunca se ven como Re, Sol y La sostenidos. Con una de
 * ellas la hoja entera va con bemoles —un Re bemol junto a un La bemol, y no un
 * Do sostenido—; sin ninguna, con sostenidos.
 */
const DELATAN_BEMOLES = new Set([3, 8, 10]);

export interface PulsoDeLaHoja {
  /** Traste por cuerda, de la sexta a la primera, con nulo en la muda. Nulo entero es silencio. */
  readonly trastes: readonly (number | null)[] | null;
  /** El cifrado, solo en el pulso en que entra el acorde. Con `?` si se oyó con duda. */
  readonly cifrado?: string;
}

export interface HojaDeLoOido {
  readonly bpm: number;
  readonly pulsosPorCompas: number;
  /** Compases enteros: el último se completa con lo que sonaba. */
  readonly pulsos: readonly PulsoDeLaHoja[];
  /** Cuántos acordes distintos seguidos lleva, para decirlo. */
  readonly acordes: number;
}

/**
 * Lo oído, escrito pulso a pulso. Nulo si no se oyó ningún acorde.
 *
 * `acordes` va en el orden en que sonaron, con su `at` en milisegundos desde el
 * principio del fichero, y `acabaEnMs` es lo que dura.
 */
export function hojaDeLoOido(
  acordes: readonly CapturedChord[],
  acabaEnMs: number,
  bpm: number | null,
): HojaDeLoOido | null {
  if (acordes.length === 0) {
    return null;
  }
  const tempo = Math.round(
    Math.min(TEMPO_MAXIMO, Math.max(TEMPO_MINIMO, bpm ?? TEMPO_POR_DEFECTO)),
  );
  const pulsoMs = 60_000 / tempo;
  const hasta = Math.max(acabaEnMs, acordes.at(-1)!.at + pulsoMs);
  const compases = Math.ceil(hasta / pulsoMs / PULSOS_POR_COMPAS);

  const accidental = acordes.some((uno) => DELATAN_BEMOLES.has(uno.root)) ? 'flat' : 'sharp';

  const pulsos: PulsoDeLaHoja[] = [];
  let sonando = -1;
  let escritos = 0;
  for (let i = 0; i < compases * PULSOS_POR_COMPAS; i += 1) {
    // Lo que suena a mitad del pulso: un cambio se va al pulso que más ocupa.
    const medio = (i + 0.5) * pulsoMs;
    let ahora = sonando;
    while (ahora + 1 < acordes.length && acordes[ahora + 1]!.at <= medio) {
      ahora += 1;
    }
    if (ahora === -1) {
      pulsos.push({ trastes: null });
      continue;
    }
    const acorde = acordes[ahora]!;
    const forma = chordVoicings(acorde.root, relativeIntervals(acorde), { limit: 1 })[0];
    const entra = ahora !== sonando;
    sonando = ahora;
    escritos += entra ? 1 : 0;
    pulsos.push({
      trastes: forma?.frets ?? null,
      ...(entra && { cifrado: cifradoConDuda(acorde, accidental) }),
    });
  }
  return { bpm: tempo, pulsosPorCompas: PULSOS_POR_COMPAS, pulsos, acordes: escritos };
}

function cifradoConDuda(acorde: CapturedChord, accidental: 'flat' | 'sharp'): string {
  const cifrado = cifradoDe(acorde, accidental);
  return confianzaDe(acorde) < DUDOSO ? `${cifrado}?` : cifrado;
}
