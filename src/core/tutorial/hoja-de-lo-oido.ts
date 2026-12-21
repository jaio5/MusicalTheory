/**
 * Una hoja de acordes sacada de lo que suena en un vídeo o un sonido propio
 * (adr/0242): lo que el motor oyó, puesto pulso a pulso para que alphaTab lo
 * pinte como una tablatura y corra con el fichero.
 *
 * **La hoja empieza donde entra el primer acorde** (adr/0246), y de ahí cuenta
 * los pulsos al tempo que se le da: lo de antes —silencio, alguien hablando, una
 * cuenta— no se escribe, y quien la toca arranca la tablatura en ese momento del
 * fichero (`empiezaEnMs`, que es el `inicioMs` de la sincronía). Así el uno del
 * primer compás es un acorde y no el principio del fichero. Sigue siendo una
 * suposición: si la canción entra en anacrusa, las barras van corridas, y se
 * mueven con el ajuste del principio.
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
  /** Traste por cuerda, de la sexta a la primera, con nulo en la muda. Nulo entero si no cabe en la mano. */
  readonly trastes: readonly (number | null)[] | null;
  /**
   * El cifrado, en el pulso en que entra el acorde y al empezar cada compás: un
   * acorde que dura varios se sigue sabiendo cuál es sin mirar atrás. Con `?` si
   * se oyó con duda.
   */
  readonly cifrado?: string;
}

export interface HojaDeLoOido {
  readonly bpm: number;
  readonly pulsosPorCompas: number;
  /** En qué milisegundo del fichero suena el primer pulso de la hoja: donde entra el primer acorde. */
  readonly empiezaEnMs: number;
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
  const empiezaEnMs = Math.round(acordes[0]!.at);
  const hasta = Math.max(acabaEnMs, acordes.at(-1)!.at + pulsoMs) - empiezaEnMs;
  const compases = Math.ceil(hasta / pulsoMs / PULSOS_POR_COMPAS);

  const accidental = acordes.some((uno) => DELATAN_BEMOLES.has(uno.root)) ? 'flat' : 'sharp';

  const pulsos: PulsoDeLaHoja[] = [];
  // El primero suena desde el primer pulso: la hoja empieza en él.
  let sonando = 0;
  let escritos = 0;
  for (let i = 0; i < compases * PULSOS_POR_COMPAS; i += 1) {
    // Lo que suena a mitad del pulso: un cambio se va al pulso que más ocupa.
    const medio = empiezaEnMs + (i + 0.5) * pulsoMs;
    let ahora = sonando;
    while (ahora + 1 < acordes.length && acordes[ahora + 1]!.at <= medio) {
      ahora += 1;
    }
    const acorde = acordes[ahora]!;
    const forma = chordVoicings(acorde.root, relativeIntervals(acorde), { limit: 1 })[0];
    const entra = i === 0 || ahora !== sonando;
    sonando = ahora;
    escritos += entra ? 1 : 0;
    pulsos.push({
      trastes: forma?.frets ?? null,
      ...((entra || i % PULSOS_POR_COMPAS === 0) && {
        cifrado: cifradoConDuda(acorde, accidental),
      }),
    });
  }
  return {
    bpm: tempo,
    pulsosPorCompas: PULSOS_POR_COMPAS,
    empiezaEnMs,
    pulsos,
    acordes: escritos,
  };
}

function cifradoConDuda(acorde: CapturedChord, accidental: 'flat' | 'sharp'): string {
  const cifrado = cifradoDe(acorde, accidental);
  return confianzaDe(acorde) < DUDOSO ? `${cifrado}?` : cifrado;
}
