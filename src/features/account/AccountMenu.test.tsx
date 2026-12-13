// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

// El menú lee la dirección para cerrarse al navegar, y el botón de salir pide
// repintar. Ninguna de las dos cosas es lo que se prueba aquí.
let donde = '/aprender';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => donde,
}));

import { ANONYMOUS, type Account } from '@core/billing';
import { AccountProvider } from '@state/account';

import { AccountMenu } from './AccountMenu';

const DENTRO: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 12,
  aiLeftMonth: 90,
};

function pintar(account: Account, accounts = true) {
  return render(
    <AccountProvider account={account} accounts={accounts}>
      <AccountMenu />
    </AccountProvider>,
  );
}

/**
 * El tema vive en este desplegable y no en la barra (adr/0147): casi nadie lo
 * toca desde que sigue al sistema, y un botón más en cada pantalla no lo pagaba.
 */
describe('El avatar sin haber entrado', () => {
  it('abre un desplegable con entrar y con el tema', async () => {
    pintar(ANONYMOUS);

    const boton = screen.getByRole('button', { name: 'Tu cuenta y el tema' });
    expect(boton).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(boton);

    const menu = screen.getByRole('navigation', { name: 'Tu cuenta' });
    expect(within(menu).getByRole('link', { name: /entrar o crear tu cuenta/i })).toHaveAttribute(
      'href',
      '/registro',
    );
    expect(within(menu).getByRole('button', { name: /tema/i })).toBeInTheDocument();
    expect(within(menu).queryByRole('button', { name: /salir/i })).not.toBeInTheDocument();
  });

  // Sin base de datos ni secreto no hay cuentas que crear: un botón que lleva a
  // un formulario que no puede funcionar es peor que no tenerlo. Lo que queda en
  // la esquina es el tema, sin desplegable: abrir uno para una sola opción es un
  // clic de más.
  it('si esta copia no tiene cuentas, la esquina es el conmutador de tema', () => {
    pintar(ANONYMOUS, false);

    expect(screen.getByRole('button', { name: /cambiar al tema/i })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('El avatar con cuenta', () => {
  it('enseña la inicial y dice de quién es', () => {
    pintar(DENTRO);

    const boton = screen.getByRole('button', { name: /javier.*plan medio/i });
    expect(boton).toHaveTextContent('J');
    expect(boton).toHaveAttribute('aria-expanded', 'false');
  });

  it('abre el desplegable con los cuatro sitios y con salir', async () => {
    pintar(DENTRO);

    await userEvent.click(screen.getByRole('button', { name: /javier/i }));

    expect(screen.getByRole('button', { name: /javier/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    const menu = screen.getByRole('navigation', { name: 'Tu cuenta' });
    expect(menu).toHaveTextContent('javier@example.com');
    // El botón dice qué abre, y no promete un menú que no se maneja como tal.
    expect(screen.getByRole('button', { name: /javier/i })).toHaveAttribute(
      'aria-controls',
      menu.id,
    );
    expect(screen.getByRole('button', { name: /javier/i })).not.toHaveAttribute('aria-haspopup');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    for (const [nombre, destino] of [
      [/tu perfil/i, '/cuenta#perfil'],
      [/tu suscripción/i, '/cuenta#suscripcion'],
      [/contraseña/i, '/cuenta#contrasena'],
      [/privacidad/i, '/cuenta#privacidad'],
    ] as const) {
      expect(screen.getByRole('link', { name: nombre })).toHaveAttribute('href', destino);
    }

    expect(screen.getByRole('button', { name: /salir de la cuenta/i })).toBeInTheDocument();
    expect(within(menu).getByRole('button', { name: 'Pasar al tema claro' })).toBeInTheDocument();
  });

  // Escape cierra y el foco vuelve al botón: si se queda dentro de lo que acaba
  // de desaparecer, quien navega con teclado se queda sin sitio.
  it('se cierra con Escape y devuelve el foco', async () => {
    pintar(DENTRO);
    const boton = screen.getByRole('button', { name: /javier/i });

    await userEvent.click(boton);
    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('navigation', { name: 'Tu cuenta' })).not.toBeInTheDocument();
    expect(boton).toHaveFocus();
  });

  it('se cierra al pulsar fuera', async () => {
    render(
      <AccountProvider account={DENTRO} accounts>
        <AccountMenu />
        <button type="button">Otra cosa</button>
      </AccountProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: /javier/i }));
    await userEvent.click(screen.getByRole('button', { name: /otra cosa/i }));

    expect(screen.queryByRole('navigation', { name: 'Tu cuenta' })).not.toBeInTheDocument();
  });
});

describe('al cambiar de pantalla', () => {
  /**
   * Navegar desde el propio menú no vuelve a montar la cabecera, así que sin
   * esto el desplegable se quedaba abierto encima de la pantalla nueva.
   */
  it('el desplegable se cierra solo', async () => {
    donde = '/aprender';
    const { rerender } = pintar(DENTRO);
    await userEvent.click(screen.getByRole('button', { name: /javier/i }));
    expect(screen.getByRole('navigation', { name: 'Tu cuenta' })).toBeInTheDocument();

    donde = '/componer';
    rerender(
      <AccountProvider account={DENTRO} accounts>
        <AccountMenu />
      </AccountProvider>,
    );

    expect(screen.queryByRole('navigation', { name: 'Tu cuenta' })).not.toBeInTheDocument();
    donde = '/aprender';
  });
});

describe('mientras el desplegable está abierto', () => {
  // Pulsar dentro no lo cierra: dentro están los enlaces a los que se va.
  it('pulsar dentro no lo cierra', async () => {
    pintar(DENTRO);
    await userEvent.click(screen.getByRole('button', { name: /javier/i }));

    await userEvent.click(screen.getByRole('navigation', { name: 'Tu cuenta' }));

    expect(screen.getByRole('navigation', { name: 'Tu cuenta' })).toBeInTheDocument();
  });

  // Y cualquier otra tecla tampoco: solo Escape cierra.
  it('otra tecla no lo cierra', async () => {
    pintar(DENTRO);
    await userEvent.click(screen.getByRole('button', { name: /javier/i }));

    await userEvent.keyboard('a');

    expect(screen.getByRole('navigation', { name: 'Tu cuenta' })).toBeInTheDocument();
  });
});
