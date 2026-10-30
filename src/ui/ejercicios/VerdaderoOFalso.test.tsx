// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { VerdaderoOFalso } from './VerdaderoOFalso';

describe('verdadero o falso', () => {
  it('la afirmación da nombre a los dos botones, y contesta un booleano', () => {
    const elegir = vi.fn();
    render(
      <VerdaderoOFalso afirmacion="Do–Mi es una tercera menor." elegida={null} onElegir={elegir} />,
    );
    expect(screen.getByRole('group', { name: 'Do–Mi es una tercera menor.' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Falso/ }));
    expect(elegir).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: /Verdadero/ }));
    expect(elegir).toHaveBeenLastCalledWith(true);
  });

  it('marca lo elegido y corrige con la buena', () => {
    const { rerender } = render(<VerdaderoOFalso afirmacion="X" elegida onElegir={() => {}} />);
    expect(screen.getByRole('button', { name: /Verdadero/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    rerender(
      <VerdaderoOFalso afirmacion="X" elegida onElegir={() => {}} corregida={{ buena: false }} />,
    );
    expect(screen.getByRole('button', { name: /Falso/ })).toHaveClass('salto-pixel');
    expect(screen.getByRole('button', { name: /Verdadero/ })).toHaveClass('temblor');
    rerender(
      <VerdaderoOFalso
        afirmacion="X"
        elegida={false}
        onElegir={() => {}}
        corregida={{ buena: true }}
      />,
    );
    expect(screen.getByRole('button', { name: /Verdadero/ })).toHaveClass('salto-pixel');
  });
});
