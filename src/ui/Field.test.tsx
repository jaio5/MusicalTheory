// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Field } from './Field';

/**
 * Un desplegable, con su etiqueta pegada.
 *
 * Lo que más se ve de él es la opción elegida, y una opción larga en un ancho
 * estrecho no cabe: se corta en puntos suspensivos y no a media letra, que es lo
 * que dice que sigue.
 */
describe('un desplegable', () => {
  it('se encuentra por su etiqueta, y lo que no cabe acaba en puntos suspensivos', () => {
    render(
      <Field label="Empiezo por" defaultValue="e1">
        <option value="e1">El principio: 1º del Grado Elemental</option>
      </Field>,
    );

    const campo = screen.getByLabelText('Empiezo por');
    expect(campo).toHaveValue('e1');
    expect(campo).toHaveClass('text-ellipsis');
  });
});
