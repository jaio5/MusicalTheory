import Link from 'next/link';
import { useId } from 'react';

import { loQueHiciste, type Block, type KeyMode, type PitchClass } from '@core/music';

/**
 * **Lo que has hecho, y por qué suena así** (adr/0192), debajo de lo que llevas.
 *
 * Es la otra mitad de tocar y que se escriba solo: quien no sabe música ve cuatro
 * nombres de acordes y no sabe qué ha hecho con ellos. Aquí se le dice con sus
 * acordes —«acabas en G, que pide volver a C»—, y si quiere saber más, la unidad
 * que lo explica.
 *
 * **Se recalcula con cada cambio**, porque se calcula al pintar: corregir un acorde
 * cambia lo que se dice, que es justo lo que se aprende corrigiendo.
 *
 * **Las unidades, una vez cada una y en otra pestaña.** Tres frases sobre cómo
 * acaba serían tres enlaces a «Las cadencias»; y en esta pestaña se perdería la
 * toma, que no se guarda (adr/0136 hace lo mismo con las ideas).
 */
export function LoQueHasHecho({
  tonic,
  mode,
  acordes,
}: {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly acordes: readonly Pick<Block, 'degree' | 'especie'>[];
}) {
  const titulo = useId();
  const dichas = loQueHiciste(tonic, mode, acordes);
  if (dichas.length === 0) {
    return null;
  }
  const unidades = dichas
    .map((dicha) => dicha.unidad)
    .filter((unidad, i, todas) => todas.findIndex((otra) => otra.id === unidad.id) === i);

  return (
    <section
      aria-labelledby={titulo}
      className="border-border bg-surface-raised w-full max-w-prose rounded-md border p-3 text-left"
    >
      <h2 id={titulo} className="rotulo">
        Lo que has hecho
      </h2>
      <ul className="mt-2 flex flex-col gap-2">
        {dichas.map((dicha) => (
          <li key={dicha.id} className="text-text">
            {dicha.texto}
          </li>
        ))}
      </ul>
      <p className="text-text-muted mt-3">
        {unidades.length === 1 ? 'Lo explica la unidad ' : 'Lo explican las unidades '}
        {unidades.map((unidad, i) => (
          <span key={unidad.id}>
            {i > 0 && (i === unidades.length - 1 ? ' y ' : ', ')}
            <Link href={`/aprender/${unidad.id}`} target="_blank" rel="noopener" className="enlace">
              {unidad.title}
            </Link>
          </span>
        ))}
        , en otra pestaña.
      </p>
    </section>
  );
}
