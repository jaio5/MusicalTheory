import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * El cobrador de Stripe, que nunca se ha ejecutado contra Stripe.
 *
 * **Y por eso mismo esto tiene un límite que conviene decir**: lo que se prueba
 * es la petición que se construye —la dirección, el formato del cuerpo, qué
 * campos viajan— y qué se hace con lo que conteste. Que Stripe acepte esa
 * petición no lo puede decir un test: eso pide una clave de pruebas y está
 * anotado en `docs/PARA-PUBLICAR.md`.
 *
 * Aun así vale la pena, porque los fallos que se pueden cometer aquí no son de
 * Stripe sino nuestros, y tres los encontró la auditoría: cancelar sin decírselo
 * a Stripe —seguía cobrando—, abrir otro Checkout teniendo ya suscripción —cobraba
 * dos veces— y poner el identificador de la cuenta en la sesión y no en la
 * suscripción. **Lo que contesta Stripe aquí tiene la forma de su documentación**
 * (`docs.stripe.com/api`): una suscripción trae `customer`, `status` e
 * `items.data[].price`, y nada que no traiga de verdad.
 */

type Cuenta = { customerId: string | null; subscriptionId: string | null } | null;
const suscripcionDe = vi.fn<(userId: string) => Promise<Cuenta>>();
const soltarSuscripcion = vi.fn<(userId: string) => Promise<string>>();

vi.mock('../users', () => ({
  suscripcionDe: (u: string) => suscripcionDe(u),
  soltarSuscripcion: (u: string) => soltarSuscripcion(u),
}));
vi.mock('../app-url', () => ({ appUrl: () => 'https://caos.test' }));

// Los pedidos se prueban contra la base en `contratos.test.ts`, y lo que se
// devuelve en `reembolso.test.ts`: aquí solo importa cuándo se llaman.
const vincularSesion = vi.fn<(id: string, sesion: string) => Promise<boolean>>();
const contratoParaDesistir = vi.fn();
const reclamarDesistimiento = vi.fn<(id: string, ahora: Date) => Promise<boolean | null>>();
const soltarDesistimiento = vi.fn<(id: string) => Promise<void>>();
vi.mock('../contratos', () => ({
  vincularSesion: (id: string, sesion: string) => vincularSesion(id, sesion),
  contratoParaDesistir: (...a: unknown[]) => contratoParaDesistir(...a),
  reclamarDesistimiento: (id: string, ahora: Date) => reclamarDesistimiento(id, ahora),
  soltarDesistimiento: (id: string) => soltarDesistimiento(id),
}));
const devolverLoNoUsado = vi.fn();
vi.mock('./reembolso', () => ({ devolverLoNoUsado: (i: unknown) => devolverLoNoUsado(i) }));

const {
  StripeBilling,
  accesoDe,
  cancelarEnStripe,
  planOfPrice,
  stripeConfigured,
  suscripcionEnStripe,
  variableDelPrecio,
  VERSION_DE_STRIPE,
} = await import('./stripe');

const fetchFalso = vi.fn();

/** Lo que devolvería Stripe. */
function contesta(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** La última petición que se le hizo a Stripe, ya interpretada. */
function ultimaPeticion() {
  const [url, init] = fetchFalso.mock.calls.at(-1) as [string, RequestInit];
  const body =
    typeof init.body === 'string' ? new URLSearchParams(init.body) : new URLSearchParams();
  return { url, init, body, headers: init.headers as Record<string, string> };
}

/** Una suscripción como la devuelve `GET /v1/subscriptions/:id`, recortada. */
function suscripcion(status: string, price = 'price_medio') {
  return {
    id: 'sub_1',
    object: 'subscription',
    customer: 'cus_1',
    status,
    metadata: { userId: 'u1', plan: 'medio' },
    items: {
      object: 'list',
      data: [{ id: 'si_1', object: 'subscription_item', price: { id: price, object: 'price' } }],
    },
  };
}

beforeEach(() => {
  fetchFalso.mockReset();
  suscripcionDe.mockReset();
  suscripcionDe.mockResolvedValue({ customerId: null, subscriptionId: null });
  soltarSuscripcion.mockReset();
  soltarSuscripcion.mockResolvedValue('ok');
  vincularSesion.mockReset();
  vincularSesion.mockResolvedValue(true);
  contratoParaDesistir.mockReset();
  contratoParaDesistir.mockResolvedValue(null);
  reclamarDesistimiento.mockReset();
  reclamarDesistimiento.mockResolvedValue(true);
  soltarDesistimiento.mockReset();
  devolverLoNoUsado.mockReset();
  devolverLoNoUsado.mockResolvedValue({ kind: 'ok', devuelto: 0 });
  vi.stubGlobal('fetch', fetchFalso);
  process.env['STRIPE_SECRET_KEY'] = 'sk_test_loquesea';
  process.env['STRIPE_PRICE_BASICO'] = 'price_basico';
  process.env['STRIPE_PRICE_MEDIO'] = 'price_medio';
  process.env['STRIPE_PRICE_BASICO_ANUAL'] = 'price_basico_anual';
  process.env['STRIPE_PRICE_MEDIO_ANUAL'] = 'price_medio_anual';
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of [
    'STRIPE_SECRET_KEY',
    'STRIPE_PRICE_BASICO',
    'STRIPE_PRICE_MEDIO',
    'STRIPE_PRICE_BASICO_ANUAL',
    'STRIPE_PRICE_MEDIO_ANUAL',
  ]) {
    delete process.env[k];
  }
});

