'use client';

import { useCallback, useState, type ReactNode } from 'react';

import { useCapas } from '@state/capas';
import { Button } from '@ui/Button';

/**
 * Preguntar antes de abrir otra canción si hay capas grabadas sobre la de ahora
 * ([adr/0279](../../../docs/adr/0279-las-capas-se-guardan-en-el-navegador.md)).
 *
 * Una capa es una grabación sobre **esta** canción: encima de otra sonaría
 * fuera de sitio, así que abrir otra las borra. Pero la canción de antes vuelve
 * con «Deshacer» y la grabación no: por eso **no se borran sin decirlo**. Sin
 * capas no se pregunta nada y todo va como iba.
 */
export interface AntesDeBorrarLasCapas {
  /** Hace `seguir` ya si no hay capas; si las hay, pregunta antes. */
  pedir(seguir: () => void): void;
  /** La pregunta, o nulo si no hay nada que preguntar. */
  readonly pregunta: ReactNode;
}

/** Cuántas capas, dicho: «1 capa grabada», «3 capas grabadas». */
export function cuantasCapas(cuantas: number): string {
  return cuantas === 1 ? '1 capa grabada' : `${cuantas} capas grabadas`;
}

export function useAntesDeBorrarLasCapas(): AntesDeBorrarLasCapas {
  const [pendiente, setPendiente] = useState<{ readonly seguir: () => void } | null>(null);
  const cuantas = useCapas((state) => state.capas.length);

  const pedir = useCallback((seguir: () => void) => {
    if (useCapas.getState().capas.length === 0) {
      seguir();
      return;
    }
    setPendiente({ seguir });
  }, []);

  const pregunta =
    pendiente === null ? null : (
      <div
        role="alertdialog"
        aria-label="Las capas grabadas se borrarán"
        className="border-oxblood-bright mt-4 flex flex-col gap-3 rounded-md border p-3"
      >
        <p>
          Tienes {cuantasCapas(cuantas)} sobre la canción de ahora. Al abrir otra se borran, y
          «Deshacer» no las devuelve.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="quiet"
            onClick={() => {
              setPendiente(null);
              useCapas.getState().acciones.vaciar();
              pendiente.seguir();
            }}
          >
            Abrirla y borrar las capas
          </Button>
          <Button onClick={() => setPendiente(null)}>Dejarlo como está</Button>
        </div>
      </div>
    );

  return { pedir, pregunta };
}
