'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { latenciaDeEntrada } from '@audio/latencia-conocida';
import { canRecord, type AudioRecorder } from '@audio/recorder';
import { desfaseDeLaCapa, MAX_CAPAS } from '@core/music';

import { useCapas } from './capas';
import { useSessionStore } from './session-store';
import { entradaActiva, sujetarLaEntrada, useListening, type ListeningDeps } from './use-listening';

/**
 * Grabar una capa: el micro mientras suena la canción
 * ([adr/0278](../../docs/adr/0278-las-capas-se-graban-encima-de-la-cancion.md)).
 *
 * Aquí está la mitad del micro; la otra mitad —hacer sonar la canción con su
 * compás de entrada— es del reproductor, y quien junta las dos es el mando de
 * las capas. Se parte así porque **el micro es uno** (adr/0079) y vive en
 * `state/`, y el reproductor del lienzo vive en su feature.
 *
 * Se graba con la grabadora de la propia entrada (`audio/recorder.ts`), la
 * misma de «Grabarla ahora»: da las muestras tal cual, sin pasar por un códec,
 * y no abre un segundo micrófono. **Nada de esto sale del equipo.**
 */
export type FaseDeLaCapa = 'quieto' | 'abriendo' | 'grabando' | 'leyendo';

/** Cuándo sonó la canción sobre la que se grabó. */
export interface ArranqueDeLaCancion {
  readonly empezoEn: number;
  readonly salidaMs: number;
  /** Lo que duró el compás de entrada. */
  readonly entradaMs: number;
}

export interface GrabarCapa {
  readonly fase: FaseDeLaCapa;
  /** Por qué no se ha podido, o nulo. */
  readonly mensaje: string | null;
  /** Abre el micro si hace falta y empieza a grabar. Dice si está grabando. */
  empezar(): Promise<boolean>;
  /**
   * Para y guarda la capa. Sin arranque —la canción no llegó a sonar— lo grabado
   * se tira: no hay manera de colocarlo.
   */
  terminar(arranque: ArranqueDeLaCancion | null, bpm: number): Promise<void>;
}

export const NO_CABEN_MAS = `Caben ${MAX_CAPAS} capas: quita una para grabar otra.`;
export const NO_SABE_GRABAR = 'Este navegador no sabe grabar el sonido del micrófono.';
export const NO_SE_GRABO = 'No se ha grabado nada. Vuelve a probar.';

interface EnMarcha {
  readonly entrada: AudioRecorder;
  readonly soltar: () => void;
  /** Si el micro lo abrió esto: entonces lo cierra esto. */
  readonly abierto: boolean;
  readonly grabadaDesde: number;
  /** Lo que tarda el micro, leído con la entrada aún abierta. */
  readonly microMs: number;
}

export function useGrabarCapa(deps: ListeningDeps = {}): GrabarCapa {
  const { start: abrir, stop: cerrar } = useListening(deps);
  const [fase, setFase] = useState<FaseDeLaCapa>('quieto');
  const [mensaje, setMensaje] = useState<string | null>(null);

  const enMarcha = useRef<EnMarcha | null>(null);
  const cerrarRef = useRef(cerrar);
  useEffect(() => {
    cerrarRef.current = cerrar;
  });

  // Irse a mitad no deja el micro abierto ni la entrada sujeta.
  useEffect(
    () => () => {
      const actual = enMarcha.current;
      enMarcha.current = null;
      if (actual !== null) {
        void actual.entrada.stopRecording();
        actual.soltar();
        if (actual.abierto) {
          void cerrarRef.current();
        }
      }
    },
    [],
  );

  const empezar = useCallback(async (): Promise<boolean> => {
    if (enMarcha.current !== null) {
      return true;
    }
    if (useCapas.getState().capas.length >= MAX_CAPAS) {
      setMensaje(NO_CABEN_MAS);
      return false;
    }
    setMensaje(null);
    setFase('abriendo');

    const abierto = entradaActiva() === null;
    if (abierto) {
      await abrir();
    }
    const entrada = entradaActiva();
    if (!canRecord(entrada) || !entrada.startRecording()) {
      if (abierto && entrada !== null) {
        await cerrar();
      }
      setMensaje(
        entrada === null
          ? (useSessionStore.getState().message ??
              'No se ha podido abrir el micrófono. Vuelve a pulsar.')
          : NO_SABE_GRABAR,
      );
      setFase('quieto');
      return false;
    }
    enMarcha.current = {
      entrada,
      soltar: sujetarLaEntrada(),
      abierto,
      grabadaDesde: performance.now(),
      microMs: latenciaDeEntrada(entrada),
    };
    setFase('grabando');
    return true;
  }, [abrir, cerrar]);

  const terminar = useCallback(
    async (arranque: ArranqueDeLaCancion | null, bpm: number): Promise<void> => {
      const actual = enMarcha.current;
      if (actual === null) {
        return;
      }
      enMarcha.current = null;
      setFase('leyendo');
      const grabacion = await actual.entrada.stopRecording();
      actual.soltar();
      if (actual.abierto) {
        await cerrar();
      }
      setFase('quieto');

      if (arranque === null) {
        return;
      }
      if (grabacion === null || grabacion.samples.length === 0) {
        setMensaje(NO_SE_GRABO);
        return;
      }
      const cupo = useCapas.getState().acciones.anadir({
        samples: grabacion.samples,
        sampleRate: grabacion.sampleRate,
        segundos: grabacion.samples.length / grabacion.sampleRate,
        desfaseMs: desfaseDeLaCapa({
          grabadaDesde: actual.grabadaDesde,
          empezoEn: arranque.empezoEn,
          entradaMs: arranque.entradaMs,
          salidaMs: arranque.salidaMs,
          microMs: actual.microMs,
        }),
        bpm,
      });
      /* v8 ignore next 3 -- el cupo ya se miró al empezar, y mientras se graba no se puede grabar otra */
      if (!cupo) {
        setMensaje(NO_CABEN_MAS);
      }
    },
    [cerrar],
  );

  return { fase, mensaje, empezar, terminar };
}
