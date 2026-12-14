// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MAX_CAPO, capoDe, pitchClassFromName, writtenBlock } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useSessionStore } from '@state/session-store';

import { Cejilla } from './Cejilla';

const capo = () => capoDe(useArrangementStore.getState().arrangement);

function conCancion() {
  useArrangementStore.getState().actions.replace({
    parts: [
      {
        id: 'p',
        name: 'Estrofa',
        bars: 4,
        blocks: [
          writtenBlock('a', 'I', 4),
          writtenBlock('b', 'IV', 4),
          writtenBlock('c', 'V', 4),
          writtenBlock('d', 'I', 4),
        ],
        notes: [],
      },
    ],
  });
}

beforeEach(() => {
  useArrangementStore.getState().actions.replace({ parts: [] });
  act(() => useSessionStore.getState().actions.reset());
});

/** La cejilla de la canción, como herramienta (adr/0211). */
describe('La cejilla', () => {
  it('sin cejilla lo dice, y el menos y quitarla no estan', () => {
    render(<Cejilla />);

    expect(screen.getByText('Sin cejilla')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bajar la cejilla un traste' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Quitar la cejilla' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sin cejilla' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('el mas la sube y el menos la baja', () => {
    render(<Cejilla />);

    fireEvent.click(screen.getByRole('button', { name: 'Subir la cejilla un traste' }));
    fireEvent.click(screen.getByRole('button', { name: 'Subir la cejilla un traste' }));
    expect(capo()).toBe(2);
    expect(screen.getAllByText('Traste 2')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Bajar la cejilla un traste' }));
    expect(capo()).toBe(1);
  });

  it('se pone tocando el traste del mastil, y arriba del todo el mas se apaga', () => {
    render(<Cejilla />);

    fireEvent.click(screen.getByRole('button', { name: `Cejilla en el traste ${MAX_CAPO}` }));

    expect(capo()).toBe(MAX_CAPO);
    expect(screen.getByRole('button', { name: 'Subir la cejilla un traste' })).toBeDisabled();
  });

  it('quitarla la deja al aire, y es un paso del deshacer', () => {
    render(<Cejilla />);
    fireEvent.click(screen.getByRole('button', { name: 'Cejilla en el traste 3' }));

    fireEvent.click(screen.getByRole('button', { name: 'Quitar la cejilla' }));
    expect(capo()).toBe(0);

    act(() => useArrangementStore.getState().actions.undo());
    expect(capo()).toBe(3);
  });

  it('con acordes y tonalidad dice lo que suena y con que formas se toca', () => {
    conCancion();
    act(() =>
      useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'major' }),
    );
    render(<Cejilla />);
    // Sin cejilla no hay nada que traducir.
    expect(screen.queryByRole('list', { name: 'Lo que suena' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cejilla en el traste 2' }));

    const suena = screen.getByRole('list', { name: 'Lo que suena' });
    const formas = screen.getByRole('list', { name: 'Las formas con las que se toca' });
    // La mayor con la cejilla en el 2 se toca con las formas de Sol; sin repetir.
    expect([...suena.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['A', 'D', 'E']);
    expect([...formas.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['G', 'C', 'D']);
  });

  it('sin tonalidad no se inventa los acordes', () => {
    conCancion();
    render(<Cejilla />);

    fireEvent.click(screen.getByRole('button', { name: 'Cejilla en el traste 2' }));

    expect(screen.queryByRole('list', { name: 'Lo que suena' })).not.toBeInTheDocument();
  });
});
