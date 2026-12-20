/**
 * El análisis de la grabación, fuera del hilo principal.
 *
 * [adr/0003](../../docs/adr/0003-analisis-en-el-hilo-principal.md) decidió que
 * el análisis en vivo fuera en el hilo principal, y sigue siendo verdad: son
 * cuatro décimas de milisegundo por vuelta y un worker costaría más en pasar
 * mensajes que en calcular.
 *
 * Esto es lo contrario y por eso va aparte: **una sola vez, sobre dos minutos de
 * sonido**. Medido en un Ryzen de sobremesa son 1,1 s; un móvil anda entre cinco
 * y diez veces por detrás, así que en el hilo principal serían hasta diez
 * segundos con la pantalla congelada justo después de soltar la guitarra.
 *
 * Las muestras se copian al mandarlas, no se ceden. Ceder el buffer ahorraría
 * copiar 34 MB —unos veinte milisegundos— pero dejaría vacío el array del hilo
 * principal, y entonces el respaldo de `analyze-recording.ts` analizaría silencio
 * si esto fallara después de arrancar.
 */

import { acordesDeUnaGrabacion } from './acordes-de-una-grabacion';
import type { AnalysisOptions } from './offline-chords';
import { tempoDeUnaGrabacion } from './tempo-de-una-grabacion';
import { tonoDeUnaGrabacion } from './tono-de-una-grabacion';

export interface AnalysisRequest {
  readonly samples: Float32Array<ArrayBuffer>;
  readonly options: AnalysisOptions;
  /** Los pesos del modelo de acordes, si han llegado (adr/0233). */
  readonly pesos?: ArrayBuffer | null;
  /** Si además se quiere cada análisis del motor de tono y el tempo (adr/0229, adr/0230). */
  readonly conTono?: boolean;
}

self.addEventListener('message', (evento: MessageEvent<AnalysisRequest>) => {
  const { samples, options, pesos, conTono } = evento.data;
  try {
    self.postMessage({
      ok: true,
      chords: acordesDeUnaGrabacion(samples, options, pesos ?? null),
      ...(conTono === true
        ? {
            fotogramas: tonoDeUnaGrabacion(samples, options.sampleRate),
            bpm: tempoDeUnaGrabacion(samples, options.sampleRate),
          }
        : {}),
    });
  } catch {
    // Que el análisis falle no puede tumbar nada: quien llama se queda con lo
    // que el motor oyó en vivo, que es lo que había antes de todo esto.
    self.postMessage({ ok: false, chords: [] });
  }
});
