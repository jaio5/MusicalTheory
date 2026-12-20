/**
 * Los acordes de una grabación, **con el modelo si sus pesos han llegado y con
 * las plantillas si no** (`adr/0233`).
 *
 * El modelo (`modelo-de-acordes.ts`) acierta más con una guitarra sola, que es
 * con lo que se entrenó y se midió. Lo demás sigue por donde iba:
 *
 * - **Sin pesos** —no hay red, el fichero no llegó, es de otra versión—, las
 *   plantillas de `offline-chords.ts`. Leer una toma no depende de una descarga.
 * - **Cuando se acota entre qué especies elegir** —la toma de power chords, que
 *   solo busca quintas (`adr/0205`), o una mezcla con voz, que solo busca mayores
 *   y menores—, las plantillas: el modelo no sabe elegir entre menos, y con una
 *   voz encima no está medido.
 */
import type { CapturedChord } from '@core/music';

import { acordesDelModelo, leerModelo } from './modelo-de-acordes';
import { chordsOfRecording, type AnalysisOptions } from './offline-chords';

export function acordesDeUnaGrabacion(
  samples: Float32Array,
  options: AnalysisOptions,
  pesos: ArrayBuffer | null,
): CapturedChord[] {
  const modelo = pesos === null || options.especies !== undefined ? null : leerModelo(pesos);
  if (modelo === null) {
    return chordsOfRecording(samples, options);
  }
  return acordesDelModelo(samples, options.sampleRate, modelo).map((tramo) => ({
    root: tramo.root,
    notes: tramo.notes,
    at: tramo.at,
    score: tramo.score,
    margin: tramo.margin,
  }));
}
