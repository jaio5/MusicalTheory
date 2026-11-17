import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { devolverLoNoUsado } from './reembolso';

/**
 * Devolver lo no usado, contra un Stripe de mentira que contesta con la forma de
 * su documentación para la versión fijada: facturas con `lines.data[].period`,
 * pagos de factura con `payment.payment_intent` y reembolsos con `amount` y
 * `status`. **Que Stripe acepte estas peticiones no lo dice este test**
 * (`docs/PARA-PUBLICAR.md`).
 *
 * Lo que sí dice es lo que cuesta dinero si sale mal: que se devuelve la parte de
 * los días que faltan, que no se devuelve dos veces y que una respuesta rara no
 * devuelve nada a ciegas.
 */

const DIA = 24 * 60 * 60;
const INICIO = 1_800_000_000;
const AHORA = new Date((INICIO + 4.5 * DIA) * 1000);

const fetchFalso = vi.fn();
let reembolsos: { amount: number; status: string; pi?: string | null }[];
let facturas: unknown[];
let pagos: unknown[];
let fallaEn: string | null;

function contesta(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function factura(id: string, inicio: number, fin: number) {
  return {
    id,
    object: 'invoice',
    lines: { object: 'list', data: [{ period: { start: inicio, end: fin } }] },
  };
}

beforeEach(() => {
  reembolsos = [];
  facturas = [factura('in_1', INICIO, INICIO + 30 * DIA)];
  pagos = [{ amount_paid: 499, payment: { type: 'payment_intent', payment_intent: 'pi_1' } }];
  fallaEn = null;
  fetchFalso.mockReset();
  fetchFalso.mockImplementation(async (url: string, init: RequestInit) => {
    const ruta = new URL(url).pathname;
    if (fallaEn !== null && ruta.startsWith(fallaEn)) {
      return contesta({ error: {} }, 500);
    }
    if (ruta === '/v1/invoices') {
      return contesta({ object: 'list', data: facturas });
    }
    if (ruta === '/v1/invoice_payments') {
      // La segunda factura, con su propio pago: cada cobro tiene su `payment_intent`.
      const deLaSegunda = new URL(url).searchParams.get('invoice') === 'in_2';
      return contesta({
        object: 'list',
        data: deLaSegunda
          ? [{ amount_paid: 499, payment: { type: 'payment_intent', payment_intent: 'pi_2' } }]
          : pagos,
      });
    }
    if (ruta === '/v1/refunds' && init.method === 'POST') {
      const pedido = new URLSearchParams(init.body as string);
      reembolsos.push({
        amount: Number(pedido.get('amount')),
        status: 'succeeded',
        pi: pedido.get('payment_intent'),
      });
      return contesta({ id: 're_1', object: 'refund' });
    }
    const de = new URL(url).searchParams.get('payment_intent');
    return contesta({
      object: 'list',
      data: reembolsos.filter((r) => r.pi === undefined || r.pi === de),
    });
  });
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function peticiones(metodo: string) {
  return fetchFalso.mock.calls.filter(
    ([, init]) => ((init as RequestInit).method ?? 'GET') === metodo,
  );
}

describe('lo que se devuelve', () => {
  it('la parte de los días que faltan, con clave de idempotencia', async () => {
    // Cinco días tenidos de treinta: se devuelven 25/30 de 4,99 €.
    expect(
      await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'desistimiento' }),
    ).toEqual({ kind: 'ok', devuelto: 415 });

    const [url, init] = peticiones('POST')[0] as [string, RequestInit];
    expect(url).toBe('https://api.stripe.com/v1/refunds');
    const cuerpo = new URLSearchParams(init.body as string);
    expect(cuerpo.get('payment_intent')).toBe('pi_1');
    expect(cuerpo.get('amount')).toBe('415');
    expect(cuerpo.get('metadata[motivo]')).toBe('desistimiento');
    expect((init.headers as Record<string, string>)['Idempotency-Key']).toBe('reembolso-pi_1-0-0');
    // Las facturas, de esa suscripción y solo las cobradas.
    const facturasUrl = new URL(fetchFalso.mock.calls[0]![0] as string);
    expect(facturasUrl.searchParams.get('subscription')).toBe('sub_1');
    expect(facturasUrl.searchParams.get('status')).toBe('paid');
  });

  it('la clave no depende del motivo ni del importe: desistir y borrar a la vez chocan', async () => {
    // Los dos calculan con nada devuelto todavía, uno un día después que el otro:
    // importes distintos, motivos distintos. Stripe tiene que ver la misma clave.
    await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'desistimiento' });
    reembolsos = [];
    await devolverLoNoUsado({
      suscripcion: 'sub_1',
      ahora: new Date(AHORA.getTime() + DIA * 1000),
      motivo: 'baja',
    });

    const [primera, segunda] = peticiones('POST') as [string, RequestInit][];
    const clave = (p: [string, RequestInit]) =>
      (p[1].headers as Record<string, string>)['Idempotency-Key'];
    expect(new URLSearchParams(primera![1].body as string).get('amount')).not.toBe(
      new URLSearchParams(segunda![1].body as string).get('amount'),
    );
    expect(clave(primera!)).toBe(clave(segunda!));
  });

  it('no devuelve dos veces: lo ya devuelto se resta, y lo fallido no cuenta', async () => {
    await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' });
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'ok', devuelto: 0 },
    );
    expect(peticiones('POST')).toHaveLength(1);

    reembolsos = [
      { amount: 100, status: 'succeeded' },
      { amount: 400, status: 'failed' },
      { amount: 50, status: 'canceled' },
    ];
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'ok', devuelto: 315 },
    );
  });

  /**
   * **Una respuesta guardada no se repite**: con el pago y lo ya devuelto como
   * clave, un reembolso que pasó a `failed` dejaba lo devuelto igual que antes de
   * pedirlo, y el siguiente intento llevaba la clave del fallido. Stripe guarda la
   * respuesta de una clave un día: contestaba la de entonces sin devolver nada.
   */
  it('un reembolso fallido de antes cambia la clave, aunque lo devuelto sea el mismo', async () => {
    reembolsos = [{ amount: 415, status: 'failed' }];
    await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' });
    const [, init] = peticiones('POST')[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['Idempotency-Key']).toBe('reembolso-pi_1-0-1');
  });

  it('una factura cuyos días ya pasaron, o sin periodo ni id, no devuelve nada', async () => {
    facturas = [
      factura('in_viejo', INICIO - 30 * DIA, INICIO),
      { id: 'in_sin_lineas', lines: { data: [] } },
      { id: 'in_sin_lista' },
      { lines: { data: [{ period: { start: INICIO, end: INICIO + DIA * 30 } }] } },
      { id: 'in_raro', lines: { data: [{ period: { start: 'x', end: null } }, null] } },
    ];
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'ok', devuelto: 0 },
    );
    expect(peticiones('POST')).toHaveLength(0);
  });

  it('con un cambio de plan, cada factura con su tramo', async () => {
    // La del prorrateo paga de mitad del mes al final: 15 días, de los que van 0.
    facturas = [
      factura('in_1', INICIO, INICIO + 30 * DIA),
      factura('in_2', INICIO + 15 * DIA, INICIO + 30 * DIA),
    ];
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'ok', devuelto: 415 + 499 },
    );
  });

  it('un pago sin `payment_intent` se salta', async () => {
    pagos = [{ amount_paid: 499, payment: { type: 'charge' } }, { amount_paid: 'x' }];
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'ok', devuelto: 0 },
    );
  });

  it('pagado cero no devuelve nada', async () => {
    pagos = [{ amount_paid: 0, payment: { payment_intent: 'pi_1' } }];
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'ok', devuelto: 0 },
    );
  });
});

