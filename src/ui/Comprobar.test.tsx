// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Comprobar } from './Comprobar';

describe('el botón de comprobar', () => {
  it('con respuesta es la acción, de latón, y comprueba', () => {
    const comprobar = vi.fn();
    render(<Comprobar listo onComprobar={comprobar} />);
    const boton = screen.getByRole('button', { name: 'Comprobar' });
    expect(boton).toHaveClass('bg-brass');
    expect(boton).not.toBeDisabled();
    fireEvent.click(boton);
    expect(comprobar).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('sin respuesta no nace apagado: va en contorno y al pulsarlo dice qué falta', () => {
    const comprobar = vi.fn();
    const { rerender } = render(<Comprobar listo={false} onComprobar={comprobar} />);
    const boton = screen.getByRole('button', { name: 'Comprobar' });
    expect(boton).not.toBeDisabled();
    expect(boton).not.toHaveClass('bg-brass');
    // La región está montada y vacía antes de hablar.
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    fireEvent.click(boton);
    expect(comprobar).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Elige una respuesta primero.');

    // Al elegir algo, el aviso se calla solo.
    rerender(<Comprobar listo onComprobar={comprobar} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('se le puede cambiar el rótulo y lo que falta', () => {
    render(
      <Comprobar listo={false} onComprobar={() => {}} etiqueta="Ya está" falta="Pon una ficha." />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ya está' }));
    expect(screen.getByRole('status')).toHaveTextContent('Pon una ficha.');
  });
});
