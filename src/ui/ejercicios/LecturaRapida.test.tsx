// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { NotaEscrita } from '@core/music';

import { LecturaRapida } from './LecturaRapida';

const NOTAS: readonly NotaEscrita[] = [
  { letter: 'G', alter: 0, octave: 4 },
  { letter: 'E', alter: 0, octave: 4 },
];

describe('leer deprisa', () => {
  it('empieza al pulsar, dice el sitio de cada nota, y al acabar da la marca', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    let reloj = 1000;
    const onTerminar = vi.fn();
    render(
      <LecturaRapida
        clave="sol"
        notas={NOTAS}
        segundos={6}
        nombreDe={(letra) => `n${letra}`}
        onTerminar={onTerminar}
        onOtraVez={vi.fn()}
        ahora={() => reloj}
      />,
    );
    // Antes de empezar no hay nota ni opciones.
    expect(screen.getByRole('img')).toHaveAccessibleName('Pentagrama en clave de sol.');
    expect(screen.queryByRole('group', { name: 'Qué nota es' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Nota 1 de 2: en la segunda línea.');
    expect(screen.getByText('1 de 2')).toBeInTheDocument();

    reloj = 1500;
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByText(/0,5 s de 6 s/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'nG' }));
    expect(screen.getByRole('status')).toHaveTextContent('Bien. Nota 2 de 2: en la primera línea.');
    reloj = 4200;
    // Con el teclado: el 4 es la cuarta, F, y era E.
    await userEvent.keyboard('4');
    expect(screen.getByRole('status')).toHaveTextContent('Era nE. Hecho.');
    expect(onTerminar).toHaveBeenCalledWith(['G', 'F'], 3200);
    expect(screen.getByText('1 de 2 bien, en 3,2 s. El objetivo: 2 en 6 s.')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName(/Dos notas/);
    vi.useRealTimers();
  });

  it('se puede repetir antes de comprobar, y corregida ya no', async () => {
    const onOtraVez = vi.fn();
    const props = {
      clave: 'sol' as const,
      notas: NOTAS.slice(0, 1),
      segundos: 3,
      nombreDe: (letra: string) => letra,
      onTerminar: vi.fn(),
      onOtraVez,
    };
    const { rerender } = render(<LecturaRapida {...props} />);
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await userEvent.click(screen.getByRole('button', { name: 'G' }));
    await userEvent.click(screen.getByRole('button', { name: 'Otra vez' }));
    expect(onOtraVez).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await userEvent.click(screen.getByRole('button', { name: 'A' }));
    rerender(<LecturaRapida {...props} corregida />);
    expect(screen.queryByRole('button', { name: 'Otra vez' })).toBeNull();
  });
});
