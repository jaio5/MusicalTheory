import type { ReactNode, Ref } from 'react';

/**
 * Una idea de la lección: un concepto, su dibujo y cuarenta palabras como mucho.
 *
 * Es el paso `concepto`: la teoría de una unidad partida en tarjetas, una idea
 * cada vez, para que entre en una pantalla sin desplazar. **El dibujo va primero
 * y grande** —un pentagrama, un mástil, la rueda— en su hueco, porque es lo que
 * se mira; el texto va debajo, al cuerpo, y el título en la letra de los
 * títulos. Lleva tarjeta porque es la pieza de la pantalla: lo único que hay que
 * mirar de cerca (ESTILO, «El relieve, solo donde se mira»).
 *
 * El título recibe el foco al llegar al paso (`tituloRef`, con `tabIndex={-1}`):
 * así quien no ve la pantalla empieza a leer por la idea y no por la barra.
 */
export function TarjetaDeIdea({
  titulo,
  children,
  dibujo,
  tituloRef,
}: {
  readonly titulo: string;
  /** El texto: una idea, sin listas, cuarenta palabras como mucho. */
  readonly children: ReactNode;
  /** El dibujo del concepto, si es visual. Con nombre accesible propio. */
  readonly dibujo?: ReactNode;
  readonly tituloRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <article className="superficie-alta flex flex-col gap-4 rounded-lg p-5">
      {dibujo !== undefined && (
        <div className="hueco flex min-h-32 items-center justify-center rounded-md px-3 py-4">
          {dibujo}
        </div>
      )}
      <h2 ref={tituloRef} tabIndex={-1} className="titular text-fluid-subtitle text-text">
        {titulo}
      </h2>
      <div className="text-text flex flex-col gap-3 text-pretty">{children}</div>
    </article>
  );
}
