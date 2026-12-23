'use client';

import {
  clampBpm,
  detectKey,
  elPapelQueEs,
  midiToPitchClass,
  RETARDO_DEL_TONO_MS,
  SUENA_DESDE,
  tonalidadDeLoOido,
  type CapturedChord,
  type FotogramaDeTono,
} from '@core/music';

import { apuntarLoTocado, type LoApuntado } from './apuntar-lo-tocado';
import { useSessionStore, type SessionKey } from './session-store';

/**
 * **Una grabación entera, escrita en la canción como una toma**
 * ([adr/0229](../../docs/adr/0229-una-grabacion-se-escribe-en-la-cancion.md)).
 *
 * Es el mismo camino que al parar de tocar —`apuntarLoTocado`—, con lo que el
 * análisis en diferido oyó en el fichero en vez de lo que apuntó el micro: sale
 * sola si es rasgueo o punteo, y la tonalidad, si nadie la ha fijado.
 *
 * **No hay cuenta, así que el compás uno es el primer sonido.** El tempo es el
 * que se le diga —el que salió del audio, adr/0230—, y entonces pasa a ser el de
 * la canción; sin decirlo, el que hay puesto.
 *
 * **Una capa sí tiene cuenta** (adr/0290): se grabó encima de la canción, así que
 * se sabe en qué milisegundo suyo cae el compás uno, y se dice con `empiezaEn`.
 */

/** Lo que se oyó en el fichero. */
export interface GrabacionParaEscribir {
  readonly chords: readonly CapturedChord[];
  readonly fotogramas: readonly FotogramaDeTono[];
  /** Lo que dura, en milisegundos. */
  readonly dura: number;
}

export interface GrabacionEscrita extends LoApuntado {
  /** El tempo con el que se ha escrito. */
  readonly bpm: number;
  /** La tonalidad que salió de la grabación y se ha fijado, o nulo si ya había una o no entró nada. */
  readonly deducida: SessionKey | null;
}

/** La tonalidad de un punteo: la que mejor explica cuánto suena cada nota. */
function tonalidadDeLasNotas(fotogramas: readonly FotogramaDeTono[]): SessionKey | null {
  const pesos = new Array<number>(12).fill(0);
  for (const fotograma of fotogramas) {
    if (fotograma.midi !== null) {
      const nota = midiToPitchClass(Math.round(fotograma.midi));
      pesos[nota] = pesos[nota]! + 1;
    }
  }
  return detectKey(pesos, 1)[0] ?? null;
}

export function escribirUnaGrabacion(
  oida: GrabacionParaEscribir,
  {
    nombre,
    papel: dicho = 'lo-que-toques',
    bpm: pedido,
    empiezaEn: compasUno,
  }: {
    readonly nombre: string;
    /** Para leerla como lo otro cuando no acertó; sin decirlo sale de lo oído. */
    /** Y como power chords cuando se oyó buscando solo quintas (adr/0297). */
    readonly papel?: 'lo-que-toques' | 'ritmica' | 'power-chords' | 'punteo';
    /** El tempo contra el que se escribe. Si entra algo, se queda como el de la canción. */
    readonly bpm?: number;
    /** En qué milisegundo de la grabación cae el compás uno, si se sabe: el de una capa. */
    readonly empiezaEn?: number;
  },
): GrabacionEscrita {
  const sesion = useSessionStore.getState();
  const leido = elPapelQueEs(dicho, oida.fotogramas);
  const papel = leido === 'punteo' || leido === 'power-chords' ? leido : 'ritmica';
  const bpm = pedido === undefined ? sesion.bpm : clampBpm(pedido);

  const fijada = sesion.pinnedKey;
  const oidaEn =
    papel === 'punteo'
      ? tonalidadDeLasNotas(oida.fotogramas)
      : tonalidadDeLoOido(oida.chords, oida.dura);
  // Solo la tónica y el modo: la candidata trae además su nombre y su nota.
  const clave: SessionKey | null =
    fijada ?? (oidaEn === null ? null : { tonic: oidaEn.tonic, mode: oidaEn.mode });
  if (clave === null) {
    return {
      partId: null,
      partIds: [],
      papel,
      bpm,
      deducida: null,
      aviso:
        papel === 'punteo'
          ? 'No he podido leer ni una nota de la grabación.'
          : 'No he podido leer ni un acorde de la grabación.',
    };
  }

  // El compás uno, donde empieza a sonar: el primer acorde, o el primer análisis
  // que suena, con el retardo del motor ya descontado.
  const primerSonido = oida.fotogramas.find((fotograma) => fotograma.rms >= SUENA_DESDE)?.at;
  const empiezaEn =
    compasUno ??
    (papel === 'punteo'
      ? Math.max(0, (primerSonido ?? 0) - RETARDO_DEL_TONO_MS)
      : (oida.chords[0]?.at ?? 0));

  const apuntado = apuntarLoTocado({
    tonic: clave.tonic,
    mode: clave.mode,
    bpm,
    beatsPerBar: sesion.beatsPerBar,
    papel,
    nombre,
    lectura: {
      fotogramas: oida.fotogramas,
      empiezaEn,
      acabaEn: oida.dura,
      acordes: oida.chords,
    },
  });

  const deducida = fijada === null && apuntado.partId !== null ? clave : null;
  if (deducida !== null) {
    sesion.actions.pinKey(deducida);
  }
  // El tempo oído se queda puesto solo si ha entrado algo: es el de lo escrito.
  if (apuntado.partId !== null && bpm !== sesion.bpm) {
    sesion.actions.setTempo(bpm, sesion.beatsPerBar);
  }
  return { ...apuntado, bpm, deducida };
}
