// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const oyentes = new Set<(pico: number) => void>();

vi.mock('@state/use-listening', () => ({
  escucharElPicoDeLaEntrada: (oyente: (pico: number) => void) => {
    oyentes.add(oyente);
    return () => oyentes.delete(oyente);
  },
}));

const { MedidorDeNivel } = await import('./MedidorDeNivel');

function pico(valor: number) {
  act(() => {
    for (const oyente of oyentes) {
      oyente(valor);
    }
  });
}

const barra = () => document.querySelector<HTMLElement>('[data-medidor-de-nivel] span > span')!;

beforeEach(() => {
  oyentes.clear();
});

describe('el medidor de nivel', () => {
  it('cerrado o sin escuchar, no se apunta a nada', () => {
    render(<MedidorDeNivel activo={false} />);

    expect(oyentes.size).toBe(0);
    expect(screen.getByRole('status')).toHaveTextContent('El nivel sale mientras se escucha.');
  });

  it('la barra sigue al pico, en decibelios', () => {
    render(<MedidorDeNivel activo />);
    pico(0.0316);

    expect(barra().style.width).toBe('50%');
    expect(screen.getByRole('status')).toHaveTextContent(/no debería llegar al final/);
  });

  it('cerca del techo avisa de que satura, en su color', () => {
    render(<MedidorDeNivel activo />);
    pico(0.99);

    expect(screen.getByRole('status')).toHaveTextContent(/Satura: baja la ganancia/);
    expect(screen.getByRole('status')).toHaveClass('text-oxblood-bright');
    expect(barra()).toHaveClass('bg-oxblood');
  });

  it('al dejar de estar activo, se da de baja y vuelve al principio', () => {
    const { rerender } = render(<MedidorDeNivel activo />);
    pico(0.99);
    rerender(<MedidorDeNivel activo={false} />);

    expect(oyentes.size).toBe(0);
    expect(screen.getByRole('status')).toHaveTextContent('El nivel sale mientras se escucha.');
  });
});
