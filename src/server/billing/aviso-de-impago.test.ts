import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { DIAS_DE_GRACIA } from '@core/billing';

import { levantarBaseDePrueba, type BaseDePrueba } from '../db/para-tests';
import type { Mail } from '../mail/port';
import type * as Users from '../users';

import type * as Aviso from './aviso-de-impago';

/**
 * El correo del cobro fallido, contra Postgres de verdad.
 *
 * **Lo que se prueba es que no se repite.** Stripe reintenta un aviso no
 * contestado durante días con el mismo `id`, manda un aviso por cada reintento
 * del cobro y otro al pasar a `past_due`: lo que lo para son dos restricciones de
 * la tabla, y eso solo se ve con una base delante.
 */

const enviados: Mail[] = [];
const correo = {
  name: 'correo de pruebas',
  sends: true,
  send: vi.fn(async (mail: Mail) => {
    enviados.push(mail);
    return true;
  }),
};
vi.mock('../mail', () => ({ mailer: () => correo }));

let base: BaseDePrueba;
let users: typeof Users;
let avisar: typeof Aviso;

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  users = await import('../users');
  avisar = await import('./aviso-de-impago');
});
afterAll(async () => {
  await base.cerrar();
});

const HOY = new Date('2026-11-17T09:00:00Z');
const DIA = 24 * 60 * 60 * 1000;

/** Una cuenta que paga `sub_1` y cuyo cobro falla desde `HOY`. */
async function impagada(): Promise<string> {
  const creada = await users.createUser({
    mayorDe14: true,
    email: 'paga@b.c',
    password: 'unaContrasenaLarga',
  });
  if (creada.kind !== 'ok') {
    throw new Error(creada.kind);
  }
  await users.vincularSuscripcion(creada.user.id, {
    plan: 'medio',
    customerId: 'cus_1',
    subscriptionId: 'sub_1',
  });
  await users.marcarImpago('sub_1', HOY);
  return creada.user.id;
}

beforeEach(async () => {
  await base.limpiar();
  enviados.length = 0;
  correo.sends = true;
  correo.send.mockClear();
});

describe('a quién y qué', () => {
  it('a quien tiene guardada la suscripción, con los días y dónde cambiar la tarjeta', async () => {
    await impagada();

    expect(
      await avisar.avisarDelImpago({ evento: 'evt_1', subscriptionId: 'sub_1', ahora: HOY }),
    ).toBe('mandado');

    expect(enviados).toHaveLength(1);
    expect(enviados[0]?.to).toBe('paga@b.c');
    expect(enviados[0]?.text).toContain(`${DIAS_DE_GRACIA} días más, hasta el 24 de noviembre`);
    // A la pantalla de la cuenta, no a una sesión del portal que caduca en minutos.
    expect(enviados[0]?.text).toContain('/cuenta');
    expect(enviados[0]?.text).toContain('Tarjeta y facturas');
  });

  it('nadie la tiene guardada: no se escribe a nadie', async () => {
    expect(await avisar.avisarDelImpago({ evento: 'evt_1', subscriptionId: 'sub_nadie' })).toBe(
      'sin-cuenta',
    );
    expect(correo.send).not.toHaveBeenCalled();
  });

  it('si entre medias se ha cobrado, no hay nada de lo que avisar', async () => {
    await impagada();
    await users.planDeSuscripcion('sub_1', 'medio', { soltar: false });

    expect(await avisar.avisarDelImpago({ evento: 'evt_1', subscriptionId: 'sub_1' })).toBe(
      'al-corriente',
    );
    expect(correo.send).not.toHaveBeenCalled();
  });

  it('una copia que no manda correo no lo intenta, y no rompe nada', async () => {
    // Es `NoMailer` en producción: `sends` en falso.
    await impagada();
    correo.sends = false;

    expect(await avisar.avisarDelImpago({ evento: 'evt_1', subscriptionId: 'sub_1' })).toBe(
      'sin-correo',
    );
    expect(correo.send).not.toHaveBeenCalled();
  });
});

