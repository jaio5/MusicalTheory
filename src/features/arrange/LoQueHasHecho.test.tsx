// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { pitchClassFromName, type DegreeSymbol } from '@core/music';

import { LoQueHasHecho } from './LoQueHasHecho';

/**
 * La tarjeta de «Lo que has hecho» (adr/0192). Lo que dice lo prueba el dominio
 * (`lo-que-hiciste.test.ts`); aquí, cómo se enseña: con nombre, una frase por
 * observación y cada unidad una vez.
 */
const C = pitchClassFromName('C');
const acordes = (...grados: DegreeSymbol[]) => grados.map((degree) => ({ degree }));

describe('LoQueHasHecho', () => {
  it('dice lo que hiciste, y cada unidad una vez y en otra pestaña', () => {
    render(<LoQueHasHecho tonic={C} mode="major" acordes={acordes('I', 'IV', 'V', 'I')} />);

    const tarjeta = screen.getByRole('region', { name: 'Lo que has hecho' });
    expect(within(tarjeta).getAllByRole('listitem')).toHaveLength(3);
    expect(tarjeta).toHaveTextContent(/Empiezas y acabas en C/);
    // Dos frases de cadencias y una de funciones: dos enlaces, no tres.
    const enlaces = within(tarjeta).getAllByRole('link');
    expect(enlaces.map((enlace) => enlace.getAttribute('href'))).toEqual([
      '/aprender/p6-cadencias',
      '/aprender/p1-funciones',
    ]);
    expect(enlaces[0]).toHaveAttribute('target', '_blank');
    expect(tarjeta).toHaveTextContent(
      'Lo explican las unidades Las cadencias y Tónica, subdominante y dominante, en otra pestaña.',
    );
  });

  it('con una unidad, en singular', () => {
    render(<LoQueHasHecho tonic={C} mode="major" acordes={acordes('I', 'bVI')} />);
    expect(screen.getByRole('region', { name: 'Lo que has hecho' })).toHaveTextContent(
      /Lo explica la unidad Las cadencias,/,
    );
  });

  it('con tres unidades, separadas por comas y la ultima con y', () => {
    render(<LoQueHasHecho tonic={C} mode="major" acordes={acordes('I', 'IV', 'I', 'IV')} />);
    expect(screen.getByRole('region', { name: 'Lo que has hecho' })).toHaveTextContent(
      'Lo explican las unidades Las cadencias, Los esquemas del pop y Los grados y su cifrado, en otra pestaña.',
    );
  });

  it('sin nada que decir, no se pinta', () => {
    const { container } = render(<LoQueHasHecho tonic={C} mode="major" acordes={acordes('I')} />);
    expect(container).toBeEmptyDOMElement();
  });
});
