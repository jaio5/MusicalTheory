/**
 * El motor de tono pasado por una grabación entera: **lo mismo que oye en vivo,
 * análisis a análisis**, para leer un fichero como se lee una toma
 * ([adr/0229](../../docs/adr/0229-una-grabacion-se-escribe-en-la-cancion.md)).
 *
 * Es el mismo seguidor —sus umbrales de enganche y de seguimiento— sobre un
 * bloque de 2048 muestras cada 50 ms, que es lo que el micro le da. Con eso lo
 * que sale se puede pasar por `papelDeLoOido` y por `transcribirPunteo` sin que
 * ninguno sepa que no era un micro.
 *
 * No toca Web Audio: son números, y corre en el worker del análisis.
 */

import { frequencyToMidi, type FotogramaDeTono } from '@core/music';

import { crearDetectorDeTono } from './autocorrelation';
import { DEFAULT_PITCH_ENGINE_OPTIONS } from './pitch-engine';
import { crearSeguidorDeTono } from './seguidor-de-tono';

/** Las muestras que mira cada análisis: las que el motor lee del micro. */
export const BLOQUE_DEL_TONO = 2048;

export function tonoDeUnaGrabacion(samples: Float32Array, sampleRate: number): FotogramaDeTono[] {
  const seguidor = crearSeguidorDeTono(crearDetectorDeTono(), DEFAULT_PITCH_ENGINE_OPTIONS, 0);
  const paso = Math.round((sampleRate * DEFAULT_PITCH_ENGINE_OPTIONS.analysisIntervalMs) / 1000);
  const fotogramas: FotogramaDeTono[] = [];
  for (let desde = 0; desde + BLOQUE_DEL_TONO <= samples.length; desde += paso) {
    // El instante es el del final del bloque: en vivo se analiza lo último oído.
    const at = ((desde + BLOQUE_DEL_TONO) / sampleRate) * 1000;
    seguidor.analizar(samples.subarray(desde, desde + BLOQUE_DEL_TONO), sampleRate, at);
    const hay = seguidor.hayNota.value;
    fotogramas.push({
      at,
      midi: hay ? frequencyToMidi(seguidor.nota.frequency) : null,
      clarity: hay ? seguidor.nota.clarity : 0,
      rms: seguidor.nivel.value,
    });
  }
  return fotogramas;
}
