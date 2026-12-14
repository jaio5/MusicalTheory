// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Account } from '@core/billing';
import { AccountProvider } from '@state/account';

import { PasswordForm } from './PasswordForm';

/**
 * `signInWithPassword` habla con Auth.js, que aquí no existe. Lo que importa de
 * esta pantalla es **que se vuelva a entrar**, no cómo.
 */
const entrar = vi.hoisted(() => vi.fn());
vi.mock('next-auth/react', () => ({ signIn: entrar, signOut: vi.fn() }));

const DENTRO: Account = {
  email: 'javier@example.com',
  name: null,
  plan: 'gratis',
  aiModel: 'claude-opus-5',
  aiLeftToday: 3,
  aiLeftMonth: 3,
};

function pintar() {
  return render(
    <AccountProvider account={DENTRO} accounts>
      <PasswordForm />
    </AccountProvider>,
  );
}

// Tipado como el `fetch` de verdad para poder leer después con qué se llamó sin
// castings: lo que se comprueba de esta pantalla es justo eso.
function responder(payload: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () =>
    Promise.resolve(
      new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

async function escribir(actual: string, nueva: string, repetida: string) {
  await userEvent.type(screen.getByLabelText(/la de ahora/i), actual);
  // «Otra vez la nueva» también contiene «la nueva»: se busca por el mínimo, que
  // solo lo dice el campo de la contraseña nueva.
  await userEvent.type(screen.getByLabelText(/mínimo/i), nueva);
  await userEvent.type(screen.getByLabelText(/otra vez/i), repetida);
}

describe('Cambiar la contraseña', () => {
  // En la cuenta el botón con color es guardar el perfil; este es discreto (adr/0204).
  it('su botón no lleva el color de la acción', () => {
    pintar();

    expect(screen.getByRole('button', { name: /cambiar la contraseña/i })).not.toHaveClass(
      'bg-brass',
    );
  });

  it('manda la de ahora junto a la nueva', async () => {
    const fetchMock = responder({ account: { ...DENTRO } });
    vi.stubGlobal('fetch', fetchMock);
    pintar();

    await escribir('la-de-siempre', 'una-nueva-larga', 'una-nueva-larga');
    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/cuenta');
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(String(init?.body))).toEqual({
      passwordActual: 'la-de-siempre',
      passwordNueva: 'una-nueva-larga',
    });
    expect(await screen.findByText(/cambiada/i)).toBeInTheDocument();

    // Y después se vuelve a pedir la cuenta: el cambio lo confirma lo que hay
    // guardado, no lo que se acaba de escribir en el formulario.
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/cuenta');
  });

  /**
   * El servidor no puede saber que las dos nuevas no son la misma —solo recibe
   * una—, así que si esto no se comprueba aquí no lo comprueba nadie.
   */
  it('no deja enviar si las dos nuevas no coinciden, y dice por qué en el campo', async () => {
    const fetchMock = responder({});
    vi.stubGlobal('fetch', fetchMock);
    pintar();

    await escribir('la-de-siempre', 'una-nueva-larga', 'otra-distinta');

    // Se dice en cuanto se escribe la segunda, y en el campo que falla.
    const repetida = screen.getByLabelText(/otra vez/i);
    expect(repetida).toHaveAttribute('aria-invalid', 'true');
    expect(repetida).toHaveAccessibleDescription(/las dos nuevas no son la misma/i);

    // Y el botón se pulsa: apagado no decía por qué.
    const boton = screen.getByRole('button', { name: /cambiar la contraseña/i });
    expect(boton).toBeEnabled();
    await userEvent.click(boton);

    expect(repetida).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // Ocho es el mínimo del dominio, y el formulario no puede dejar enviar lo que
  // el servidor va a rechazar: el viaje de ida y vuelta para eso sobra.
  it('no deja enviar una contraseña más corta que el mínimo, y lleva a ella', async () => {
    const fetchMock = responder({});
    vi.stubGlobal('fetch', fetchMock);
    pintar();

    await escribir('la-de-siempre', 'corta', 'corta');
    // Antes de intentarlo no se regaña a nadie.
    expect(screen.getByLabelText(/mínimo/i)).not.toHaveAttribute('aria-invalid');

    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));

    const nueva = screen.getByLabelText(/mínimo/i);
    expect(nueva).toHaveFocus();
    expect(nueva).toHaveAccessibleDescription(/al menos 8 caracteres/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // Sin nada escrito, lo primero que falta es lo primero que se lee.
  it('sin nada escrito, lleva a la de ahora y marca las tres', async () => {
    const fetchMock = responder({});
    vi.stubGlobal('fetch', fetchMock);
    pintar();

    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));

    expect(screen.getByLabelText(/la de ahora/i)).toHaveFocus();
    expect(screen.getByLabelText(/la de ahora/i)).toHaveAccessibleDescription('Falta la de ahora.');
    expect(screen.getByLabelText(/mínimo/i)).toHaveAttribute('aria-invalid', 'true');
    // Vacías las dos, coinciden: lo que falla de la tercera es la de arriba.
    expect(screen.getByLabelText(/otra vez/i)).not.toHaveAttribute('aria-invalid');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('enseña el motivo que da el servidor', async () => {
    vi.stubGlobal(
      'fetch',
      responder(
        { error: { code: 'no-coincide', message: 'La contraseña de ahora no es esa.' } },
        403,
      ),
    );
    pintar();

    await escribir('me-la-invento', 'una-nueva-larga', 'una-nueva-larga');
    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));

    expect(await screen.findByText(/la contraseña de ahora no es esa/i)).toBeInTheDocument();
  });
});

describe('al cambiarla, la sesión de aquí no se cae', () => {
  /**
   * Cambiar la contraseña sube la versión de sesión de la cuenta, y eso invalida
   * todas las cookies firmadas antes: también la de esta pestaña. Sin volver a
   * entrar, la pantalla decía «Cambiada» y un segundo después la aplicación
   * entera decía «entra con tu cuenta».
   *
   * Se descubrió la primera vez que esto se ejecutó contra Postgres de verdad.
   * Ningún test podía verlo antes —sin cookie no hay versión que dejar de
   * cuadrar— y por eso lo que se comprueba aquí es lo único comprobable desde
   * fuera: que se vuelve a entrar con la nueva.
   */
  it('vuelve a entrar con la contraseña nueva', async () => {
    entrar.mockResolvedValue({ error: null });
    vi.stubGlobal('fetch', responder({ account: { ...DENTRO } }));
    pintar();

    await escribir('la-de-siempre', 'una-nueva-larga', 'una-nueva-larga');
    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));

    expect(entrar).toHaveBeenCalledWith('credentials', {
      email: DENTRO.email,
      password: 'una-nueva-larga',
      redirect: false,
    });
  });

  it('avisa de que las demás sesiones se han cerrado', async () => {
    entrar.mockResolvedValue({ error: null });
    vi.stubGlobal('fetch', responder({ account: { ...DENTRO } }));
    pintar();

    await escribir('la-de-siempre', 'una-nueva-larga', 'una-nueva-larga');
    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));

    expect(await screen.findByText(/otros aparatos se han cerrado/i)).toBeInTheDocument();
  });

  // Mientras cambia, el botón no se apaga: apagado soltaba el foco al `<body>`.
  it('mientras cambia, el boton se queda con el foco y no manda dos veces', async () => {
    const fetchMock = vi.fn<typeof fetch>(() => new Promise(() => {}));
    vi.stubGlobal('fetch', fetchMock);
    pintar();

    await escribir('la-de-siempre', 'una-nueva-larga', 'una-nueva-larga');
    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));
    const boton = await screen.findByRole('button', { name: /Un momento/ });
    await userEvent.click(boton);

    expect(boton).toHaveFocus();
    expect(boton).not.toBeDisabled();
    expect(boton).toHaveAttribute('aria-disabled', 'true');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('si no se puede volver a entrar, lo dice en vez de fingir que todo va bien', async () => {
    entrar.mockResolvedValue({ error: 'CredentialsSignin' });
    vi.stubGlobal('fetch', responder({ account: { ...DENTRO } }));
    pintar();

    await escribir('la-de-siempre', 'una-nueva-larga', 'una-nueva-larga');
    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));

    expect(await screen.findByText(/hay que volver a entrar con ella/i)).toBeInTheDocument();
  });
});

describe('una cuenta sin correo', () => {
  /**
   * No debería haberla —a la contraseña se llega estando dentro—, pero el tipo
   * lo permite: entonces se manda vacío en vez de «null», que el servidor
   * rechaza con una frase que no dice nada.
   */
  it('vuelve a entrar con el correo vacio en vez de con null', async () => {
    vi.stubGlobal('fetch', responder({ account: { ...DENTRO, email: null } }));
    render(
      <AccountProvider account={{ ...DENTRO, email: null }} accounts>
        <PasswordForm />
      </AccountProvider>,
    );

    await escribir('la-de-siempre', 'una-nueva-larga', 'una-nueva-larga');
    await userEvent.click(screen.getByRole('button', { name: /cambiar la contraseña/i }));

    expect(await screen.findByText(/cambiada/i)).toBeInTheDocument();
    expect(entrar).toHaveBeenCalledWith(
      'credentials',
      expect.objectContaining({ email: '', password: 'una-nueva-larga' }),
    );
  });
});
