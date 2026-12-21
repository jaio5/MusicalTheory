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
    const opciones = [...screen.getByLabelText('Traste del capo').querySelectorAll('option')].map(
      (o) => o.textContent,
    );
    expect(opciones[0]).toBe('Sin capo');
    expect(opciones.at(-1)).toBe('Traste 9');
    expect(opciones).toHaveLength(10);
  });

  it('la afinación se elige en el mismo sitio, y el botón la nombra delante del capo', () => {
    render(<MandoDelCapo />);
    const afinacion = screen.getByLabelText('Afinación');
    expect([...afinacion.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Estándar',
      'Drop D',
      'Medio tono abajo',
      'Un tono abajo',
      'Drop C',
      'DADGAD',
      'Open G',
      'Open D',
    ]);

    fireEvent.change(afinacion, { target: { value: 'dropD' } });
    expect(useArrangementStore.getState().arrangement.afinacion).toBe('dropD');
    expect(screen.getByRole('button', { name: 'Drop D' })).toBeInTheDocument();
    expect(screen.getByText(/D A D G B E\. Baja la sexta un tono/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Traste del capo'), { target: { value: '2' } });
    expect(screen.getByRole('button', { name: 'Drop D · Capo 2' })).toBeInTheDocument();

    // Volver a la estándar la quita, y se deshace como el capo.
    fireEvent.change(afinacion, { target: { value: 'standard' } });
    expect(useArrangementStore.getState().arrangement).not.toHaveProperty('afinacion');
    expect(screen.getByRole('button', { name: 'Capo 2' })).toBeInTheDocument();
    useArrangementStore.getState().actions.undo();
    expect(useArrangementStore.getState().arrangement.afinacion).toBe('dropD');
  });
});
