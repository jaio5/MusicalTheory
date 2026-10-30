// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAtajosNumericos } from './use-atajos';

function Prueba({
  cuantas,
  activos,
  alPulsar,
}: {
  cuantas: number;
  activos: boolean;
  alPulsar: (i: number) => void;
}) {
  useAtajosNumericos(cuantas, activos, alPulsar);
  return <textarea aria-label="campo" />;
}

describe('los atajos numéricos', () => {
  it('del 1 al número de opciones, y nada con modificadores', () => {
    const pulsar = vi.fn();
    render(<Prueba cuantas={12} activos alPulsar={pulsar} />);
    fireEvent.keyDown(window, { key: '9' });
    expect(pulsar).toHaveBeenLastCalledWith(8);
    for (const tecla of [{ altKey: true }, { metaKey: true }, { ctrlKey: true }]) {
      fireEvent.keyDown(window, { key: '1', ...tecla });
    }
    expect(pulsar).toHaveBeenCalledOnce();
  });

  it('no roba lo que se escribe en un campo', () => {
    const pulsar = vi.fn();
    const { getByLabelText } = render(<Prueba cuantas={4} activos alPulsar={pulsar} />);
    fireEvent.keyDown(getByLabelText('campo'), { key: '1' });
    expect(pulsar).not.toHaveBeenCalled();
  });

  it('deja de escuchar al apagarse o desmontarse', () => {
    const pulsar = vi.fn();
    const { rerender, unmount } = render(<Prueba cuantas={4} activos alPulsar={pulsar} />);
    rerender(<Prueba cuantas={4} activos={false} alPulsar={pulsar} />);
    fireEvent.keyDown(window, { key: '1' });
    rerender(<Prueba cuantas={4} activos alPulsar={pulsar} />);
    unmount();
    fireEvent.keyDown(window, { key: '1' });
    expect(pulsar).not.toHaveBeenCalled();
  });
});
