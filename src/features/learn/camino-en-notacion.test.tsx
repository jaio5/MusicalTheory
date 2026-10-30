// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { COURSES, EMPTY_PROGRESS, UNIT_ORDER, findUnit } from '@core/music';
import type * as Music from '@core/music';
import { elegirNotacion } from '@state/notacion';

import { LearnPath } from './LearnPath';
import { StartPicker } from './StartPicker';

/**
 * El texto del camino pasa por la notación elegida (adr/0163).
 *
 * Hoy ningún título ni resumen del temario lleva una nota suelta —se escriben con
 * palabras y grados—, así que con la conversión de verdad no se vería nada. Se
 * finge una que marca lo que toca, y lo que se comprueba es que **todo** lo que el
 * camino escribe del temario pasa por ella: el día que un título diga «Do mayor»,
 * saldrá como cada uno lo eligió.
 */
vi.mock('@core/music', async (original) => ({
  ...(await original<typeof Music>()),
  enNotacion: (texto: string, notacion: string) => (notacion === 'latina' ? `[${texto}]` : texto),
}));

beforeEach(() => {
  localStorage.clear();
});

describe('el camino en la notación elegida', () => {
  it('los cursos, sus resúmenes y las unidades', () => {
    act(() => elegirNotacion('latina'));
    render(
      <LearnPath
        progress={EMPTY_PROGRESS}
        plan="basico"
        day="2026-10-29"
        active={null}
        onPick={() => {}}
        onPracticarCurso={() => {}}
      />,
    );

    const primero = COURSES[0]!;
    expect(screen.getByText(`[${primero.title}]`)).toBeInTheDocument();
    expect(screen.getByText(`[${primero.summary}]`)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `[${findUnit(UNIT_ORDER[0]!)!.unit.title}]` }),
    ).toBeInTheDocument();
  });

  it('y el desplegable de por dónde empezar', () => {
    act(() => elegirNotacion('latina'));
    render(<StartPicker progress={EMPTY_PROGRESS} plan="basico" onChange={() => {}} />);

    expect(
      screen.getByRole('option', { name: `${COURSES[0]!.year}º · [${COURSES[0]!.title}]` }),
    ).toBeInTheDocument();
  });
});
