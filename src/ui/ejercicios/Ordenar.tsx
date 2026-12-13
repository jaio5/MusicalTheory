'use client';

import { useEffect, useId, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';

import { Ficha } from '../Ficha';
import type { OpcionDeEjercicio } from './OpcionMultiple';

const TIPO = 'text/x-ficha';

/**
 * Ordenar: tocar fichas para formar una escala, un acorde o un compás.
 *
 * **Tocar es lo primero, arrastrar es un extra.** Una ficha de abajo se toca y
 * pasa a la fila de arriba, al final; una de arriba se toca y vuelve. Con ratón
 * además se arrastra para meterla entre dos, y con el teclado se recorre con el
 * tabulador y **se mueve con las flechas** —izquierda y derecha la cambian de
 * sitio, y el foco va con ella—. Lo que solo se arrastra no existe para quien no
 * puede arrastrar (WCAG 2.5.7), y en un teléfono, con la guitarra en las rodillas,
 * arrastrar es peor que tocar.
 *
 * La fila de arriba enseña los huecos que faltan, punteados, y la de abajo deja
 * el sitio de la ficha que se ha ido: así nada salta de sitio al tocar, y se ve
 * cuántas quedan sin contar. Cada cambio se dice en voz baja («Mi, en el 3.º
 * sitio»).
 *
 * **No sabe cuál es el orden bueno.** Lleva el orden que le dan (`orden`, los ids
 * de arriba) y avisa de cada cambio; quien la monta comprueba y pasa, por sitio,
 * si va bien (`corregida`).
 */
export function Ordenar({
  fichas,
  orden,
  onCambiar,
  corregida = null,
  huecos = fichas.length,
  etiquetadaPor,
}: {
  /** Todas las fichas, en el orden en que se ofrecen abajo. */
  readonly fichas: readonly OpcionDeEjercicio[];
  /** Los ids de las fichas puestas arriba, en su orden. */
  readonly orden: readonly string[];
  readonly onCambiar: (orden: readonly string[]) => void;
  /** Ya comprobado: si cada sitio de arriba va bien. */
  readonly corregida?: { readonly buenas: readonly boolean[] } | null;
  /** Cuántos sitios tiene la respuesta, si no son todas las fichas (hay de sobra). */
  readonly huecos?: number;
  readonly etiquetadaPor?: string;
}) {
  const idAyuda = useId();
  const contenedor = useRef<HTMLDivElement>(null);
  const [aviso, setAviso] = useState('');
  const [enfocar, setEnfocar] = useState<string | null>(null);
  const porId = new Map(fichas.map((ficha) => [ficha.id, ficha]));
  const puestas = new Set(orden);
  const cerrada = corregida !== null;

  const nombreDe = (id: string) => {
    const ficha = porId.get(id)!;
    return ficha.nombre ?? String(ficha.etiqueta);
  };

  // Al mover con las flechas la ficha cambia de sitio en el DOM, y no todos los
  // navegadores le dejan el foco: se le devuelve a mano.
  useEffect(() => {
    if (enfocar !== null) {
      contenedor.current
        ?.querySelector<HTMLElement>(`[data-puesta="${CSS.escape(enfocar)}"] button`)
        ?.focus();
    }
  }, [enfocar, orden]);

  const cambiar = (nuevo: readonly string[], que: string) => {
    onCambiar(nuevo);
    setAviso(que);
  };

  const poner = (id: string, en = orden.length) => {
    if (orden.length >= huecos) {
      setAviso('No caben más: quita una de arriba.');
      return;
    }
    const nuevo = [...orden];
    nuevo.splice(en, 0, id);
    cambiar(nuevo, `${nombreDe(id)}, en el ${en + 1}.º sitio.`);
  };

  const quitar = (id: string) => {
    setEnfocar(null);
    cambiar(
      orden.filter((otra) => otra !== id),
      `${nombreDe(id)}, quitada.`,
    );
  };

  const mover = (id: string, a: number) => {
    const nuevo = orden.filter((otra) => otra !== id);
    nuevo.splice(a, 0, id);
    setEnfocar(id);
    cambiar(nuevo, `${nombreDe(id)}, en el ${a + 1}.º sitio.`);
  };

  const alTeclear = (id: string, evento: KeyboardEvent<HTMLButtonElement>) => {
    const sitio = orden.indexOf(id);
    const destino =
      evento.key === 'ArrowLeft' ? sitio - 1 : evento.key === 'ArrowRight' ? sitio + 1 : null;
    if (destino === null) {
      return;
    }
    evento.preventDefault();
    if (destino >= 0 && destino < orden.length) {
      mover(id, destino);
    }
  };

  const soltar = (evento: DragEvent<HTMLElement>, en: number) => {
    evento.preventDefault();
    evento.stopPropagation();
    const id = evento.dataTransfer.getData(TIPO);
    if (!porId.has(id)) {
      return;
    }
    if (puestas.has(id)) {
      // Moverla dentro de la fila: el sitio cuenta sin ella.
      mover(id, Math.min(en, orden.length - 1));
      return;
    }
    poner(id, Math.min(en, orden.length));
  };

  const arrastrar = (id: string) => (evento: DragEvent<HTMLButtonElement>) => {
    evento.dataTransfer.setData(TIPO, id);
    evento.dataTransfer.effectAllowed = 'move';
  };

  const permitir = (evento: DragEvent<HTMLElement>) => evento.preventDefault();

  return (
    <div
      ref={contenedor}
      role="group"
      aria-labelledby={etiquetadaPor}
      className="flex flex-col gap-6"
    >
      <p id={idAyuda} className="sr-only">
        Toca una ficha para ponerla en tu respuesta y tócala otra vez para quitarla. Con las flechas
        la cambias de sitio.
      </p>

      <ol
        aria-label="Tu respuesta"
        onDragOver={cerrada ? undefined : permitir}
        onDrop={cerrada ? undefined : (evento) => soltar(evento, orden.length)}
        className="border-border-strong flex min-h-16 flex-wrap items-center gap-2 border-b-2 border-dashed pb-3"
      >
        {orden.map((id, sitio) => (
          <li
            key={id}
            data-puesta={id}
            onDragOver={cerrada ? undefined : permitir}
            onDrop={cerrada ? undefined : (evento) => soltar(evento, sitio)}
          >
            <Ficha
              nombre={porId.get(id)!.nombre}
              descripcion={idAyuda}
              estado={
                corregida === null ? 'normal' : corregida.buenas[sitio] === true ? 'bien' : 'mal'
              }
              disabled={cerrada}
              arrastrable={!cerrada}
              onDragStart={arrastrar(id)}
              onKeyDown={(evento) => alTeclear(id, evento)}
              onClick={() => quitar(id)}
              className={corregida !== null && corregida.buenas[sitio] !== true ? 'temblor' : ''}
            >
              {porId.get(id)!.etiqueta}
            </Ficha>
          </li>
        ))}
        {Array.from({ length: Math.max(0, huecos - orden.length) }, (_, hueco) => (
          <li
            key={`hueco-${hueco}`}
            aria-hidden
            className="border-border-strong/60 min-h-tap min-w-tap rounded-md border border-dashed"
          />
        ))}
      </ol>

      <ul aria-label="Fichas" className="flex flex-wrap justify-center gap-2">
        {fichas.map((ficha) => (
          <li key={ficha.id}>
            {puestas.has(ficha.id) ? (
              // El sitio de la que se ha ido: el mismo tamaño, sin nada que pulsar.
              <span
                aria-hidden
                className="border-border bg-surface min-h-tap min-w-tap inline-flex items-center rounded-md border border-dashed px-3 py-2"
              >
                <span className="invisible">{ficha.etiqueta}</span>
              </span>
            ) : (
              <Ficha
                nombre={ficha.nombre}
                descripcion={idAyuda}
                disabled={cerrada}
                arrastrable={!cerrada}
                onDragStart={arrastrar(ficha.id)}
                onClick={() => poner(ficha.id)}
              >
                {ficha.etiqueta}
              </Ficha>
            )}
          </li>
        ))}
      </ul>

      <p role="status" className="sr-only">
        {aviso}
      </p>
    </div>
  );
}
