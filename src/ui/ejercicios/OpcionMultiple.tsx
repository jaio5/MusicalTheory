'use client';

import type { ReactNode } from 'react';

import { Chip, type ChipTone } from '../Chip';
import { Marca } from '../Marca';
import { useAtajosNumericos } from './use-atajos';

/** Una opción de un ejercicio: lo que se ve y, si es un dibujo, cómo se llama. */
export interface OpcionDeEjercicio {
  readonly id: string;
  readonly etiqueta: ReactNode;
  /** El nombre accesible cuando la etiqueta es un dibujo: «Blanca», no «imagen». */
  readonly nombre?: string;
}

/**
 * Elegir una entre varias: la pieza de `elegir`, `oir-y-elegir` y la mitad de
 * abajo de `leer-pentagrama`.
 *
 * **Elegir marca, no corrige.** La opción tocada se queda con su piloto
 * (`ui/Chip` con `pressed`) y se puede cambiar hasta comprobar; quien la monta
 * decide cuándo se comprueba y pasa `corregida` con la buena, que la sabe el
 * dominio. Entonces la buena da un salto de dos píxeles y la elegida mala tiembla
 * (`.salto-pixel`, `.temblor`), y las dos se quedan a todo color: son justo lo
 * que hay que leer (ESTILO, «Lo que corrige no se apaga»).
 *
 * Del 1 al 4 en el teclado, y la tecla se pinta al lado de cada opción solo
 * donde hay ratón: en el teléfono serían cuatro cajitas que no se pueden pulsar.
 */
export function OpcionMultiple({
  opciones,
  elegida,
  onElegir,
  corregida = null,
  columnas = 2,
  etiquetadaPor,
  atajos = true,
}: {
  readonly opciones: readonly OpcionDeEjercicio[];
  readonly elegida: string | null;
  readonly onElegir: (id: string) => void;
  /** Ya comprobada: cuál era la buena. Sin esto, nada se corrige. */
  readonly corregida?: { readonly buena: string } | null;
  /** Dos para las opciones dibujadas o cortas; una para frases. */
  readonly columnas?: 1 | 2;
  /** El id del enunciado, que da nombre al grupo. */
  readonly etiquetadaPor?: string;
  readonly atajos?: boolean;
}) {
  useAtajosNumericos(opciones.length, atajos && corregida === null, (indice) =>
    onElegir(opciones[indice]!.id),
  );

  return (
    <div
      role="group"
      aria-labelledby={etiquetadaPor}
      className={`grid gap-3 ${columnas === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}
    >
      {opciones.map((opcion, indice) => {
        let tono: ChipTone = 'opcion';
        let movimiento = '';
        if (corregida !== null && opcion.id === corregida.buena) {
          tono = 'acierto';
          movimiento = 'salto-pixel';
        } else if (corregida !== null && opcion.id === elegida) {
          tono = 'fallo';
          movimiento = 'temblor';
        }
        return (
          <Chip
            key={opcion.id}
            tone={tono}
            tamano="grande"
            pressed={opcion.id === elegida}
            disabled={corregida !== null}
            ariaLabel={opcion.nombre}
            atajo={atajos ? String(indice + 1) : undefined}
            onClick={() => onElegir(opcion.id)}
            className={`relative w-full px-10 ${movimiento}`}
          >
            {atajos && (
              <span
                aria-hidden
                className="tecla absolute top-2 left-2 hidden pointer-fine:inline-flex"
              >
                {indice + 1}
              </span>
            )}
            {opcion.etiqueta}
            {/* La forma además del color: círculo la buena, rombo la elegida mala. */}
            {(tono === 'acierto' || tono === 'fallo') && (
              <Marca
                tono={tono === 'acierto' ? 'entra' : 'fuera'}
                className="absolute top-2.5 right-2.5"
              />
            )}
          </Chip>
        );
      })}
    </div>
  );
}
