// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { PlanId } from '@core/billing';
import { COURSES, EMPTY_PROGRESS, GRADES, startAt, UNIT_ORDER, type Progress } from '@core/music';

import { StartPicker } from './StartPicker';

/** Un instante cualquiera: el dominio lo pide por parámetro y aquí da igual cuál. */
const CUANDO = '2026-09-24T10:00:00.000Z';

function pintar(progress: Progress = EMPTY_PROGRESS, plan: PlanId = 'basico') {
  const onChange = vi.fn();
  render(<StartPicker progress={progress} plan={plan} onChange={onChange} />);
  return onChange;
}

const desplegable = (): HTMLSelectElement =>
  screen.getByRole('combobox', { name: 'Empiezo por' }) as HTMLSelectElement;

describe('Elegir por dónde empezar', () => {
  it('ofrece todos los cursos y el principio', () => {
    pintar();

    // Cada curso más la opción de empezar por el principio.
    expect(screen.getAllByRole('option')).toHaveLength(COURSES.length + 1);
    expect(screen.getByRole('option', { name: /El principio/ })).toBeInTheDocument();
  });

  it('el principio nombra el primer curso del temario, sacado del temario', () => {
    pintar();

    const primero = COURSES[0]!;
    const grado = GRADES.find((grade) => grade.id === primero.grade)!.name;
    expect(
      screen.getByRole('option', { name: `El principio: ${primero.year}º del ${grado}` }),
    ).toBeInTheDocument();
  });

  it('empieza por el principio cuando no se ha elegido nada', () => {
    pintar();

    expect(desplegable().value).toBe('');
  });

  it('enseña el curso elegido', () => {
    pintar(startAt(EMPTY_PROGRESS, 'profesional-2', CUANDO));

    expect(desplegable().value).toBe('profesional-2');
  });

  it('avisa del curso elegido y deja volver al principio', async () => {
    const onChange = pintar(startAt(EMPTY_PROGRESS, 'profesional-2', CUANDO));

    await userEvent.selectOptions(desplegable(), '');

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('avisa con el identificador del curso al elegirlo', async () => {
    const onChange = pintar();

    await userEvent.selectOptions(desplegable(), 'elemental-3');

    expect(onChange).toHaveBeenCalledWith('elemental-3');
  });

  /**
   * Ofrecer un curso que el plan no incluye sería vender un punto de partida que
   * se cierra en la cara al elegirlo.
   */
  it('con el plan gratis, los cursos del Profesional no se pueden elegir', () => {
    pintar(EMPTY_PROGRESS, 'gratis');

    const profesional = COURSES.filter((course) => course.grade === 'profesional');
    for (const course of profesional) {
      expect(screen.getByRole('option', { name: new RegExp(course.title) })).toBeDisabled();
    }
    for (const course of COURSES.filter((c) => c.grade === 'elemental')) {
      expect(screen.getByRole('option', { name: new RegExp(course.title) })).toBeEnabled();
    }
  });

  it('con plan se pueden elegir todos', () => {
    pintar(EMPTY_PROGRESS, 'medio');

    for (const course of COURSES) {
      expect(screen.getByRole('option', { name: new RegExp(course.title) })).toBeEnabled();
    }
  });

  // Regalar el avance de once unidades por elegir un desplegable convertiría el
  // marcador en una mentira, y hay que decirlo donde se elige.
  it('explica que saltar no da por hechas las unidades anteriores', () => {
    pintar();

    expect(screen.getByText(/no da por hechas las unidades anteriores/i)).toBeInTheDocument();
  });

  /**
   * Con un punto de partida elegido, la frase cambia: lo que hay antes sigue
   * abierto. Y si ya se ha empezado, además se promete que lo hecho no se
   * pierde al cambiarlo, que es la pregunta que frena a la hora de tocarlo.
   */
  it('con punto de partida elegido, la frase dice lo que pasa con lo anterior', () => {
    const segundo = COURSES[1]!.id;

    pintar({ ...EMPTY_PROGRESS, startCourse: segundo });
    expect(screen.getByText(/queda abierto por si te hace falta/i)).toBeInTheDocument();

    cleanup();

    pintar({ ...EMPTY_PROGRESS, startCourse: segundo, done: [UNIT_ORDER[0]!] });
    expect(screen.getByText(/lo que ya has hecho no se pierde/i)).toBeInTheDocument();
  });
});
