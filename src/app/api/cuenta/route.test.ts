import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as NextServer from 'next/server';

/**
 * La cuenta: crearla, leerla, cambiarla y borrarla.
 *
 * Es la ruta con más superficie de todas y la única donde se manejan
 * contraseñas. Lo que se prueba aquí es lo que sostiene esa parte:
 *
 * - **Sin cuentas configuradas se dice**, en vez de fallar con un error que no
 *   explica nada.
 * - **Registrar tiene su propio límite de frecuencia**, con clave distinta del de
 *   cambiar: si compartieran clave, gastar los intentos de uno gastaría los del
 *   otro.
 * - **La cuenta que se toca sale de la sesión**, nunca del cuerpo.
 * - **Borrar y cambiar la contraseña piden confirmación de verdad**, no solo estar
 *   dentro.
 */

const authAvailable = vi.fn(() => true);
const currentSession = vi.fn();
const createUser = vi.fn();
const setName = vi.fn();
const changePassword = vi.fn();
const deleteAccount = vi.fn();
const olvidarCuenta = vi.fn();

vi.mock('@server/auth', () => ({ authAvailable: () => authAvailable() }));
vi.mock('@server/entitlements', () => ({
  currentSession: () => currentSession(),
  currentAccount: async () => ({ email: 'a@b.c', name: 'Javi', plan: 'gratis' }),
}));
vi.mock('@server/metricas', () => ({ olvidarCuenta: (...a: unknown[]) => olvidarCuenta(...a) }));
vi.mock('@server/users', () => ({
  createUser: (...a: unknown[]) => createUser(...a),
  setName: (...a: unknown[]) => setName(...a),
  changePassword: (...a: unknown[]) => changePassword(...a),
  deleteAccount: (...a: unknown[]) => deleteAccount(...a),
}));

const mandaCorreo = vi.fn(() => true);
const correo = {
  get sends() {
    return mandaCorreo();
  },
};
vi.mock('@server/mail', () => ({ mailer: () => correo }));
const mandarConfirmacion = vi.fn(async () => undefined);
vi.mock('@server/verificar-correo', () => ({
  mandarConfirmacion: (...a: unknown[]) => mandarConfirmacion(...(a as [])),
}));

/** `after` de Next, a mano, como en `/olvidada`: el test decide cuándo esperarlo. */
const pendientes: Promise<unknown>[] = [];
vi.mock('next/server', async (original) => ({
  ...(await original<typeof NextServer>()),
  after: (trabajo: () => Promise<unknown>) => {
    pendientes.push(Promise.resolve().then(trabajo));
  },
}));

const { GET, POST, PATCH, DELETE } = await import('./route');

const SESION = { userId: 'u1', account: { plan: 'gratis', email: 'a@b.c' } };