describe('estar configurado', () => {
  it('pide la clave y los cuatro precios, también los anuales', () => {
    expect(stripeConfigured()).toBe(true);

    delete process.env['STRIPE_PRICE_MEDIO'];
    expect(stripeConfigured()).toBe(false);
    process.env['STRIPE_PRICE_MEDIO'] = 'price_medio';

    // La pantalla ofrece el anual siempre: sin su precio no se cobra nada.
    delete process.env['STRIPE_PRICE_BASICO_ANUAL'];
    expect(stripeConfigured()).toBe(false);
    process.env['STRIPE_PRICE_BASICO_ANUAL'] = 'price_basico_anual';

    delete process.env['STRIPE_SECRET_KEY'];
    expect(stripeConfigured()).toBe(false);
  });
});

describe('de qué plan es un precio', () => {
  it('traduce los cuatro, al mes y al año, y solo esos', () => {
    expect(planOfPrice('price_basico')).toBe('basico');
    expect(planOfPrice('price_medio')).toBe('medio');
    expect(planOfPrice('price_basico_anual')).toBe('basico');
    expect(planOfPrice('price_medio_anual')).toBe('medio');
    // El de Pro, que ya no se vende (adr/0104), no es de ningún plan.
    expect(planOfPrice('price_pro')).toBeNull();
    expect(planOfPrice('')).toBeNull();
    expect(planOfPrice('price_inventado')).toBeNull();
    expect(planOfPrice(42)).toBeNull();
  });
});

describe('qué hace con el plan cada estado de la suscripción', () => {
  it('lo da, lo quita o espera, como dice la guía de Stripe', () => {
    expect(accesoDe('active')).toBe('dar');
    expect(accesoDe('trialing')).toBe('dar');
    // El cobro ha fallado y Stripe lo reintenta: se avisa, no se corta.
    expect(accesoDe('past_due')).toBe('esperar');
    expect(accesoDe('incomplete')).toBe('esperar');
    for (const fuera of ['canceled', 'unpaid', 'incomplete_expired', 'paused']) {
      expect(accesoDe(fuera), fuera).toBe('quitar');
    }
    // Un estado que no conocemos no da ni quita nada.
    expect(accesoDe('inventado')).toBe('esperar');
    expect(accesoDe(undefined)).toBe('esperar');
  });
});

/**
 * Lo que el webhook le pregunta a Stripe antes de dar un plan: cómo está la
 * suscripción **ahora**, que un aviso reintentado puede llegar después de la
 * baja.
 */
