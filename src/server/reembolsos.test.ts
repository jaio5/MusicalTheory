import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { levantarBaseDePrueba, type BaseDePrueba } from './db/para-tests';
import type * as Reembolsos from './reembolsos';
import type * as Users from './users';

/**
 * El candado y la deuda de los reembolsos, contra Postgres de verdad.
 *
 * **Lo que se prueba es que el candado lo tiene uno solo**: es una sentencia que
 * solo escribe donde no había nadie, y eso solo se ve con una base delante. Que
 * desistir y borrar a la vez devuelvan una vez está en
 * `billing/stripe.con-base.test.ts`.
 */

let base: BaseDePrueba;
let reembolsos: typeof Reembolsos;
let users: typeof Users;

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  reembolsos = await import('./reembolsos');
  users = await import('./users');
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  await base.limpiar();
});

const HOY = new Date('2026-11-17T09:00:00Z');
const PENDIENTE = { suscripcion: 'sub_1', al: HOY, motivo: 'desistimiento' as const };

async function cuenta(): Promise<string> {
  const creada = await users.createUser({
    mayorDe14: true,
    email: 'paga@b.c',
    password: 'unaContrasenaLarga',
  });
  if (creada.kind !== 'ok') {
    throw new Error(creada.kind);
  }
  return creada.user.id;
}

/** Quita la base y la vuelve a poner: es «la base no contesta». */
async function sinBase<T>(hacer: () => Promise<T>): Promise<T> {
  const url = process.env['DATABASE_URL'];
  delete process.env['DATABASE_URL'];
  try {
    return await hacer();
  } finally {
    process.env['DATABASE_URL'] = url;
  }
}

/** Esconde la tabla de cuentas mientras dura: es «la base contesta con un error». */
async function sinCuentas<T>(hacer: () => Promise<T>): Promise<T> {
  await base.ejecutar('alter table users rename to users_escondida');
  try {
    return await hacer();
  } finally {
    await base.ejecutar('alter table users_escondida rename to users');
  }
}

describe('el candado', () => {
  it('lo tiene uno solo: pedido a la vez, uno sí y el otro no', async () => {
    const userId = await cuenta();

    const [uno, otro] = await Promise.all([
      reembolsos.reclamarReembolso(userId, HOY),
      reembolsos.reclamarReembolso(userId, HOY),
    ]);
    expect([uno, otro].sort()).toEqual([false, true]);
  });

  it('soltado, se vuelve a poder reclamar', async () => {
    const userId = await cuenta();
    expect(await reembolsos.reclamarReembolso(userId, HOY)).toBe(true);
    await reembolsos.soltarReembolso(userId, HOY);
    expect(await reembolsos.reclamarReembolso(userId, HOY)).toBe(true);
  });

  /**
   * **El candado lo suelta su dueño y nadie más.** Una función que tardó más que la
   * caducidad ha perdido el candado a manos de otra; al acabar, soltaba a ciegas el
   * de la otra y dejaba entrar a una tercera con la segunda aún devolviendo.
   */
  it('quien lo perdió por caducado no suelta el de quien lo tiene ahora', async () => {
    const userId = await cuenta();
    expect(await reembolsos.reclamarReembolso(userId, HOY)).toBe(true);
    const despues = new Date(HOY.getTime() + reembolsos.CADUCIDAD_DEL_CANDADO_MS + 1000);
    expect(await reembolsos.reclamarReembolso(userId, despues)).toBe(true);

    await reembolsos.soltarReembolso(userId, HOY);
    expect(await reembolsos.reclamarReembolso(userId, new Date(despues.getTime() + 1000))).toBe(
      false,
    );
  });

  it('uno que nadie soltó caduca, y antes no', async () => {
    const userId = await cuenta();
    await reembolsos.reclamarReembolso(userId, HOY);
    const casi = new Date(HOY.getTime() + reembolsos.CADUCIDAD_DEL_CANDADO_MS - 1000);
    expect(await reembolsos.reclamarReembolso(userId, casi)).toBe(false);
    const pasado = new Date(HOY.getTime() + reembolsos.CADUCIDAD_DEL_CANDADO_MS + 1000);
    expect(await reembolsos.reclamarReembolso(userId, pasado)).toBe(true);
  });

  it('una cuenta que no existe no lo tiene; sin base, nulo; soltar sin base no rompe', async () => {
    expect(await reembolsos.reclamarReembolso('00000000-0000-0000-0000-000000000000', HOY)).toBe(
      false,
    );
    const userId = await cuenta();
    expect(await sinBase(() => reembolsos.reclamarReembolso(userId, HOY))).toBeNull();
    expect(await sinCuentas(() => reembolsos.reclamarReembolso(userId, HOY))).toBeNull();
    await expect(
      sinCuentas(() => reembolsos.soltarReembolso(userId, HOY)),
    ).resolves.toBeUndefined();
  });
});

