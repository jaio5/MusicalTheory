/**
 * De un vídeo o un sonido propio a una hoja de acordes para seguirlo (adr/0242).
 *
 * Tres pasos, y los tres en el navegador: el fichero se decodifica y se mezcla a
 * un canal (`leerUnAudio`), lo oye el mismo motor que lee una toma de componer
 * (`oirLaGrabacionEntera`) y lo oído se escribe pulso a pulso como un Guitar Pro
 * (`hojaDeLoOido`, `hojaDeAcordes`). El sonido no sale del aparato.
 *
 * Es una lectura automática y se equivoca: con una guitarra sola acierta más que
 * con una canción entera, y lo que oye con duda lo escribe con `?`. Quien la
 * enseña lo dice.
 */

import { oirLaGrabacionEntera } from '@audio/analyze-recording';
import { leerUnAudio, porQueNoSeLee } from '@audio/leer-un-audio';
import { PARA_UNA_MEZCLA } from '@audio/offline-chords';
import { hojaDeLoOido, MAX_TITULO } from '@core/tutorial';
import { hojaDeAcordes } from '@media/hoja-importada';

/** Lo que suena en el fichero. Lo dice quien lo sube: cada caso pide su ajuste (`PARA_UNA_MEZCLA`). */
export type QueSuena = 'guitarra' | 'cancion';

export type HojaSacada =
  | {
      readonly ok: true;
      /** La hoja, como Guitar Pro. */
      readonly fichero: Uint8Array;
      readonly titulo: string;
      /** Cuántos acordes lleva y a qué tempo se ha escrito, para decirlo. */
      readonly acordes: number;
      readonly bpm: number;
    }
  | { readonly ok: false; readonly porQue: string };

export interface ParaSacarLaHoja {
  readonly leer?: typeof leerUnAudio;
  readonly oir?: typeof oirLaGrabacionEntera;
  readonly escribir?: typeof hojaDeAcordes;
}

/** El nombre del fichero sin su extensión, que es el título que se propone. */
function tituloDe(nombre: string): string {
  return (nombre.replace(/\.[^.]+$/, '').trim() || 'Sin título').slice(0, MAX_TITULO);
}

export async function sacarLaHoja(
  fichero: File,
  queSuena: QueSuena,
  {
    leer = leerUnAudio,
    oir = oirLaGrabacionEntera,
    escribir = hojaDeAcordes,
  }: ParaSacarLaHoja = {},
): Promise<HojaSacada> {
  const leido = await leer(fichero);
  if (!leido.ok) {
    return { ok: false, porQue: porQueNoSeLee(leido.fallo) };
  }
  try {
    const oido = await oir(leido.recording, queSuena === 'cancion' ? PARA_UNA_MEZCLA : {});
    const hoja = hojaDeLoOido(oido.chords, leido.segundos * 1000, oido.bpm);
    if (hoja === null) {
      return { ok: false, porQue: `No he oído ningún acorde en «${fichero.name}».` };
    }
    const titulo = tituloDe(fichero.name);
    return {
      ok: true,
      fichero: await escribir({ titulo, ...hoja }),
      titulo,
      acordes: hoja.acordes,
      bpm: hoja.bpm,
    };
  } catch {
    return {
      ok: false,
      porQue:
        'No he podido leer los acordes. Vuelve a probar, y si se repite, con un trozo más corto.',
    };
  }
}
