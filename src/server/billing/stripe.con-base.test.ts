import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { levantarBaseDePrueba, type BaseDePrueba } from '../db/para-tests';
import type * as Contratos from '../contratos';
import type * as Users from '../users';
import type * as Stripe from './stripe';

/**
 * **Desistir y borrar la cuenta a la vez devuelven una sola vez**, contra Postgres
 * de verdad y un Stripe de mentira que tarda en contestar.
 *
 * Lo encontró la revisión: los dos calculaban lo no usado con lo devuelto hasta
 * entonces —nada— y los dos lo devolvían, con claves de idempotencia distintas
 * porque llevaban el motivo. Lo que lo para es el candado de la cuenta
 * (`reembolsos.ts`), y eso solo se ve con una base delante y las dos peticiones
 * cruzándose de verdad.
 *
 * El Stripe de mentira **no deduplica por clave** a propósito: así lo que se mide
 * es el candado, y no la red de debajo. Lo que contesta tiene la forma de su
 * documentación para la versión fijada; que Stripe lo acepte no lo dice este test
 * (`docs/PARA-PUBLICAR.md`).
 */

let base: BaseDePrueba;
let users: typeof Users;
let contratos: typeof Contratos;
let StripeBilling: (typeof Stripe)['StripeBilling'];

const DIA = 24 * 60 * 60 * 1000;
let reembolsos: { amount: number; clave: string }[];
let cancelada: boolean;
/** Stripe corta, pero la respuesta no llega: se agota el tiempo. */
let corteSinRespuesta: boolean;
/** Consultar la suscripción falla. */
let consultaCaida: boolean;
const fetchFalso = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

/** Lo que tarda Stripe: lo bastante para que las dos peticiones se crucen. */
const tarda = () => new Promise((resuelve) => setTimeout(resuelve, 5));

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  users = await import('../users');
  contratos = await import('../contratos');
  ({ StripeBilling } = await import('./stripe'));
});
afterAll(async () => {
  await base.cerrar();
});

