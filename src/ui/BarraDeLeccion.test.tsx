// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BarraDeLeccion } from './BarraDeLeccion';

describe('la barra de la lección', () => {
  it('es una barra de avance que dice en qué paso vas, no solo cuánto llevas', () => {
    render(<BarraDeLeccion hechos={2} total={7} />);
    const barra = screen.getByRole('progressbar', { name: 'Avance de la lección' });
    expect(barra).toHaveAttribute('aria-valuenow', '2');
    expect(barra).toHaveAttribute('aria-valuemax', '7');
    expect(barra).toHaveAttribute('aria-valuetext', 'Paso 3 de 7');
  });

  it('se llena deslizando una tira entera, no cambiando su ancho', () => {
    const { container, rerender } = render(<BarraDeLeccion hechos={0} total={4} />);
    const relleno = container.querySelector<HTMLElement>('[data-relleno]')!;
    expect(relleno).toHaveClass('barra-leccion-relleno');
    expect(relleno.style.translate).toBe('-100% 0');

    rerender(<BarraDeLeccion hechos={1} total={4} />);
    expect(relleno.style.translate).toBe('-75% 0');
  });

  it('no se sale de su carril: ni por arriba, ni por abajo, ni sin pasos', () => {
    const { container, rerender } = render(<BarraDeLeccion hechos={9} total={4} />);
    const relleno = container.querySelector<HTMLElement>('[data-relleno]')!;
    expect(relleno.style.translate).toBe('-0% 0');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 4 de 4');

    rerender(<BarraDeLeccion hechos={-2} total={0} />);
    expect(relleno.style.translate).toBe('-100% 0');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '1');
  });

  it('si vuelve un paso fallado, el total crece y la barra retrocede', () => {
    const { container, rerender } = render(<BarraDeLeccion hechos={3} total={6} />);
    const relleno = container.querySelector<HTMLElement>('[data-relleno]')!;
    expect(relleno.style.translate).toBe('-50% 0');
    rerender(<BarraDeLeccion hechos={3} total={8} />);
    expect(relleno.style.translate).toBe('-62.5% 0');
  });
});
