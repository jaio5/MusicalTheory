// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OpcionMultiple } from './OpcionMultiple';

const OPCIONES = [
  { id: 'do', etiqueta: 'Do' },
  { id: 're', etiqueta: 'Re' },
  { id: 'mi', etiqueta: <svg />, nombre: 'Mi' },
];

describe('elegir una entre varias', () => {
  it('elegir marca la opción y no corrige', () => {
    const elegir = vi.fn();
    const { rerender } = render(
      <>
        <h2 id="enunciado">¿Cuál?</h2>
        <OpcionMultiple
          opciones={OPCIONES}
          elegida={null}
          onElegir={elegir}
          etiquetadaPor="enunciado"
        />
      </>,
    );
    expect(screen.getByRole('group', { name: '¿Cuál?' })).toHaveClass('grid-cols-2');
    fireEvent.click(screen.getByRole('button', { name: 'Mi' }));
    expect(elegir).toHaveBeenCalledWith('mi');

    rerender(<OpcionMultiple opciones={OPCIONES} elegida="re" onElegir={elegir} columnas={1} />);
    expect(screen.getByRole('group')).toHaveClass('grid-cols-1');
    expect(screen.getByRole('button', { name: /Re/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Re/ })).toHaveClass('piloto');
    expect(screen.getByRole('button', { name: /Re/ })).not.toHaveClass('salto-pixel', 'temblor');
  });

  it('corregida: la buena salta, la elegida mala tiembla, las dos con su marca y a color', () => {
    const { container } = render(
      <OpcionMultiple
        opciones={OPCIONES}
        elegida="re"
        onElegir={() => {}}
        corregida={{ buena: 'do' }}
      />,
    );
    const buena = screen.getByRole('button', { name: /Do/ });
    const mala = screen.getByRole('button', { name: /Re/ });
    expect(buena).toHaveClass('salto-pixel', 'text-tube-bright');
    expect(mala).toHaveClass('temblor', 'text-oxblood-bright');
    expect(buena).toBeDisabled();
    expect(buena.querySelector('.rounded-full')).not.toBeNull();
    expect(mala.querySelector('.rotate-45')).not.toBeNull();
    // La que ni era ni se eligió no lleva marca.
    expect(
      screen.getByRole('button', { name: /Mi/ }).querySelector('.rotate-45, .rounded-full'),
    ).toBeNull();
    expect(container.querySelectorAll('.temblor')).toHaveLength(1);
  });

  it('acertada no tiembla nada', () => {
    const { container } = render(
      <OpcionMultiple
        opciones={OPCIONES}
        elegida="do"
        onElegir={() => {}}
        corregida={{ buena: 'do' }}
      />,
    );
    expect(container.querySelector('.temblor')).toBeNull();
    expect(screen.getByRole('button', { name: /Do/ })).toHaveClass('salto-pixel');
  });

  it('las teclas del 1 al 3 eligen, y se pinta la tecla al lado', () => {
    const elegir = vi.fn();
    render(<OpcionMultiple opciones={OPCIONES} elegida={null} onElegir={elegir} />);
    fireEvent.keyDown(window, { key: '2' });
    expect(elegir).toHaveBeenLastCalledWith('re');
    fireEvent.keyDown(window, { key: '4' });
    fireEvent.keyDown(window, { key: '0' });
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: '1', ctrlKey: true });
    expect(elegir).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: /Do/ })).toHaveAttribute('aria-keyshortcuts', '1');
    expect(screen.getByRole('button', { name: /Do/ }).querySelector('.tecla')).toHaveTextContent(
      '1',
    );
  });

  it('sin atajos no escucha ni pinta teclas; corregida tampoco escucha', () => {
    const elegir = vi.fn();
    const { rerender } = render(
      <OpcionMultiple opciones={OPCIONES} elegida={null} onElegir={elegir} atajos={false} />,
    );
    fireEvent.keyDown(window, { key: '1' });
    expect(document.querySelector('.tecla')).toBeNull();
    rerender(
      <OpcionMultiple
        opciones={OPCIONES}
        elegida="do"
        onElegir={elegir}
        corregida={{ buena: 'do' }}
      />,
    );
    fireEvent.keyDown(window, { key: '1' });
    expect(elegir).not.toHaveBeenCalled();
  });
});