describe('una vez, y no dos', () => {
  it('el mismo aviso de Stripe dos veces es un correo', async () => {
    await impagada();
    const mismo = { evento: 'evt_1', subscriptionId: 'sub_1', ahora: HOY };

    expect(await avisar.avisarDelImpago(mismo)).toBe('mandado');
    expect(await avisar.avisarDelImpago(mismo)).toBe('ya-avisado');
    // Aunque el reintento llegue al día siguiente: Stripe reintenta durante días.
    expect(await avisar.avisarDelImpago({ ...mismo, ahora: new Date(HOY.getTime() + DIA) })).toBe(
      'ya-avisado',
    );

    expect(enviados).toHaveLength(1);
  });

  it('dos avisos distintos el mismo día —el fallo y el paso a past_due— son uno', async () => {
    await impagada();

    expect(
      await avisar.avisarDelImpago({ evento: 'evt_fallo', subscriptionId: 'sub_1', ahora: HOY }),
    ).toBe('mandado');
    expect(
      await avisar.avisarDelImpago({ evento: 'evt_cambio', subscriptionId: 'sub_1', ahora: HOY }),
    ).toBe('ya-avisado');

    expect(enviados).toHaveLength(1);
  });

  it('a la vez tampoco: lo para la base, no un «mirar y luego escribir»', async () => {
    await impagada();

    const aLaVez = await Promise.all([
      avisar.avisarDelImpago({ evento: 'evt_a', subscriptionId: 'sub_1', ahora: HOY }),
      avisar.avisarDelImpago({ evento: 'evt_b', subscriptionId: 'sub_1', ahora: HOY }),
    ]);

    expect([...aLaVez].sort()).toEqual(['mandado', 'ya-avisado']);
    expect(enviados).toHaveLength(1);
  });

  it('el siguiente fallo, otro día, vuelve a avisar con los días que quedan', async () => {
    await impagada();
    const tresDiasDespues = new Date(HOY.getTime() + 3 * DIA);

    await avisar.avisarDelImpago({ evento: 'evt_1', subscriptionId: 'sub_1', ahora: HOY });
    expect(
      await avisar.avisarDelImpago({
        evento: 'evt_2',
        subscriptionId: 'sub_1',
        ahora: tresDiasDespues,
      }),
    ).toBe('mandado');

    expect(enviados[1]?.text).toContain(`${DIAS_DE_GRACIA - 3} días más`);
  });
});

describe('cuando algo falla', () => {
  it('si el correo no sale, se desapunta y el reintento lo vuelve a intentar', async () => {
    await impagada();
    correo.send.mockResolvedValueOnce(false);
    const mismo = { evento: 'evt_1', subscriptionId: 'sub_1', ahora: HOY };

    expect(await avisar.avisarDelImpago(mismo)).toBe('no-ha-salido');
    expect(await avisar.avisarDelImpago(mismo)).toBe('mandado');
  });

  it('si no se puede desapuntar, ese aviso se pierde antes que repetirse', async () => {
    await impagada();
    await base.ejecutar(`
      create function no_borrar() returns trigger language plpgsql as $$
      begin raise exception 'no'; end $$;
      create trigger no_borrar before delete on avisos_de_cobro
      for each row execute function no_borrar();
    `);
    try {
      correo.send.mockResolvedValueOnce(false);
      const mismo = { evento: 'evt_1', subscriptionId: 'sub_1', ahora: HOY };

      expect(await avisar.avisarDelImpago(mismo)).toBe('no-ha-salido');
      expect(await avisar.avisarDelImpago(mismo)).toBe('ya-avisado');
    } finally {
      await base.ejecutar('drop trigger no_borrar on avisos_de_cobro; drop function no_borrar();');
    }
  });

  it('con la base rota no se manda nada', async () => {
    await impagada();

    await base.ejecutar('alter table avisos_de_cobro rename to avisos_escondidos');
    try {
      expect(await avisar.avisarDelImpago({ evento: 'evt_1', subscriptionId: 'sub_1' })).toBe(
        'no-ha-salido',
      );
    } finally {
      await base.ejecutar('alter table avisos_escondidos rename to avisos_de_cobro');
    }

    await base.ejecutar('alter table users rename to users_escondida');
    try {
      expect(await avisar.avisarDelImpago({ evento: 'evt_1', subscriptionId: 'sub_1' })).toBe(
        'no-ha-salido',
      );
    } finally {
      await base.ejecutar('alter table users_escondida rename to users');
    }

    expect(correo.send).not.toHaveBeenCalled();
  });
});

describe('lo que dice el correo', () => {
  const desde = new Date('2026-11-10T09:00:00Z');

  it('un día, en singular', () => {
    const carta = avisar.cartaDelImpago({
      to: 'a@b.c',
      impagadaDesde: desde,
      ahora: new Date(desde.getTime() + 6.5 * DIA),
    });
    expect(carta.text).toContain('un día más, hasta el 17 de noviembre');
  });

  it('pasado el plazo, que funciona como la gratis hasta que se cobre', () => {
    const carta = avisar.cartaDelImpago({
      to: 'a@b.c',
      impagadaDesde: desde,
      ahora: new Date(desde.getTime() + 8 * DIA),
    });
    expect(carta.text).toContain('ya ha pasado');
    expect(carta.text).not.toContain('días más');
  });
});