describe('cómo está hoy una suscripción', () => {
  it('viva, con el plan del precio que cobra', async () => {
    fetchFalso.mockResolvedValue(contesta(suscripcion('active', 'price_medio_anual')));

    expect(await suscripcionEnStripe('sub_1')).toEqual({
      kind: 'viva',
      status: 'active',
      plan: 'medio',
    });
    const { url, init } = ultimaPeticion();
    expect(url).toBe('https://api.stripe.com/v1/subscriptions/sub_1');
    expect(init.method).toBeUndefined();
  });

  it('viva con un precio que no es de ningún plan, o sin elementos: sin plan', async () => {
    fetchFalso.mockResolvedValueOnce(contesta(suscripcion('past_due', 'price_otro')));
    expect(await suscripcionEnStripe('sub_1')).toEqual({
      kind: 'viva',
      status: 'past_due',
      plan: null,
    });

    fetchFalso.mockResolvedValueOnce(contesta({ ...suscripcion('active'), items: undefined }));
    expect(await suscripcionEnStripe('sub_1')).toMatchObject({ kind: 'viva', plan: null });
  });

  it('terminada si está cancelada, caducada sin pagar o Stripe ya no la tiene', async () => {
    for (const estado of ['canceled', 'incomplete_expired']) {
      fetchFalso.mockResolvedValueOnce(contesta(suscripcion(estado)));
      expect(await suscripcionEnStripe('sub_1'), estado).toEqual({ kind: 'terminada' });
    }
    fetchFalso.mockResolvedValueOnce(
      contesta({ error: { type: 'invalid_request_error', code: 'resource_missing' } }, 404),
    );
    expect(await suscripcionEnStripe('sub_1')).toEqual({ kind: 'terminada' });
  });

  it('sin red, con un error de Stripe o sin estado, no se sabe', async () => {
    fetchFalso.mockRejectedValueOnce(new Error('sin red'));
    expect(await suscripcionEnStripe('sub_1')).toEqual({ kind: 'no-se-sabe' });

    fetchFalso.mockResolvedValueOnce(contesta({ error: { type: 'api_error' } }, 500));
    expect(await suscripcionEnStripe('sub_1')).toEqual({ kind: 'no-se-sabe' });

    fetchFalso.mockResolvedValueOnce(contesta({ id: 'sub_1', object: 'subscription' }));
    expect(await suscripcionEnStripe('sub_1')).toEqual({ kind: 'no-se-sabe' });
  });

  // El webhook tiene su propio secreto, y puede estar puesto sin la clave de la
  // API: entonces Stripe contesta 401, y eso tampoco da ni quita nada.
  it('sin clave se pregunta igual, y el 401 es no saber', async () => {
    delete process.env['STRIPE_SECRET_KEY'];
    fetchFalso.mockResolvedValue(contesta({ error: { type: 'invalid_request_error' } }, 401));

    expect(await suscripcionEnStripe('sub_1')).toEqual({ kind: 'no-se-sabe' });
    expect(ultimaPeticion().headers['Authorization']).toBe('Bearer ');
  });

  /**
   * **La versión va fijada en cada petición.** Sin ella Stripe contesta con la de
   * la cuenta, y la forma de una factura o de un cargo cambia según cuál sea: el
   * grafo que recorre el webhook dejaría de encontrar la suscripción.
   */
  it('con la versión de la API fijada, la misma con la que se leen los avisos', async () => {
    fetchFalso.mockResolvedValue(contesta(suscripcion('active')));

    await suscripcionEnStripe('sub_1');
    expect(ultimaPeticion().headers['Stripe-Version']).toBe(VERSION_DE_STRIPE);

    await cancelarEnStripe('sub_1');
    expect(ultimaPeticion().headers['Stripe-Version']).toBe(VERSION_DE_STRIPE);
  });
});

describe('cancelar una suscripción que sobra', () => {
  it('con DELETE, y dice si ha dejado de cobrar', async () => {
    fetchFalso.mockResolvedValueOnce(contesta(suscripcion('canceled')));
    expect(await cancelarEnStripe('sub_2')).toBe(true);
    const { url, init } = ultimaPeticion();
    expect(url).toBe('https://api.stripe.com/v1/subscriptions/sub_2');
    expect(init.method).toBe('DELETE');

    fetchFalso.mockResolvedValueOnce(contesta({ error: { code: 'resource_missing' } }, 404));
    expect(await cancelarEnStripe('sub_2')).toBe(true);

    fetchFalso.mockResolvedValueOnce(contesta({ error: { type: 'api_error' } }, 500));
    expect(await cancelarEnStripe('sub_2')).toBe(false);
  });
});

