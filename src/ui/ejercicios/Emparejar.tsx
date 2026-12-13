'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';

import { Ficha } from '../Ficha';
import type { OpcionDeEjercicio } from './OpcionMultiple';

type Lado = 'izquierda' | 'derecha';

/**
 * Emparejar: cinco parejas, figura con lo que dura, grado con su función.
 *
 * Se toca una de cada columna, en el orden que sea, y quedan unidas. **La pareja
 * se ve por un número, no por un color**: las dos fichas llevan el mismo, así que
 * se lee sin distinguir colores y sin líneas que crucen la pantalla. Tocar una
 * ficha ya emparejada deshace su pareja, y la que está a medias lleva su piloto
 * hasta que se toca la otra.
 *
 * **Con el teclado, cada columna es una parada del tabulador** y se recorre con
 * las flechas: arriba y abajo dentro de la columna, izquierda y derecha a la
 * misma fila de la otra (ESTILO, «Un mando se tabula una vez»). Diez paradas para
 * cinco parejas eran un viaje. Cada pareja hecha o deshecha se dice en voz baja.
 *
 * **No sabe qué va con qué.** Lleva las parejas que le dan y avisa al hacer o
 * deshacer una; al comprobar, quien la monta pasa cuáles van bien (por el id de
 * la izquierda).
 */
