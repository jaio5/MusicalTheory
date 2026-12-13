'use client';

import { BADGES, type Progress } from '@core/music';
import { Disclosure } from '@ui/Disclosure';
import { Insignia } from '@ui/Insignia';

/**
 * Las medallas, las ganadas y las que faltan, **plegadas en una línea**.
 *
 * Plegadas dicen cuántas llevas, que es lo que se mira de pasada, y se abren
 * para quien busca cuál probar (adr/0149). Las que faltan van **con su cómo**,
 * no ocultas: una medalla con las instrucciones al lado es una lista de cosas que
 * probar, y aquí no se compite, se aprende.
 *
 * **Dibujadas**: cada una es su insignia de píxel (`ui/Insignia`), como las
 * chapas en la funda de una guitarra. Antes eran quince renglones con un punto
 * lleno o hueco, y una medalla que no se ve no apetece. La que falta es la misma
 * chapa en gris, y su nombre en el gris de leer: tenida o no se dice con el
 * dibujo y con el color del nombre, no bajando la opacidad, que en el tema claro
 * dejaba el cómo por debajo de lo que se puede leer.
 */
export function Badges({ progress }: { readonly progress: Progress }) {
  const ganadas = new Set(progress.badges);

  return (
    <Disclosure
      summary={
        <>
          Medallas ·{' '}
          <span className="tabular-nums">
            {ganadas.size} de {BADGES.length}
          </span>
        </>
      }
    >
      {/* **El apartado del muñeco por debajo de `lg`**: en un teléfono la lista va
          al final de la hoja y el muñeco flota abajo a la derecha. Desde `lg` va
          en la columna de la izquierda y él flota sobre el camino. */}
      <ul className="mt-3 grid gap-x-4 gap-y-4 pb-3 max-lg:pr-[4.5rem] sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {BADGES.map((badge) => {
          const tenida = ganadas.has(badge.id);
          return (
            <li key={badge.id} className="flex items-start gap-3" data-tenida={tenida || undefined}>
              <Insignia medalla={badge.id} ganada={tenida} escala={3} className="shrink-0" />
              <span className="min-w-0 pt-1">
                <span className={`block ${tenida ? 'text-brass-bright font-medium' : 'text-text'}`}>
                  {badge.name}
                </span>
                {!tenida && <span className="text-text-muted block">{badge.how}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </Disclosure>
  );
}
