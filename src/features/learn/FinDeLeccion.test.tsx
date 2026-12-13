// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { COURSES, EMPTY_PROGRESS, findUnit, type Progress } from '@core/music';

import { FinDeLeccion, temaDeLaUnidad } from './FinDeLeccion';
import { LeccionHecha } from './LeccionHecha';

const HOY = '2026-07-29';
const { unit, course } = findUnit('e1-notas')!;
const HOY_CON_30: Progress = { ...EMPTY_PROGRESS, lastDay: HOY, xpToday: 30 };

function pintar(props: Partial<Parameters<typeof FinDeLeccion>[0]> = {}) {
  const onContinuar = vi.fn();
  const onRepetir = vi.fn();
  render(
    <FinDeLeccion
      unit={unit}
      course={course}
      numero={0}
      completa
      celebrada={{ xp: 6, unidadCerrada: false, streak: 2, newBadges: [], goalJustMet: false }}
      aLaPrimera={2}
      ejercicios={3}
      progress={HOY_CON_30}
      day={HOY}
      continuar="Seguir con Practica"
      onContinuar={onContinuar}
      onRepetir={onRepetir}
      {...props}
    />,
  );
  return { onContinuar, onRepetir };
}

/** El final de una lección y el de la unidad: dos tamaños de logro. */
describe('el final de una lección', () => {
  it('cuenta lo ganado, a la primera y la meta, con el foco en el título', async () => {
    const { onContinuar } = pintar();

    expect(screen.getByRole('heading', { name: 'Lección hecha' })).toHaveFocus();
    expect(screen.getByText(/Aprende, 1 de 3 · Las notas/)).toBeInTheDocument();
    expect(screen.getByText('+6 XP')).toBeInTheDocument();
    expect(screen.getByText('2 de 3')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Meta del día' })).toHaveAttribute(
      'aria-valuetext',
      '30 de 40 XP',
    );
    expect(screen.getByRole('link', { name: 'Volver al camino' })).toHaveAttribute(
      'href',
      '/aprender',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Seguir con Practica' }));
    expect(onContinuar).toHaveBeenCalled();
  });

  it('la tercera cierra la unidad, con su frase de conservatorio y la medalla', () => {
    pintar({
      numero: 2,
      celebrada: {
        xp: 7,
        unidadCerrada: true,
        streak: 1,
        newBadges: ['primer-paso'],
        goalJustMet: true,
      },
      progress: { ...EMPTY_PROGRESS, lastDay: HOY, xpToday: 45 },
    });

    expect(screen.getByRole('heading', { name: 'Unidad cerrada' })).toBeInTheDocument();
    expect(screen.getByText(/1º · Lenguaje Musical · tema 1 de/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Medallas nuevas' })).toBeInTheDocument();
    expect(screen.getByText('Meta cerrada. Lo de ahora es propina.')).toBeInTheDocument();
    expect(document.querySelector('[data-momento="unidad"]')).toBeInTheDocument();
  });

  it('repetida no suma: lo dice sin cifras', () => {
    pintar({ celebrada: null, day: null, ejercicios: 0 });

    expect(screen.getByText('Ya la tenías')).toBeInTheDocument();
    expect(screen.queryByText(/a la primera/)).toBeNull();
    expect(screen.getByText('Meta del día: 0 de 40 XP')).toBeInTheDocument();
  });

  // Saltar lo de la guitarra no resta, pero tampoco se apunta (adr/0161).
  it('a medias no se celebra, y ofrece repetirla', async () => {
    const { onRepetir } = pintar({ completa: false, celebrada: null });

    expect(screen.getByRole('heading', { name: 'Lección a medias' })).toHaveFocus();
    expect(document.querySelector('.escena-celebracion')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Repetirla' }));
    expect(onRepetir).toHaveBeenCalled();
  });
});

describe('el tema de una unidad', () => {
  it('es su sitio entre las de su asignatura en su curso', () => {
    for (const curso of COURSES) {
      for (const una of curso.units) {
        expect(temaDeLaUnidad(curso, una)).toMatch(/ · tema \d+ de \d+$/);
      }
    }
  });
});

describe('lección hecha, la pieza común', () => {
  it('sin subtítulo ni nota, solo lo que hay', () => {
    render(
      <LeccionHecha
        titulo="Práctica hecha"
        xp={10}
        aLaPrimera={1}
        contestados={2}
        progress={EMPTY_PROGRESS}
        day={HOY}
        metaRecienCerrada={false}
        acciones={null}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Práctica hecha' })).toHaveFocus();
    expect(screen.getByText('+10 XP')).toBeInTheDocument();
  });
});
