// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import { AccountProvider } from '@state/account';

import { ConfirmarCorreoForm } from './ConfirmarCorreoForm';

/**
 * Confirmar el correo desde el enlace del buzón.
 *
 * Con un botón y no al abrir la página: lo que abre la página puede ser un
 * previsualizador, y gastar un vale no es leer una página. Lo demás es lo de la
 * contraseña olvidada: el vale fuera de la barra, el foco a la frase al terminar.
 */

const VALE = 'v'.repeat(43);
const fetchFalso = vi.fn();

beforeEach(() => {
  fetchFalso.mockReset();
  fetchFalso.mockResolvedValue(new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchFalso);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function pintar(confirmar: (vale: string) => Promise<never>, account: Account = ANONYMOUS) {
  return render(
    <AccountProvider account={account} accounts>
      <ConfirmarCorreoForm vale={VALE} confirmar={confirmar} />
    </AccountProvider>,
  );
}

describe('confirmar el correo', () => {
  it('no gasta nada al abrir: hace falta pulsar', () => {
    const confirmar = vi.fn();
    pintar(confirmar);

    expect(confirmar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Confirmar mi correo' })).toBeInTheDocument();
  });

  it('quita el vale de la dirección', () => {
    window.history.replaceState(null, '', `/verificar?vale=${VALE}`);

    pintar(vi.fn());

    expect(window.location.search).toBe('');
    expect(window.location.pathname).toBe('/verificar');
  });

  it('al pulsar manda el vale, dice que está hecho y vuelve a pedir la cuenta', async () => {
    const confirmar = vi.fn(async () => ({ ok: true }) as never);
    pintar(confirmar);

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar mi correo' }));

    expect(confirmar).toHaveBeenCalledWith(VALE);
    expect(await screen.findByRole('status')).toHaveTextContent('Correo confirmado');
    // Sin haber entrado aquí, la salida es entrar.
    expect(screen.getByRole('link', { name: 'Entrar con tu cuenta' })).toHaveAttribute(
      'href',
      '/cuenta',
    );
    expect(fetchFalso).toHaveBeenCalledWith('/api/cuenta', { cache: 'no-store' });
    // Y el foco a la frase: el botón que se pulsó ya no está.
    expect(screen.getByRole('status').parentElement).toHaveFocus();
  });

  it('con la sesión abierta aquí, la salida es preguntarle al profesor', async () => {
    fetchFalso.mockResolvedValue(
      Response.json({ account: { email: 'a@b.c', correo: 'confirmado' } }),
    );
    pintar(
      vi.fn(async () => ({ ok: true }) as never),
      {
        ...ANONYMOUS,
        email: 'a@b.c',
        correo: 'por-confirmar',
      },
    );

    await userEvent.click(screen.getByRole('button'));

    expect(await screen.findByRole('link', { name: 'Preguntarle al profesor' })).toHaveAttribute(
      'href',
      '/profesor',
    );
  });

  it('un vale que ya no sirve lo dice, y se puede volver a probar', async () => {
    pintar(vi.fn(async () => ({ ok: false, message: 'Ese enlace ya no sirve.' }) as never));

    await userEvent.click(screen.getByRole('button'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese enlace ya no sirve.');
    expect(screen.getByRole('button', { name: 'Confirmar mi correo' })).toBeInTheDocument();
  });
});
