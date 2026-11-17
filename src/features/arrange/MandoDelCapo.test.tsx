// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { EMPTY_ARRANGEMENT } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';

import { MandoDelCapo } from './MandoDelCapo';

/**
 * El capo de la canción. Como en la banda, el `popover` no existe en jsdom y el
 * panel está siempre en el árbol: se fija lo que cambia, no cómo se abre.
 */
beforeEach(() => {
  useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [] });
});

describe('el mando del capo', () => {
  it('el botón dice lo que hay puesto', () => {
    render(<MandoDelCapo />);
    // Pulsarlo no cambia nada: lo que abre el panel es el `popoverTarget`.
    fireEvent.click(screen.getByRole('button', { name: 'Sin capo' }));
    expect(useArrangementStore.getState().arrangement.capo).toBeUndefined();

    fireEvent.change(screen.getByLabelText('Traste del capo'), { target: { value: '5' } });

    expect(useArrangementStore.getState().arrangement.capo).toBe(5);
    expect(screen.getByRole('button', { name: 'Capo 5' })).toBeInTheDocument();
  });

  it('se deshace como cualquier cambio de la canción, y se quita con «Sin capo»', () => {
    render(<MandoDelCapo />);
    const campo = screen.getByLabelText('Traste del capo');

    fireEvent.change(campo, { target: { value: '3' } });
    fireEvent.change(campo, { target: { value: '0' } });
    expect(useArrangementStore.getState().arrangement.capo).toBeUndefined();

    useArrangementStore.getState().actions.undo();
    expect(useArrangementStore.getState().arrangement.capo).toBe(3);
  });

  it('va del cero al nueve', () => {
    render(<MandoDelCapo />);
    const opciones = screen.getAllByRole('option', { hidden: true }).map((o) => o.textContent);
    expect(opciones[0]).toBe('Sin capo');
    expect(opciones.at(-1)).toBe('Traste 9');
    expect(opciones).toHaveLength(10);
  });
});
