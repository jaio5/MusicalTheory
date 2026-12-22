'use client';

import { useCallback, useEffect, useRef } from 'react';

import { clampBpm } from '@core/music';
import { useSessionStore } from '@state/session-store';
import { useGrabarCapa, type FaseDeLaCapa } from '@state/use-grabar-capa';
import type { ListeningDeps } from '@state/use-listening';

import type { ArrangementPlayback } from './use-arrangement-player';

/**
 * Grabar una capa encima de la canción: el micro y el reproductor, juntos
 * ([adr/0278](../../../docs/adr/0278-las-capas-se-graban-encima-de-la-cancion.md)).
 *
 * El orden importa. **Primero el micro y después la canción**: abrirlo puede
 * pedir permiso y tardar, y con la canción ya sonando el compás de entrada se
 * habría ido antes de poder tocar. Y la capa se guarda **cuando la canción deja
 * de sonar**, la pare quien la pare —el botón de la barra o su último compás—:
 * así no hay un segundo «parar» que aprender.
 */
export interface CapaEncima {
  readonly fase: FaseDeLaCapa;
  readonly mensaje: string | null;
  /** Empieza a grabar y hace sonar la canción. Dice si ha empezado. */
  grabar(): Promise<boolean>;
}

const SIN_DEPS: ListeningDeps = {};

export function useCapaEncima(
  player: ArrangementPlayback,
  escucha: ListeningDeps = SIN_DEPS,
): CapaEncima {
  const { fase, mensaje, empezar, terminar } = useGrabarCapa(escucha);
  /** El tempo al que se está grabando, o nulo si no se graba. */
  const grabandoA = useRef<number | null>(null);

  const grabar = useCallback(async (): Promise<boolean> => {
    if (!(await empezar())) {
      return false;
    }
    // El tempo de ahora: es al que suena lo que se oye mientras se graba.
    const bpm = clampBpm(useSessionStore.getState().bpm);
    if (!player.grabarEncima()) {
      // No había nada que sonar: lo grabado no tiene dónde colocarse.
      await terminar(null, bpm);
      return false;
    }
    grabandoA.current = bpm;
    return true;
  }, [empezar, player, terminar]);

  const { playing, arranque } = player;
  useEffect(() => {
    const bpm = grabandoA.current;
    if (bpm !== null && !playing) {
      grabandoA.current = null;
      void terminar(arranque(), bpm);
    }
  }, [arranque, playing, terminar]);

  return { fase, mensaje, grabar };
}
