// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LaDevolucionAMano } from './LaDevolucionAMano';

/**
 * Lo que oye quien se borra con una devolución que pasa a hacerse a mano
 * (adr/0183): que la cuenta está borrada, cuánto se le debe si se sabe, y a quién
 * escribir si hay a quién.
 */
describe('la devolución a mano', () => {
  it('con la cifra y el correo del titular, lo dice todo', () => {
    render(
      <LaDevolucionAMano devolucion={{ centimos: 4990 }} correoDelTitular="titular@example.com" />,
    );

    expect(screen.getByText(/ya no están/)).toBeInTheDocument();
    expect(screen.getByText(/Se te deben 49,90 €/)).toBeInTheDocument();
    expect(screen.getByText(/No tienes que hacer nada/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'titular@example.com' })).toHaveAttribute(
      'href',
      'mailto:titular@example.com',
    );
    expect(screen.getByRole('link', { name: 'Ir a la portada' })).toHaveAttribute('href', '/');
  });

  it('sin cifra lo dice sin inventarla, y sin correo no pinta a quién escribir', () => {
    render(<LaDevolucionAMano devolucion={{ centimos: null }} correoDelTitular={null} />);

    expect(screen.getByText(/Se te debe la parte de lo que pagaste/)).toBeInTheDocument();
    expect(screen.queryByText(/€/)).not.toBeInTheDocument();
    expect(screen.queryByText(/escribe a/)).not.toBeInTheDocument();
  });

  it('se lleva el foco: el formulario que se pulsó ya no está', () => {
    render(<LaDevolucionAMano devolucion={{ centimos: 415 }} correoDelTitular={null} />);

    expect(screen.getByText(/ya no están/).parentElement).toHaveFocus();
  });
});
