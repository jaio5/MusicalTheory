'use client';

import { useCallback } from 'react';

import { useArrangementStore } from '@state/arrangement-store';

/**
 * Lo elegido en el lienzo, que es **uno y solo uno**: un acorde o una nota,
 * nunca los dos.
 *
 * Eran dos estados sueltos y podían estar los dos puestos a la vez, así que
 * «quitar lo elegido» no tenía respuesta. Elegir una cosa suelta la otra, y lo
 * hace el almacén, que es donde viven los dos.
 *
 * **La nota elegida vive en el almacén desde la tablatura.** Antes era estado
 * del lienzo porque nadie más la miraba; ahora el mástil enciende su cuerda y su
 * traste, y el mástil es otro `feature`. Al bloque ya lo miraban la columna del
 * acorde y las propuestas.
 */
export function useEleccion() {
  const selectedBlockId = useArrangementStore((state) => state.selectedBlockId);
  const selectedNoteId = useArrangementStore((state) => state.selectedNoteId);
  const elegirBloque = useArrangementStore((state) => state.actions.elegirBloque);
  const elegirNota = useArrangementStore((state) => state.actions.elegirNota);

  const soltarTodo = useCallback(() => {
    elegirBloque(null);
    elegirNota(null);
  }, [elegirBloque, elegirNota]);

  return { selectedBlockId, selectedNoteId, elegirBloque, elegirNota, soltarTodo };
}
