// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import type * as Cuenta from '@state/account';
import { AccountProvider } from '@state/account';

import { RegisterScreen } from './RegisterScreen';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => '/registro',
}));

const registerAccount = vi.fn();

vi.mock('@state/account', async (original) => ({
  ...(await original<typeof Cuenta>()),
  registerAccount: (...a: unknown[]) => registerAccount(...a),
}));

/**
 * Crear la cuenta.
 *
 * Dos cosas que se prueban aquí y que no se ven mirando el componente suelto:
 * que **a quien ya ha entrado no se le pinta el formulario** —un registro
 * delante de una sesión abierta es una invitación a crear una segunda cuenta sin
 * querer y perder el avance de la primera— y que **no se promete lo que no hay**:
 * ni la cuenta donde no hay cuentas, ni el avance guardado a quien no tiene plan.
 */

const DENTRO: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'gratis',
  aiModel: 'claude-opus-5',
  aiLeftToday: 3,
  aiLeftMonth: 20,
};

function pintar(account: Account = ANONYMOUS, accounts = true) {
  return render(
    <AccountProvider account={account} accounts={accounts}>
      <RegisterScreen />
    </AccountProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  registerAccount.mockReset();
});

describe('Crear la cuenta', () => {
  it('enseña el formulario a quien no ha entrado', () => {
    pintar();

    expect(screen.getByRole('heading', { name: /Crear tu cuenta/ })).toBeInTheDocument();
    expect(screen.getByLabelText(/Crear la cuenta/)).toBeInTheDocument();
  });

  it('lleva la cabecera compacta y, al lado, lo que da la cuenta', () => {
    pintar();

    expect(screen.getByRole('heading', { level: 1, name: 'Crear tu cuenta' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Qué te da la cuenta' })).toBeInTheDocument();
  });

  // Guardar el avance en la cuenta va con un plan: la línea de arriba no puede
  // prometérselo a una cuenta gratis.
  it('no promete que el avance viaje solo por tener cuenta', () => {
    pintar();

    expect(document.body).not.toHaveTextContent(/te lo llevas al móvil/);
    expect(document.body).not.toHaveTextContent(/te sigue a donde estudies/);
  });

  it('sin cuentas configuradas, una frase y el botón: sin lado ni línea que prometa', () => {
    // Sin base de datos ni secreto nadie entra, y prometer lo de la cuenta sería
    // mentira; lo que funciona sin ella lo dice el aviso.
    pintar(ANONYMOUS, false);

    expect(screen.queryByRole('region', { name: 'Qué te da la cuenta' })).not.toBeInTheDocument();
    expect(screen.queryByText(/preguntar al profesor y tener un plan/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Seguir aprendiendo' })).toHaveAttribute(
      'href',
      '/aprender',
    );
  });

  it('sin cuentas el aviso va suelto, como en la cuenta, y no en la tarjeta de bienvenida', () => {
    // La tarjeta encendida con el muñeco dice «aquí se rellena algo», y sin
    // cuentas no hay nada que rellenar.
    pintar(ANONYMOUS, false);

    expect(screen.queryByRole('region', { name: 'Crear la cuenta' })).not.toBeInTheDocument();
    expect(screen.getByText(/no hay cuentas configuradas/i)).toBeInTheDocument();
  });

  it('a quien ya está dentro no le pinta el formulario', () => {
    pintar(DENTRO);

    expect(screen.getByRole('heading', { name: /Ya tienes cuenta/ })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Crear la cuenta/)).not.toBeInTheDocument();
  });

  it('y le ofrece las dos salidas que tienen sentido', () => {
    pintar(DENTRO);

    expect(screen.getByRole('link', { name: /Tu cuenta/ })).toHaveAttribute('href', '/cuenta');
    expect(screen.getByRole('link', { name: /Ir al camino/ })).toHaveAttribute('href', '/aprender');
  });

  /**
   * Recién creada, **lo que falta para la IA va arriba**: el enlace que llega al
   * buzón, o la verdad de que aquí no se puede confirmar. Es lo que antes no se
   * decía en ninguna parte hasta pedirle algo al profesor.
   */
  it.each([
    ['por-confirmar', /llega a tu buzón.*menos la IA/],
    ['sin-envio', /no manda correo.*la IA no se abre/],
  ] as const)('recién creada, con el correo %s, lo dice', async (correo, frase) => {
    registerAccount.mockResolvedValue({ ok: true });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ account: { ...DENTRO, correo } }) })),
    );

    pintar();
    const usuario = userEvent.setup();
    await usuario.type(screen.getByLabelText(/Correo/), 'javier@example.com');
    await usuario.type(screen.getByLabelText(/Contraseña/), 'ContrasenaLarga123');
    await usuario.click(screen.getByRole('button', { name: 'Sí, 14 o más' }));
    await usuario.click(screen.getByRole('button', { name: 'Crear la cuenta' }));

    expect(await screen.findByText(frase)).toBeInTheDocument();
  });

  /**
   * Acabar de crearla y llegar con la sesión puesta caen en la misma rama sin
   * formulario, y durante un tiempo dijeron lo mismo: «no hay nada que crear
   * aquí» justo después de pulsar «Crear la cuenta». Esto separa los dos.
   */
  it('recién creada, lo cuenta como un acierto y manda al camino', async () => {
    registerAccount.mockResolvedValue({ ok: true });
    // `refresh` relee la cuenta del servidor: es lo que enciende `signedIn` sin
    // recargar, y sin ello la pantalla se quedaría en el formulario.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ account: DENTRO }) })),
    );

    pintar();
    const usuario = userEvent.setup();
    await usuario.type(screen.getByLabelText(/Correo/), 'javier@example.com');
    await usuario.type(screen.getByLabelText(/Contraseña/), 'ContrasenaLarga123');
    await usuario.click(screen.getByRole('button', { name: 'Sí, 14 o más' }));
    await usuario.click(screen.getByRole('button', { name: 'Crear la cuenta' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /Tu cuenta está lista/ })).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: /Empezar a aprender/ })).toHaveAttribute(
      'href',
      '/aprender',
    );
  });

  /**
   * **Entrar por la otra pestaña no es crear una cuenta.**
   *
   * El interruptor del formulario cambia de puerta sin avisar a la pantalla, así
   * que quien pulsaba «Ya tengo cuenta» y entraba con una de hace meses recibía
   * «Tu cuenta está lista» y un botón de empezar: la enhorabuena de otro, y el
   * camino en vez de su cuenta, que es a lo que venía.
   */
  it('entrando con una cuenta de siempre no se felicita por crearla', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ account: DENTRO }) })),
    );

    pintar();
    const usuario = userEvent.setup();
    await usuario.click(screen.getByRole('button', { name: 'Ya tengo cuenta' }));
    await usuario.type(screen.getByLabelText(/Correo/), 'javier@example.com');
    await usuario.type(screen.getByLabelText(/Contraseña/), 'ContrasenaLarga123');
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /Ya tienes cuenta/ })).toBeInTheDocument(),
    );
    expect(screen.queryByText(/Tu cuenta está lista/)).not.toBeInTheDocument();
    // Y manda a su cuenta, no al camino: viene a mirar lo suyo.
    expect(screen.getByRole('link', { name: /^Tu cuenta$/ })).toHaveAttribute('href', '/cuenta');
  });

  /**
   * Un correo mal escrito se dice **en español y donde se dice todo lo demás**.
   *
   * Lo comprobaba el navegador con `type="email"`, y esa burbuja la escribe él
   * en su idioma: encima de un formulario en español salía «Please include an
   * '@' in the email address». No se puede traducir; lo que se puede es no
   * dejarla salir. Y de paso no se llama al servidor para nada.
   */
  it('un correo mal escrito se dice en espanol, y no se llama al servidor', async () => {
    pintar();
    const usuario = userEvent.setup();

    await usuario.type(screen.getByLabelText(/Correo/), 'noesuncorreo');
    await usuario.type(screen.getByLabelText(/Contraseña/), 'ContrasenaLarga123');
    await usuario.click(screen.getByRole('button', { name: 'Crear la cuenta' }));

    expect(screen.getByText(/no tiene buena pinta/)).toBeInTheDocument();
    expect(registerAccount).not.toHaveBeenCalled();
  });
});
