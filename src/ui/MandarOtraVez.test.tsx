// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { MandarOtraVez } from './MandarOtraVez';

/**
 * El botón de mandar otra vez el enlace de confirmar. No sabe a quién llama: lo
 * que se prueba es que lo llama, que no se puede pulsar dos veces mientras
 * trabaja, y que lo que conteste se lee debajo, salga bien o mal.
 */
describe('mandar el enlace otra vez', () => {
  it('lo pide y dice lo que ha pasado, como hecho', async () => {
    const mandar = vi.fn(async () => ({ ok: true, message: 'Te hemos mandado otro enlace.' }));
    render(<MandarOtraVez mandar={mandar} />);

    await userEvent.click(screen.getByRole('button', { name: 'Mandarme el enlace otra vez' }));

    expect(mandar).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Te hemos mandado otro enlace.')).toHaveClass(
      'text-tube-bright',
    );
  });

  it('y si no sale, como error, con la frase de por qué', async () => {
    const mandar = vi.fn(async () => ({ ok: false, message: 'Demasiados intentos seguidos.' }));
    render(<MandarOtraVez mandar={mandar} />);

    await userEvent.click(screen.getByRole('button'));

    expect(await screen.findByText('Demasiados intentos seguidos.')).toHaveClass(
      'text-oxblood-bright',
    );
  });

  it('mientras trabaja, el segundo clic no pide otro', async () => {
    let soltar: (v: { ok: boolean; message: string }) => void = () => {};
    const mandar = vi.fn(
      () =>
        new Promise<{ ok: boolean; message: string }>((resolve) => {
          soltar = resolve;
        }),
    );
    render(<MandarOtraVez mandar={mandar} />);

    await userEvent.click(screen.getByRole('button'));
    await userEvent.click(screen.getByRole('button'));
    soltar({ ok: true, message: 'Mandado.' });

    expect(await screen.findByText('Mandado.')).toBeInTheDocument();
    expect(mandar).toHaveBeenCalledTimes(1);
  });
});