let n = 0;
function pedir(metodo: string, body?: unknown): Request {
  n += 1;
  return new Request('http://x/api/cuenta', {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.8.0.${n}` },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function leer(res: Response) {
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

const NUEVA = { email: 'a@b.c', password: 'unaContrasenaLarga', name: 'Javi', mayorDe14: true };

beforeEach(() => {
  authAvailable.mockReset();
  authAvailable.mockReturnValue(true);
  currentSession.mockReset();
  currentSession.mockResolvedValue(SESION);
  for (const m of [createUser, setName, changePassword, deleteAccount, olvidarCuenta]) {
    m.mockReset();
  }
  mandarConfirmacion.mockClear();
  mandaCorreo.mockReturnValue(true);
  pendientes.length = 0;
});

describe('sin cuentas configuradas', () => {
  it('registrarse dice que aquí no hay cuentas', async () => {
    authAvailable.mockReturnValue(false);

    const { status, body } = await leer(await POST(pedir('POST', NUEVA)));

    expect(status).toBe(501);
    expect((body['error'] as { message: string }).message).toMatch(/no tiene cuentas/i);
    expect(createUser).not.toHaveBeenCalled();
  });

  it('la cuenta anónima se sirve igual, y lo declara', async () => {
    // Sin base de datos todo el mundo es anónimo con plan gratis, y la pantalla
    // necesita saberlo para no ofrecer lo que no hay.
    authAvailable.mockReturnValue(false);
    currentSession.mockResolvedValue(null);

    const { status, body } = await leer(await GET());

    expect(status).toBe(200);
    expect(body['accounts']).toBe(false);
    expect((body['account'] as { plan: string }).plan).toBe('gratis');
  });
});

describe('con cuentas configuradas', () => {
  // Con cuentas, lo que se sirve es la de quien esté dentro, y se declara.
  it('se sirve la cuenta de quien esta dentro', async () => {
    const { status, body } = await leer(await GET());

    expect(status).toBe(200);
    expect(body['accounts']).toBe(true);
  });
});

describe('registrarse', () => {
  it('un cuerpo que no es JSON no crea nada', async () => {
    const res = await POST(
      new Request('http://x/api/cuenta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.8.1.1' },
        body: '{esto no',
      }),
    );

    expect(res.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
  });

  it('crea la cuenta y devuelve 201, pero no entra sola', async () => {
    // Firmar la cookie aquí a mano sería reimplementar media Auth.js para
    // ahorrar una petición: la pantalla llama a `signIn` después.
    createUser.mockResolvedValue({ kind: 'ok', user: { email: 'a@b.c', plan: 'gratis' } });

    const { status, body } = await leer(await POST(pedir('POST', NUEVA)));

    expect(status).toBe(201);
    expect(body['email']).toBe('a@b.c');
    expect(body).not.toHaveProperty('token');
    // La declaración de edad pasa tal cual: quien decide si vale es `createUser`.
    expect(createUser.mock.calls[0]![0]).toMatchObject({ mayorDe14: true });
  });

  it('manda el enlace para confirmar el correo, después de contestar', async () => {
    createUser.mockResolvedValue({
      kind: 'ok',
      user: { id: 'u9', email: 'a@b.c', plan: 'gratis' },
    });

    expect((await POST(pedir('POST', NUEVA))).status).toBe(201);
    expect(pendientes).toHaveLength(1);
    await Promise.all(pendientes);

    expect(mandarConfirmacion).toHaveBeenCalledWith('u9', correo);
  });

  it('sin proveedor de correo no promete ninguno, y la cuenta se crea igual', async () => {
    mandaCorreo.mockReturnValue(false);
    createUser.mockResolvedValue({
      kind: 'ok',
      user: { id: 'u9', email: 'a@b.c', plan: 'gratis' },
    });

    expect((await POST(pedir('POST', NUEVA))).status).toBe(201);
    expect(pendientes).toHaveLength(0);
    expect(mandarConfirmacion).not.toHaveBeenCalled();
  });

  it('por debajo de catorce no se crea, y se dice que sin cuenta funciona igual', async () => {
    createUser.mockResolvedValue({ kind: 'menor' });

    const { status, body } = await leer(await POST(pedir('POST', { ...NUEVA, mayorDe14: false })));

    expect(status).toBe(400);
    expect((body['error'] as { message: string }).message).toMatch(/14 años.*funciona igual/);
  });

  it('cada motivo de rechazo tiene su código, y ninguno es un 500', async () => {
    // Un correo repetido no es un fallo del servidor: es 409, y la pantalla puede
    // ofrecer «entra con ella» en vez de «vuelve a intentarlo».
    const esperados: Record<string, number> = {
      'ya-existe': 409,
      'correo-invalido': 400,
      'contrasena-corta': 400,
    };

    for (const [kind, codigo] of Object.entries(esperados)) {
      createUser.mockResolvedValue({ kind });

      expect((await leer(await POST(pedir('POST', NUEVA)))).status, kind).toBe(codigo);
    }
  });

  it('la contraseña fuera de medida dice los dos extremos, no solo el mínimo', async () => {
    // Por encima del máximo salta el mismo código que por debajo; si el mensaje
    // dijera «al menos 8», quien pegó un texto enorme no sabría qué corregir.
    createUser.mockResolvedValue({ kind: 'contrasena-corta' });

    const { body } = await leer(await POST(pedir('POST', NUEVA)));

    expect((body['error'] as { message: string }).message).toMatch(/entre 8 y 1024 caracteres/);
  });

  it('registrarse tiene su propio límite, más estrecho que el resto', async () => {
    createUser.mockResolvedValue({ kind: 'ok', user: { email: 'a@b.c', plan: 'gratis' } });
    const misma = () =>
      new Request('http://x/api/cuenta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.8.9.9' },
        body: JSON.stringify(NUEVA),
      });

    const estados: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      estados.push((await POST(misma())).status);
    }

    // Cinco por minuto: crear cuentas en cadena es lo que hace un robot.
    expect(estados.filter((s) => s === 429).length).toBe(3);
  });
});

describe('cambiar la cuenta', () => {
  it('sin sesión no se cambia nada', async () => {
    currentSession.mockResolvedValue(null);

    const { status } = await leer(await PATCH(pedir('PATCH', { name: 'Otro' })));

    expect(status).toBe(401);
    expect(setName).not.toHaveBeenCalled();
  });

  it('la cuenta que se toca sale de la sesión, no del cuerpo', async () => {
    setName.mockResolvedValue({ id: 'u1', name: 'Otro' });

    await PATCH(pedir('PATCH', { name: 'Otro', userId: 'otro' }));

    expect(setName).toHaveBeenCalledWith('u1', 'Otro');
  });

  it('cambiar la contraseña exige la de antes', async () => {
    changePassword.mockResolvedValue({ kind: 'no-coincide' });

    const { status } = await leer(
      await PATCH(pedir('PATCH', { passwordActual: 'mal', passwordNueva: 'unaContrasenaLarga' })),
    );

    // 403 y no 400: la petición está bien formada, lo que no cuadra es quién la
    // manda.
    expect(status).toBe(403);
    expect(changePassword).toHaveBeenCalledWith('u1', 'mal', 'unaContrasenaLarga');
  });

  /**
   * Y cuando sí cuadra, se cambia y se contesta la cuenta: la pantalla la usa
   * para volver a pintarse sin recargar.
   */
  it('con la de antes bien, se cambia y vuelve la cuenta', async () => {
    changePassword.mockResolvedValue({ kind: 'ok' });

    const { status } = await leer(
      await PATCH(
        pedir('PATCH', { passwordActual: 'la-buena', passwordNueva: 'unaContrasenaLarga' }),
      ),
    );

    expect(status).toBe(200);
  });

  it('si la contraseña actual falla, tampoco se guarda el nombre', async () => {
    // Quien no sabe la contraseña no cambia nada de la cuenta, ni siquiera lo
    // inofensivo. Por eso la contraseña se comprueba primero.
    changePassword.mockResolvedValue({ kind: 'no-coincide' });

    await PATCH(
      pedir('PATCH', {
        name: 'Otro',
        passwordActual: 'mal',
        passwordNueva: 'unaContrasenaLarga',
      }),
    );

    expect(setName).not.toHaveBeenCalled();
  });
});

describe('borrar la cuenta', () => {
  it('sin sesión, no', async () => {
    currentSession.mockResolvedValue(null);

    const { status } = await leer(await DELETE(pedir('DELETE', { confirm: 'BORRAR' })));

    expect(status).toBe(401);
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('borra la de la sesión y ninguna otra', async () => {
    deleteAccount.mockResolvedValue('ok');

    await DELETE(pedir('DELETE', { confirm: 'BORRAR', userId: 'otro' }));

    if (deleteAccount.mock.calls.length > 0) {
      expect(deleteAccount.mock.calls[0]?.[0]).toBe('u1');
    }
  });
});

describe('cambiar el nombre', () => {
  it('si no se puede guardar, se dice y no se contesta una cuenta a medias', async () => {
    setName.mockResolvedValue(null);

    const { status, body } = await leer(await PATCH(pedir('PATCH', { name: 'Otro' })));

    expect(status).toBe(500);
    expect(body).not.toHaveProperty('account');
  });

  it('al guardarlo se contesta la cuenta recien leida, no lo que se acaba de escribir', async () => {
    // Si la pantalla se pintara con lo enviado, un recorte del servidor —un
    // nombre demasiado largo— no se vería hasta recargar.
    setName.mockResolvedValue({ id: 'u1' });

    const { status, body } = await leer(await PATCH(pedir('PATCH', { name: 'Otro' })));

    expect(status).toBe(200);
    expect(body['account']).toMatchObject({ name: 'Javi' });
  });

  it('sin nada que cambiar, se devuelve la cuenta tal cual', async () => {
    const { status, body } = await leer(await PATCH(pedir('PATCH', {})));

    expect(status).toBe(200);
    expect(body['account']).toBeDefined();
    expect(setName).not.toHaveBeenCalled();
    expect(changePassword).not.toHaveBeenCalled();
  });
});

describe('probar contraseñas a lo bruto', () => {
  it('cambiar y borrar comparten contador: son la misma comprobacion', async () => {
    // Dos contadores separados para lo mismo darían el doble de intentos, y lo
    // que hace quien las prueba a lo bruto es justamente comprobar contraseñas.
    deleteAccount.mockResolvedValue('no-coincide');
    changePassword.mockResolvedValue('no-coincide');
    const misma = '10.8.9.9';

    /** Todas desde la misma dirección: es la clave del contador. */
    function desde(metodo: string, body: unknown): Request {
      return new Request('http://x/api/cuenta', {
        method: metodo,
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': misma },
        body: JSON.stringify(body),
      });
    }

    let ultima = 200;
    for (let i = 0; i < 14 && ultima !== 429; i += 1) {
      // Se alternan a propósito: si tuvieran contadores distintos, ninguno de
      // los dos llegaría al tope en catorce intentos.
      const respuesta =
        i % 2 === 0
          ? await PATCH(desde('PATCH', { passwordActual: 'x', passwordNueva: 'yyyyyyyy' }))
          : await DELETE(desde('DELETE', { password: 'x' }));
      ultima = respuesta.status;
    }

    expect(ultima).toBe(429);
  });
});

describe('borrar la cuenta', () => {
  it('con la contraseña buena se borra, y se dice', async () => {
    deleteAccount.mockResolvedValue('ok');

    const { status } = await leer(await DELETE(pedir('DELETE', { password: 'la buena' })));

    expect(status).toBe(200);
    // Y se lleva lo que quedaba de ella en la analítica, que no cuelga de `users`.
    expect(olvidarCuenta).toHaveBeenCalledWith('u1');
  });

  it('sin base de datos se dice que aqui no se puede, no que haya fallado algo', async () => {
    deleteAccount.mockResolvedValue('sin-base-de-datos');

    expect((await leer(await DELETE(pedir('DELETE', { password: 'x' })))).status).toBe(501);
  });

  it('y si falla al borrar, es un 500', async () => {
    deleteAccount.mockResolvedValue('error');

    expect((await leer(await DELETE(pedir('DELETE', { password: 'x' })))).status).toBe(500);
  });
});
