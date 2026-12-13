'use client';

import { useId, type ReactNode } from 'react';

import { OpcionMultiple } from './OpcionMultiple';

const OPCIONES = [
  { id: 'verdadero', etiqueta: 'Verdadero' },
  { id: 'falso', etiqueta: 'Falso' },
] as const;

const id = (valor: boolean | null) => (valor === null ? null : valor ? 'verdadero' : 'falso');

/**
 * Una afirmación y dos botones.
 *
 * Es `OpcionMultiple` con dos opciones fijas y la afirmación delante, en la
 * letra del enunciado: se lee primero y se contesta después, con el 1 o el 2 en
 * el teclado. La afirmación da nombre al grupo, así que el lector de pantalla
 * dice qué se juzga al llegar a los botones.
 */
export function VerdaderoOFalso({
  afirmacion,
  elegida,
  onElegir,
  corregida = null,
}: {
  readonly afirmacion: ReactNode;
  readonly elegida: boolean | null;
  readonly onElegir: (valor: boolean) => void;
  readonly corregida?: { readonly buena: boolean } | null;
}) {
  const idAfirmacion = useId();
  return (
    <div className="flex flex-col gap-6">
      <p
        id={idAfirmacion}
        className="text-fluid-subtitle text-text border-brass-dim border-l-4 pl-4"
      >
        {afirmacion}
      </p>
      <OpcionMultiple
        opciones={OPCIONES}
        elegida={id(elegida)}
        onElegir={(valor) => onElegir(valor === 'verdadero')}
        corregida={corregida === null ? null : { buena: id(corregida.buena)! }}
        etiquetadaPor={idAfirmacion}
      />
    </div>
  );
}
