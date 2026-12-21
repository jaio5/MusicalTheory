'use client';

import { useMemo } from 'react';

import { notasDelPunteo, tabDelPunteo, TUNINGS, type GuitarString } from '@core/instrument';
import {
  afinacionDe,
  capoDe,
  enSuTono,
  findNote,
  type Arrangement,
  type PitchClass,
} from '@core/music';

import { useArrangementStore } from './arrangement-store';
import { selectActiveKey, useSessionStore } from './session-store';

/** Dónde se toca la nota elegida, o que con este capo no se puede. */
export type PosicionDeLaNota =
  | {
      readonly cabe: true;
      /** Numeración de guitarrista: la 1 es la más aguda. */
      readonly cuerda: number;
      /** Contado desde el capo, como lo escribe la tablatura. */
      readonly traste: number;
      /** Contado desde la cejuela, que es donde lo pinta el mástil. */
      readonly trasteEnElMastil: number;
    }
  | { readonly cabe: false };

/**
 * En qué cuerda y en qué traste va una nota del punteo.
 *
 * **Sale de la tablatura de su parte entera y no de la nota sola**: el sitio de
 * una nota depende de sus vecinas —`tabDelPunteo` busca la mano que menos se
 * mueve en toda la fila—, y calcularla suelta encendería en el mástil un traste
 * distinto del que pone la tablatura debajo de la partitura.
 *
 * Nulo si la nota no está en la canción: se borró, se deshizo, o se abrió otra.
 */
export function posicionDeLaNota(
  arrangement: Arrangement,
  noteId: string,
  tonic: PitchClass,
): PosicionDeLaNota | null {
  const sitio = findNote(arrangement, noteId);
  if (sitio === null) {
    return null;
  }
  const capo = capoDe(arrangement);
  // En el tono de su parte: una que sube se toca más arriba (adr/0253).
  const suya = enSuTono(sitio.part, tonic);
  const tab = tabDelPunteo(notasDelPunteo(suya.part.notes, suya.tonic), {
    capo,
    afinacion: cuerdasDe(arrangement),
  });
  const escrita = tab.notas.find((nota) => nota.id === noteId);
  if (escrita === undefined) {
    return { cabe: false };
  }
  return {
    cabe: true,
    cuerda: escrita.cuerda,
    traste: escrita.traste,
    trasteEnElMastil: escrita.traste + capo,
  };
}

/**
 * La posición de la nota que tienes elegida en el lienzo, para el mástil.
 *
 * Es el puente entre dos `features` que no se importan: el lienzo elige la nota
 * y el mástil la enciende, y los dos solo saben del almacén. Igual que
 * `useAcordeElegido` hace con el bloque.
 */
export function usePosicionDeLaNotaElegida(): PosicionDeLaNota | null {
  const activeKey = useSessionStore(selectActiveKey);
  const arrangement = useArrangementStore((state) => state.arrangement);
  const selectedNoteId = useArrangementStore((state) => state.selectedNoteId);
  const tonic = activeKey?.tonic ?? null;

  return useMemo(
    () =>
      tonic === null || selectedNoteId === null
        ? null
        : posicionDeLaNota(arrangement, selectedNoteId, tonic),
    [arrangement, selectedNoteId, tonic],
  );
}

/** El capo de la canción, para quien lo dibuja: el mástil y la tablatura. */
export function useCapo(): number {
  return useArrangementStore((state) => capoDe(state.arrangement));
}

/** Las cuerdas al aire de la guitarra de la canción, de la más grave a la más aguda (adr/0256). */
export function cuerdasDe(arrangement: Arrangement): readonly GuitarString[] {
  return TUNINGS[afinacionDe(arrangement)].strings;
}

/** Las cuerdas de la canción, para quien escribe trastes: la tablatura y las formas. */
export function useCuerdas(): readonly GuitarString[] {
  return useArrangementStore((state) => cuerdasDe(state.arrangement));
}
