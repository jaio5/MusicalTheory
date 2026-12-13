'use client';

import { useCallback, useState } from 'react';
import { useProgressionPlayer } from '@state/use-progression-player';
import { useSessionStore } from '@state/session-store';

import {
  clampBpm,
  loQueSuena,
  msPerBeat,
  scheduleEvents,
  tramosDe,
  type Arrangement,
  type KeyMode,
  type PitchClass,
} from '@core/music';
import type { ProgressionPlayer } from '@audio/progression-player';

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
 * canción. Se lee al pulsar y no se sigue mientras suena: encender una pista a
 * mitad se oye en la vuelta siguiente, que es como responde un aparato.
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
        banda.encendida ? { estilo, beatsPerBar, pistas: banda.pistas } : null,
        partId,
        withMelody,
      );
      if (events.length === 0) {
        return;
      }

      const player = pedir();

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
