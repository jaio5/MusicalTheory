/**
 * Escribir en la canción **el arranque que se ha elegido de una idea** (adr/0231).
 *
 * Es la tercera manera de dejar de tener la hoja en blanco, junto a tocar y a subir
 * una grabación, y hace lo mismo que ellas al acabar: una parte escrita, la
 * tonalidad puesta y el tempo puesto. Aquí los tres salen del arranque, que los
 * trae dichos, y con ellos su compás: casi todos van a cuatro y alguno a tres
 * (adr/0295).
 */
import { addBlock, addPart, writtenBlock, type Arranque } from '@core/music';

import { nuevoId, useArrangementStore } from './arrangement-store';
import { useSessionStore } from './session-store';

/**
 * Lo escribe como una parte nueva y devuelve su identificador, o nulo si la canción
 * ya no admite más partes.
 *
 * **Una sola entrada en el deshacer**, como una toma: quien se arrepiente del
 * arranque quiere quitarlo de una vez, no acorde a acorde.
 */
export function empezarConUnArranque(arranque: Arranque): string | null {
  const montaje = useArrangementStore.getState();
  const partId = nuevoId('parte');
  let siguiente = addPart(montaje.arrangement, partId);
  if (siguiente === montaje.arrangement) {
    return null;
  }
  for (const paso of arranque.pasos) {
    siguiente = addBlock(
      siguiente,
      partId,
      writtenBlock(nuevoId('bloque'), paso.degree, paso.beats, paso.especie),
    );
  }
  const pulsos = arranque.pasos.reduce((total, paso) => total + paso.beats, 0);
  siguiente = {
    ...siguiente,
    // Los compases que ocupa y ninguno más: doce de un blues no caben en los
    // cuatro de una parte recién hecha.
    parts: siguiente.parts.map((parte) =>
      parte.id === partId ? { ...parte, bars: pulsos / arranque.pulsosPorCompas } : parte,
    ),
  };

  const sesion = useSessionStore.getState().actions;
  // La tonalidad antes que los bloques: los grados se leen sobre ella.
  sesion.pinKey({ tonic: arranque.tonic, mode: arranque.mode });
  sesion.setTempo(arranque.bpm, arranque.pulsosPorCompas);
  montaje.actions.replace(siguiente);
  return partId;
}