export function Emparejar({
  izquierda,
  derecha,
  parejas,
  onEmparejar,
  onDeshacer,
  corregida = null,
  etiquetadaPor,
}: {
  readonly izquierda: readonly OpcionDeEjercicio[];
  readonly derecha: readonly OpcionDeEjercicio[];
  /** Las parejas hechas, `[id de la izquierda, id de la derecha]`, en el orden en que se hicieron. */
  readonly parejas: readonly (readonly [string, string])[];
  readonly onEmparejar: (izquierda: string, derecha: string) => void;
  /** Deshace la pareja de esa ficha de la izquierda. */
  readonly onDeshacer: (izquierda: string) => void;
  /** Ya comprobado: los ids de la izquierda cuya pareja va bien. */
  readonly corregida?: { readonly buenas: readonly string[] } | null;
  readonly etiquetadaPor?: string;
}) {
  const idAyuda = useId();
  const contenedor = useRef<HTMLDivElement>(null);
  const [pendiente, setPendiente] = useState<{ lado: Lado; id: string } | null>(null);
  const [foco, setFoco] = useState<{ lado: Lado; indice: number }>({
    lado: 'izquierda',
    indice: 0,
  });
  const [aviso, setAviso] = useState('');
  const cerrada = corregida !== null;
  const columnas = { izquierda, derecha };

  const nombreDe = (lado: Lado, id: string) => {
    const ficha = columnas[lado].find((otra) => otra.id === id)!;
    return ficha.nombre ?? String(ficha.etiqueta);
  };

  /** La pareja en la que está una ficha, con su número (desde 1), o `null`. */
  const parejaDe = (lado: Lado, id: string) => {
    const indice = parejas.findIndex((pareja) => pareja[lado === 'izquierda' ? 0 : 1] === id);
    return indice < 0 ? null : { numero: indice + 1, pareja: parejas[indice]! };
  };

  const tocar = (lado: Lado, id: string) => {
    const enPareja = parejaDe(lado, id);
    if (enPareja !== null) {
      setPendiente(null);
      onDeshacer(enPareja.pareja[0]);
      setAviso(
        `Deshecha: ${nombreDe('izquierda', enPareja.pareja[0])} con ${nombreDe('derecha', enPareja.pareja[1])}.`,
      );
      return;
    }
    if (pendiente === null || pendiente.lado === lado) {
      setPendiente(pendiente?.id === id ? null : { lado, id });
      return;
    }
    const [izq, der] = lado === 'izquierda' ? [id, pendiente.id] : [pendiente.id, id];
    setPendiente(null);
    onEmparejar(izq, der);
    setAviso(
      `${nombreDe('izquierda', izq)} con ${nombreDe('derecha', der)}: pareja ${parejas.length + 1}.`,
    );
  };

  const alTeclear = (lado: Lado, indice: number, evento: KeyboardEvent<HTMLButtonElement>) => {
    const destinos: Record<string, { lado: Lado; indice: number }> = {
      ArrowUp: { lado, indice: indice - 1 },
      ArrowDown: { lado, indice: indice + 1 },
      ArrowLeft: { lado: 'izquierda', indice },
      ArrowRight: { lado: 'derecha', indice },
    };
    const destino = destinos[evento.key];
    if (destino === undefined) {
      return;
    }
    evento.preventDefault();
    const largo = columnas[destino.lado].length;
    const alli = { lado: destino.lado, indice: Math.min(Math.max(0, destino.indice), largo - 1) };
    setFoco(alli);
    contenedor.current
      ?.querySelector<HTMLElement>(
        `[data-columna="${alli.lado}"] li:nth-child(${alli.indice + 1}) button`,
      )
      ?.focus();
  };

  const columna = (lado: Lado, nombre: string) => (
    // Cada columna es una lista, pero las filas se alinean entre las dos con una
    // subrejilla: una figura alta a la izquierda no deja su pareja a media altura.
    <ul
      aria-label={nombre}
      data-columna={lado}
      className="row-span-full grid grid-rows-subgrid gap-2"
    >
      {columnas[lado].map((ficha, indice) => {
        const enPareja = parejaDe(lado, ficha.id);
        const izq = enPareja?.pareja[0];
        const estado =
          corregida !== null && izq !== undefined
            ? corregida.buenas.includes(izq)
              ? 'bien'
              : 'mal'
            : pendiente?.lado === lado && pendiente.id === ficha.id
              ? 'marcada'
              : 'normal';
        return (
          <li key={ficha.id} className="flex">
            <Ficha
              nombre={
                enPareja === null
                  ? ficha.nombre
                  : `${ficha.nombre ?? String(ficha.etiqueta)}, pareja ${enPareja.numero}`
              }
              descripcion={idAyuda}
              estado={estado}
              pulsada={estado === 'marcada' || enPareja !== null}
              disabled={cerrada}
              tabIndex={foco.lado === lado && foco.indice === indice ? 0 : -1}
              onKeyDown={(evento) => alTeclear(lado, indice, evento)}
              onClick={() => {
                setFoco({ lado, indice });
                tocar(lado, ficha.id);
              }}
              className="w-full"
            >
              {lado === 'derecha' && enPareja !== null && <Numero numero={enPareja.numero} />}
              {ficha.etiqueta}
              {lado === 'izquierda' && enPareja !== null && <Numero numero={enPareja.numero} />}
            </Ficha>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div
      ref={contenedor}
      role="group"
      aria-labelledby={etiquetadaPor}
      className="flex flex-col gap-3"
    >
      <p id={idAyuda} className="sr-only">
        Toca una de cada columna para unirlas. Tocar una unida la suelta. Con las flechas pasas de
        una a otra.
      </p>
      <div
        className="grid grid-cols-2 gap-x-3 gap-y-2"
        style={{
          gridTemplateRows: `repeat(${Math.max(izquierda.length, derecha.length)}, auto)`,
        }}
      >
        {columna('izquierda', 'Columna de la izquierda')}
        {columna('derecha', 'Columna de la derecha')}
      </div>
      <p role="status" className="sr-only">
        {aviso}
      </p>
    </div>
  );
}

/** El número de la pareja, a la vista: el mismo en las dos fichas unidas. */
function Numero({ numero }: { readonly numero: number }) {
  return (
    <span
      aria-hidden
      data-pareja={numero}
      className="bg-brass-dim/40 text-text inline-flex size-6 shrink-0 items-center justify-center rounded-sm font-mono text-sm"
    >
      {numero}
    </span>
  );
}
