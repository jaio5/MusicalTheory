'use client';

import { useState } from 'react';

import { citaDe, type StyleId } from '@core/music';
import { Chip } from '@ui/Chip';

/**
 * **Un consejo de músico**, como los de las pantallas de carga de los juegos
 * (adr/0196): una frase de alguien que hace la música que buscas, con quién lo
 * dijo y dónde.
 *
 * Sale en Ideas mientras se buscan ideas y al pie de lo que se pide. **La elige
 * la aplicación** de una lista curada (`CITAS`), por el estilo; la IA no la
 * escribe ni la elige. La primera cambia cada día, y «Otra» pasa a la siguiente.
 *
 * El original va al lado de la traducción y en su idioma (`lang`), para que se
 * vea que es una frase de verdad y no una paráfrasis, y lo lea bien un lector de
 * pantalla.
 */
export function ConsejoDeMusico({ estilo }: { readonly estilo: StyleId }) {
  const [vuelta, setVuelta] = useState(diaDelAno);
  const cita = citaDe(estilo, vuelta);

  return (
    <figure className="border-brass flex flex-col gap-1 border-l-4 pl-3" data-cita={cita.id}>
      <p className="rotulo text-brass-bright">Un consejo de músico</p>
      <blockquote>
        <p className="text-text">«{cita.texto}»</p>
        {cita.original !== null && (
          <p lang={cita.original.idioma} className="text-text-muted italic">
            {cita.original.texto}
          </p>
        )}
      </blockquote>
      <figcaption className="text-text-muted">
        {cita.autor}, {cita.citada ? 'citado en' : 'en'} {cita.fuente}
        {cita.original !== null && '. La traducción es nuestra'}.
      </figcaption>
      <div>
        <Chip onClick={() => setVuelta((antes) => antes + 1)} tone="quiet" tamano="compacto">
          Otra
        </Chip>
      </div>
    </figure>
  );
}

function diaDelAno(): number {
  const ahora = new Date();
  return Math.floor((ahora.getTime() - new Date(ahora.getFullYear(), 0, 0).getTime()) / 86_400_000);
}