describe('empezar a pagar sin suscripción', () => {
  it('manda un formulario, no JSON', async () => {
    // La API de Stripe no acepta JSON en el cuerpo. Es el fallo más fácil de
    // cometer y el que solo se ve al probarlo de verdad.
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });

    const { headers } = ultimaPeticion();
    expect(headers['Content-Type']).toBe('application/x-www-form-urlencoded');
  });

  it('el identificador de la cuenta viaja en la sesión y en la suscripción', async () => {
    // En la sesión, para el aviso de pago; en la suscripción, porque los avisos
    // de después —baja, cambio— llegan con ella y no con la sesión.
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });

    const { url, body } = ultimaPeticion();
    expect(url).toBe('https://api.stripe.com/v1/checkout/sessions');
    expect(body.get('mode')).toBe('subscription');
    expect(body.get('client_reference_id')).toBe('u1');
    expect(body.get('metadata[userId]')).toBe('u1');
    expect(body.get('metadata[plan]')).toBe('medio');
    expect(body.get('subscription_data[metadata][userId]')).toBe('u1');
    expect(body.get('subscription_data[metadata][plan]')).toBe('medio');
    expect(body.get('line_items[0][price]')).toBe('price_medio');
    expect(body.get('customer_email')).toBe('a@b.c');
    expect(body.has('customer')).toBe(false);
  });

  /**
   * **Stripe como vendedora oficial** (adr/0105). Sin `managed_payments[enabled]`
   * la sesión es una venta normal: el IVA de cada país sería nuestro. La guía
   * pide además una versión de la API `2025-03-31.basil` o posterior, y quitar
   * lo que la vendedora controla: impuestos y métodos de pago.
   */
  it('vende Stripe: con Managed Payments, la versión fijada y nada de lo que choca', async () => {
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });

    const { body, headers } = ultimaPeticion();
    expect(body.get('managed_payments[enabled]')).toBe('true');
    expect(headers['Stripe-Version']).toBe(VERSION_DE_STRIPE);
    expect(VERSION_DE_STRIPE >= '2025-03-31').toBe(true);
    for (const campo of body.keys()) {
      expect(campo).not.toMatch(
        /^(automatic_tax|tax_id_collection|payment_method_types|payment_method_configuration|customer_update|adaptive_pricing|invoice_creation)/,
      );
    }
  });

  it('al año cobra el precio anual del mismo plan, y lo apunta', async () => {
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'basico',
      periodo: 'anual',
      pedido: 'p1',
    });

    const { body } = ultimaPeticion();
    expect(body.get('line_items[0][price]')).toBe('price_basico_anual');
    expect(body.get('metadata[plan]')).toBe('basico');
    expect(body.get('metadata[periodo]')).toBe('anual');
    expect(body.get('subscription_data[metadata][periodo]')).toBe('anual');
  });

  it('el nombre de la variable sale del plan y del periodo', () => {
    expect(variableDelPrecio('medio', 'mensual')).toBe('STRIPE_PRICE_MEDIO');
    expect(variableDelPrecio('basico', 'anual')).toBe('STRIPE_PRICE_BASICO_ANUAL');
  });

  it('quien ya pagó alguna vez vuelve con su cliente, no con otro nuevo', async () => {
    // Con `customer_email` Stripe crea un cliente nuevo en cada Checkout, y el
    // portal enseñaría solo las facturas del último.
    suscripcionDe.mockResolvedValue({ customerId: 'cus_viejo', subscriptionId: null });
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });

    const { body } = ultimaPeticion();
    expect(body.get('customer')).toBe('cus_viejo');
    expect(body.has('customer_email')).toBe(false);
  });

  it('devuelve la dirección de pago cuando la hay', async () => {
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_1', url: 'https://pago' }));

    const result = await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });

    expect(result).toEqual({ kind: 'ir-a-pagar', url: 'https://pago' });
  });

  it('y no se cree que ha ido bien cuando no la hay', async () => {
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_123' }));

    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');
  });

  it('si Stripe contesta un error, tampoco', async () => {
    fetchFalso.mockResolvedValue(contesta({ error: { type: 'invalid_request_error' } }, 400));

    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');
  });

  it('si la red se cae, tampoco', async () => {
    fetchFalso.mockRejectedValue(new Error('sin red'));

    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');
  });

  it('un plan sin precio configurado no llega a llamar a Stripe', async () => {
    delete process.env['STRIPE_PRICE_MEDIO'];

    const result = await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });

    expect(result.kind).toBe('error');
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('sin poder leer la cuenta no se abre ningún cobro', async () => {
    // No se sabría si ya paga, y un Checkout a ciegas es como se cobra dos veces.
    suscripcionDe.mockResolvedValue(null);

    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe('cambiar de plan teniendo ya suscripción', () => {
  beforeEach(() => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
  });

  /**
   * **Lo que cobraba dos veces.** Con suscripción viva, otro Checkout crea otra
   * suscripción y la vieja sigue cobrando. Se manda al portal a confirmar el
   * cambio de precio de la que hay.
   */
  it('no abre otro Checkout: manda al portal a confirmar el precio nuevo', async () => {
    fetchFalso
      .mockResolvedValueOnce(contesta(suscripcion('active')))
      .mockResolvedValueOnce(contesta({ object: 'billing_portal.session', url: 'https://portal' }));

    const result = await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });

    expect(result).toEqual({ kind: 'ir-a-pagar', url: 'https://portal' });
    const urls = fetchFalso.mock.calls.map((c) => (c as [string])[0]);
    expect(urls).toEqual([
      'https://api.stripe.com/v1/subscriptions/sub_1',
      'https://api.stripe.com/v1/billing_portal/sessions',
    ]);
    const { body } = ultimaPeticion();
    expect(body.get('customer')).toBe('cus_1');
    expect(body.get('flow_data[type]')).toBe('subscription_update_confirm');
    expect(body.get('flow_data[subscription_update_confirm][subscription]')).toBe('sub_1');
    expect(body.get('flow_data[subscription_update_confirm][items][0][id]')).toBe('si_1');
    expect(body.get('flow_data[subscription_update_confirm][items][0][price]')).toBe('price_medio');
    expect(body.get('flow_data[after_completion][type]')).toBe('redirect');
  });

  it('una suscripción que cobra con retraso también es una suscripción viva', async () => {
    fetchFalso
      .mockResolvedValueOnce(contesta(suscripcion('past_due')))
      .mockResolvedValueOnce(contesta({ url: 'https://portal' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });

    expect(ultimaPeticion().url).toBe('https://api.stripe.com/v1/billing_portal/sessions');
  });

  it('una ya cancelada, o que Stripe no tiene, se paga de nuevo con Checkout', async () => {
    fetchFalso
      .mockResolvedValueOnce(contesta(suscripcion('canceled')))
      .mockResolvedValueOnce(contesta({ id: 'cs_1', url: 'https://pago' }));
    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido: 'p1',
    });
    expect(ultimaPeticion().url).toBe('https://api.stripe.com/v1/checkout/sessions');
    expect(ultimaPeticion().body.get('customer')).toBe('cus_1');

    fetchFalso
      .mockResolvedValueOnce(
        contesta({ error: { type: 'invalid_request_error', code: 'resource_missing' } }, 404),
      )
      .mockResolvedValueOnce(contesta({ id: 'cs_1', url: 'https://pago' }));
    expect(
      await StripeBilling.start({
        userId: 'u1',
        email: 'a@b.c',
        plan: 'medio',
        periodo: 'mensual',
        pedido: 'p1',
      }),
    ).toEqual({
      kind: 'ir-a-pagar',
      url: 'https://pago',
    });
  });

  it('si no se puede consultar la suscripción, no se abre nada', async () => {
    fetchFalso.mockResolvedValueOnce(contesta({ error: {} }, 500));
    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');

    fetchFalso.mockRejectedValueOnce(new Error('sin red'));
    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');
    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });

  it('una suscripción sin cliente o sin elementos no se toca', async () => {
    fetchFalso.mockResolvedValueOnce(contesta({ ...suscripcion('active'), items: { data: [] } }));
    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');

    fetchFalso.mockResolvedValueOnce(contesta({ ...suscripcion('active'), customer: null }));
    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');

    fetchFalso.mockResolvedValueOnce(contesta({ ...suscripcion('active'), items: undefined }));
    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');
    expect(fetchFalso).toHaveBeenCalledTimes(3);
  });

  it('si el portal no devuelve dirección, se dice', async () => {
    fetchFalso
      .mockResolvedValueOnce(contesta(suscripcion('active')))
      .mockResolvedValueOnce(contesta({ error: {} }, 400));

    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');
  });
});

