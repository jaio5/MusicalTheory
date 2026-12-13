/**
 * Lo oído de mentira para los tests de los orígenes de Ideas: acordes con su
 * instante y su duda, como los devuelve el diferido (`chordsOfRecording`).
 */

import {
  pitchClassFromName,
  type CapturedChord,
  type NoteName,
  type PitchClass,
} from '@core/music';

import type { LoOido } from './cancion-de-un-audio';

/** Un acorde oído en `at`, seguro salvo que se diga lo contrario. */
export function acordeOido(
  at: number,
  notas: readonly NoteName[],
  { dudoso = false, otro }: { dudoso?: boolean; otro?: readonly NoteName[] } = {},
): CapturedChord {
  const notes = notas.map(pitchClassFromName) as PitchClass[];
  const alternativa = otro?.map(pitchClassFromName) as PitchClass[] | undefined;
  return {
    root: notes[0]!,
    notes,
    at,
    ...(dudoso ? { margin: 0.01 } : {}),
    ...(alternativa === undefined
      ? {}
      : { alternatives: [{ root: alternativa[0]!, notes: alternativa }] }),
  };
}

/**
 * C · G · Am? · F en Do mayor, un acorde cada dos segundos: a 120 y en 4/4, un
 * compás cada uno. El La menor es dudoso y pudo ser un Do.
 */
export const OIDO_EN_DO: LoOido = {
  acordes: [
    acordeOido(0, ['C', 'E', 'G']),
    acordeOido(2000, ['G', 'B', 'D']),
    acordeOido(4000, ['A', 'C', 'E'], { dudoso: true, otro: ['C', 'E', 'G'] }),
    acordeOido(6000, ['F', 'A', 'C']),
  ],
  acabaEn: 8000,
};

/**
 * E · B · C#m · A · F#m · E, en Mi mayor y empezando y acabando en casa: en Do mayor, el C#m y el F#m no caben
 * (los mayores sí, como dominantes secundarias).
 */
export const OIDO_EN_MI: LoOido = {
  acordes: [
    acordeOido(0, ['E', 'G#', 'B']),
    acordeOido(4000, ['B', 'D#', 'F#']),
    acordeOido(6000, ['C#', 'E', 'G#']),
    acordeOido(8000, ['A', 'C#', 'E']),
    acordeOido(10_000, ['F#', 'A', 'C#']),
    acordeOido(12_000, ['E', 'G#', 'B']),
  ],
  acabaEn: 16_000,
};
