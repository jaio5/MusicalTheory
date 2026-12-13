// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ALTO_VALVULA, ANCHO_VALVULA, calorDeLaRacha, ValvulaDeRacha } from './ValvulaDeRacha';

describe('la válvula de la racha', () => {
  it('se calienta con los días: fría, tibia, naranja y blanca', () => {
    expect([0, 1, 2, 3, 6, 7, 40].map(calorDeLaRacha)).toEqual([
      'fria',
      'tibia',
      'tibia',
      'naranja',
      'naranja',
      'blanca',
      'blanca',
    ]);
  });

  it('es de píxel: a múltiplos enteros y sin suavizar los bordes', () => {
    const { container } = render(<ValvulaDeRacha dias={4} escala={3} />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('shape-rendering', 'crispEdges');
    expect(svg).toHaveAttribute('width', String(ANCHO_VALVULA * 3));
    expect(svg).toHaveAttribute('height', String(ALTO_VALVULA * 3));
    expect(svg).toHaveAttribute('data-calor', 'naranja');
  });

  it('el filamento cambia de color y brilla solo cuando está caliente', () => {
    const { container, rerender } = render(<ValvulaDeRacha dias={0} />);
    const svg = container.querySelector('svg')!;
    expect(svg.querySelector('.fill-border-strong')).not.toBeNull();
    expect(svg.getAttribute('style')).toBeNull();

    rerender(<ValvulaDeRacha dias={9} />);
    expect(svg.querySelector('.fill-bulb')).not.toBeNull();
    expect(svg.getAttribute('style')).toMatch(/drop-shadow/);
  });

  it('va callada al lado de su texto, o con nombre si va sola', () => {
    const { container, rerender } = render(<ValvulaDeRacha dias={2} />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    rerender(<ValvulaDeRacha dias={2} etiqueta="2 días seguidos" />);
    expect(screen.getByRole('img', { name: '2 días seguidos' })).toBeInTheDocument();
  });

  it('se enciende al subir, una vez', () => {
    const { container, rerender } = render(<ValvulaDeRacha dias={3} encendiendose />);
    expect(container.querySelector('.valvula-calienta')).not.toBeNull();
    rerender(<ValvulaDeRacha dias={3} />);
    expect(container.querySelector('.valvula-calienta')).toBeNull();
  });
});
