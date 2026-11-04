// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { EntradaDelEstudio } from './EntradaDelEstudio';

/**
 * La recomendación de la casa: la cadena entera, en orden, sin marcas ni
 * precios, y lo que se dice de más solo cuando se sabe.
 */
describe('la entrada del estudio', () => {
  const aparte = () => screen.getByRole('region', { name: 'La entrada del estudio' });

  it('dibuja la cadena en el orden en que se enchufa', () => {
    render(<EntradaDelEstudio />);

    const piezas = within(aparte())
      .getAllByRole('listitem')
      .map((pieza) => pieza.textContent);
    expect(piezas).toEqual(['Guitarra', 'Cable de jack', 'Tarjeta de sonido USB', 'Ordenador']);
    expect(aparte()).toHaveTextContent(/sin la sala/);
    expect(aparte()).toHaveTextContent(/entrada de instrumento \(Hi-Z\)/);
    expect(aparte()).toHaveTextContent(/Con el micro también funciona/);
  });

  // Ni marcas ni precios: envejecen y parecen publicidad (adr/0171).
  it('no nombra precios ni modelos', () => {
    render(<EntradaDelEstudio enElPropioEquipo onOcultar={() => {}} />);

    expect(aparte().textContent).not.toMatch(/[$€]|\d/);
  });

  it('sin saber por dónde suena no lo supone, y sin quien la oculte no se oculta', () => {
    render(<EntradaDelEstudio />);

    expect(screen.queryByText(/propio ordenador/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(aparte()).toHaveClass('items-start');
  });

  // Es parte de preparar la toma, no un complemento: con `aside` salían dos
  // regiones complementarias iguales, la de la toma y la de la lista del micro.
  it('no es una región complementaria', () => {
    render(<EntradaDelEstudio />);

    expect(aparte().tagName).toBe('SECTION');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('dice que suena por el ordenador y se oculta con el teclado', async () => {
    const ocultar = vi.fn();
    render(<EntradaDelEstudio enElPropioEquipo onOcultar={ocultar} centrada />);

    expect(
      screen.getByText('Ahora suena por la entrada del propio ordenador.'),
    ).toBeInTheDocument();
    expect(aparte()).toHaveClass('items-center');

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Ocultar la entrada del estudio' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(ocultar).toHaveBeenCalledOnce();
  });
});
