import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { levantarBaseDePrueba, type BaseDePrueba } from './db/para-tests';
import type * as Contratos from './contratos';
import type * as Users from './users';

/**
 * Los pedidos de un plan, contra Postgres de verdad.
 *
 * **Lo que se prueba es que cada hito pasa una vez**: Stripe repite los avisos y
 * un botón se pulsa dos veces, y lo que lo para son sentencias que solo escriben
 * donde aún no había nada. Eso solo se ve con una base delante.
 */

let base: BaseDePrueba;
let contratos: typeof Contratos;
let users: typeof Users;

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  contratos = await import('./contratos');
  users = await import('./users');
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  await base.limpiar();
});

const HOY = new Date('2026-11-17T09:00:00Z');
const DIA = 24 * 60 * 60 * 1000;

async function cuenta(mayorDe14 = true): Promise<string> {
  const creada = await users.createUser({
    mayorDe14: true,
    email: 'paga@b.c',
    password: 'unaContrasenaLarga',
  });
  if (creada.kind !== 'ok') {
    throw new Error(creada.kind);
  }
  if (!mayorDe14) {
    await base.ejecutar(`update users set mayor_de_14_en = null where id = '${creada.user.id}'`);
  }
  return creada.user.id;
}

async function pedido(userId: string): Promise<string> {
  const id = await contratos.apuntarPedido({
    userId,
    plan: 'medio',
    periodo: 'anual',
    condiciones: '2026-11-17',
    ahora: HOY,
  });
  if (id === null) {
    throw new Error('sin pedido');
  }
  return id;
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

/** Esconde una tabla mientras dura: es «la base contesta con un error». */
async function sinTabla<T>(tabla: string, hacer: () => Promise<T>): Promise<T> {
  await base.ejecutar(`alter table ${tabla} rename to ${tabla}_escondida`);
  try {
    return await hacer();
  } finally {
    await base.ejecutar(`alter table ${tabla}_escondida rename to ${tabla}`);
  }
}

describe('apuntar el pedido', () => {
  it('guarda las tres declaraciones con su fecha y la versión', async () => {
    const userId = await cuenta();
    await pedido(userId);
    await contratos.vincularSesion(await pedido(userId), 'cs_2');

    expect(await contratos.darDeAlta({ sesion: 'cs_2', suscripcion: 'sub_1', ahora: HOY })).toEqual(
      expect.objectContaining({
        userId,
        email: 'paga@b.c',
        plan: 'medio',
        periodo: 'anual',
        condiciones: '2026-11-17',
        aceptadasEn: HOY,
        empezarYaEn: HOY,
        mayorDeEdadEn: HOY,
      }),
    );
  });

  it('a una cuenta sin la declaración de los catorce le pone la de hoy, y a las otras no', async () => {
    const userId = await cuenta(false);
    await pedido(userId);
    const despues = new Date(HOY.getTime() + DIA);
    await contratos.apuntarPedido({
      userId,
      plan: 'medio',
      periodo: 'mensual',
      condiciones: 'x',
      ahora: despues,
    });
    const filas = (await import('./db/client')).db()!;
    const { users: tabla } = await import('./db/schema');
    const [fila] = await filas.select({ en: tabla.mayorDe14En }).from(tabla);
    expect(fila!.en).toEqual(HOY);
  });

  it('sin base, o con la base fallando, no apunta nada', async () => {
    const userId = await cuenta();
    expect(
      await sinBase(() =>
        contratos.apuntarPedido({
          userId,
          plan: 'medio',
          periodo: 'mensual',
          condiciones: 'x',
          ahora: HOY,
        }),
      ),
    ).toBeNull();
    expect(
      await sinTabla('contratos', () =>
        contratos.apuntarPedido({
          userId,
          plan: 'medio',
          periodo: 'mensual',
          condiciones: 'x',
          ahora: HOY,
        }),
      ),
    ).toBeNull();
  });
});

describe('la sesión y el alta', () => {
  it('vincula la sesión, y una que no existe no vincula nada', async () => {
    const id = await pedido(await cuenta());
    expect(await contratos.vincularSesion(id, 'cs_1')).toBe(true);
    expect(await contratos.vincularSesion('00000000-0000-0000-0000-000000000000', 'cs_9')).toBe(
      false,
    );
    expect(await sinBase(() => contratos.vincularSesion(id, 'cs_1'))).toBe(false);
    expect(await sinTabla('contratos', () => contratos.vincularSesion(id, 'cs_1'))).toBe(false);
  });

  it('al vincular se barren los pedidos de la cuenta abandonados sin sesión, y nada más', async () => {
    const userId = await cuenta();
    const abandonado = await pedido(userId);
    const reciente = await pedido(userId);
    const conSesion = await pedido(userId);
    await contratos.vincularSesion(conSesion, 'cs_viejo');
    await base.ejecutar(
      `update contratos set created_at = now() - interval '2 hours' where id in ('${abandonado}', '${conSesion}')`,
    );

    expect(await contratos.vincularSesion(await pedido(userId), 'cs_1')).toBe(true);

    const { db } = await import('./db/client');
    const { contratos: tabla } = await import('./db/schema');
    const quedan = (await db()!.select({ id: tabla.id }).from(tabla)).map((f) => f.id);
    expect(quedan).not.toContain(abandonado);
    // El de otra pestaña que va a la vez, y el que ya salió a pagar, se quedan.
    expect(quedan).toContain(reciente);
    expect(quedan).toContain(conSesion);
  });

  it('el alta es la del primer aviso, y el reintento devuelve el mismo pedido', async () => {
    const id = await pedido(await cuenta());
    await contratos.vincularSesion(id, 'cs_1');

    const primero = await contratos.darDeAlta({ sesion: 'cs_1', suscripcion: 'sub_1', ahora: HOY });
    const otro = await contratos.darDeAlta({
      sesion: 'cs_1',
      suscripcion: 'sub_otra',
      ahora: new Date(HOY.getTime() + DIA),
    });
    expect(primero).toEqual(
      expect.objectContaining({ id, suscripcion: 'sub_1', contratadoEn: HOY }),
    );
    expect(otro).toEqual(expect.objectContaining({ suscripcion: 'sub_1', contratadoEn: HOY }));
  });

  it('una sesión sin pedido lo dice, y sin base es un error', async () => {
    expect(await contratos.darDeAlta({ sesion: 'cs_x', suscripcion: 's', ahora: HOY })).toBe(
      'sin-pedido',
    );
    expect(
      await sinBase(() => contratos.darDeAlta({ sesion: 'cs_x', suscripcion: 's', ahora: HOY })),
    ).toBe('error');
    expect(
      await sinTabla('contratos', () =>
        contratos.darDeAlta({ sesion: 'cs_x', suscripcion: 's', ahora: HOY }),
      ),
    ).toBe('error');
  });

  it('sin pasarela, el alta es al momento y solo una vez', async () => {
    const id = await pedido(await cuenta());
    expect(await contratos.darDeAltaSinPasarela(id, HOY)).toBe(true);
    expect(await contratos.darDeAltaSinPasarela(id, HOY)).toBe(false);
    expect(await sinBase(() => contratos.darDeAltaSinPasarela(id, HOY))).toBe(false);
    expect(await sinTabla('contratos', () => contratos.darDeAltaSinPasarela(id, HOY))).toBe(false);
  });
});

describe('la confirmación y el desistimiento pasan una vez', () => {
  it('reclamar dos veces da sí y luego no; soltar deja reclamarlo otra vez', async () => {
    const id = await pedido(await cuenta());
    expect(await contratos.reclamarConfirmacion(id, HOY)).toBe(true);
    expect(await contratos.reclamarConfirmacion(id, HOY)).toBe(false);
    await contratos.soltarConfirmacion(id);
    expect(await contratos.reclamarConfirmacion(id, HOY)).toBe(true);

    expect(await contratos.reclamarDesistimiento(id, HOY)).toBe(true);
    expect(await contratos.reclamarDesistimiento(id, HOY)).toBe(false);
    await contratos.soltarDesistimiento(id);
    expect(await contratos.reclamarDesistimiento(id, HOY)).toBe(true);
  });

  it('sin base no se sabe, y soltar con la base fallando no rompe nada', async () => {
    const id = await pedido(await cuenta());
    expect(await sinBase(() => contratos.reclamarConfirmacion(id, HOY))).toBeNull();
    expect(await sinTabla('contratos', () => contratos.reclamarDesistimiento(id, HOY))).toBeNull();
    await expect(
      sinTabla('contratos', () => contratos.soltarDesistimiento(id)),
    ).resolves.toBeUndefined();
  });
});

describe('de qué contrato se puede desistir', () => {
  async function dadoDeAlta(): Promise<{ userId: string; id: string }> {
    const userId = await cuenta();
    const id = await pedido(userId);
    await contratos.vincularSesion(id, 'cs_1');
    await contratos.darDeAlta({ sesion: 'cs_1', suscripcion: 'sub_1', ahora: HOY });
    return { userId, id };
  }

  it('del último dado de alta, de la suscripción de ahora y dentro de los catorce días', async () => {
    const { userId, id } = await dadoDeAlta();
    const dentro = new Date(HOY.getTime() + 13 * DIA);

    expect(await contratos.contratoParaDesistir(userId, 'sub_1', dentro)).toEqual(
      expect.objectContaining({ id }),
    );
    // Sin pasarela no hay suscripción, y vale el último.
    expect(await contratos.contratoParaDesistir(userId, null, dentro)).toEqual(
      expect.objectContaining({ id }),
    );
    expect(await contratos.contratoParaDesistir(userId, 'sub_otra', dentro)).toBeNull();
    expect(
      await contratos.contratoParaDesistir(userId, 'sub_1', new Date(HOY.getTime() + 14 * DIA)),
    ).toBeNull();

    await contratos.reclamarDesistimiento(id, dentro);
    expect(await contratos.contratoParaDesistir(userId, 'sub_1', dentro)).toBeNull();
  });

  it('sin alta no hay nada, y sin base es un error', async () => {
    const userId = await cuenta();
    await pedido(userId);
    expect(await contratos.contratoParaDesistir(userId, null, HOY)).toBeNull();
    expect(await sinBase(() => contratos.contratoParaDesistir(userId, null, HOY))).toBe('error');
    expect(
      await sinTabla('contratos', () => contratos.contratoParaDesistir(userId, null, HOY)),
    ).toBe('error');
  });
});
