import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { levantarBaseDePrueba, type BaseDePrueba } from './db/para-tests';
import type { Mailer } from './mail';
import type { Mail } from './mail/port';
import type * as PasswordReset from './password-reset';
import type * as Users from './users';
import type * as Verificar from './verificar-correo';

/**
 * Confirmar el correo, contra Postgres de verdad.
 *
 * Lo que sostiene la puerta de la IA: que el vale se gasta una vez, que caduca,
 * que **el de confirmar no pone una contraseña y el de la contraseña no confirma
 * por la puerta de confirmar** —van en la misma tabla—, y que el correo no lleva
 * más que la dirección y el enlace.
 */

vi.mock('./app-url', () => ({ appUrl: () => 'https://caos.test' }));

let base: BaseDePrueba;
let verificar: typeof Verificar;
let users: typeof Users;
let reset: typeof PasswordReset;

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  verificar = await import('./verificar-correo');
  users = await import('./users');
  reset = await import('./password-reset');
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  await base.limpiar();
});

async function cuenta(email = 'a@b.c'): Promise<string> {
  const creada = await users.createUser({
    mayorDe14: true,
    email,
    password: 'unaContrasenaLarga',
    name: 'Javier Barceló',
  });
  if (creada.kind !== 'ok') {
    throw new Error(creada.kind);
  }
  return creada.user.id;
}

async function vale(userId: string, now = new Date()): Promise<string> {
  const pedido = await verificar.pedirConfirmacion(userId, now);
  if (pedido.kind !== 'vale') {
    throw new Error(pedido.kind);
  }
  return pedido.token;
}

/** Un buzón que guarda lo que le llega. */
function buzon(sale = true): Mailer & { cartas: Mail[] } {
  const cartas: Mail[] = [];
  return {
    name: 'buzón de prueba',
    sends: true,
    cartas,
    async send(mail) {
      cartas.push(mail);
      return sale;
    },
  };
}

describe('pedir el vale', () => {
  it('una cuenta nueva está sin confirmar, y se le da un vale', async () => {
    const userId = await cuenta();

    expect((await users.findUserById(userId))?.correoVerificado).toBe(false);
    const pedido = await verificar.pedirConfirmacion(userId, new Date());
    expect(pedido).toMatchObject({ kind: 'vale', email: 'a@b.c' });
  });

  it('una cuenta ya confirmada no recibe otro: sería un correo que no hace falta', async () => {
    const userId = await cuenta();
    expect(await verificar.confirmarCorreo(await vale(userId), new Date())).toBe('ok');

    expect(await verificar.pedirConfirmacion(userId, new Date())).toEqual({
      kind: 'ya-confirmado',
    });
  });

  it('una cuenta que no está, nada', async () => {
    expect(
      await verificar.pedirConfirmacion('00000000-0000-0000-0000-000000000000', new Date()),
    ).toEqual({ kind: 'no-se-puede' });
  });

  it('pedir otro gasta el anterior: dos correos no dejan dos enlaces vivos', async () => {
    const userId = await cuenta();
    const primero = await vale(userId);
    const segundo = await vale(userId);

    expect(await verificar.confirmarCorreo(primero, new Date())).toBe('vale-no-vale');
    expect(await verificar.confirmarCorreo(segundo, new Date())).toBe('ok');
  });

  it('pedir el de confirmar no anula el de la contraseña, ni al revés', async () => {
    const userId = await cuenta();
    const deCorreo = await vale(userId);
    const deContrasena = await reset.requestReset('a@b.c', new Date());
    // Otro de confirmar después del de la contraseña: el de la contraseña sigue vivo.
    const otroDeCorreo = await vale(userId);

    expect(await reset.resetPassword(deContrasena!.token, 'otraLargaTambien', new Date())).toBe(
      'ok',
    );
    expect(await verificar.confirmarCorreo(deCorreo, new Date())).toBe('vale-no-vale');
    expect(await verificar.confirmarCorreo(otroDeCorreo, new Date())).toBe('ok');
  });
});