beforeEach(async () => {
  await base.limpiar();
  reembolsos = [];
  cancelada = false;
  corteSinRespuesta = false;
  consultaCaida = false;
  const ahora = Date.now() / 1000;
  fetchFalso.mockReset();
  fetchFalso.mockImplementation(async (url, init) => {
    await tarda();
    const { pathname } = new URL(url);
    const metodo = init?.method ?? 'GET';
    if (pathname === '/v1/subscriptions/sub_1' && metodo === 'DELETE') {
      cancelada = true;
      if (corteSinRespuesta) {
        throw new DOMException('se ha agotado el tiempo', 'TimeoutError');
      }
      return Response.json({ id: 'sub_1', object: 'subscription', status: 'canceled' });
    }
    if (pathname === '/v1/subscriptions/sub_1') {
      return consultaCaida
        ? Response.json({ error: { type: 'api_error' } }, { status: 500 })
        : Response.json({
            id: 'sub_1',
            object: 'subscription',
            status: cancelada ? 'canceled' : 'active',
          });
    }
    if (pathname === '/v1/invoices') {
      return Response.json({
        object: 'list',
        data: [
          {
            id: 'in_1',
            object: 'invoice',
            lines: {
              object: 'list',
              data: [
                {
                  period: {
                    start: Math.floor(ahora - 86_400),
                    end: Math.floor(ahora + 29 * 86_400),
                  },
                },
              ],
            },
          },
        ],
      });
    }
    if (pathname === '/v1/invoice_payments') {
      return Response.json({
        object: 'list',
        data: [{ amount_paid: 4990, payment: { type: 'payment_intent', payment_intent: 'pi_1' } }],
      });
    }
    if (pathname === '/v1/refunds' && metodo === 'POST') {
      const pedido = new URLSearchParams(init?.body as string);
      reembolsos.push({
        amount: Number(pedido.get('amount')),
        clave: (init?.headers as Record<string, string>)['Idempotency-Key'] ?? '',
      });
      return Response.json({ id: `re_${reembolsos.length}`, object: 'refund' });
    }
    if (pathname === '/v1/refunds') {
      return Response.json({
        object: 'list',
        data: reembolsos.map((r) => ({ amount: r.amount, status: 'succeeded' })),
      });
    }
    return Response.json({ error: { code: 'resource_missing' } }, { status: 404 });
  });
  vi.stubGlobal('fetch', fetchFalso);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Una cuenta que paga `sub_1` desde ayer, con su pedido dado de alta. */
async function cuentaQuePaga(): Promise<string> {
  const creada = await users.createUser({
    mayorDe14: true,
    email: 'paga@b.c',
    password: 'unaContrasenaLarga',
  });
  if (creada.kind !== 'ok') {
    throw new Error(creada.kind);
  }
  const userId = creada.user.id;
  await users.vincularSuscripcion(userId, {
    plan: 'medio',
    customerId: 'cus_1',
    subscriptionId: 'sub_1',
  });
  const ayer = new Date(Date.now() - DIA);
  const pedido = await contratos.apuntarPedido({
    userId,
    plan: 'medio',
    periodo: 'mensual',
    condiciones: 'x',
    ahora: ayer,
  });
  await contratos.vincularSesion(pedido!, 'cs_1');
  await contratos.darDeAlta({ sesion: 'cs_1', suscripcion: 'sub_1', ahora: ayer });
  return userId;
}

describe('desistir y borrar a la vez', () => {
  it('cortan una vez y devuelven una vez', async () => {
    const userId = await cuentaQuePaga();

    const [desistido, borrado] = await Promise.all([
      StripeBilling.desistir({ userId }),
      StripeBilling.cancel({ userId }),
    ]);

    expect(reembolsos).toHaveLength(1);
    expect(cancelada).toBe(true);
    // Uno lo ha hecho, y el otro ha oído que había otro en curso.
    expect([desistido.kind === 'hecho', borrado.ok].filter(Boolean)).toHaveLength(1);
    // Nada queda debido ni con el candado puesto: el siguiente intento entra.
    const { db } = await import('../db/client');
    const { users: tabla } = await import('../db/schema');
    const filas = await db()!
      .select({ debe: tabla.reembolsoPendiente, candado: tabla.reembolsoEnCursoDesde })
      .from(tabla);
    expect(filas).toEqual([{ debe: null, candado: null }]);

    // Y repetir el que perdió no devuelve otra vez: ya no hay nada que devolver.
    expect(await StripeBilling.cancel({ userId })).toEqual({ ok: true });
    expect(reembolsos).toHaveLength(1);
  });

  it('dos borrados a la vez, tampoco', async () => {
    const userId = await cuentaQuePaga();

    await Promise.all([StripeBilling.cancel({ userId }), StripeBilling.cancel({ userId })]);

    expect(reembolsos).toHaveLength(1);
  });
});

/**
 * **Un corte que contesta mal no pierde la devolución**, por ninguno de los tres
 * caminos. Stripe corta y la respuesta no llega —un tiempo agotado—: antes se
 * borraba lo apuntado, y entonces borrar acababa «hecho» sin devolver nada, el
 * aviso de baja no encontraba a quién devolver y desistir, soltado, contestaba
 * `fuera-de-plazo`.
 */
describe('cortar contesta mal y Stripe sí ha cortado', () => {
  async function loApuntado(userId: string) {
    const { reembolsoPendiente } = await import('../reembolsos');
    return reembolsoPendiente(userId);
  }

  it('al borrar, se pregunta, se ve cancelada y se devuelve', async () => {
    const userId = await cuentaQuePaga();
    corteSinRespuesta = true;

    expect(await StripeBilling.cancel({ userId })).toEqual({ ok: true });
    expect(cancelada).toBe(true);
    expect(reembolsos).toHaveLength(1);
    expect(reembolsos[0]!.amount).toBeGreaterThan(0);
  });

  it('sin poder preguntar, no se borra y lo apuntado lo salda el aviso de baja', async () => {
    const userId = await cuentaQuePaga();
    corteSinRespuesta = true;
    consultaCaida = true;

    expect(await StripeBilling.cancel({ userId })).toEqual({ ok: false });
    expect(reembolsos).toHaveLength(0);
    expect(await loApuntado(userId)).toMatchObject({ suscripcion: 'sub_1', motivo: 'baja' });

    // Llega `customer.subscription.deleted`, cuando Stripe ya contesta: el webhook
    // baja el plan y salda.
    corteSinRespuesta = false;
    consultaCaida = false;
    const { saldarReembolsoDe } = await import('./stripe');
    await users.soltarSuscripcion(userId);
    expect(await saldarReembolsoDe('sub_1')).toBe('hecho');
    expect(reembolsos).toHaveLength(1);
    expect(await loApuntado(userId)).toBeNull();

    // Y volver a borrar ya no tiene nada que devolver, y no devuelve otra vez.
    expect(await StripeBilling.cancel({ userId })).toEqual({ ok: true });
    expect(reembolsos).toHaveLength(1);
  });

  it('al desistir, no se suelta el desistimiento: el aviso de baja devuelve y queda desistido', async () => {
    const userId = await cuentaQuePaga();
    corteSinRespuesta = true;
    consultaCaida = true;

    expect(await StripeBilling.desistir({ userId })).toEqual({ kind: 'error' });

    // Cuando Stripe ya contesta.
    corteSinRespuesta = false;
    consultaCaida = false;
    const { saldarReembolsoDe } = await import('./stripe');
    await users.soltarSuscripcion(userId);
    expect(await saldarReembolsoDe('sub_1')).toBe('hecho');
    expect(reembolsos).toHaveLength(1);

    const { db } = await import('../db/client');
    const { contratos: tabla } = await import('../db/schema');
    const [contrato] = await db()!.select({ desistido: tabla.desistidoEn }).from(tabla);
    expect(contrato!.desistido).not.toBeNull();
    // Volver a pulsar: ya lo hizo, y ya está devuelto.
    expect(await StripeBilling.desistir({ userId })).toEqual({ kind: 'fuera-de-plazo' });
    expect(reembolsos).toHaveLength(1);
  });

  it('al desistir, volver a pulsar con el corte a medias lo termina y devuelve', async () => {
    const userId = await cuentaQuePaga();
    corteSinRespuesta = true;
    consultaCaida = true;
    expect(await StripeBilling.desistir({ userId })).toEqual({ kind: 'error' });

    corteSinRespuesta = false;
    consultaCaida = false;
    const hecho = await StripeBilling.desistir({ userId });
    expect(hecho.kind).toBe('hecho');
    expect(reembolsos).toHaveLength(1);
  });
});