describe('bajar a gratis', () => {
  it('sin suscripción no se paga ni se llama a Stripe: se baja la fila', async () => {
    const result = await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'gratis',
      periodo: 'mensual',
      pedido: 'p1',
    });

    expect(result).toEqual({ kind: 'listo', plan: 'gratis' });
    expect(soltarSuscripcion).toHaveBeenCalledWith('u1');
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  /**
   * **Lo que seguía cobrando.** Cancelar bajaba la fila a gratis y a Stripe no se
   * le decía nada, así que cobraba cada mes a quien ya no tenía nada.
   */
  it('con suscripción, primero se cancela en Stripe y después se baja el plan', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    fetchFalso.mockResolvedValue(contesta(suscripcion('canceled')));

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });

    const { url, init } = ultimaPeticion();
    expect(url).toBe('https://api.stripe.com/v1/subscriptions/sub_1');
    expect(init.method).toBe('DELETE');
    expect(soltarSuscripcion).toHaveBeenCalledWith('u1');
  });

  it('si Stripe no la cancela, el plan no se toca: mejor reintentar que pagar sin plan', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    fetchFalso.mockResolvedValueOnce(contesta({ error: {} }, 500));
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });

    fetchFalso.mockRejectedValueOnce(new Error('sin red'));
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });

    expect(soltarSuscripcion).not.toHaveBeenCalled();
  });

  it('una que Stripe ya no tiene es una cancelada: se baja el plan', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    fetchFalso.mockResolvedValue(contesta({ error: { code: 'resource_missing' } }, 404));

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });
  });

  it('si no se puede leer la cuenta o bajar el plan, se dice', async () => {
    suscripcionDe.mockResolvedValueOnce(null);
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });

    soltarSuscripcion.mockResolvedValue('error');
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });
    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'gratis',
          periodo: 'mensual',
          pedido: 'p1',
        })
      ).kind,
    ).toBe('error');
  });
});

