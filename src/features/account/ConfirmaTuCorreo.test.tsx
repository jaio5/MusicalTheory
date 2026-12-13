// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ANONYMOUS, type Account, type EstadoDelCorreo } from '@core/billing';
import { AccountProvider } from '@state/account';

import { ConfirmaTuCorreo } from './ConfirmaTuCorreo';

/**
 * Lo que falta para la IA, dicho donde se aterriza con la cuenta recién hecha.
 * Tres estados y tres cosas distintas: pedir el enlace, decir que aquí no se
 * puede, o callarse.
 */
function pintar(correo?: EstadoDelCorreo) {
  const account: Account = {
    ...ANONYMOUS,
    email: 'a@b.c',
    ...(correo === undefined ? {} : { correo }),
  };
  return render(
    <AccountProvider account={account} accounts>
      <ConfirmaTuCorreo />
    </AccountProvider>,
  );
}

describe('confirma tu correo', () => {
  it('por confirmar, dice por dónde llega el enlace, que la IA lo pide, y deja pedir otro', () => {
    pintar('por-confirmar');

    expect(screen.getByText(/sin confirmar.*llega a tu buzón.*menos la IA/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mandarme el enlace otra vez' })).toBeInTheDocument();
  });

  it('sin envío, la verdad: aquí no se puede, y sin botón que no mande nada', () => {
    pintar('sin-envio');

    expect(screen.getByText(/no manda correo.*la IA no se abre/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('confirmado, o sin saberlo, no dice nada', () => {
    const { container, unmount } = pintar('confirmado');
    expect(container).toBeEmptyDOMElement();
    unmount();

    expect(pintar().container).toBeEmptyDOMElement();
  });
});
