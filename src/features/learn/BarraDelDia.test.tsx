// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EMPTY_PROGRESS, UNIT_ORDER, type Progress } from '@core/music';

import { BarraDelDia } from './BarraDelDia';

const HOY = '2026-10-29';

const DIA: Progress = {
  ...EMPTY_PROGRESS,
  streak: 4,
  bestStreak: 6,
  lastDay: HOY,
  xpToday: 20,
  review: [{ unitId: UNIT_ORDER[0]!, index: 0, seenOn: HOY, hits: 0 }],
};

function pintar(progress: Progress = DIA, day: string | null = HOY, repasa = true) {
  return render(
    <BarraDelDia progress={progress} day={day} repasa={repasa}>
      <p>La hoja</p>
    </BarraDelDia>,
  );
}

/**
 * La barra del día sustituye a la meta grande: una fila que dice la racha, la
 * meta y lo pendiente, y abre la hoja.
 */
describe('la barra del día', () => {
  it('dice la racha, la meta y lo pendiente, y empieza por lo que se ve', () => {
    pintar();

    const barra = screen.getByRole('button', {
      name: '4 días de racha, 20 de 40 XP, 1 para repasar, Tu día',
    });
    expect(barra).toHaveTextContent('4 días');
    expect(barra).toHaveTextContent('20/40 XP');
    expect(barra.querySelector('svg[data-calor]')).toHaveAttribute('data-calor', 'naranja');
  });

  it('abre la hoja, que es un popover con su nombre y se cierra con su botón', () => {
    pintar();

    const barra = screen.getByRole('button', { name: /Tu día$/ });
    const hoja = document.querySelector('section[popover]')!;
    expect(hoja).toHaveAttribute('aria-label', 'Tu día');
    expect(barra).toHaveAttribute('popovertarget', hoja.id);
    const cerrar = within(hoja as HTMLElement).getByRole('button', {
      name: 'Cerrar',
      hidden: true,
    });
    expect(cerrar).toHaveAttribute('popovertarget', hoja.id);
    expect(cerrar).toHaveAttribute('popovertargetaction', 'hide');
    expect(within(hoja as HTMLElement).getByText('La hoja')).toBeInTheDocument();
  });

  // En ancho, la hoja es la columna: el botón que la abre no existe y la hoja deja
  // de ser capa de arriba.
  it('desde lg la barra se va y la hoja se queda en su sitio', () => {
    pintar();

    expect(screen.getByRole('button', { name: /Tu día$/ })).toHaveClass('lg:hidden');
    expect(document.querySelector('section[popover]')).toHaveClass('lg:static', 'lg:block');
  });

  it('sin plan, lo pendiente no se anuncia', () => {
    pintar(DIA, HOY, false);

    expect(
      screen.getByRole('button', { name: '4 días de racha, 20 de 40 XP, Tu día' }),
    ).toBeInTheDocument();
  });

  it('un solo día va en singular', () => {
    pintar({ ...EMPTY_PROGRESS, streak: 1, lastDay: HOY });

    expect(screen.getByRole('button', { name: /^1 día de racha/ })).toBeInTheDocument();
  });

  it('con la meta cerrada, la cifra va en verde', () => {
    pintar({ ...DIA, xpToday: 40 });

    expect(screen.getByText('/').parentElement).toHaveClass('text-tube-bright');
  });

  // Antes de leer el reloj, guiones: ni un cero que salta a cuatro ni un anillo
  // vacío que parpadea a lleno.
  it('antes de leer el reloj, guiones', () => {
    pintar(DIA, null);

    expect(screen.getByRole('button', { name: '– de racha, –, Tu día' })).toBeInTheDocument();
  });
});
