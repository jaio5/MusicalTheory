'use client';

import { useEffect, useRef, type ReactNode } from 'react';

import type { PitchClass, Progress } from '@core/music';
import { useAvisosSonoros } from '@state/avisos-sonoros';

import { LeccionHecha } from './LeccionHecha';
import type { FinDeLaSesion } from './SesionDePasos';
import type { Celebration } from './use-progress';

/**
 * El final del repaso y de la práctica del día: el de una lección hecha.
 *
 * Cuenta lo mismo que el final de una lección (diseño, 2.4): la escena se
 * enciende una vez y se queda quieta, «+10 XP», cuántas a la primera, la racha y
 * cómo va la meta. Suena la resolución V–I, que calla con el interruptor apagado
 * o con el micro abierto (adr/0159). **No es el de la unidad**: aquí no hay
 * cadencia entera ni medalla de unidad, porque repasar no cierra nada del
 * temario.
 *
 * Lo que sigue lo pone quien lo monta (`acciones`): «Otra tanda» en el repaso
 * cuando queda cola, y siempre la vuelta al camino. **Se pinta con
 * `LeccionHecha`**, el mismo final que la lección: aquí solo va lo que es suyo,
 * que suene la resolución al llegar y la frase de la racha.
 */
export function FinDeLaPractica({
  titulo,
  celebration,
  fin,
  progress,
  day,
  tonic,
  acciones,
}: {
  /** «Repaso hecho», «Práctica hecha». */
  readonly titulo: string;
  readonly celebration: Celebration;
  readonly fin: FinDeLaSesion;
  readonly progress: Progress;
  readonly day: string;
  readonly tonic: PitchClass;
  readonly acciones: ReactNode;
}) {
  const avisos = useAvisosSonoros();
  const sonado = useRef(false);

  useEffect(() => {
    if (!sonado.current) {
      sonado.current = true;
      void avisos.leccionHecha(tonic);
    }
  }, [avisos, tonic]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <LeccionHecha
        titulo={titulo}
        xp={celebration.xp}
        aLaPrimera={fin.aLaPrimera}
        contestados={fin.total - fin.saltados}
        nota={
          <>
            {celebration.streak === 1
              ? 'Hoy cuenta para la racha.'
              : `${celebration.streak} días seguidos.`}
            {fin.saltados > 0 && ' Lo saltado vuelve otro día.'}
          </>
        }
        progress={progress}
        day={day}
        metaRecienCerrada={celebration.goalJustMet}
        medallas={celebration.newBadges}
        acciones={acciones}
      />
    </div>
  );
}
