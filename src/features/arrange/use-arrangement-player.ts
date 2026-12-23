'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useProgressionPlayer } from '@state/use-progression-player';
import { capasQueSuenan, nivelesDeLasCapas, useCapas } from '@state/capas';
import { useSessionStore } from '@state/session-store';
import type { ArranqueDeLaCancion } from '@state/use-grabar-capa';
import { volumenDeLaPista, type BandaGuardada } from '@state/workspace';

import {
  clampBpm,
  compasDeEntradaMs,
  conCompasDeEntrada,
  loQueSuena,
  msPerBeat,
  scheduleEvents,
  TODAS_LAS_PISTAS,
  tramosDe,
  type Arrangement,
  type KeyMode,
  type PitchClass,
  type ScheduledStep,
} from '@core/music';
import type { NivelesDeLaMezcla, ProgressionPlayer, SonidoHecho } from '@audio/progression-player';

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
 * momento (adr/0227). Encender la banda entera o cambiar de estilo es otra cosa
 * programada: **se vuelve a programar desde donde va**, sin volver al principio
 * (adr/0304).
 *
 * Y las capas (adr/0278): suenan también las tomas grabadas encima, por el mismo
 * reproductor y contra el mismo reloj. Con una parte suelta entran por donde
 * esa parte cae en la canción entera, que es sobre lo que se grabaron (adr/0280).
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
  /**
   * Suena la canción entera **desde el principio y con un compás de entrada**,
   * que es lo que hace falta para grabar encima: sin los clics no hay manera de
   * entrar en el uno. Si ya sonaba algo, lo corta y empieza. Dice si ha
   * empezado: sin tonalidad o sin nada escrito no hay sobre qué grabar.
   */
  grabarEncima(): boolean;
  /**
   * Cuándo arrancó lo último que sonó, para colocar lo grabado encima. Nulo si
   * no llegó a arrancar. Se pregunta al acabar, no al pintar.
   */
  arranque(): ArranqueDeLaCancion | null;
  /**
   * La canción entera hecha sonido, como sonaría ahora: con la banda si está
   * encendida, cada pista a su volumen y las capas que suenan (adr/0300). No
   * suena ni corta lo que suene. Nulo sin tonalidad, sin nada escrito o si el
   * navegador no sabe hacerlo.
   */
  enUnFichero(): Promise<SonidoHecho | null>;
  stop(): void;
}

const TODO_SUENA: NivelesDeLaMezcla = { acordes: 1, bajo: 1, bateria: 1 };

/**
 * Lo que tiene que quedarle a un sonido ya empezado para volver a atacarlo al
 * seguir desde la mitad: un acorde que sigue sonando sí, la cola de un golpe de
 * batería no, que se oiría como un golpe de más.
 */
export const QUEDA_PARA_ATACAR_MS = 150;

/**
 * Los pasos desde un momento de la canción, corridos para que ese momento sea el
 * cero. Lo que ya ha acabado se cae; lo que sigue sonando se ataca otra vez con
 * lo que le queda, si es bastante. Cada paso conserva su `index`, que es por el
 * que se sabe de qué bloque es.
 */
export function pasosDesde(pasos: readonly ScheduledStep[], desdeMs: number): ScheduledStep[] {
  if (desdeMs <= 0) {
    return [...pasos];
  }
  return pasos.flatMap((paso) => {
    const queda = paso.startMs + paso.durationMs - desdeMs;
    if (paso.startMs >= desdeMs) {
      return [{ ...paso, startMs: paso.startMs - desdeMs }];
    }
    return queda >= QUEDA_PARA_ATACAR_MS ? [{ ...paso, startMs: 0, durationMs: queda }] : [];
  });
}

