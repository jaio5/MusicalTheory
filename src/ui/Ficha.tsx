'use client';

import type { DragEventHandler, KeyboardEventHandler, ReactNode } from 'react';

import { Marca } from './Marca';

/** Cómo está una ficha: suelta, elegida a medias, o ya corregida. */
export type EstadoDeFicha = 'normal' | 'marcada' | 'bien' | 'mal';

const ESTADOS: Readonly<Record<EstadoDeFicha, string>> = {
  normal: 'border-border-strong text-text enabled:hover:border-brass-dim',
  marcada: 'border-brass-dim text-brass-bright piloto',
  bien: 'border-tube-bright text-tube-bright',
  mal: 'border-oxblood-bright text-oxblood-bright',
};

/**
 * Una ficha: lo que se toca para ordenar una escala, emparejar una figura con lo
 * que dura o escribir un ritmo.
 *
 * Es una tecla más que una opción: el canto de abajo más grueso dice que se
 * pulsa, y al pulsarla se hunde. **Es un botón siempre**, también donde además se
 * arrastra: lo que solo se puede arrastrar no existe para quien no puede hacerlo
 * (WCAG 2.5.7), así que tocar una ficha la pone y tocar la puesta la quita.
 *
 * El nombre accesible es el de lo que se ve (WCAG 2.5.3): si la ficha lleva un
 * dibujo —una figura, un trozo de pentagrama—, `nombre` dice qué es («Blanca»),
 * no «imagen». Corregida, lleva la marca de tres estados (`ui/Marca`): círculo si
 * va bien y rombo si no, además del color.
 */
export function Ficha({
  children,
  nombre,
  onClick,
  estado = 'normal',
  pulsada,
  descripcion,
  disabled = false,
  arrastrable = false,
  onDragStart,
  onKeyDown,
  tabIndex,
  className = '',
}: {
  readonly children: ReactNode;
  /** El nombre accesible cuando lo de dentro es un dibujo. */
  readonly nombre?: string;
  readonly onClick: () => void;
  readonly estado?: EstadoDeFicha;
  /** Si es una ficha que se queda marcada (emparejar): va en `aria-pressed`. */
  readonly pulsada?: boolean;
  /** El id de un texto que la describe: su sitio en la fila, su pareja. */
  readonly descripcion?: string;
  /** Lo corregido no se pulsa, pero no se apaga: sigue a todo color. */
  readonly disabled?: boolean;
  /** Con ratón se puede arrastrar además de tocar. */
  readonly arrastrable?: boolean;
  readonly onDragStart?: DragEventHandler<HTMLButtonElement>;
  readonly onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
  /** Para recorrer una fila con las flechas: una sola parada del tabulador. */
  readonly tabIndex?: number;
  readonly className?: string;
}) {
  const corregida = estado === 'bien' || estado === 'mal';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={nombre}
      aria-pressed={pulsada}
      aria-describedby={descripcion}
      draggable={arrastrable || undefined}
      onDragStart={onDragStart}
      onKeyDown={onKeyDown}
      tabIndex={tabIndex}
      data-estado={estado}
      className={`bg-surface-raised filo-luz ease-salida min-h-tap min-w-tap relative inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border border-b-3 px-3 py-2 text-base font-medium transition-[border-color,color,translate] duration-150 enabled:active:translate-y-0.5 enabled:active:border-b disabled:cursor-default ${ESTADOS[estado]} ${className}`}
    >
      {children}
      {corregida && (
        <Marca
          tono={estado === 'bien' ? 'entra' : 'fuera'}
          className="absolute top-1.5 right-1.5"
        />
      )}
    </button>
  );
}
