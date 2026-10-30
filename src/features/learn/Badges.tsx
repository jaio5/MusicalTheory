'use client';

import { BADGES, type Progress } from '@core/music';
import { Disclosure } from '@ui/Disclosure';

/**
 * Las medallas, las ganadas y las que faltan, **plegadas en una línea**.
 *
 * Existían desde el principio y no se veían en ninguna parte: se contaban en la
 * meta diaria y aparecían un momento al terminar la unidad que las daba. Luego
 * pasaron a enseñarse enteras en la columna de la meta, y ahí eran quince
 * renglones con su cómo —recién llegado, quince vacíos— al lado del botón que se
 * pulsa nueve de cada diez veces: lo que más pesaba de la pantalla era un
 * escaparate de lo que te falta.
 *
 * Plegadas dicen cuántas llevas, que es lo que se mira de pasada, y se abren
 * para quien busca cuál probar (adr/0149). Las que faltan van **con su cómo**,
 * no ocultas: una medalla con las instrucciones al lado es una lista de cosas que
 * probar, y aquí no se compite, se aprende.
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
      {/* **El apartado del muñeco por debajo de `lg`**, el mismo que llevan los
          resúmenes de `LearnPath`: apilado, esta lista va al final de la columna
          que se desplaza y el muñeco flota abajo a la derecha, así que abierta a
          390 tapaba el final de «Quédate con una salida que te propuso la IA». Los
          64 px del muñeco más su margen; desde `lg` va en la columna de la
          izquierda y él flota sobre el camino. */}
      <ul className="mt-2 grid gap-x-4 gap-y-3 pb-3 max-lg:pr-[4.5rem] sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {BADGES.map((badge) => {
          const tenida = ganadas.has(badge.id);
          return (
            // Tenida o no se dice con **el punto y el color del nombre**, no
            // bajando la opacidad: al 55 % el gris suave dejaba el cómo por debajo
            // de lo que se puede leer en el tema claro.
            <li key={badge.id} className="flex items-baseline gap-3">
              {/* Un punto y no un icono: quince dibujos serían una pared de
                  adornos. Lleno cuando está, hueco cuando falta, y con el gris de
                  leer, que es el que se ve en los dos temas. */}
              <span
                aria-hidden
                className={`size-3 shrink-0 rounded-full ${
                  tenida ? 'bg-brass-bright' : 'border-text-muted border-2'
                }`}
              />
              <span className="min-w-0">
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