describe('gastar el vale', () => {
  it('confirma el correo, y el vale ya no sirve otra vez', async () => {
    const userId = await cuenta();
    const token = await vale(userId);

    expect(await verificar.confirmarCorreo(token, new Date())).toBe('ok');
    expect((await users.findUserById(userId))?.correoVerificado).toBe(true);
    expect(await verificar.confirmarCorreo(token, new Date())).toBe('vale-no-vale');
  });

  it('caduca en un día', async () => {
    const userId = await cuenta();
    const pedido = new Date('2026-10-15T10:00:00Z');
    const token = await vale(userId, pedido);

    expect(verificar.VERIFICAR_TTL_MS).toBe(24 * 60 * 60 * 1000);
    expect(
      await verificar.confirmarCorreo(
        token,
        new Date(pedido.getTime() + verificar.VERIFICAR_TTL_MS + 1),
      ),
    ).toBe('vale-no-vale');
  });

  /**
   * **Van en la misma tabla, y cada uno abre solo su puerta.** Sin mirar `para`,
   * el enlace de confirmar —que dura un día— pondría una contraseña nueva.
   */
  it('el de confirmar no pone una contraseña nueva', async () => {
    const userId = await cuenta();
    const token = await vale(userId);

    expect(await reset.resetPassword(token, 'otraLargaTambien', new Date())).toBe('vale-no-vale');
    // Y sigue sirviendo para lo suyo: no se ha gastado.
    expect(await verificar.confirmarCorreo(token, new Date())).toBe('ok');
  });

  it('el de la contraseña no confirma por la puerta de confirmar', async () => {
    await cuenta();
    const pedido = await reset.requestReset('a@b.c', new Date());

    expect(await verificar.confirmarCorreo(pedido!.token, new Date())).toBe('vale-no-vale');
  });

  it('pero recuperar la contraseña con su enlace también confirma: el buzón es suyo', async () => {
    const userId = await cuenta();
    const pedido = await reset.requestReset('a@b.c', new Date());

    expect(await reset.resetPassword(pedido!.token, 'otraLargaTambien', new Date())).toBe('ok');
    expect((await users.findUserById(userId))?.correoVerificado).toBe(true);
  });

  it('lo que no es un vale no es un vale', async () => {
    for (const raro of [undefined, null, 42, '', {}]) {
      expect(await verificar.confirmarCorreo(raro, new Date()), String(raro)).toBe('vale-no-vale');
    }
  });

  it('si la base falla, error y no un sí', async () => {
    const userId = await cuenta();
    const token = await vale(userId);
    await base.ejecutar('alter table users rename to users_rota');
    try {
      expect(await verificar.confirmarCorreo(token, new Date())).toBe('error');
      expect((await verificar.pedirConfirmacion(userId, new Date())).kind).toBe('no-se-puede');
    } finally {
      await base.ejecutar('alter table users_rota rename to users');
    }
    // Y como fue en una transacción, el vale no se quedó gastado.
    expect(await verificar.confirmarCorreo(token, new Date())).toBe('ok');
  });

  it('sin base de datos, se dice', async () => {
    const guardada = process.env['DATABASE_URL'];
    delete process.env['DATABASE_URL'];
    try {
      expect(await verificar.confirmarCorreo('x'.repeat(43), new Date())).toBe('sin-base-de-datos');
      expect((await verificar.pedirConfirmacion('u', new Date())).kind).toBe('no-se-puede');
    } finally {
      process.env['DATABASE_URL'] = guardada;
    }
  });
});

describe('el correo', () => {
  it('lleva la dirección y el enlace, y nada de la cuenta', async () => {
    const userId = await cuenta();
    const correo = buzon();

    await verificar.mandarConfirmacion(userId, correo);

    expect(correo.cartas).toHaveLength(1);
    const [carta] = correo.cartas;
    expect(carta!.to).toBe('a@b.c');
    expect(carta!.text).toMatch(/https:\/\/caos\.test\/verificar\?vale=[A-Za-z0-9_-]{43}/);
    // Ni el nombre, ni el plan: lo que sabe el proveedor es lo de un cartero.
    expect(JSON.stringify(carta)).not.toContain('Javier');
    expect(JSON.stringify(carta)).not.toContain('gratis');

    // Y el enlace sirve.
    const token = decodeURIComponent(carta!.text.match(/vale=([^\s]+)/)![1]!);
    expect(await verificar.confirmarCorreo(token, new Date())).toBe('ok');
  });

  it('a quien ya ha confirmado no se le manda nada', async () => {
    const userId = await cuenta();
    await verificar.confirmarCorreo(await vale(userId), new Date());
    const correo = buzon();

    await verificar.mandarConfirmacion(userId, correo);

    expect(correo.cartas).toHaveLength(0);
  });

  it('si el proveedor revienta, no revienta nada más: la respuesta ya salió', async () => {
    const userId = await cuenta();
    const roto: Mailer = {
      name: 'roto',
      sends: true,
      send: async () => {
        throw new Error('caído');
      },
    };

    await expect(verificar.mandarConfirmacion(userId, roto)).resolves.toBeUndefined();
  });
});
