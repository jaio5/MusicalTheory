'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useProgressionPlayer } from '@state/use-progression-player';
import { useSessionStore } from '@state/session-store';
import { volumenDeLaPista, type BandaGuardada } from '@state/workspace';

import {
  clampBpm,
  loQueSuena,
  msPerBeat,
  scheduleEvents,
  TODAS_LAS_PISTAS,
  tramosDe,
  type Arrangement,
  type KeyMode,
  type PitchClass,
} from '@core/music';
import type { NivelesDeLaMezcla, ProgressionPlayer } from '@audio/progression-player';

import { crearCabezal, crearReloj, type Cabezal, type Reloj } from './cabezal';

/**
 * Oír el montaje, y saber por qué bloque va.
 *
 * Es el mismo reproductor que usan las salidas, con dos diferencias. La primera:
 * aquí suena un montaje con partes, así que hay que traducir el índice que
 * devuelve el reproductor al bloque encendido, y esa traducción la da `soundOf`
 * junto a los sonidos para que no puedan descuadrarse.
 *
 * La segunda es el punteo. Las notas van **en la misma lista** que los acordes y
 * no en un segundo reproductor: dos `AudioContext` tienen dos relojes, y unos
 * milisegundos entre el acorde y la nota se oyen como un golpe doble. Cuando lo
 * que suena es una nota, el bloque encendido no cambia —su dueño es nulo— en vez
 * de apagarse, que es lo que haría parpadear el cabezal en cada corchea.
 *
 * Y la banda (adr/0170): si está encendida, suena debajo con el estilo de la
 * canción. **Se programan sus tres pistas, también las apagadas**, y lo que las
 * apaga es el volumen de su salida: así encender o apagar una a mitad se oye al
 * momento (adr/0227). Encender la banda entera o cambiar de estilo sí pide volver
 * a escuchar: lo programado es otra cosa.
 *
 * El `AudioContext` se crea al primer play y no antes: un contexto abierto sin
 * pulsar nada lo bloquea el navegador, y además gasta batería en una pantalla
 * donde se puede estar solo mirando.
 */
export interface ArrangementPlayback {
  /** Qué parte suena, o nulo si es el montaje entero. Nulo también si no suena. */
  readonly playingPartId: string | null;
  readonly playing: boolean;
  /**
   * Por qué bloque va. Un cabezal y no un identificador, para que cada paso no
   * repinte a quien solo quiere saber si suena (`cabezal.ts`).
   */
  readonly cabezal: Cabezal;
  /** Por qué pulso va, para la raya que recorre la hoja (`cabezal.ts`, adr/0193). */
  readonly reloj: Reloj;
  /** Suena eso; si ya sonaba lo mismo, se calla. */
  toggle(partId: string | null): void;
  stop(): void;
}

const TODO_SUENA: NivelesDeLaMezcla = { acordes: 1, bajo: 1, bateria: 1 };

/**
 * Cuánto suena cada instrumento de lo que hay programado.
 *
 * Sin banda programada no hay nada que apagar: los acordes son los de la canción.
 * Con ella, cada pista sigue a su interruptor; y si la banda se apaga a mitad, se
 * callan la batería y el bajo y el acompañamiento sigue, que es lo que queda de
 * la canción hasta volver a escuchar.
 */
export function mezclaDe(banda: BandaGuardada, conBanda: boolean): NivelesDeLaMezcla {
  if (!conBanda) {
    return TODO_SUENA;
  }
  if (!banda.encendida) {
    return { acordes: 1, bajo: 0, bateria: 0 };
  }
  // Cada pista a su volumen (adr/0244), y la apagada a cero sin perder el suyo.
  const nivel = (pista: keyof BandaGuardada['pistas']) =>
    banda.pistas[pista] ? volumenDeLaPista(banda, pista) : 0;
  return {
    acordes: nivel('acompanamiento'),
    bajo: nivel('bajo'),
    bateria: nivel('bateria'),
  };
}

export function useArrangementPlayer(
  arrangement: Arrangement,
  tonic: PitchClass | null,
  mode: KeyMode,
  bpm: number,
  /** Si suena también el punteo, o solo el acompañamiento. */
  withMelody = true,
  createPlayer?: () => ProgressionPlayer,
): ArrangementPlayback {
  const [playing, setPlaying] = useState(false);
  const [playingPartId, setPlayingPartId] = useState<string | null>(null);
  const [cabezal] = useState(crearCabezal);
  const [reloj] = useState(crearReloj);

  const { pedir, parar } = useProgressionPlayer(createPlayer);
  const banda = useSessionStore((state) => state.banda);
  const estilo = useSessionStore((state) => state.styleId);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  /** Si lo que suena se programó con la banda: decide qué mueve cada interruptor. */
  const conBanda = useRef(false);

  // Mover un interruptor de la banda mientras suena se oye al momento.
  useEffect(() => {
    if (playing) {
      pedir().mezclar?.(mezclaDe(banda, conBanda.current));
    }
  }, [banda, pedir, playing]);

  const stop = useCallback(() => {
    parar();
    setPlaying(false);
    setPlayingPartId(null);
    cabezal.cambiarA(null);
    reloj.cambiarA(null);
    // `pedir` y `parar` no cambian entre renders: los memoriza
    // `useProgressionPlayer`. Van en la lista para que ESLint pueda comprobarlo.
  }, [cabezal, parar, reloj]);

  const toggle = useCallback(
    (partId: string | null) => {
      if (tonic === null) {
        return;
      }
      // El mismo botón para sonar y para callar: escuchando dos partes seguidas,
      // lo que se quiere hacer con la que suena es cortarla.
      if (playing && playingPartId === partId) {
        stop();
        return;
      }

      const { events, owners } = loQueSuena(
        arrangement,
        tonic,
        mode,
        banda.encendida ? { estilo, beatsPerBar, pistas: TODAS_LAS_PISTAS } : null,
        partId,
        withMelody,
      );
      if (events.length === 0) {
        return;
      }

      const player = pedir();
      conBanda.current = banda.encendida;
      player.mezclar?.(mezclaDe(banda, banda.encendida));

      setPlaying(true);
      setPlayingPartId(partId);
      cabezal.cambiarA(owners.find((dueño) => dueño !== null) ?? null);

      const pasos = scheduleEvents(events, bpm);
      const msPorPulso = msPerBeat(clampBpm(bpm));
      const tramos = tramosDe(arrangement, tonic, mode, partId).map((tramo) => ({
        partId: tramo.part.id,
        desde: tramo.startBeat,
        pulsos: tramo.beats,
      }));

      void player.play(pasos, (step) => {
        if (step === null) {
          setPlaying(false);
          setPlayingPartId(null);
          cabezal.cambiarA(null);
          reloj.cambiarA(null);
          return;
        }
        const dueño = owners[step];
        if (dueño !== null && dueño !== undefined) {
          cabezal.cambiarA(dueño);
        }
        const paso = pasos[step];
        if (paso === undefined) {
          return;
        }
        reloj.cambiarA({
          pulso: paso.startMs / msPorPulso,
          cuando: performance.now(),
          msPorPulso,
          tramos,
        });
      });
    },
    [
      arrangement,
      banda,
      beatsPerBar,
      bpm,
      cabezal,
      estilo,
      mode,
      pedir,
      playing,
      playingPartId,
      reloj,
      stop,
      tonic,
      withMelody,
    ],
  );

  return { playing, playingPartId, cabezal, reloj, toggle, stop };
}
