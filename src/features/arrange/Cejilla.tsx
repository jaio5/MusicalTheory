'use client';

import { useMemo } from 'react';

import { alteracionBajoElCapo, cifradoDesdeElCapo } from '@core/instrument';
import { MAX_CAPO, blockChord, tonicaDe } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useCapo } from '@state/nota-elegida';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';
import { Mando, Mandos, ValorDelMando } from '@ui/Mandos';

const TRASTES = Array.from({ length: MAX_CAPO + 1 }, (_, traste) => traste);

/** Cuántos acordes distintos de la canción se enseñan: los que caben en una fila. */
const ACORDES_A_LA_VISTA = 6;

/**
 * La cejilla de la canción, como herramienta
 * ([adr/0211](../../../docs/adr/0211-las-herramientas-son-una-pantalla-con-pestanas.md)).
 *
 * En componer es una pastilla de la barra con un desplegable (`MandoDelCapo`).
 * Aquí se ve **el mástil con la cejilla puesta** y, si la canción tiene acordes,
 * lo que el capo cambia de verdad para quien toca: suena lo mismo y se toca con
 * otras formas ([adr/0171](../../../docs/adr/0171-la-tablatura-del-punteo-y-el-capo.md)).
 *
 * Es la misma cejilla: la guarda la canción y cada cambio es un paso del deshacer.
 */
export function Cejilla() {
  const capo = useCapo();
  const setCapo = useArrangementStore((state) => state.actions.setCapo);
  const arrangement = useArrangementStore((state) => state.arrangement);
  const tonalidad = useSessionStore(selectActiveKey);

  // Los acordes de la canción, sin repetir y en el orden en que salen.
  const acordes = useMemo(() => {
    if (tonalidad === null) {
      return [];
    }
    const vistos = new Set<string>();
    for (const parte of arrangement.parts) {
      for (const bloque of parte.blocks) {
        vistos.add(blockChord(tonicaDe(tonalidad.tonic, parte), tonalidad.mode, bloque).symbol);
      }
    }
    const alteracion = alteracionBajoElCapo(tonalidad.tonic, tonalidad.mode, capo);
    return [...vistos].slice(0, ACORDES_A_LA_VISTA).map((suena) => ({
      suena,
      forma: cifradoDesdeElCapo(suena, capo, alteracion),
    }));
  }, [arrangement.parts, capo, tonalidad]);

  return (
    <section aria-label="Cejilla" className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-4">
        <p className="font-display text-5xl leading-tight">
          {capo === 0 ? 'Sin cejilla' : `Traste ${capo}`}
        </p>
        <Mandos etiqueta="Traste de la cejilla" className="w-full max-w-sm">
          <Mando
            primero
            onClick={() => setCapo(capo - 1)}
            disabled={capo <= 0}
            ariaLabel="Bajar la cejilla un traste"
          >
            −
          </Mando>
          <ValorDelMando>{capo === 0 ? 'Al aire' : `Traste ${capo}`}</ValorDelMando>
          <Mando
            onClick={() => setCapo(capo + 1)}
            disabled={capo >= MAX_CAPO}
            ariaLabel="Subir la cejilla un traste"
          >
            +
          </Mando>
        </Mandos>
      </div>

      {/* El mástil: cada traste es un botón, y el de la cejilla lleva la barra.
          **En dos filas en un teléfono**: diez trastes de 44 px no caben en 390,
          y en una fila se cortaban el 8 y el 9. */}
      <div
        role="group"
        aria-label="Poner la cejilla en un traste"
        className="border-border grid grid-cols-5 overflow-hidden rounded-md border sm:grid-cols-10"
      >
        {TRASTES.map((traste) => (
          <button
            key={traste}
            type="button"
            aria-pressed={traste === capo}
            aria-label={traste === 0 ? 'Sin cejilla' : `Cejilla en el traste ${traste}`}
            onClick={() => setCapo(traste)}
            className={`min-w-tap flex min-h-20 cursor-pointer items-end justify-center pb-2 font-mono text-sm font-bold ${
              traste === capo
                ? 'bg-brass-dim text-brass-bright border-brass border-r-4'
                : 'bg-surface text-text-muted hover:bg-surface-raised border-border-strong border-r'
            }`}
          >
            {traste}
          </button>
        ))}
      </div>

      {acordes.length > 0 && capo > 0 && (
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
          <span className="text-text-muted">Suena</span>
          <ul aria-label="Lo que suena" className="flex flex-wrap gap-2">
            {acordes.map(({ suena }) => (
              <li key={suena} className="superficie font-display px-3 py-1 text-xl">
                {suena}
              </li>
            ))}
          </ul>
          <span className="text-text-muted">Lo tocas como</span>
          <ul aria-label="Las formas con las que se toca" className="flex flex-wrap gap-2">
            {acordes.map(({ suena, forma }) => (
              <li
                key={suena}
                className="superficie font-display text-brass-bright px-3 py-1 text-xl"
              >
                {forma}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-text-muted">
        Es la cejilla de tu canción. Lo que suena no cambia: los trastes de la tablatura y las
        formas se cuentan desde ella.
      </p>

      {capo > 0 && (
        <div>
          <Button variant="quiet" onClick={() => setCapo(0)}>
            Quitar la cejilla
          </Button>
        </div>
      )}
    </section>
  );
}
