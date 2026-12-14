// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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

  // En ancho era una columna siempre abierta; ahora la píldora y la hoja son las
  // mismas en todos los anchos, y la hoja se pone a la derecha (adr/0203).
  it('desde lg la píldora sigue y la hoja es un panel a la derecha', () => {
    pintar();

    expect(screen.getByRole('button', { name: /Tu día$/ })).not.toHaveClass('lg:hidden');
    const hoja = document.querySelector('section[popover]');
    expect(hoja).toHaveClass('lg:left-auto', 'lg:h-dvh');
    expect(hoja).not.toHaveClass('lg:static');
  });

  /**
   * Lo que se elige una vez va aparte, tras «Ajustes» (adr/0203): otra hoja, con
   * su nombre y su «Cerrar». Sin ajustes que pasarle, ni botón ni hoja.
   */
  it('los ajustes se abren desde su botón, en su propia hoja', () => {
    render(
      <BarraDelDia progress={DIA} day={HOY} repasa ajustes={<p>Lo que se ajusta</p>}>
        <p>La hoja</p>
      </BarraDelDia>,
    );

    const boton = screen.getByRole('button', { name: 'Ajustes' });
    const hoja = document.getElementById(boton.getAttribute('popovertarget')!)!;
    expect(hoja).toHaveAttribute('aria-label', 'Ajustes');
    expect(hoja).toHaveAttribute('popover', 'auto');
    expect(within(hoja).getByText('Lo que se ajusta')).toBeInTheDocument();
    expect(within(hoja).queryByText('La hoja')).not.toBeInTheDocument();
  });

  // La unidad cerrada manda a `/aprender#ajustes` para cambiar el punto de
  // partida: la hoja de ajustes se abre sola, y sin esa marca no.
  it('con #ajustes en la dirección, la hoja de ajustes se abre sola', () => {
    const abrir = vi.fn();
    HTMLElement.prototype.showPopover = abrir;
    const conAjustes = () =>
      render(
        <BarraDelDia progress={DIA} day={HOY} repasa ajustes={<p>Lo que se ajusta</p>}>
          <p>La hoja</p>
        </BarraDelDia>,
      );

    conAjustes().unmount();
    expect(abrir).not.toHaveBeenCalled();

    window.location.hash = '#ajustes';
    conAjustes();
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir.mock.contexts[0]).toHaveAttribute('aria-label', 'Ajustes');
    window.location.hash = '';
  });

  it('sin ajustes no hay botón ni segunda hoja', () => {
    pintar();

    expect(screen.queryByRole('button', { name: 'Ajustes' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('section[popover]')).toHaveLength(1);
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