describe('si Stripe no contesta, no se sabe, y se dice qué falta', () => {
  const TODO = { pago: null, importe: null, moneda: null, fallo: null };

  it('sin las facturas, falta todo', async () => {
    fallaEn = '/v1/invoices';
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'no-se-sabe', sinDevolver: [TODO] },
    );
  });

  it('sin los pagos de una factura, falta esa, con su moneda', async () => {
    facturas = [{ ...factura('in_1', INICIO, INICIO + 30 * DIA), currency: 'eur' }];
    fallaEn = '/v1/invoice_payments';
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'no-se-sabe', sinDevolver: [{ ...TODO, moneda: 'eur' }] },
    );
  });

  it('sin lo ya devuelto de un pago, falta ese pago, sin importe', async () => {
    fallaEn = '/v1/refunds';
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'no-se-sabe', sinDevolver: [{ ...TODO, pago: 'pi_1' }] },
    );
  });

  /**
   * **Un pago que no se deja devolver no para los demás**, y de él se sabe qué
   * faltaba y por qué: es lo que se apunta para devolverlo a mano si la cuenta se
   * borra igualmente (adr/0183).
   */
  it('si un reembolso no sale, los demás sí, y del que falta se sabe cuánto y por qué', async () => {
    facturas = [
      factura('in_1', INICIO, INICIO + 30 * DIA),
      factura('in_2', INICIO + 15 * DIA, INICIO + 30 * DIA),
    ];
    pagos = [{ amount_paid: 499, currency: 'eur', payment: { payment_intent: 'pi_1' } }];
    const normal = fetchFalso.getMockImplementation()!;
    fetchFalso.mockImplementation(async (url: string, init: RequestInit) => {
      const pedido = new URLSearchParams((init.body as string | undefined) ?? '');
      if (init.method === 'POST' && pedido.get('payment_intent') === 'pi_1') {
        return contesta({ error: { code: 'charge_disputed', message: 'x' } }, 400);
      }
      return normal(url, init);
    });
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      {
        kind: 'no-se-sabe',
        sinDevolver: [{ pago: 'pi_1', importe: 415, moneda: 'eur', fallo: 'charge_disputed' }],
      },
    );
    expect(reembolsos).toEqual([{ amount: 499, status: 'succeeded', pi: 'pi_2' }]);
  });

  it('un reembolso sin respuesta falta sin código', async () => {
    fetchFalso.mockImplementationOnce(async () => contesta({ object: 'list', data: facturas }));
    fetchFalso.mockImplementationOnce(async () => contesta({ object: 'list', data: pagos }));
    fetchFalso.mockImplementationOnce(async () => contesta({ object: 'list', data: [] }));
    fetchFalso.mockImplementationOnce(async () => {
      throw new DOMException('se ha agotado el tiempo', 'TimeoutError');
    });
    expect(await devolverLoNoUsado({ suscripcion: 'sub_1', ahora: AHORA, motivo: 'baja' })).toEqual(
      { kind: 'no-se-sabe', sinDevolver: [{ ...TODO, pago: 'pi_1', importe: 415 }] },
    );
  });
});
