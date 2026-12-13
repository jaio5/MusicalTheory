// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { CELDAS } from '@core/music';

import { PulsarElRitmo } from './PulsarElRitmo';

const comun = {
  celdas: [CELDAS.negra, CELDAS.dosCorcheas, CELDAS.blanca],
  pulsosPorCompas: 4,
  negrasPorCompas: 4,
  compases: 1,
  pulsadas: 0,
  onEmpezar: vi.fn(),
  onPulsar: vi.fn(),
};

describe('leer un ritmo pulsando', () => {
  it('antes de empezar se lee el ritmo y se dice qué va a pasar', async () => {
    const onEmpezar = vi.fn();
    render(<PulsarElRitmo {...comun} fase="quieto" pulso={null} onEmpezar={onEmpezar} />);
    expect(screen.getByRole('img')).toHaveAccessibleName('Ritmo: negra, dos corcheas, blanca');
    expect(screen.getByRole('status')).toHaveTextContent(/compás de entrada/);
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    expect(onEmpezar).toHaveBeenCalled();
  });

  it('durante la toma se pulsa al bajar el dedo, las luces siguen el pulso y la región calla', () => {
    const onPulsar = vi.fn();
    const { container, rerender } = render(
      <PulsarElRitmo {...comun} fase="entrada" pulso={0} onPulsar={onPulsar} />,
    );
    expect(container.querySelector('[data-pulso="0"]')).toHaveClass('bg-brass-bright');
    expect(screen.getByText('Entrada')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'off');

    fireEvent.pointerDown(screen.getByRole('button', { name: /Pulsa aquí/ }));
    expect(onPulsar).toHaveBeenCalledTimes(1);

    rerender(<PulsarElRitmo {...comun} fase="tomando" pulso={2} onPulsar={onPulsar} />);
    expect(screen.getByText('Ahora')).toBeInTheDocument();
    expect(container.querySelector('[data-pulso="2"]')).toHaveClass('bg-tube-bright');
    expect(container.querySelector('[data-pulso="0"]')).toHaveClass('bg-border');
  });

  it('hecha, se puede repetir; corregida, cada golpe dice cómo entró', async () => {
    const onOtraVez = vi.fn();
    const { rerender } = render(
      <PulsarElRitmo {...comun} fase="hecho" pulso={null} pulsadas={1} onOtraVez={onOtraVez} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Hecho: 1 pulsación.');
    await userEvent.click(screen.getByRole('button', { name: 'Otra vez' }));
    expect(onOtraVez).toHaveBeenCalled();

    rerender(
      <PulsarElRitmo
        {...comun}
        fase="hecho"
        pulso={null}
        pulsadas={3}
        golpes={[
          { juicio: 'a-tiempo', desvio: 12 },
          { juicio: 'pronto', desvio: -101.4 },
          { juicio: 'tarde', desvio: 130 },
          { juicio: 'falta', desvio: null },
        ]}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Hecho: 3 pulsaciones.');
    expect(screen.queryByRole('button', { name: 'Otra vez' })).toBeNull();
    const golpes = screen.getAllByRole('listitem').map((golpe) => golpe.textContent);
    expect(golpes).toEqual([
      '1: a tiempo',
      '2: pronto (−101 ms)',
      '3: tarde (+130 ms)',
      '4: no entró',
    ]);
  });
});
