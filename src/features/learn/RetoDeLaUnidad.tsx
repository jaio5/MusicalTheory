'use client';

import { useEffect, useRef, useState } from 'react';

import type { KeyMode, Paso, PitchClass } from '@core/music';
import { useAvisosSonoros } from '@state/avisos-sonoros';
import { Button } from '@ui/Button';
import { EscenaDeCelebracion } from '@ui/EscenaDeCelebracion';

import { resumenDePasos, SesionDePasos, type FinDeLaSesion } from './SesionDePasos';

/** Por dónde va el reto: su entrada, las preguntas o cómo acabó. */
type Momento =
  | { readonly es: 'entrada' }
  | { readonly es: 'preguntas' }
  | { readonly es: 'fin'; readonly fin: FinDeLaSesion };

/** El título que recibe el foco al llegar: lo último pulsado ya no está. */
function Titulo({ children }: { readonly children: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus();
  }, []);
  return (
    <h2 ref={titulo} tabIndex={-1} className="titular text-fluid-title text-text outline-none">
      {children}
    </h2>
  );
}

/**
 * El reto de una unidad hecha: **sus preguntas seguidas y sin un fallo**
 * ([adr/0258](../../../docs/adr/0258-el-reto-de-la-unidad-es-del-tiron.md)).
 *
 * Tres pantallas, una cosa en cada una: la entrada, que dice cuántas son y qué
 * piden —para no empezar en el autobús uno que pide guitarra—; las preguntas, que
 * son la sesión de siempre con el primer fallo como final; y cómo acabó. Ganado,
 * la unidad queda redonda (`onGanado`) y suena la cadencia de la unidad. **Perdido no
 * quita nada**: ni XP, ni racha, ni la unidad; no hay vidas, y se puede volver a
 * intentar en el momento.
 *
 * Lo saltado con «Ahora sin guitarra» no cuenta como fallo, pero tampoco la redondea: el
 * aro pide hacerlo entero. Y los fallos de aquí no van al repaso: el reto se mira
 * aparte de lo que se estudia.
 */
export function RetoDeLaUnidad({
  titulo,
  pasos,
  tonic,
  mode,
  yaRedonda,
  onGanado,
  onSeguir,
  onSalir,
}: {
  /** El nombre de la unidad. */
  readonly titulo: string;
  readonly pasos: readonly Paso[];
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  /** Si ya se ganó antes: se puede repetir, y se dice que el aro ya está. */
  readonly yaRedonda: boolean;
  readonly onGanado: () => void;
  /** «Seguir», con el reto ganado: a ver el nodo en el camino. */
  readonly onSeguir: () => void;
  /** «Ahora no» y «Salir»: de vuelta a la unidad. */
  readonly onSalir: () => void;
}) {
  const [momento, setMomento] = useState<Momento>({ es: 'entrada' });
  // Cada intento es otra sesión: «Otra vez» la monta de cero.
  const [intento, setIntento] = useState(0);
  const avisos = useAvisosSonoros();

  function empezar(): void {
    setIntento((cuantos) => cuantos + 1);
    setMomento({ es: 'preguntas' });
  }

  function terminado(fin: FinDeLaSesion): void {
    if (fin.fallados === 0 && fin.saltados === 0) {
      onGanado();
      void avisos.unidadCerrada(tonic);
    }
    setMomento({ es: 'fin', fin });
  }

  if (momento.es === 'preguntas') {
    return (
      <SesionDePasos
        key={intento}
        pasos={pasos}
        tonic={tonic}
        mode={mode}
        alPrimerFallo
        alDejar="El reto no guarda por dónde vas: se empieza de nuevo."
        onTerminar={terminado}
        onSalir={onSalir}
      />
    );
  }

  const marco =
    'mx-auto my-auto flex w-full max-w-160 flex-col items-center gap-6 px-4 py-10 text-center';

  if (momento.es === 'entrada') {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-y-auto">
        <div className={marco}>
          <div className="flex flex-col items-center gap-2">
            <Titulo>El reto de la unidad</Titulo>
            <p className="text-text-muted">{titulo}</p>
          </div>
          <p className="text-text max-w-prose">
            {yaRedonda
              ? 'Ya la tienes redonda. Repetirlo es por gusto: fallar no quita nada.'
              : 'Sus preguntas seguidas y sin fallar ninguna. Si sale, su aro del camino se cierra; fallar no quita nada.'}
          </p>
          <p className="text-text-muted tabular-nums">Son {resumenDePasos(pasos)}.</p>
          <div className="flex w-full max-w-sm flex-col items-center gap-3">
            <Button onClick={empezar} className="w-full">
              Empezar
            </Button>
            <Button variant="quiet" onClick={onSalir}>
              Ahora no
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const { fin } = momento;
  const ganado = fin.fallados === 0 && fin.saltados === 0;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className={marco}>
        {ganado && <EscenaDeCelebracion momento="unidad" className="max-w-full" />}
        <div className="flex flex-col items-center gap-2">
          <Titulo>{ganado ? 'Unidad redonda' : 'Esta vez no'}</Titulo>
          <p className="text-text-muted">{titulo}</p>
        </div>
        <p className="text-text flex flex-wrap items-baseline justify-center gap-2">
          <span
            className={`titular text-3xl tabular-nums ${ganado ? 'text-brass-bright' : 'text-text'}`}
          >
            {fin.aLaPrimera} de {fin.total}
          </span>
          seguidas
        </p>
        <p className="text-text-muted max-w-prose">
          {ganado
            ? 'Su nodo del camino lleva ahora el aro entero.'
            : fin.fallados === 0
              ? 'Lo saltado no cuenta como fallo, pero el aro pide hacerlo entero.'
              : 'La unidad sigue hecha y no se pierde nada. Se puede intentar las veces que quieras.'}
        </p>
        <div className="flex w-full max-w-sm flex-col items-center gap-3">
          {ganado ? (
            <Button onClick={onSeguir} className="w-full">
              Seguir
            </Button>
          ) : (
            <>
              <Button onClick={empezar} className="w-full">
                Otra vez
              </Button>
              <Button variant="quiet" onClick={onSalir}>
                Ahora no
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
