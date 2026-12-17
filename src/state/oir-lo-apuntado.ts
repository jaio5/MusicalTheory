import { frequencyToMidi, type FotogramaDeTono } from '@core/music';

/**
 * Cada análisis del motor de tono mientras la hoja apunta lo que suena.
 *
 * «Apuntar lo que toco» guardaba solo las notas de la sesión —la misma altura
 * cada cuarto de segundo—, y de ahí no salen ataques ni silencios: tres negras
 * iguales eran una blanca con puntillo. La toma de `Tocando` ya leía cada
 * análisis (`use-tocar-y-apuntar.ts`); esto le da lo mismo al botón de la hoja.
 *
 * **Vive en el módulo y no en el almacén de la sesión** por lo mismo que allí:
 * son veinte por segundo y nadie los pinta, y en el almacén repintarían a todos
 * los suscritos a ese ritmo.
 */

/** Lo que hace falta del motor: apuntarse a cada análisis, si sabe darlos. */
export interface MotorConFotogramas {
  subscribeFrames?(
    oyente: (fotograma: {
      readonly at: number;
      readonly frequency: number | null;
      readonly clarity: number;
      readonly rms: number;
    }) => void,
  ): () => void;
}

/**
 * Cuántos análisis se guardan. A veinte por segundo son veinticinco minutos, lo
 * mismo que cubre `CAPTURED_NOTES_LIMIT`: un tope para la memoria, no un límite
 * que se note. Pasado, se sueltan los primeros.
 */
export const FOTOGRAMAS_LIMITE = 30_000;

let fotogramas: FotogramaDeTono[] = [];
let dejarDeOir: (() => void) | null = null;

/** Empieza de cero a guardar cada análisis de ese motor. Sin motor, no guarda nada. */
export function empezarAOirLoApuntado(motor: MotorConFotogramas | null): void {
  dejarDeOirLoApuntado();
  fotogramas = [];
  dejarDeOir =
    motor?.subscribeFrames?.((fotograma) => {
      if (fotogramas.length >= FOTOGRAMAS_LIMITE) {
        fotogramas.shift();
      }
      fotogramas.push({
        at: fotograma.at,
        midi: fotograma.frequency === null ? null : frequencyToMidi(fotograma.frequency),
        clarity: fotograma.clarity,
        rms: fotograma.rms,
      });
    }) ?? null;
}

/** Deja de guardar. Lo guardado se queda para quien lo traiga. */
export function dejarDeOirLoApuntado(): void {
  dejarDeOir?.();
  dejarDeOir = null;
}

/**
 * Los análisis guardados que caen en ese tramo.
 *
 * Se pide con el tramo porque lo guardado puede ser de **otra vez**: una toma de
 * `Tocando` empieza y para la misma captura de la sesión sin pasar por aquí, y
 * lo de la última vez que apuntó la hoja no es lo que se acaba de tocar.
 */
export function fotogramasDeLoApuntado(desde: number, hasta: number): readonly FotogramaDeTono[] {
  return fotogramas.filter((fotograma) => fotograma.at >= desde && fotograma.at <= hasta);
}
