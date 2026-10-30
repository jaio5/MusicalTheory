// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EMPTY_PROGRESS, type Progress } from '@core/music';

import { FinDeLaPractica } from './FinDeLaPractica';
import type { Celebration } from './use-progress';

const leccionHecha = vi.fn(async () => true);
vi.mock('@state/avisos-sonoros', () => ({
  useAvisosSonoros: () => ({ acierto: vi.fn(), leccionHecha, unidadCerrada: vi.fn() }),
}));

const HOY = '2026-07-29';

const CELEBRACION: Celebration = {
  unitId: 'repaso',
  title: 'Repaso',
  xp: 10,
  streak: 4,
  newBadges: [],
  goalJustMet: false,
  flawless: false,
};

function pintar(
  celebration: Partial<Celebration> = {},
  fin = { total: 7, aLaPrimera: 6, fallados: 1, saltados: 0, idsFallados: [], idsSaltados: [] },
  progress: Progress = { ...EMPTY_PROGRESS, lastDay: HOY, xpToday: 30 },
) {
  const final = () => (
    <FinDeLaPractica
      titulo="Repaso hecho"
      celebration={{ ...CELEBRACION, ...celebration }}
      fin={fin}
      progress={progress}
      day={HOY}
      tonic={7}
      acciones={<button type="button">Volver al camino</button>}
    />
  );
  const pintado = render(final());
  return { ...pintado, repintar: () => pintado.rerender(final()) };
}

/** El final del repaso y de la práctica: el de una lección hecha. */
describe('el final de la práctica', () => {
  it('cuenta lo ganado, la racha y la meta, con el foco en el título y la resolución sonando', () => {
    const { repintar } = pintar();

    expect(screen.getByRole('heading', { name: 'Repaso hecho' })).toHaveFocus();
    expect(screen.getByText('+10 XP')).toBeInTheDocument();
    expect(screen.getByText('6 de 7')).toBeInTheDocument();
    expect(screen.getByText('4 días seguidos.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Meta del día' })).toHaveAttribute(
      'aria-valuetext',
      '30 de 40 XP',
    );
    expect(screen.getByText('Meta del día: 30 de 40 XP')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver al camino' })).toBeInTheDocument();
    expect(leccionHecha).toHaveBeenCalledWith(7);
    // Suena una vez, aunque la pantalla se repinte.
    repintar();
    expect(leccionHecha).toHaveBeenCalledTimes(1);
  });

  it('el primer día, la meta recién cerrada y lo saltado se dicen a su manera', () => {
    pintar(
      { streak: 1, goalJustMet: true },
      { total: 3, aLaPrimera: 0, fallados: 0, saltados: 3, idsFallados: [], idsSaltados: [] },
      { ...EMPTY_PROGRESS, lastDay: HOY, xpToday: 55 },
    );

    expect(screen.getByText(/Hoy cuenta para la racha\./)).toBeInTheDocument();
    expect(screen.getByText(/Lo saltado vuelve otro día\./)).toBeInTheDocument();
    expect(screen.getByText('Meta cerrada. Lo de ahora es propina.')).toBeInTheDocument();
    // Saltado todo, no hay «a la primera» que contar.
    expect(screen.queryByText(/a la primera/)).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
  });
});
