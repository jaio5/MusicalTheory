'use client';

import { useState } from 'react';

import {
  pasosDeLaCola,
  repasoDeHoy,
  type KeyMode,
  type PasoDeEjercicio,
  type PitchClass,
  type Progress,
} from '@core/music';

import { SesionDePasos, type FinDeLaSesion } from './SesionDePasos';

/**
 * Cuántas preguntas lleva una tanda de repaso: lo que dura una lección.
 *
 * El tope del día (`REPASO_DIARIO`, diez) dice cuántas tocan hoy; la tanda, cuántas
 * van seguidas antes de un final. Diez de un tirón son una lección y media, y
 * partirlas en ocho y lo que quede deja un final a los dos minutos y la opción de
 * seguir, que es como se siente una lección (diseño 2.7).
 */
export const POR_TANDA = 8;

/**
 * Lo que toca repasar ahora: la cola de hoy sin pasar del tope diario, vuelta a
 * generar en la tonalidad de ahora, y partida en tandas.
 *
 * `pasos` es la tanda; `quedan`, lo que vendría después hoy. Lo que ya no se puede
 * generar —una unidad retirada— no cuenta en ninguno de los dos.
 */
export function tandaDelRepaso(
  progress: Progress,
  day: string,
  tonic: PitchClass,
  mode: KeyMode,
): { readonly pasos: readonly PasoDeEjercicio[]; readonly quedan: number } {
  const todos = pasosDeLaCola(repasoDeHoy(progress.review, day), tonic, mode);
  return { pasos: todos.slice(0, POR_TANDA), quedan: Math.max(0, todos.length - POR_TANDA) };
}

/**
 * El repaso: lo que fallaste, otra vez, como una lección más.
 *
 * Las preguntas no estaban guardadas. Lo que se guardó al fallarlas fue su sitio
 * —la unidad y la posición dentro de su lista— y aquí se vuelven a generar en la
 * tonalidad de ahora (`pasosDeLaCola`). Así el repaso pregunta lo mismo con otros
 * acordes, que es lo que distingue haber entendido el V grado de haberse aprendido
 * que la respuesta era Sol. Lo de oído **vuelve sonando** (adr/0131) y lo de tocar
 * vuelve como la nota que costó, que se contesta con la guitarra.
 *
 * **Ya no pide tonalidad** (adr/0109, y el 0164 lo cierra para el repaso): va en la
 * que haya, o en Do mayor de partida, como las unidades.
 *
 * **La tanda se congela al empezar**, a propósito. Si se recalculase a cada
 * acierto, las preguntas desaparecerían de debajo y la barra no tendría final.
 * Acertar apunta el acierto en la cola (`onHit`), fallar la reinicia (`onMiss`), y
 * lo fallado vuelve al final de la tanda hasta acertarlo; acertado así, vuelve
 * mañana, que es la primera espera.
 */
export function ReviewSession({
  progress,
  day,
  tonic,
  mode,
  onHit,
  onMiss,
  onDone,
  onLeave,
}: {
  readonly progress: Progress;
  readonly day: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly onHit: (unitId: string, index: number) => void;
  readonly onMiss: (unitId: string, index: number) => void;
  /**
   * Al terminar la tanda, con lo que pasó y si no queda nada para hoy: acertado
   * todo a la primera y sin otra tanda detrás.
   */
  readonly onDone: (fin: FinDeLaSesion, cleared: boolean) => void;
  readonly onLeave: () => void;
}) {
  const [tanda] = useState(() => tandaDelRepaso(progress, day, tonic, mode));

  return (
    <SesionDePasos
      pasos={tanda.pasos}
      tonic={tonic}
      mode={mode}
      onAcierto={(origen) => onHit(origen.unitId, origen.index)}
      onFallo={(origen) => onMiss(origen.unitId, origen.index)}
      onTerminar={(fin) =>
        onDone(fin, fin.fallados === 0 && fin.saltados === 0 && tanda.quedan === 0)
      }
      onSalir={onLeave}
    />
  );
}
