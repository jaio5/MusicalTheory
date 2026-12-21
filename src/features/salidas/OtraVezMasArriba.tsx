'use client';

import { useState } from 'react';

import {
  MAX_PARTS,
  blockChord,
  keyName,
  repetirMasArriba,
  subeDe,
  tonicaDe,
  type Arrangement,
  type KeyMode,
  type PitchClass,
} from '@core/music';
import { nuevoId, useArrangementStore } from '@state/arrangement-store';
import { Button } from '@ui/Button';

/** Lo que sube la parte repetida: un tono, que es la subida de siempre. */
const SUBE = 2;

export interface OtraVezMasArribaProps {
  /** La parte de la que se pidieron ideas. */
  readonly partId: string;
  readonly tonalidad: { readonly tonic: PitchClass; readonly mode: KeyMode };
  /** Si es lo que se pidió («Que suba»): entonces lleva el botón principal. */
  readonly destacada: boolean;
  /** Si está sonando la parte y, detrás, la parte arriba. */
  readonly suena: boolean;
  readonly onEscuchar: () => void;
}

/**
 * **La parte otra vez, un tono arriba** (adr/0254): la manera más vieja de que una
 * canción suba al final, y la única de Ideas que cambia de tono.
 *
 * La propone el dominio y no pasa por el menú de salidas: no añade acordes, que
 * es lo que el juez de las salidas mide, sino que repite los tuyos más arriba.
 * Por eso no gasta nada y se pone sin esperar.
 */
export function OtraVezMasArriba({
  partId,
  tonalidad,
  destacada,
  suena,
  onEscuchar,
}: OtraVezMasArribaProps) {
  const arrangement = useArrangementStore((state) => state.arrangement);
  const acciones = useArrangementStore((state) => state.actions);
  /** La canción antes y después de ponerla, para deshacer solo lo propio. */
  const [hecha, setHecha] = useState<{ antes: Arrangement; despues: Arrangement } | null>(null);
  const puesta = hecha !== null;

  const parte = (hecha?.antes ?? arrangement).parts.find((una) => una.id === partId);
  // Sin acordes no hay qué repetir, y una parte que ya sube no sube otra vez.
  if (parte === undefined || parte.blocks.length === 0 || subeDe(parte) !== 0) {
    return null;
  }
  const { tonic, mode } = tonalidad;
  const arriba = tonicaDe(tonic, { sube: SUBE });
  const noCabe = !puesta && arrangement.parts.length >= MAX_PARTS;

  function poner() {
    const antes = useArrangementStore.getState().arrangement;
    acciones.replace(repetirMasArriba(antes, partId, SUBE, nuevoId));
    setHecha({ antes, despues: useArrangementStore.getState().arrangement });
  }

  function deshacer() {
    // Solo si la canción sigue como la dejó esto: no se deshace nada ajeno.
    if (useArrangementStore.getState().arrangement === hecha?.despues) {
      acciones.undo();
    }
    setHecha(null);
  }

  return (
    <section aria-labelledby="ideas-mas-arriba" className="superficie flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-2">
        <h3 id="ideas-mas-arriba" className="titular text-text text-lg">
          Otra vez, un tono arriba
        </h3>
        <p className="text-text">
          «{parte.name}» se repite detrás, en {keyName(arriba, mode)}. Así se levanta un último
          estribillo.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        {(
          [
            ['Tuya', tonic, 'La parte como está', 'text-text-muted'],
            ['Arriba', arriba, 'La parte, un tono arriba', 'bg-brass/20 text-text'],
          ] as const
        ).map(([rotulo, tonica, nombre, clase]) => (
          <div key={rotulo} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="rotulo w-20 shrink-0">{rotulo}</span>
            <ol aria-label={nombre} className="flex flex-wrap gap-1.5">
              {parte.blocks.map((block) => (
                <li key={block.id} className={`font-display rounded-md px-2 py-1 text-lg ${clase}`}>
                  {blockChord(tonica, mode, block).symbol}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      {/* Escuchar antes que ponerla, como en las ideas. */}
      <div className="flex flex-wrap gap-2">
        <Button variant="quiet" tamano="compacto" onClick={onEscuchar}>
          {suena ? 'Parar' : 'Escuchar'}
        </Button>
      </div>

      {puesta ? (
        <p className="text-tube-bright flex flex-wrap items-center gap-2 font-medium">
          Puesta en tu canción.
          <Button variant="quiet" tamano="compacto" onClick={deshacer}>
            Deshacer
          </Button>
        </p>
      ) : noCabe ? (
        <p className="text-text-muted">No cabe otra parte en la canción.</p>
      ) : (
        <Button
          variant={destacada ? 'primary' : 'quiet'}
          tamano="compacto"
          onClick={poner}
          className="max-sm:w-full sm:self-start"
        >
          Repetirla arriba
        </Button>
      )}
    </section>
  );
}
