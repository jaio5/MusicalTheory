'use client';

/**
 * Las canciones para seguir que hay guardadas: abrir una o borrarla.
 *
 * Borrar pide confirmación en la misma fila, con dos botones: un cuadro del
 * navegador se lleva el foco a otra parte, y aquí lo que se borra no vuelve.
 */

import { useState } from 'react';

import type { ResumenDeTutorial } from '@core/tutorial';
import { Button } from '@ui/Button';
import { IconoPapelera } from '@ui/icons';

export function ListaDeCanciones({
  canciones,
  alAbrir,
  alBorrar,
}: {
  readonly canciones: readonly ResumenDeTutorial[];
  readonly alAbrir: (cancion: ResumenDeTutorial) => void;
  readonly alBorrar: (cancion: ResumenDeTutorial) => void;
}) {
  const [aBorrar, setABorrar] = useState<string | null>(null);

  return (
    <ul className="divide-border flex flex-col divide-y">
      {canciones.map((cancion) => (
        <li key={cancion.id} className="flex flex-wrap items-center gap-2 py-2">
          {aBorrar === cancion.id ? (
            <>
              <p className="min-w-0 flex-1">¿Borrar «{cancion.titulo}»?</p>
              <Button
                variant="danger"
                onClick={() => {
                  setABorrar(null);
                  alBorrar(cancion);
                }}
              >
                Borrarla
              </Button>
              <Button variant="quiet" onClick={() => setABorrar(null)}>
                No
              </Button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="min-h-tap hover:text-brass-bright min-w-0 flex-1 cursor-pointer truncate text-left"
                onClick={() => alAbrir(cancion)}
              >
                {cancion.titulo}
              </button>
              <Button
                variant="quiet"
                aria-label={`Borrar «${cancion.titulo}»`}
                onClick={() => setABorrar(cancion.id)}
              >
                <IconoPapelera />
              </Button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
