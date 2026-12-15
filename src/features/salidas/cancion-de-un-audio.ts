/**
 * De un sonido —grabado aquí o subido— a los acordes que se revisan antes de
 * pedir ideas (adr/0154).
 *
 * Dos pasos y por separado a propósito. **Oír** es lo caro —el diferido entero
 * sobre la grabación, en el worker (`analyzeRecording`)— y se hace una vez.
 * **Escribirlo en grados** es barato y depende de la tonalidad y el tempo de la
 * canción: si se cambia la tonalidad porque el audio estaba en otra, se vuelve a
 * escribir sin volver a oír.
 *
 * Lo que sale de aquí son símbolos y milisegundos. El sonido se queda en memoria
 * mientras se analiza y después nadie lo guarda.
 */

import { analyzeRecording } from '@audio/analyze-recording';
import type { FalloAlLeer } from '@audio/leer-un-audio';
import { PARA_UNA_MEZCLA } from '@audio/offline-chords';
import type { Recording } from '@audio/recorder';
import {
  captureProgression,
  type Capture,
  type CapturedChord,
  type KeyMode,
  type PitchClass,
} from '@core/music';

/** Lo que se oyó en una grabación: los acordes y cuándo acabó. */
export interface LoOido {
  readonly acordes: readonly CapturedChord[];
  /** Milisegundos desde el principio, en la escala de los `at`. */
  readonly acabaEn: number;
}

export interface TonalidadYTempo {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly bpm: number;
  readonly beatsPerBar: number;
}

/**
 * Lo que suena en el audio: una guitarra sola, o una canción entera —voz, banda,
 * piano—. Lo dice quien lo sube, porque el motor no sabe distinguirlo y cada
 * caso pide un ajuste (`PARA_UNA_MEZCLA`): el de serie deja sin escribir dos
 * tercios de una canción con voz, y el de mezclas escribe acordes de más en un
 * punteo de guitarra.
 */
export type QueSuena = 'guitarra' | 'cancion';

/** Lo que se dice cuando el análisis no ha dado nada (`'no-se-leyo'`). */
export const NO_SE_LEYO =
  'No he podido leer los acordes. Vuelve a probar, y si se repite, con un trozo más corto.';

/**
 * Oye una grabación entera, con la tonalidad de la canción como pista.
 *
 * La tonalidad solo inclina la secuencia hacia lo que cabe en ella
 * (`tramosDeLasVentanas`); lo que no cabe se sigue oyendo, y sirve para decir que
 * el audio está en otra.
 *
 * **Si el análisis falla, `'no-se-leyo'`** y no una promesa rechazada: el worker ya
 * no lo repite en el hilo principal (adr/0200), y quien llama lo dice con
 * `NO_SE_LEYO` en vez de quedarse en «Leyendo los acordes…».
 *
 * **Una canción entera se oye con el ajuste para mezclas, y con la tonalidad
 * también.** Medido con voz y piano (Winterreise, conjunto de ajuste,
 * `docs/MEDIR.md`): la tríada por tiempo es un 65,1 % sin la pista de la
 * tonalidad y un 65,8 % con ella. No estorba, así que va.
 */
export async function oirLaGrabacion(
  grabacion: Recording,
  tonalidad: { readonly tonic: PitchClass; readonly mode: KeyMode },
  analizar: typeof analyzeRecording = analyzeRecording,
  queSuena: QueSuena = 'guitarra',
): Promise<LoOido | 'no-se-leyo'> {
  try {
    const acordes = await analizar(grabacion, {
      key: tonalidad,
      ...(queSuena === 'cancion' ? PARA_UNA_MEZCLA : {}),
    });
    return { acordes, acabaEn: (grabacion.samples.length / grabacion.sampleRate) * 1000 };
  } catch {
    return 'no-se-leyo';
  }
}

/**
 * Lo oído, escrito como grados de la canción y medido en pulsos de su tempo.
 *
 * **Sin el tope de una parte**: lo que no quepa en la petición lo dice Ideas
 * (`compasesQueNoViajan`) en vez de cortarse aquí sin que nadie lo sepa. Y medido
 * de acorde a acorde, sin rejilla: un audio subido no tiene compás uno marcado.
 */
export function escribirLoOido(oido: LoOido, cancion: TonalidadYTempo): Capture {
  return captureProgression(oido.acordes, {
    tonic: cancion.tonic,
    mode: cancion.mode,
    bpm: cancion.bpm,
    beatsPerBar: cancion.beatsPerBar,
    endedAt: oido.acabaEn,
    tope: Number.POSITIVE_INFINITY,
  });
}

/** Lo que no se ha podido leer, dicho a quien subió el fichero. */
export function porQueNoSeLee(fallo: FalloAlLeer): string {
  switch (fallo) {
    case 'vacio':
      return 'Ese fichero está vacío: no hay sonido que leer.';
    case 'pesado':
      return 'Ese fichero pasa de 50 MB. Prueba con uno más corto o en MP3.';
    case 'largo':
      return 'Ese audio dura más de 5 minutos. Recórtalo a la parte que quieras seguir.';
    case 'formato':
      return 'No sé leer ese fichero. Prueba con un MP3, un WAV o un M4A.';
  }
}
