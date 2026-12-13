'use client';

import type { PentagramaDibujado } from '@core/music';

import { Pentagrama } from '../Pentagrama';
import { OpcionMultiple, type OpcionDeEjercicio } from './OpcionMultiple';

/**
 * Leer en el pentagrama: una nota, una armadura o un intervalo escritos, y qué
 * es.
 *
 * El pentagrama va grande y en su hueco (`.hueco`, lo hundido donde se mira), a
 * lo ancho de la columna: es lo que se lee, y a un metro tiene que leerse. Su
 * nombre accesible dice dónde está cada nota y no cómo se llama, que es la
 * respuesta (`ui/Pentagrama`). Debajo, las opciones de siempre.
 */
export function LeerPentagrama({
  pentagrama,
  opciones,
  elegida,
  onElegir,
  corregida = null,
  etiquetadaPor,
}: {
  readonly pentagrama: PentagramaDibujado;
  readonly opciones: readonly OpcionDeEjercicio[];
  readonly elegida: string | null;
  readonly onElegir: (id: string) => void;
  readonly corregida?: { readonly buena: string } | null;
  readonly etiquetadaPor?: string;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="hueco flex justify-center rounded-lg px-4 py-5">
        <Pentagrama pentagrama={pentagrama} className="w-full max-w-sm" />
      </div>
      <OpcionMultiple
        opciones={opciones}
        elegida={elegida}
        onElegir={onElegir}
        corregida={corregida}
        etiquetadaPor={etiquetadaPor}
      />
    </div>
  );
}
