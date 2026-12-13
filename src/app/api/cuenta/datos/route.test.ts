import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { levantarBaseDePrueba, type BaseDePrueba } from '@server/db/para-tests';
import type * as Users from '@server/users';

import type * as Ruta from './route';

/**
 * La ruta de «Descargar mis datos», contra Postgres de verdad. La cookie se
 * sustituye —firmarla pediría Auth.js entero— y lo demás es de verdad.
 */

let cookie: { id: string; sessionVersion: number } | null = null;
vi.mock('@server/auth', () => ({
  authAvailable: () => true,
  currentCookie: async () => cookie,
}));

let base: BaseDePrueba;
let users: typeof Users;
let ruta: typeof Ruta;

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  users = await import('@server/users');
  ruta = await import('./route');
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  await base.limpiar();
  process.env['AUTH_SECRET'] = 'un-secreto-de-pruebas-con-largo-de-sobra';
  cookie = null;
});

async function entrar(email: string): Promise<string> {
  const result = await users.createUser({ mayorDe14: true, email, password: 'unaContrasenaLarga' });
  if (result.kind !== 'ok') {
    throw new Error(result.kind);
  }
  cookie = { id: result.user.id, sessionVersion: 0 };
  return result.user.id;
}

describe('GET /api/cuenta/datos', () => {
  it('sin haber entrado contesta 401 y no da nada', async () => {
    const res = await ruta.GET();

    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('sin-sesion');
  });

  it('con la sesión baja un fichero con la cuenta y sin la contraseña cifrada', async () => {
    const id = await entrar('ana@example.com');

    const res = await ruta.GET();

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Disposition')).toMatch(
      /^attachment; filename="caos-ordenado-mis-datos-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const texto = await res.text();
    expect(texto).toContain('ana@example.com');
    expect(texto).toContain(id);
    expect(texto).not.toMatch(/passwordHash|scrypt/i);
  });

  it('frena a quien lo pide en bucle', async () => {
    await entrar('ana@example.com');
    const estados: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      estados.push((await ruta.GET()).status);
    }

    expect(estados).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it('si la base falla a mitad, un error y no un fichero a medias', async () => {
    await entrar('ana@example.com');
    await base.ejecutar('alter table songs rename to songs_rota');
    try {
      const res = await ruta.GET();

      expect(res.status).toBe(502);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe('no-leido');
    } finally {
      await base.ejecutar('alter table songs_rota rename to songs');
    }
  });
});