describe('el portal de cliente', () => {
  it('se abre con el cliente que se guardó al pagar, sin buscarlo por correo', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    fetchFalso.mockResolvedValue(contesta({ url: 'https://portal' }));

    const url = await StripeBilling.portal({ userId: 'u1', email: 'a@b.c' });

    expect(url).toBe('https://portal');
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    const { url: destino, body } = ultimaPeticion();
    expect(destino).toBe('https://api.stripe.com/v1/billing_portal/sessions');
    expect(body.get('customer')).toBe('cus_1');
  });

  it('sin cliente no hay portal, y no se pregunta siquiera', async () => {
    // Es alguien que nunca ha pagado: no hay facturas que enseñarle.
    expect(await StripeBilling.portal({ userId: 'u1', email: 'a@b.c' })).toBeNull();
    suscripcionDe.mockResolvedValue(null);
    expect(await StripeBilling.portal({ userId: 'u1', email: 'a@b.c' })).toBeNull();
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('si Stripe no contesta o no trae dirección, tampoco', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: null });

    fetchFalso.mockResolvedValueOnce(contesta({ error: {} }, 401));
    expect(await StripeBilling.portal({ userId: 'u1', email: 'a@b.c' })).toBeNull();

    fetchFalso.mockResolvedValueOnce(contesta({ url: '' }));
    expect(await StripeBilling.portal({ userId: 'u1', email: 'a@b.c' })).toBeNull();

    fetchFalso.mockRejectedValueOnce(new Error('sin red'));
    expect(await StripeBilling.portal({ userId: 'u1', email: 'a@b.c' })).toBeNull();
  });
});

describe('el pedido va atado a su sesión de pago', () => {
  it('se ata el pedido a la sesión antes de salir a pagar', async () => {
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_1', url: 'https://pago' }));
    expect(
      await StripeBilling.start({
        userId: 'u1',
        email: 'a@b.c',
        plan: 'medio',
        periodo: 'mensual',
        pedido: 'p1',
      }),
    ).toEqual({ kind: 'ir-a-pagar', url: 'https://pago' });
    expect(vincularSesion).toHaveBeenCalledWith('p1', 'cs_1');
  });

  it('sin atarlo no se sale a pagar, y una sesión sin id tampoco vale', async () => {
    fetchFalso.mockResolvedValue(contesta({ id: 'cs_1', url: 'https://pago' }));
    vincularSesion.mockResolvedValueOnce(false);
    const pedir = () =>
      StripeBilling.start({
        userId: 'u1',
        email: 'a@b.c',
        plan: 'medio',
        periodo: 'mensual',
        pedido: 'p1',
      });
    expect((await pedir()).kind).toBe('error');

    fetchFalso.mockResolvedValue(contesta({ url: 'https://pago' }));
    expect((await pedir()).kind).toBe('error');
  });
});