describe('la devolución que se debe', () => {
  it('se apunta con su motivo, se lee, la encuentra el aviso de baja y se quita', async () => {
    const userId = await cuenta();
    expect(await reembolsos.reembolsoPendiente(userId)).toBeNull();
    expect(await reembolsos.quienEsperaReembolso('sub_1')).toBe('no-existe');

    expect(await reembolsos.apuntarPendiente(userId, PENDIENTE)).toBe(true);
    expect(await reembolsos.reembolsoPendiente(userId)).toEqual({ ...PENDIENTE, intentos: 0 });
    expect(await reembolsos.quienEsperaReembolso('sub_1')).toEqual({ userId });

    expect(await reembolsos.quitarPendiente(userId)).toBe(true);
    expect(await reembolsos.reembolsoPendiente(userId)).toBeNull();
  });

  it('cada fallo se cuenta, y apuntar otra vez empieza de cero', async () => {
    const userId = await cuenta();
    await reembolsos.apuntarPendiente(userId, PENDIENTE);
    expect(await reembolsos.anotarFallo(userId)).toBe(1);
    expect(await reembolsos.anotarFallo(userId)).toBe(2);
    expect(await reembolsos.reembolsoPendiente(userId)).toMatchObject({ intentos: 2 });

    await reembolsos.apuntarPendiente(userId, { ...PENDIENTE, motivo: 'baja' });
    expect(await reembolsos.reembolsoPendiente(userId)).toMatchObject({
      motivo: 'baja',
      intentos: 0,
    });
    expect(await reembolsos.anotarFallo('00000000-0000-0000-0000-000000000000')).toBeNull();
    expect(await sinCuentas(() => reembolsos.anotarFallo(userId))).toBeNull();
  });

  it('lo apuntado sin motivo, de antes de guardarlo, se lee sin él', async () => {
    const userId = await cuenta();
    await reembolsos.apuntarPendiente(userId, PENDIENTE);
    await base.ejecutar(
      `update users set reembolso_pendiente_motivo = null where id = '${userId}'`,
    );
    expect(await reembolsos.reembolsoPendiente(userId)).toMatchObject({ motivo: null });
  });

  it('una suscripción sin la fecha del corte no se puede calcular, y no cuenta', async () => {
    const userId = await cuenta();
    await base.ejecutar(`update users set reembolso_pendiente = 'sub_1' where id = '${userId}'`);
    expect(await reembolsos.reembolsoPendiente(userId)).toBeNull();
  });

  it('una cuenta que no existe no apunta nada ni debe nada', async () => {
    const nadie = '00000000-0000-0000-0000-000000000000';
    expect(await reembolsos.apuntarPendiente(nadie, PENDIENTE)).toBe(false);
    expect(await reembolsos.reembolsoPendiente(nadie)).toBeNull();
  });

  it('sin base, o con la base fallando, se dice', async () => {
    const userId = await cuenta();
    expect(await sinBase(() => reembolsos.apuntarPendiente(userId, PENDIENTE))).toBe(false);
    expect(await sinCuentas(() => reembolsos.apuntarPendiente(userId, PENDIENTE))).toBe(false);
    expect(await sinBase(() => reembolsos.reembolsoPendiente(userId))).toBe('error');
    expect(await sinCuentas(() => reembolsos.reembolsoPendiente(userId))).toBe('error');
    expect(await sinBase(() => reembolsos.quienEsperaReembolso('sub_1'))).toBe('error');
    expect(await sinCuentas(() => reembolsos.quienEsperaReembolso('sub_1'))).toBe('error');
    // **Quitar lo apuntado que no sale se dice**, y no se traga: quien llama lo
    // escribe en el registro.
    expect(await sinCuentas(() => reembolsos.quitarPendiente(userId))).toBe(false);
  });
});

/**
 * **Lo debido que pasa a devolverse a mano** (adr/0183): se apunta en
 * `devoluciones_debidas` y se quita de la cuenta en la misma transacción, y la fila
 * sobrevive a borrar la cuenta, sin nada que diga de quién era más que Stripe.
 */
describe('la devolución que pasa a deberse a mano', () => {
  const DEUDA = {
    cliente: 'cus_1',
    suscripcion: 'sub_1',
    pago: 'pi_1',
    importe: 415,
    moneda: 'eur',
    motivo: 'baja' as const,
    fallo: 'charge_disputed',
    cortadaEl: HOY,
  };

  async function deudas() {
    const { db } = await import('./db/client');
    const { devolucionesDebidas } = await import('./db/schema');
    return db()!.select().from(devolucionesDebidas);
  }

  it('se apunta y se quita de la cuenta, y sigue ahí al borrar la cuenta', async () => {
    const userId = await cuenta();
    await reembolsos.apuntarPendiente(userId, PENDIENTE);

    expect(await reembolsos.pasarADeuda(userId, [DEUDA])).toBe(true);
    expect(await reembolsos.reembolsoPendiente(userId)).toBeNull();

    await base.ejecutar(`delete from users where id = '${userId}'`);
    const [fila] = await deudas();
    expect(fila).toMatchObject({ ...DEUDA, devueltaEl: null });
    expect(Object.keys(fila!)).not.toContain('userId');
  });

  it('las dos cosas o ninguna: si no se puede apuntar, lo de la cuenta se queda', async () => {
    const userId = await cuenta();
    await reembolsos.apuntarPendiente(userId, PENDIENTE);
    await base.ejecutar('alter table devoluciones_debidas rename to escondida');
    try {
      expect(await reembolsos.pasarADeuda(userId, [DEUDA])).toBe(false);
    } finally {
      await base.ejecutar('alter table escondida rename to devoluciones_debidas');
    }
    expect(await reembolsos.reembolsoPendiente(userId)).toMatchObject({ suscripcion: 'sub_1' });
    expect(await deudas()).toEqual([]);
  });
});
