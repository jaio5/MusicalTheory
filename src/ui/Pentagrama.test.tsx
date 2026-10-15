// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { keySignature, pitchClassFromName } from '@core/music';

import { Pentagrama } from './Pentagrama';

/**
 * El pentagrama de las preguntas de leer.
 *
 * Lo que se defiende no es que sea bonito —eso se mira— sino que **dibuje lo que
 * dice el dato**: la clave que toca, las líneas adicionales que hacen falta y ni
 * una más, las alteraciones delante, y que quien no ve el dibujo tenga el sitio
 * de la nota sin que se le diga cuál es.
 */
describe('el pentagrama para leer', () => {
  it('se anuncia como imagen con el sitio de la nota y no con su nombre', () => {
    render(
      <Pentagrama pentagrama={{ clave: 'sol', notas: [{ letter: 'C', alter: 0, octave: 4 }] }} />,
    );

    const dibujo = screen.getByRole('img');
    expect(dibujo).toHaveAccessibleName(
      'Pentagrama en clave de sol. Una nota en la primera línea adicional por debajo.',
    );
    expect(dibujo.getAttribute('aria-label')).not.toMatch(/\bDo\b|\bC\b/);
  });

  it('pinta la clave que se pide', () => {
    const { container, rerender } = render(<Pentagrama pentagrama={{ clave: 'sol', notas: [] }} />);
    expect(container.querySelector('[data-clave="sol"]')).not.toBeNull();
    expect(container.querySelector('[data-clave="fa"]')).toBeNull();

    rerender(<Pentagrama pentagrama={{ clave: 'fa', notas: [] }} />);
    expect(container.querySelector('[data-clave="fa"]')).not.toBeNull();
    // La cabeza y los dos puntos.
    expect(container.querySelectorAll('[data-clave="fa"] circle')).toHaveLength(3);
  });

  it('cinco líneas, y las adicionales justas por arriba y por abajo', () => {
    const { container } = render(
      <Pentagrama
        pentagrama={{
          clave: 'sol',
          notas: [
            { letter: 'G', alter: 0, octave: 4 }, // dentro: ninguna
            { letter: 'B', alter: 0, octave: 3 }, // debajo de la primera adicional
            { letter: 'C', alter: 0, octave: 6 }, // en la segunda por encima
            { letter: 'D', alter: 0, octave: 4 }, // debajo de la primera línea: ninguna
          ],
        }}
      />,
    );

    const adicionales = (indice: number) =>
      [...container.querySelectorAll(`[data-nota="${indice}"] [data-adicional]`)].map((linea) =>
        Number(linea.getAttribute('data-adicional')),
      );
    expect(adicionales(0)).toEqual([]);
    expect(adicionales(1)).toEqual([-2]);
    expect(adicionales(2)).toEqual([10, 12]);
    expect(adicionales(3)).toEqual([]);
    // Las cinco del pentagrama son las que no son de ninguna nota.
    expect(container.querySelectorAll('svg > line')).toHaveLength(5);
  });

  it('la alteración va delante de la nota, con su signo', () => {
    const { container } = render(
      <Pentagrama
        pentagrama={{
          clave: 'sol',
          notas: [
            { letter: 'F', alter: 1, octave: 4 },
            { letter: 'B', alter: -1, octave: 4 },
            { letter: 'F', alter: 2, octave: 5 },
            { letter: 'B', alter: -2, octave: 4 },
            { letter: 'E', alter: 0, octave: 4 },
          ],
        }}
      />,
    );

    const signos = [0, 1, 2, 3, 4].map(
      (indice) => container.querySelector(`[data-nota="${indice}"] text`)?.textContent ?? '',
    );
    expect(signos).toEqual(['♯', '♭', '×', '♭♭', '']);
  });

  it('la armadura, en el orden en que se escribe y en su sitio de la clave', () => {
    const { container } = render(
      <Pentagrama
        pentagrama={{
          clave: 'fa',
          notas: [],
          armadura: keySignature(pitchClassFromName('Eb'), 'major'),
        }}
      />,
    );

    const signos = [...container.querySelectorAll('[data-armadura]')];
    expect(signos.map((signo) => signo.getAttribute('data-armadura'))).toEqual(['B', 'E', 'A']);
    expect(signos.every((signo) => signo.textContent === '♭')).toBe(true);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Pentagrama en clave de fa, con tres bemoles en la armadura.',
    );
  });

  it('con sostenidos, sostenidos', () => {
    const { container } = render(
      <Pentagrama
        pentagrama={{
          clave: 'sol',
          notas: [],
          armadura: keySignature(pitchClassFromName('D'), 'major'),
        }}
      />,
    );

    expect(
      [...container.querySelectorAll('[data-armadura]')].map((signo) => signo.textContent),
    ).toEqual(['♯', '♯']);
  });

  // Un pentagrama que se salga del hueco de la pregunta obliga a desplazar la
  // pantalla de lado en un teléfono.
  it('no pasa del ancho de su caja', () => {
    render(<Pentagrama pentagrama={{ clave: 'sol', notas: [] }} />);

    expect(screen.getByRole('img')).toHaveClass('max-w-full');
  });
});
