import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as NextServer from 'next/server';

import type * as RateLimitDb from '@server/rate-limit-db';

/**
 * Confirmar el correo: pedir el enlace otra vez, y gastarlo.
 *
 * Lo que se prueba aquí es lo de HTTP —quién puede pedirlo, cuántos, qué se dice
 * sin proveedor de correo y qué contesta cada vale—; el vale contra la base lo
 * prueba `server/verificar-correo.test.ts`.
 */

const currentSession = vi.fn();
const mandaCorreo = vi.fn(() => true);
const correo = {
  get sends() {
    return mandaCorreo();
  },
};
const mandarConfirmacion = vi.fn(async () => undefined);
const confirmarCorreo = vi.fn();

vi.mock('@server/entitlements', () => ({ currentSession: () => currentSession() }));
vi.mock('@server/mail', () => ({ mailer: () => correo }));
vi.mock('@server/verificar-correo', () => ({
  mandarConfirmacion: (...a: unknown[]) => mandarConfirmacion(...(a as [])),
  confirmarCorreo: (...a: unknown[]) => confirmarCorreo(...a),
}));

// El de verdad, envuelto para ver con qué clave cuenta.
vi.mock('@server/rate-limit-db', async (original) => {
  const real = await original<typeof RateLimitDb>();
  return { ...real, limitRequest: vi.fn(real.limitRequest) };
});

/** `after` de Next, a mano: guarda lo de después de contestar. */
const pendientes: Promise<unknown>[] = [];
vi.mock('next/server', async (original) => ({
  ...(await original<typeof NextServer>()),
  after: (trabajo: () => Promise<unknown>) => {
    pendientes.push(Promise.resolve().then(trabajo));
  },
}));

// Como detrás de un proxy: si no, todas las peticiones compartirían dirección.
process.env['TRUSTED_PROXY_HOPS'] = '1';
afterAll(() => {
  delete process.env['TRUSTED_PROXY_HOPS'];
});

const { POST, PUT } = await import('./route');
const { limitRequest } = await import('@server/rate-limit-db');
const { claveDeCuenta } = await import('@server/rate-limit');

let n = 0;
function sesion(correoEstado: string) {
  n += 1;
  return { userId: `u-${n}`, account: { email: 'a@b.c', correo: correoEstado } };
}

function gastar(body: unknown, ip = `10.9.0.${++n % 250}`): Request {
  return new Request('http://x/api/cuenta/verificar', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

async function leer(res: Response) {
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

beforeEach(() => {
  currentSession.mockReset();
  mandaCorreo.mockReturnValue(true);
  mandarConfirmacion.mockClear();
  confirmarCorreo.mockReset();
  pendientes.length = 0;
});

describe('pedir el enlace otra vez', () => {
  it('sin haber entrado, 401: no hay a quién mandárselo', async () => {
    currentSession.mockResolvedValue(null);

    const { status, body } = await leer(await POST());

    expect(status).toBe(401);
    expect((body['error'] as { code: string }).code).toBe('sin-sesion');
    expect(mandarConfirmacion).not.toHaveBeenCalled();
  });

  it('lo manda a la cuenta de la sesión, después de contestar', async () => {
    const quien = sesion('por-confirmar');
    currentSession.mockResolvedValue(quien);

    const { status, body } = await leer(await POST());
    await Promise.all(pendientes);

    expect(status).toBe(200);
    expect(body['message']).toMatch(/otro enlace.*un día/);
    expect(mandarConfirmacion).toHaveBeenCalledWith(quien.userId, correo);
  });

  it('el tope cuenta con la clave de los topes por cuenta, la que busca «Descargar mis datos»', async () => {
    const quien = sesion('por-confirmar');
    currentSession.mockResolvedValue(quien);

    await POST();

    expect(vi.mocked(limitRequest)).toHaveBeenLastCalledWith(
      expect.objectContaining({ key: claveDeCuenta('verificar', quien.userId) }),
    );
  });

  it('ya confirmado, lo dice y no manda nada', async () => {
    currentSession.mockResolvedValue(sesion('confirmado'));

    const { status, body } = await leer(await POST());

    expect(status).toBe(200);
    expect(body['confirmado']).toBe(true);
    expect(pendientes).toHaveLength(0);
  });

  it('sin proveedor de correo, 501 que lo dice, en vez de prometer un enlace', async () => {
    mandaCorreo.mockReturnValue(false);
    currentSession.mockResolvedValue(sesion('sin-envio'));

    const { status, body } = await leer(await POST());

    expect(status).toBe(501);
    expect((body['error'] as { message: string }).message).toMatch(/no manda correo/);
    expect(pendientes).toHaveLength(0);
  });

  it('tres por hora y cuenta: al cuarto, 429 con cuánto esperar', async () => {
    const quien = sesion('por-confirmar');
    currentSession.mockResolvedValue(quien);

    for (let i = 0; i < 3; i += 1) {
      expect((await POST()).status).toBe(200);
    }
    const cuarto = await POST();

    expect(cuarto.status).toBe(429);
    expect(Number(cuarto.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(pendientes).toHaveLength(3);
  });
});

describe('gastar el vale', () => {
  it('bueno, confirmado', async () => {
    confirmarCorreo.mockResolvedValue('ok');

    const { status, body } = await leer(await PUT(gastar({ vale: 'abc' })));

    expect(status).toBe(200);
    expect(body).toEqual({ confirmado: true });
    expect(confirmarCorreo.mock.calls[0]![0]).toBe('abc');
  });

  it.each([
    ['vale-no-vale', 400, /ya no sirve/],
    ['sin-base-de-datos', 501, /no tiene cuentas/],
    ['error', 500, /un minuto/],
  ] as const)('%s se contesta %i, con su frase', async (resultado, estado, frase) => {
    confirmarCorreo.mockResolvedValue(resultado);

    const { status, body } = await leer(await PUT(gastar({ vale: 'abc' })));

    expect(status).toBe(estado);
    expect((body['error'] as { message: string }).message).toMatch(frase);
  });

  it('diez por minuto y dirección: a quien aporrea se le frena', async () => {
    confirmarCorreo.mockResolvedValue('vale-no-vale');
    for (let i = 0; i < 10; i += 1) {
      await PUT(gastar({ vale: `v${i}` }, '10.9.9.9'));
    }

    expect((await PUT(gastar({ vale: 'otro' }, '10.9.9.9'))).status).toBe(429);
  });
});