/**
 * Cuánto suena cada instrumento de lo que hay programado.
 *
 * Sin banda programada no hay nada que apagar: los acordes son los de la canción.
 * Con ella, cada pista sigue a su interruptor; y si la banda se apaga a mitad, se
 * callan la batería y el bajo y el acompañamiento sigue: es lo que suena el
 * instante que tarda en volver a programarse sin ella (adr/0304), y lo que queda
 * si se está grabando encima.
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
  const capas = useCapas((state) => state.capas);
  /** Si lo que suena se programó con la banda: decide qué mueve cada interruptor. */
  const conBanda = useRef(false);
  /** El reproductor de lo último que sonó y lo que duró su compás de entrada. */
  const sonado = useRef<{ player: ProgressionPlayer; entradaMs: number } | null>(null);
  /**
   * Lo que hay programado y desde dónde, para seguir por donde va si cambia la
   * banda (adr/0304): la parte, con qué banda y estilo, en qué pulso de lo que
   * suena empezó y cuándo.
   */
  const programado = useRef<{
    partId: string | null;
    encendida: boolean;
    estilo: typeof estilo;
    conEntrada: boolean;
    desdePulso: number;
    cuando: number;
    msPorPulso: number;
    // Hasta que algo suene no hay nada que seguir: como si se grabara encima.
  }>({
    partId: null,
    encendida: false,
    estilo,
    conEntrada: true,
    desdePulso: 0,
    cuando: 0,
    msPorPulso: 1,
  });

  // Mover un interruptor de la banda mientras suena se oye al momento.
  useEffect(() => {
    if (playing) {
      pedir().mezclar?.(mezclaDe(banda, conBanda.current));
    }
  }, [banda, pedir, playing]);

  // Y el volumen de una capa, lo mismo.
  useEffect(() => {
    if (playing) {
      pedir().mezclarCapas?.(nivelesDeLasCapas(capas));
    }
  }, [capas, pedir, playing]);

  const stop = useCallback(() => {
    parar();
    setPlaying(false);
    setPlayingPartId(null);
    cabezal.cambiarA(null);
    reloj.cambiarA(null);
    // `pedir` y `parar` no cambian entre renders: los memoriza
    // `useProgressionPlayer`. Van en la lista para que ESLint pueda comprobarlo.
  }, [cabezal, parar, reloj]);

  const sonar = useCallback(
    (partId: string | null, conEntrada: boolean, desdePulso = 0): boolean => {
      // Lo anterior ya no vale para colocar nada: si esto no llega a sonar, que
      // no quede el arranque de otra escucha.
      sonado.current = null;
      if (tonic === null) {
        return false;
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
        return false;
      }

      const msPorPulso = msPerBeat(clampBpm(bpm));
      const entradaMs = conEntrada ? compasDeEntradaMs(beatsPerBar, msPorPulso) : 0;

      const pasos = scheduleEvents(events, bpm);
      const desdeMs = desdePulso * msPorPulso;
      const desdeAhi = pasosDesde(pasos, desdeMs);
      if (desdeAhi.length === 0) {
        return false;
      }

      const player = pedir();
      conBanda.current = banda.encendida;
      player.mezclar?.(mezclaDe(banda, banda.encendida));
      // Las capas se grabaron sobre la canción entera: con una parte suelta,
      // cada una entra por donde esa parte cae en la canción (adr/0280).
      const laParte =
        partId === null
          ? undefined
          : tramosDe(arrangement, tonic, mode).find((tramo) => tramo.part.id === partId);
      const dondeEmpiezaMs = (laParte?.startBeat ?? 0) * msPorPulso;
      player.capas?.(capasQueSuenan(capas, clampBpm(bpm), entradaMs - dondeEmpiezaMs - desdeMs));
      sonado.current = { player, entradaMs };
      programado.current = {
        partId,
        encendida: banda.encendida,
        estilo,
        conEntrada,
        desdePulso,
        cuando: performance.now(),
        msPorPulso,
      };

      setPlaying(true);
      setPlayingPartId(partId);
      // Al seguir desde la mitad el bloque encendido ya es el que suena.
      if (desdePulso === 0) {
        cabezal.cambiarA(owners.find((dueño) => dueño !== null) ?? null);
      }

      const tramos = tramosDe(arrangement, tonic, mode, partId).map((tramo) => ({
        partId: tramo.part.id,
        desde: tramo.startBeat,
        pulsos: tramo.beats,
      }));

      void player.play(
        conEntrada ? conCompasDeEntrada(desdeAhi, beatsPerBar, msPorPulso) : desdeAhi,
        (step) => {
          if (step === null) {
            setPlaying(false);
            setPlayingPartId(null);
            cabezal.cambiarA(null);
            reloj.cambiarA(null);
            return;
          }
          // Un clic del compás de entrada: no es de ningún bloque.
          if (step < 0) {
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
            // Un sonido que ya venía sonando no devuelve la raya a donde empezó.
            pulso: Math.max(paso.startMs, desdeMs) / msPorPulso,
            cuando: performance.now(),
            msPorPulso,
            tramos,
          });
        },
      );
      return true;
    },
    [
      arrangement,
      banda,
      beatsPerBar,
      bpm,
      cabezal,
      capas,
      estilo,
      mode,
      pedir,
      reloj,
      tonic,
      withMelody,
    ],
  );

  // Encender o apagar la banda, o cambiarle el estilo, mientras suena: lo
  // programado es otra cosa, así que se vuelve a programar desde donde va
  // (adr/0304). Grabando encima no: movería el arranque con el que se coloca la
  // capa, y ahí la banda se queda como empezó.
  useEffect(() => {
    const hay = programado.current;
    if (!playing || hay.conEntrada) {
      return;
    }
    if (hay.encendida === banda.encendida && (!banda.encendida || hay.estilo === estilo)) {
      return;
    }
    const empezo = sonado.current?.player.arranque?.()?.empezoEn ?? hay.cuando;
    const va = hay.desdePulso + Math.max(0, performance.now() - empezo) / hay.msPorPulso;
    if (!sonar(hay.partId, false, va)) {
      stop();
    }
  }, [banda.encendida, estilo, playing, sonar, stop]);

  const toggle = useCallback(
    (partId: string | null) => {
      // El mismo botón para sonar y para callar: escuchando dos partes seguidas,
      // lo que se quiere hacer con la que suena es cortarla.
      if (playing && playingPartId === partId) {
        stop();
        return;
      }
      sonar(partId, false);
    },
    [playing, playingPartId, sonar, stop],
  );

  const grabarEncima = useCallback(() => sonar(null, true), [sonar]);

  const arranque = useCallback((): ArranqueDeLaCancion | null => {
    const ultimo = sonado.current;
    const arrancado = ultimo?.player.arranque?.() ?? null;
    return ultimo === null || arrancado === null
      ? null
      : { ...arrancado, entradaMs: ultimo.entradaMs };
  }, []);

  const enUnFichero = useCallback(async (): Promise<SonidoHecho | null> => {
    if (tonic === null) {
      return null;
    }
    const { events } = loQueSuena(
      arrangement,
      tonic,
      mode,
      banda.encendida ? { estilo, beatsPerBar, pistas: TODAS_LAS_PISTAS } : null,
      null,
      withMelody,
    );
    const hecho = await pedir().enUnFichero?.(scheduleEvents(events, bpm), {
      niveles: mezclaDe(banda, banda.encendida),
      capas: capasQueSuenan(capas, clampBpm(bpm), 0),
    });
    return hecho ?? null;
  }, [arrangement, banda, beatsPerBar, bpm, capas, estilo, mode, pedir, tonic, withMelody]);

  return {
    playing,
    playingPartId,
    cabezal,
    reloj,
    toggle,
    grabarEncima,
    arranque,
    enUnFichero,
    stop,
  };
}
