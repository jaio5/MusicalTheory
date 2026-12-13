// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';

import { TarjetaDeIdea } from './TarjetaDeIdea';

describe('la tarjeta de una idea', () => {
  it('pone el dibujo primero, en su hueco, y el título se puede enfocar al llegar', () => {
    const titulo = createRef<HTMLHeadingElement>();
    const { container } = render(
      <TarjetaDeIdea
        titulo="La blanca vale dos negras"
        dibujo={<svg role="img" aria-label="Una blanca" />}
        tituloRef={titulo}
      >
        <p>Cada figura dura la mitad que la de antes.</p>
      </TarjetaDeIdea>,
    );
    const encabezado = screen.getByRole('heading', { name: 'La blanca vale dos negras' });
    expect(encabezado).toHaveAttribute('tabindex', '-1');
    expect(titulo.current).toBe(encabezado);
    const hueco = container.querySelector('.hueco')!;
    expect(hueco).toContainElement(screen.getByRole('img', { name: 'Una blanca' }));
    expect(
      hueco.compareDocumentPosition(encabezado) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText(/la mitad que la de antes/)).toBeInTheDocument();
  });

  it('sin dibujo no deja un hueco vacío', () => {
    const { container } = render(
      <TarjetaDeIdea titulo="El pulso">
        <p>Lo que cuentas con el pie.</p>
      </TarjetaDeIdea>,
    );
    expect(container.querySelector('.hueco')).toBeNull();
  });
});