/**
 * **Borrar la cuenta devuelve lo no usado** (adr/0178): primero se devuelve, luego
 * se corta. Si no se puede devolver, no se corta nada.
 */
describe('al borrar la cuenta', () => {
  it('devuelve lo no usado y después corta', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    fetchFalso.mockResolvedValue(contesta(suscripcion('canceled')));

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });
    expect(devolverLoNoUsado).toHaveBeenCalledWith(
      expect.objectContaining({ suscripcion: 'sub_1', motivo: 'baja' }),
    );
    expect(ultimaPeticion().init.method).toBe('DELETE');
  });

  it('si no se puede devolver, ni se corta ni se baja el plan', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    devolverLoNoUsado.mockResolvedValue({ kind: 'no-se-sabe' });

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });
    expect(fetchFalso).not.toHaveBeenCalled();
    expect(soltarSuscripcion).not.toHaveBeenCalled();
  });
});

describe('cancelar desde «Cuenta», y deshacerlo', () => {
  it('cancela al final del periodo, y seguir lo deshace', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    // Una respuesta nueva cada vez: el cuerpo de una se lee una sola vez.
    fetchFalso.mockImplementation(async () => contesta(suscripcion('active')));

    expect(await StripeBilling.programarBaja({ userId: 'u1', seguir: false })).toEqual({
      ok: true,
    });
    const primera = ultimaPeticion();
    expect(primera.url).toBe('https://api.stripe.com/v1/subscriptions/sub_1');
    expect(primera.init.method).toBe('POST');
    expect(primera.body.get('cancel_at_period_end')).toBe('true');

    expect(await StripeBilling.programarBaja({ userId: 'u1', seguir: true })).toEqual({
      ok: true,
    });
    expect(ultimaPeticion().body.get('cancel_at_period_end')).toBe('false');
    // Ni corta ni baja el plan: eso lo hace el aviso de baja al final del periodo.
    expect(soltarSuscripcion).not.toHaveBeenCalled();
  });

  it('si Stripe no contesta, no se ha hecho', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    fetchFalso.mockResolvedValue(contesta({ error: {} }, 500));
    expect(await StripeBilling.programarBaja({ userId: 'u1', seguir: false })).toEqual({
      ok: false,
    });
  });

  it('sin suscripción, cancelar baja la fila y seguir no tiene nada que deshacer', async () => {
    expect(await StripeBilling.programarBaja({ userId: 'u1', seguir: false })).toEqual({
      ok: true,
    });
    expect(soltarSuscripcion).toHaveBeenCalledWith('u1');
    expect(await StripeBilling.programarBaja({ userId: 'u1', seguir: true })).toEqual({
      ok: false,
    });
    suscripcionDe.mockResolvedValueOnce(null);
    expect(await StripeBilling.programarBaja({ userId: 'u1', seguir: false })).toEqual({
      ok: false,
    });
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe('cómo está la suscripción', () => {
  const FIN = 1_800_000_000;
  function conPeriodo(extra: Record<string, unknown>) {
    const base = suscripcion('active');
    return {
      ...base,
      ...extra,
      items: { ...base.items, data: [{ ...base.items.data[0], current_period_end: FIN }] },
    };
  }

  beforeEach(() => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
  });

  it('se renueva al final del periodo, que está en el elemento', async () => {
    fetchFalso.mockResolvedValue(contesta(conPeriodo({ cancel_at_period_end: false })));
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual({
      kind: 'viva',
      seCancelaEl: null,
      renuevaEl: new Date(FIN * 1000),
      desistirHasta: null,
    });
  });

  it('cancelada al final, o con fecha, dice cuándo acaba y no que se renueva', async () => {
    fetchFalso.mockResolvedValueOnce(contesta(conPeriodo({ cancel_at_period_end: true })));
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual(
      expect.objectContaining({ seCancelaEl: new Date(FIN * 1000), renuevaEl: null }),
    );
    fetchFalso.mockResolvedValueOnce(contesta(conPeriodo({ cancel_at: FIN - 100 })));
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual(
      expect.objectContaining({ seCancelaEl: new Date((FIN - 100) * 1000) }),
    );
  });

  it('dentro de los catorce días, hasta cuándo se puede desistir', async () => {
    const alta = new Date('2026-11-17T09:00:00Z');
    contratoParaDesistir.mockResolvedValue({ id: 'p1', contratadoEn: alta });
    fetchFalso.mockResolvedValue(contesta(conPeriodo({})));
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual(
      expect.objectContaining({
        desistirHasta: new Date(alta.getTime() + 14 * 24 * 60 * 60 * 1000),
      }),
    );
    expect(contratoParaDesistir).toHaveBeenCalledWith('u1', 'sub_1', expect.any(Date));
  });

  it('sin suscripción, terminada o que Stripe ya no tiene: no hay', async () => {
    suscripcionDe.mockResolvedValueOnce({ customerId: 'cus_1', subscriptionId: null });
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual({ kind: 'sin-suscripcion' });
    fetchFalso.mockResolvedValueOnce(contesta(suscripcion('canceled')));
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual({ kind: 'sin-suscripcion' });
    fetchFalso.mockResolvedValueOnce(contesta({ error: {} }, 404));
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual({ kind: 'sin-suscripcion' });
  });

  it('si la cuenta, Stripe o los pedidos no contestan, no se sabe', async () => {
    suscripcionDe.mockResolvedValueOnce(null);
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual({ kind: 'no-se-sabe' });
    fetchFalso.mockResolvedValueOnce(contesta({ error: {} }, 500));
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual({ kind: 'no-se-sabe' });
    fetchFalso.mockResolvedValueOnce(contesta(conPeriodo({})));
    contratoParaDesistir.mockResolvedValueOnce('error');
    expect(await StripeBilling.estado({ userId: 'u1' })).toEqual({ kind: 'no-se-sabe' });
  });
});

/**
 * **Desistir** (adr/0179): se marca, se devuelve lo no usado, se corta y se baja.
 * Si algo falla por el camino, se desmarca para poder repetirlo.
 */
describe('desistir', () => {
  const contrato = { id: 'p1', contratadoEn: new Date() };

  beforeEach(() => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    contratoParaDesistir.mockResolvedValue(contrato);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('devuelve, corta y baja el plan', async () => {
    devolverLoNoUsado.mockResolvedValue({ kind: 'ok', devuelto: 466 });
    fetchFalso.mockResolvedValue(contesta(suscripcion('canceled')));

    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({
      kind: 'hecho',
      devuelto: 466,
    });
    expect(reclamarDesistimiento).toHaveBeenCalledWith('p1', expect.any(Date));
    expect(devolverLoNoUsado).toHaveBeenCalledWith(
      expect.objectContaining({ suscripcion: 'sub_1', motivo: 'desistimiento' }),
    );
    expect(ultimaPeticion().init.method).toBe('DELETE');
    expect(soltarSuscripcion).toHaveBeenCalledWith('u1');
  });

  it('si no se puede devolver o cortar, se desmarca y es un error', async () => {
    devolverLoNoUsado.mockResolvedValueOnce({ kind: 'no-se-sabe' });
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    expect(fetchFalso).not.toHaveBeenCalled();

    fetchFalso.mockResolvedValue(contesta({ error: {} }, 500));
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    expect(soltarDesistimiento).toHaveBeenCalledTimes(2);
    expect(soltarSuscripcion).not.toHaveBeenCalled();
  });

  it('fuera de plazo, ya desistido o sin suscripción: no hay de qué', async () => {
    contratoParaDesistir.mockResolvedValueOnce(null);
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'fuera-de-plazo' });
    reclamarDesistimiento.mockResolvedValueOnce(false);
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'fuera-de-plazo' });
    suscripcionDe.mockResolvedValueOnce({ customerId: 'cus_1', subscriptionId: null });
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'fuera-de-plazo' });
    expect(devolverLoNoUsado).not.toHaveBeenCalled();
  });

  it('si la cuenta o los pedidos no contestan, es un error', async () => {
    suscripcionDe.mockResolvedValueOnce(null);
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    contratoParaDesistir.mockResolvedValueOnce('error');
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    reclamarDesistimiento.mockResolvedValueOnce(null);
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
  });
});
