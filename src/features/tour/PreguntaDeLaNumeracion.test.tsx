// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { elegirNotacion } from '@state/notacion';
import { CLAVE_NUMERACION } from '@state/numeracion';

import { PreguntaDeLaNumeracion } from './PreguntaDeLaNumeracion';

beforeEach(() => {
  localStorage.clear();
});

describe('la pregunta de las octavas', () => {
  it('dos opciones con su ejemplo y para quién es, y la de conservatorio marcada', () => {
    render(<PreguntaDeLaNumeracion />);
    const grupo = screen.getByRole('group', { name: 'Cómo se numeran las octavas' });
    const [conservatorio, cientifica] = [...grupo.querySelectorAll('button')];

    expect(conservatorio).toHaveTextContent('De conservatorio: el La de 440 Hz es A3');
    expect(conservatorio).toHaveTextContent('conservatorios españoles');
    expect(conservatorio).toHaveAttribute('aria-pressed', 'true');
    expect(cientifica).toHaveTextContent('Científica: el La de 440 Hz es A4');
    expect(cientifica).toHaveTextContent('MuseScore');
    expect(cientifica).toHaveAttribute('aria-pressed', 'false');
  });

  it('elegir se guarda al momento y marca la elegida', () => {
    render(<PreguntaDeLaNumeracion />);
    fireEvent.click(screen.getByRole('button', { name: /^Científica/ }));

    expect(localStorage.getItem(CLAVE_NUMERACION)).toBe('cientifica');
    expect(screen.getByRole('button', { name: /^Científica/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('el ejemplo va en la notación elegida', () => {
    render(<PreguntaDeLaNumeracion />);
    act(() => elegirNotacion('latina'));

    expect(screen.getByRole('button', { name: /^De conservatorio/ })).toHaveTextContent('es La3');
    expect(screen.getByRole('button', { name: /^Científica/ })).toHaveTextContent('es La4');
    act(() => elegirNotacion('anglosajona'));
  });
});
