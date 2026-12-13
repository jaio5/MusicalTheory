'use client';

import type { PropuestaDeTeoria as Propuesta } from '@core/music';

/**
 * **«La teoría propone»**: lo que el dominio propone cambiar en lo que se oyó, de
 * uno en uno y con su porqué (adr/0194).
 *
 * Va en verde (`tube`), el papel de lo que va bien, porque lo que trae es lo que
 * encaja; lo propuesto se pinta del mismo verde en la hoja, para ver de qué
 * habla. Es la hermana de «No lo oí claro» y se lee igual: qué, dónde y dos
 * salidas. **«Dejarlo» es tan válido como cambiarlo**: lo que choca con la
 * teoría puede ser justo lo que se buscaba, y la tarjeta lo dice.
 *
 * Lo que decide qué se propone y en qué orden vive en el dominio
 * (`propuestasDeTeoria`); aquí solo se pinta.
 */
export interface PropuestaDeTeoriaProps {
  readonly propuesta: Propuesta | null;
  /** Cuántas quedan, contando esta. */
  readonly cuantas: number;
  /** Dónde está, dicho como se busca: «Estrofa, compás 3». */
  readonly donde: string;
  readonly onCambiar: (propuesta: Propuesta) => void;
  readonly onDejar: (propuesta: Propuesta) => void;
  /**
   * Si la vista pinta lo propuesto en verde. Las hojas sí; los bloques y los
   * acordes solos no, y ahí decir «en verde» mandaba a buscar algo que no está.
   */
  readonly enVerde: boolean;
}

export function PropuestaDeTeoria({
  propuesta,
  cuantas,
  donde,
  onCambiar,
  onDejar,
  enVerde,
}: PropuestaDeTeoriaProps) {
  if (propuesta === null) {
    return null;
  }
  return (
    <section
      aria-label="Lo que propone la teoría"
      className="border-tube mb-4 rounded-md border-l-4 border-solid p-3"
      data-propuesta-de-teoria={propuesta.id}
    >
      <h3 className="rotulo text-tube-bright">
        La teoría propone
        {cuantas > 1 && (
          <span className="text-text-muted ml-2 text-xs font-normal">quedan {cuantas}</span>
        )}
      </h3>
      <p className="mt-1">
        {propuesta.tipo === 'nota' ? 'La nota' : 'El acorde'} {propuesta.de} en {donde}
        {enVerde ? ', en verde' : ''}: ¿{propuesta.a}?
      </p>
      <p className="text-text-muted mt-1">{propuesta.porque}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => onCambiar(propuesta)}
          className="border-tube text-tube-bright hover:bg-surface-raised min-h-tap inline-flex cursor-pointer items-center rounded-md border px-3 text-sm font-medium"
        >
          Cambiar a {propuesta.a}
        </button>
        <button
          type="button"
          onClick={() => onDejar(propuesta)}
          className="border-border text-text-muted hover:border-brass-dim hover:text-text min-h-tap inline-flex cursor-pointer items-center rounded-md border px-3 text-sm"
        >
          Dejarlo
        </button>
      </div>
    </section>
  );
}
