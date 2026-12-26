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
import {
  RETARDO_DEL_TONO_MS,
  SUENA_DESDE,
  type CapturedChord,
  type FotogramaDeTono,
} from '@core/music';
import {
  hojaDeLoOido,
  MAX_TITULO,
  PULSOS_DEL_SEIS_POR_OCHO,
  type BarraDeLaHoja,
  type CompasDeLaHoja,
} from '@core/tutorial';
import { hojaDeAcordes } from '@media/hoja-importada';

/** Lo que suena en el fichero. Lo dice quien lo sube: cada caso pide su ajuste (`PARA_UNA_MEZCLA`). */
export type QueSuena = 'guitarra' | 'cancion';

/** Lo que se oyó en el fichero: con ello la hoja se vuelve a escribir a otro tempo sin oírlo otra vez. */
export interface LoOido {
  readonly acordes: readonly CapturedChord[];
  readonly acabaEnMs: number;
}

export interface HojaEscrita {
  readonly ok: true;
  /** La hoja, como Guitar Pro. */
  readonly fichero: Uint8Array;
  readonly titulo: string;
  /** Cuántos acordes lleva y a qué tempo se ha escrito, para decirlo. */
  readonly acordes: number;
  readonly bpm: number;
  /** A cuántos pulsos por compás: cuatro, o tres si lo pide quien la mira (adr/0302), o dos, que es el seis por ocho (adr/0306). */
  readonly pulsosPorCompas: CompasDeLaHoja;
  /** Cuántos pulsos lleva el compás corto con el que abre; cero si la barra está en el primer acorde (adr/0289). */
  readonly anacrusa: number;
  /** En qué milisegundo del fichero empieza la hoja: donde entra el primer acorde (adr/0246). */
  readonly empiezaEnMs: number;
  readonly oido: LoOido;
}

export type HojaSacada = HojaEscrita | { readonly ok: false; readonly porQue: string };

/**
 * La hoja de lo oído, escrita a un tempo. Nulo si no se oyó ningún acorde.
 *
 * Aparte de oír, que es lo caro: el tempo que sale del audio es a veces la mitad o
 * el doble del de la canción (adr/0230), y cambiarlo solo pide volver a escribir.
 * La hoja corre igual con el sonido a cualquier tempo; lo que cambia es cuántos
 * golpes lleva cada acorde y dónde caen las barras. Lo mismo con el compás: a
 * tres por cuatro o a seis por ocho se escribe cuando lo pide quien la mira
 * (adr/0302, adr/0306).
 */
export async function escribirLaHoja(
  oido: LoOido,
  titulo: string,
  bpm: number | null,
  escribir: typeof hojaDeAcordes = hojaDeAcordes,
  barra: BarraDeLaHoja = 'leida',
  porCompas: CompasDeLaHoja = 4,
): Promise<HojaEscrita | null> {
  const hoja = hojaDeLoOido(oido.acordes, oido.acabaEnMs, bpm, barra, porCompas);
  if (hoja === null) {
    return null;
  }
  return {
    ok: true,
    fichero: await escribir({
      titulo,
      ...hoja,
      compuesto: hoja.pulsosPorCompas === PULSOS_DEL_SEIS_POR_OCHO,
    }),
    titulo,
    acordes: hoja.acordes,
    bpm: hoja.bpm,
    pulsosPorCompas: hoja.pulsosPorCompas,
    anacrusa: hoja.anacrusa,
    empiezaEnMs: hoja.empiezaEnMs,
    oido,
  };
}

/**
 * Los acordes, con el primero donde de verdad empieza a sonar.
 *
 * El modelo de acordes mira alrededor de cada ventana y da el primer acorde por
 * empezado antes de que suene —medio segundo antes, medido con una toma que abre
 * con silencio—. La hoja empieza en ese acorde (adr/0246), así que se trae al
 * primer análisis que suena, con el retardo del motor de tono descontado, como
 * hace la toma de componer. Si ya sonaba otra cosa antes, se queda donde estaba.
 */
export function desdeQueSuena(
  acordes: readonly CapturedChord[],
  fotogramas: readonly FotogramaDeTono[],
): readonly CapturedChord[] {
  const primero = acordes[0];
  const suena = fotogramas.find((fotograma) => fotograma.rms >= SUENA_DESDE)?.at;
  if (primero === undefined || suena === undefined) {
    return acordes;
  }
  const desde = Math.max(0, suena - RETARDO_DEL_TONO_MS);
  if (desde <= primero.at || desde >= (acordes[1]?.at ?? Infinity)) {
    return acordes;
  }
  return [{ ...primero, at: desde }, ...acordes.slice(1)];
}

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
    const hoja = await escribirLaHoja(
      {
        acordes: desdeQueSuena(oido.chords, oido.fotogramas),
        acabaEnMs: leido.segundos * 1000,
      },
      tituloDe(fichero.name),
      oido.bpm,
      escribir,
    );
    return hoja ?? { ok: false, porQue: `No he oído ningún acorde en «${fichero.name}».` };
  } catch {
    return {
      ok: false,
      porQue:
        'No he podido leer los acordes. Vuelve a probar, y si se repite, con un trozo más corto.',
    };
  }
}
