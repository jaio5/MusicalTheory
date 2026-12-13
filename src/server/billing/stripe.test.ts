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

// El candado y la deuda, en memoria: contra Postgres se prueban en
// `reembolsos.test.ts`, y desistir y borrar a la vez en `stripe.con-base.test.ts`.
type Debida = { suscripcion: string; al: Date; motivo: string | null; intentos: number };
let candado: boolean | null;
let debida: Debida | null | 'error';
let apuntado: boolean;
let quitado: boolean;
let aDeuda: boolean;
const reclamarReembolso = vi.fn<(u: string, marca: Date) => Promise<boolean | null>>(
  async () => candado,
);
const soltarReembolso = vi.fn<(u: string, marca: Date) => Promise<void>>(async () => {});
const apuntarPendiente = vi.fn(
  async (_u: string, p: { suscripcion: string; al: Date; motivo: string }) => {
    if (apuntado) {
      debida = { ...p, intentos: 0 };
    }
    return apuntado;
  },
);
const quitarPendiente = vi.fn(async () => {
  if (quitado) {
    debida = null;
  }
  return quitado;
});
const anotarFallo = vi.fn(async () => {
  if (debida === null || debida === 'error') {
    return null;
  }
  debida = { ...debida, intentos: debida.intentos + 1 };
  return debida.intentos;
});
const pasarADeuda = vi.fn<(u: string, d: unknown[]) => Promise<boolean>>(async () => {
  if (aDeuda) {
    debida = null;
  }
  return aDeuda;
});
const quienEsperaReembolso = vi.fn();
vi.mock('../reembolsos', () => ({
  reclamarReembolso: (u: string, m: Date) => reclamarReembolso(u, m),
  soltarReembolso: (u: string, m: Date) => soltarReembolso(u, m),
  reembolsoPendiente: async () => debida,
  apuntarPendiente: (u: string, p: { suscripcion: string; al: Date; motivo: string }) =>
    apuntarPendiente(u, p),
  quitarPendiente: () => quitarPendiente(),
  anotarFallo: () => anotarFallo(),
  pasarADeuda: (u: string, d: unknown[]) => pasarADeuda(u, d),
  quienEsperaReembolso: (s: string) => quienEsperaReembolso(s),
}));
// El aviso al titular se prueba en `aviso-de-deuda.test.ts`: aquí, cuándo se llama.
const avisarDeLaDeuda = vi.fn<(d: unknown[]) => Promise<void>>(async () => {});
vi.mock('./aviso-de-deuda', () => ({ avisarDeLaDeuda: (d: unknown[]) => avisarDeLaDeuda(d) }));

/** Una devolución que no sale, como la contaría `devolverLoNoUsado`. */
const NO_SALE = {
  kind: 'no-se-sabe',
  sinDevolver: [{ pago: null, importe: null, moneda: null, fallo: null }],
} as const;

/** Apuntar el pedido: se llama solo si se va a contratar con Checkout. */
const pedido = vi.fn<() => Promise<string | null>>();

const {
  INTENTOS_ANTES_DE_DEBERLA,
  StripeBilling,
  accesoDe,
  cancelarEnStripe,
  planOfPrice,
  saldarReembolsoDe,
  stripeConfigured,
  suscripcionEnStripe,
  variableDelPrecio,
  VERSION_DE_STRIPE,
} = await import('./stripe');
const { TIEMPO_MAXIMO_DE_STRIPE_MS } = await import('./stripe-api');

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
  candado = true;
  debida = null;
  apuntado = true;
  quitado = true;
  aDeuda = true;
  reclamarReembolso.mockClear();
  soltarReembolso.mockClear();
  apuntarPendiente.mockClear();
  quitarPendiente.mockClear();
  anotarFallo.mockClear();
  pasarADeuda.mockClear();
  avisarDeLaDeuda.mockClear();
  quienEsperaReembolso.mockReset();
  pedido.mockReset();
  pedido.mockResolvedValue('p1');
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
    fetchFalso.mockImplementation(async () => contesta(suscripcion('active', 'price_medio_anual')));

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
    fetchFalso.mockImplementation(async () =>
      contesta({ error: { type: 'invalid_request_error' } }, 401),
    );

    expect(await suscripcionEnStripe('sub_1')).toEqual({ kind: 'no-se-sabe' });
    expect(ultimaPeticion().headers['Authorization']).toBe('Bearer ');
  });

  /**
   * **La versión va fijada en cada petición.** Sin ella Stripe contesta con la de
   * la cuenta, y la forma de una factura o de un cargo cambia según cuál sea: el
   * grafo que recorre el webhook dejaría de encontrar la suscripción.
   */
  it('con la versión de la API fijada, la misma con la que se leen los avisos', async () => {
    fetchFalso.mockImplementation(async () => contesta(suscripcion('active')));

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

  /**
   * **Un corte que contesta mal no es un corte que no se ha hecho.** Un tiempo
   * agotado o un 5xx pueden llegar con Stripe habiéndolo cortado: se pregunta.
   */
  it('si cortar contesta mal, pregunta cómo ha quedado', async () => {
    const preguntar = async (...respuestas: (Response | Error)[]) => {
      fetchFalso.mockReset();
      for (const r of respuestas) {
        if (r instanceof Error) {
          fetchFalso.mockRejectedValueOnce(r);
        } else {
          fetchFalso.mockResolvedValueOnce(r);
        }
      }
      return cancelarEnStripe('sub_2');
    };
    const agotado = new DOMException('se ha agotado el tiempo', 'TimeoutError');

    expect(await preguntar(agotado, contesta(suscripcion('canceled')))).toBe(true);
    const { url, init } = ultimaPeticion();
    expect(url).toBe('https://api.stripe.com/v1/subscriptions/sub_2');
    expect(init.method).toBeUndefined();

    expect(await preguntar(contesta({}, 500), contesta({}, 404))).toBe(true);
    expect(await preguntar(contesta({}, 500), contesta(suscripcion('incomplete_expired')))).toBe(
      true,
    );
    expect(await preguntar(agotado, contesta(suscripcion('active')))).toBe(false);
    expect(await preguntar(agotado, agotado)).toBe(false);
  });
});

/**
 * **Ninguna petición a Stripe espera para siempre**: una colgada tenía la función
 * esperando hasta que la matara Vercel, con el candado de los reembolsos puesto.
 */
describe('el tiempo máximo de una petición a Stripe', () => {
  it('cada petición lleva su tiempo máximo, y agotarlo es no haber podido', async () => {
    const tiempo = vi.spyOn(AbortSignal, 'timeout');
    fetchFalso.mockImplementation(async (_url: string, init: RequestInit) => {
      if (init.signal?.aborted === true) {
        throw init.signal.reason;
      }
      return contesta(suscripcion('active'));
    });

    expect(await suscripcionEnStripe('sub_1')).toMatchObject({ kind: 'viva' });
    expect(tiempo).toHaveBeenCalledWith(TIEMPO_MAXIMO_DE_STRIPE_MS);
    expect(TIEMPO_MAXIMO_DE_STRIPE_MS).toBeLessThan(60_000);

    tiempo.mockReturnValue(
      AbortSignal.abort(new DOMException('se ha agotado el tiempo', 'TimeoutError')),
    );
    expect(await suscripcionEnStripe('sub_1')).toEqual({ kind: 'no-se-sabe' });
    tiempo.mockRestore();
  });
});

describe('empezar a pagar sin suscripción', () => {
  it('manda un formulario, no JSON', async () => {
    // La API de Stripe no acepta JSON en el cuerpo. Es el fallo más fácil de
    // cometer y el que solo se ve al probarlo de verdad.
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido,
    });

    const { headers } = ultimaPeticion();
    expect(headers['Content-Type']).toBe('application/x-www-form-urlencoded');
  });

  it('el identificador de la cuenta viaja en la sesión y en la suscripción', async () => {
    // En la sesión, para el aviso de pago; en la suscripción, porque los avisos
    // de después —baja, cambio— llegan con ella y no con la sesión.
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido,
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
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido,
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
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'basico',
      periodo: 'anual',
      pedido,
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
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_1', url: 'https://pago' }));

    await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido,
    });

    const { body } = ultimaPeticion();
    expect(body.get('customer')).toBe('cus_viejo');
    expect(body.has('customer_email')).toBe(false);
  });

  it('devuelve la dirección de pago cuando la hay', async () => {
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_1', url: 'https://pago' }));

    const result = await StripeBilling.start({
      userId: 'u1',
      email: 'a@b.c',
      plan: 'medio',
      periodo: 'mensual',
      pedido,
    });

    expect(result).toEqual({ kind: 'ir-a-pagar', url: 'https://pago' });
  });

  it('y no se cree que ha ido bien cuando no la hay', async () => {
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_123' }));

    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido,
        })
      ).kind,
    ).toBe('error');
  });

  it('si Stripe contesta un error, tampoco', async () => {
    fetchFalso.mockImplementation(async () =>
      contesta({ error: { type: 'invalid_request_error' } }, 400),
    );

    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido,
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
          pedido,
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
      pedido,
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
          pedido,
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
      pedido,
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
    // Cambiar de plan no es un pedido nuevo: no se apunta nada en `contratos`.
    expect(pedido).not.toHaveBeenCalled();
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
      pedido,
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
      pedido,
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
        pedido,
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
          pedido,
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
          pedido,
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
          pedido,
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
          pedido,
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
          pedido,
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
          pedido,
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
      pedido,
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
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));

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
    fetchFalso.mockImplementation(async () =>
      contesta({ error: { code: 'resource_missing' } }, 404),
    );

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
          pedido,
        })
      ).kind,
    ).toBe('error');
  });
});

describe('el portal de cliente', () => {
  it('se abre con el cliente que se guardó al pagar, sin buscarlo por correo', async () => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    fetchFalso.mockImplementation(async () => contesta({ url: 'https://portal' }));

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
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_1', url: 'https://pago' }));
    expect(
      await StripeBilling.start({
        userId: 'u1',
        email: 'a@b.c',
        plan: 'medio',
        periodo: 'mensual',
        pedido,
      }),
    ).toEqual({ kind: 'ir-a-pagar', url: 'https://pago' });
    expect(vincularSesion).toHaveBeenCalledWith('p1', 'cs_1');
  });

  it('sin pedido apuntado no se abre la sesión de pago', async () => {
    pedido.mockResolvedValue(null);
    expect(
      (
        await StripeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido,
        })
      ).kind,
    ).toBe('error');
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('sin atarlo no se sale a pagar, y una sesión sin id tampoco vale', async () => {
    fetchFalso.mockImplementation(async () => contesta({ id: 'cs_1', url: 'https://pago' }));
    vincularSesion.mockResolvedValueOnce(false);
    const pedir = () =>
      StripeBilling.start({
        userId: 'u1',
        email: 'a@b.c',
        plan: 'medio',
        periodo: 'mensual',
        pedido,
      });
    expect((await pedir()).kind).toBe('error');

    fetchFalso.mockImplementation(async () => contesta({ url: 'https://pago' }));
    expect((await pedir()).kind).toBe('error');
  });
});

/**
 * **Borrar la cuenta devuelve lo no usado** (adr/0178): primero se corta y luego se
 * devuelve, de uno en uno por cuenta. Si no se puede cortar, no ha pasado nada; si
 * se corta y no se puede devolver, queda apuntado y la cuenta no se borra.
 */
describe('al borrar la cuenta', () => {
  beforeEach(() => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('corta, después devuelve con la fecha del corte, y suelta el candado', async () => {
    fetchFalso.mockImplementation(async () => {
      // Al cortar, todavía no se ha devuelto nada.
      expect(devolverLoNoUsado).not.toHaveBeenCalled();
      return contesta(suscripcion('canceled'));
    });
    devolverLoNoUsado.mockResolvedValue({ kind: 'ok', devuelto: 300 });

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });
    expect(ultimaPeticion().init.method).toBe('DELETE');
    const [, { suscripcion: cortada, al }] = apuntarPendiente.mock.calls[0]!;
    expect(cortada).toBe('sub_1');
    expect(devolverLoNoUsado).toHaveBeenCalledWith({
      suscripcion: 'sub_1',
      ahora: al,
      motivo: 'baja',
    });
    expect(debida).toBeNull();
    expect(soltarSuscripcion).toHaveBeenCalledWith('u1');
    expect(soltarReembolso).toHaveBeenCalledTimes(1);
  });

  /**
   * **Lo que dejaba la suscripción viva con el dinero devuelto.** Antes se devolvía
   * y luego se cortaba: si cortar fallaba, Stripe seguía cobrando lo devuelto.
   */
  it('si no se puede cortar, no se devuelve nada ni se baja el plan, y lo apuntado se queda', async () => {
    fetchFalso.mockImplementation(async () => contesta({ error: {} }, 500));

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });
    expect(devolverLoNoUsado).not.toHaveBeenCalled();
    // Puede que Stripe sí cortara: sin lo apuntado, el aviso de baja no
    // encontraría a quién devolver.
    expect(debida).toMatchObject({ suscripcion: 'sub_1', motivo: 'baja' });
    expect(quitarPendiente).not.toHaveBeenCalled();
    expect(soltarSuscripcion).not.toHaveBeenCalled();
    expect(soltarReembolso).toHaveBeenCalledTimes(1);
  });

  /**
   * **La devolución perdida.** Cortar contestaba mal con Stripe habiéndolo hecho
   * —un tiempo agotado—, se borraba lo apuntado y el reintento ya no tenía
   * suscripción: «hecho» con nada devuelto, y la cuenta borrada.
   */
  it('si cortar contesta mal y Stripe dice que está cancelada, devuelve igual', async () => {
    fetchFalso
      .mockRejectedValueOnce(new DOMException('se ha agotado el tiempo', 'TimeoutError'))
      .mockResolvedValueOnce(contesta(suscripcion('canceled')));
    devolverLoNoUsado.mockResolvedValue({ kind: 'ok', devuelto: 300 });

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });
    expect(devolverLoNoUsado).toHaveBeenCalledWith(
      expect.objectContaining({ suscripcion: 'sub_1', motivo: 'baja' }),
    );
    expect(debida).toBeNull();
  });

  it('se devuelve con la fecha en que Stripe dice que terminó, si la dice', async () => {
    const termino = new Date('2026-11-20T10:00:00Z');
    fetchFalso.mockImplementation(async () =>
      contesta({ ...suscripcion('canceled'), ended_at: termino.getTime() / 1000 }),
    );
    devolverLoNoUsado.mockResolvedValue({ kind: 'ok', devuelto: 300 });

    await StripeBilling.cancel({ userId: 'u1' });
    expect(devolverLoNoUsado).toHaveBeenCalledWith(expect.objectContaining({ ahora: termino }));
  });

  it('el candado lo suelta con su marca, la misma con la que lo reclamó', async () => {
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    await StripeBilling.cancel({ userId: 'u1' });
    const [, marca] = reclamarReembolso.mock.calls[0]!;
    expect(soltarReembolso).toHaveBeenCalledWith('u1', marca);
  });

  it('devuelto, si no se puede quitar lo apuntado se dice en el registro', async () => {
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    quitado = false;

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('no se ha podido borrar lo apuntado'),
    );
  });

  it('si se corta y no se puede devolver, queda apuntado y la cuenta no se borra', async () => {
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    devolverLoNoUsado.mockResolvedValue(NO_SALE);

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: false,
      devolucionPendiente: true,
    });
    expect(debida).toEqual({
      suscripcion: 'sub_1',
      al: expect.any(Date),
      motivo: 'baja',
      intentos: 1,
    });
    // Ya no cobra: la cuenta baja a gratis aunque la devolución falte.
    expect(soltarSuscripcion).toHaveBeenCalledWith('u1');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('queda apuntada'));
  });

  /**
   * **Lo que se borraba con la suscripción viva.** El reintento no volvía a cortar
   * lo apuntado: si la función murió entre apuntar y cortar, devolvía, borraba la
   * cuenta y Stripe seguía cobrando.
   */
  it('el reintento vuelve a cortar antes de saldar, con la fecha y el motivo apuntados', async () => {
    const al = new Date('2026-11-01T00:00:00Z');
    debida = { suscripcion: 'sub_1', al, motivo: 'desistimiento', intentos: 1 };
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    devolverLoNoUsado.mockResolvedValue({ kind: 'ok', devuelto: 120 });

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(ultimaPeticion().init.method).toBe('DELETE');
    expect(devolverLoNoUsado).toHaveBeenCalledTimes(1);
    // El motivo apuntado, y no el de quien reintenta: la misma clave con otros
    // parámetros es un error de Stripe.
    expect(devolverLoNoUsado).toHaveBeenCalledWith({
      suscripcion: 'sub_1',
      ahora: al,
      motivo: 'desistimiento',
    });
    expect(debida).toBeNull();
  });

  it('el reintento con la suscripción aún viva no devuelve, no baja el plan ni borra', async () => {
    debida = { suscripcion: 'sub_1', al: new Date(), motivo: 'baja', intentos: 0 };
    fetchFalso
      .mockResolvedValueOnce(contesta({ error: {} }, 500))
      .mockResolvedValueOnce(contesta(suscripcion('active')));

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });
    expect(devolverLoNoUsado).not.toHaveBeenCalled();
    expect(soltarSuscripcion).not.toHaveBeenCalled();
    expect(debida).not.toBeNull();
  });

  it('lo apuntado sin motivo se devuelve con el de quien reintenta', async () => {
    debida = { suscripcion: 'sub_1', al: new Date(), motivo: null, intentos: 0 };
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));

    await StripeBilling.cancel({ userId: 'u1' });
    expect(devolverLoNoUsado).toHaveBeenCalledWith(expect.objectContaining({ motivo: 'baja' }));
  });

  it('con una deuda vieja que no sale y otra suscripción viva, no se corta la viva', async () => {
    debida = {
      suscripcion: 'sub_viejo',
      al: new Date('2026-10-01T00:00:00Z'),
      motivo: 'baja',
      intentos: 0,
    };
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    devolverLoNoUsado.mockResolvedValue(NO_SALE);

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(ultimaPeticion().url).toBe('https://api.stripe.com/v1/subscriptions/sub_viejo');
    expect(soltarSuscripcion).not.toHaveBeenCalled();

    // Y si la vieja ni siquiera se deja cortar, tampoco.
    fetchFalso.mockReset();
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });
    expect(fetchFalso.mock.calls.map(([u]) => u as string)).not.toContain(
      'https://api.stripe.com/v1/subscriptions/sub_1',
    );
  });

  it('con una deuda vieja saldada, corta la de ahora y suma las dos devoluciones', async () => {
    debida = {
      suscripcion: 'sub_viejo',
      al: new Date('2026-10-01T00:00:00Z'),
      motivo: 'baja',
      intentos: 0,
    };
    devolverLoNoUsado
      .mockResolvedValueOnce({ kind: 'ok', devuelto: 100 })
      .mockResolvedValueOnce({ kind: 'ok', devuelto: 200 });
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });
    expect(
      devolverLoNoUsado.mock.calls.map(([i]) => (i as { suscripcion: string }).suscripcion),
    ).toEqual(['sub_viejo', 'sub_1']);
  });

  it('con otra devolución en curso, o sin poder apuntar ni reclamar, no se toca nada', async () => {
    candado = false;
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });
    // Quien no tiene el candado no lo suelta: es de otro.
    expect(soltarReembolso).not.toHaveBeenCalled();

    candado = null;
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });

    candado = true;
    apuntado = false;
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });

    debida = 'error';
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });

    expect(fetchFalso).not.toHaveBeenCalled();
    expect(devolverLoNoUsado).not.toHaveBeenCalled();
    expect(soltarSuscripcion).not.toHaveBeenCalled();
  });
});

/**
 * **Borrar aunque la devolución no salga** (adr/0183): tras
 * `INTENTOS_ANTES_DE_DEBERLA` intentos fallidos, la cuenta se borra igualmente y lo
 * que se debe pasa a devolverse a mano, con un aviso al titular. Retenerla para
 * siempre por una disputa o un medio que no admite devoluciones chocaba con el
 * RGPD art. 17.
 */
describe('al borrar la cuenta con una devolución que no sale nunca', () => {
  const FALTA = { pago: 'pi_1', importe: 415, moneda: 'eur', fallo: 'charge_disputed' };

  beforeEach(() => {
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: 'sub_1' });
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    devolverLoNoUsado.mockResolvedValue({ kind: 'no-se-sabe', sinDevolver: [FALTA] });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('a la tercera se borra, y lo debido pasa a devolverse a mano sin nada de la cuenta', async () => {
    expect(INTENTOS_ANTES_DE_DEBERLA).toBe(3);
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: false,
      devolucionPendiente: true,
    });
    // La suscripción ya no está en la cuenta: el reintento salda lo apuntado.
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: null });
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: false,
      devolucionPendiente: true,
    });
    expect(pasarADeuda).not.toHaveBeenCalled();

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: true,
      devolucionAMano: true,
      centimosAMano: 415,
    });
    const deudas = [
      {
        ...FALTA,
        cliente: 'cus_1',
        suscripcion: 'sub_1',
        motivo: 'baja',
        cortadaEl: expect.any(Date),
      },
    ];
    expect(pasarADeuda).toHaveBeenCalledWith('u1', deudas);
    expect(avisarDeLaDeuda).toHaveBeenCalledWith(deudas);
    expect(debida).toBeNull();
  });

  it('desistir y el aviso de baja cuentan los intentos, pero no borran ni pasan nada a mano', async () => {
    debida = { suscripcion: 'sub_1', al: new Date(), motivo: 'desistimiento', intentos: 5 };
    quienEsperaReembolso.mockResolvedValue({ userId: 'u1' });

    expect(await saldarReembolsoDe('sub_1')).toBe('reintentar');
    expect(pasarADeuda).not.toHaveBeenCalled();
    expect(debida).toMatchObject({ intentos: 6 });
  });

  it('si no se puede pasar a mano, o contar el intento, sigue pendiente', async () => {
    debida = { suscripcion: 'sub_1', al: new Date(), motivo: 'baja', intentos: 5 };
    aDeuda = false;
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: false,
      devolucionPendiente: true,
    });
    expect(avisarDeLaDeuda).not.toHaveBeenCalled();

    anotarFallo.mockResolvedValueOnce(null);
    aDeuda = true;
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: false,
      devolucionPendiente: true,
    });
    expect(pasarADeuda).toHaveBeenCalledTimes(1);
  });

  it('una deuda vieja que pasa a mano no impide cortar y devolver la de ahora', async () => {
    debida = { suscripcion: 'sub_viejo', al: new Date(), motivo: 'baja', intentos: 2 };
    devolverLoNoUsado
      .mockResolvedValueOnce({ kind: 'no-se-sabe', sinDevolver: [FALTA] })
      .mockResolvedValueOnce({ kind: 'ok', devuelto: 200 });

    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: true,
      devolucionAMano: true,
      centimosAMano: 415,
    });
    expect(
      devolverLoNoUsado.mock.calls.map(([i]) => (i as { suscripcion: string }).suscripcion),
    ).toEqual(['sub_viejo', 'sub_1']);
  });
  /**
   * **La cifra que se le dice a quien se borra**, solo si se sabe entera: un pago
   * sin importe o en otra moneda la quita, y dos tandas a mano en el mismo borrado
   * se suman.
   */
  it('con dos tandas a mano las suma; con un importe que falta o en otra moneda, sin cifra', async () => {
    // La de ahora a mano en el mismo borrado no pasa de verdad —empieza sin
    // intentos—, pero el tipo lo permite y la suma tiene que salir bien.
    const aLaTercera = () => anotarFallo.mockResolvedValueOnce(3).mockResolvedValueOnce(3);
    debida = { suscripcion: 'sub_viejo', al: new Date(), motivo: 'baja', intentos: 2 };
    aLaTercera();
    devolverLoNoUsado
      .mockResolvedValueOnce({ kind: 'no-se-sabe', sinDevolver: [FALTA] })
      .mockResolvedValueOnce({ kind: 'no-se-sabe', sinDevolver: [{ ...FALTA, importe: 100 }] });
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: true,
      devolucionAMano: true,
      centimosAMano: 515,
    });

    debida = { suscripcion: 'sub_viejo', al: new Date(), motivo: 'baja', intentos: 2 };
    aLaTercera();
    devolverLoNoUsado
      .mockResolvedValueOnce({ kind: 'no-se-sabe', sinDevolver: [FALTA] })
      .mockResolvedValueOnce({ kind: 'no-se-sabe', sinDevolver: [{ ...FALTA, importe: null }] });
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: true,
      devolucionAMano: true,
    });

    debida = { suscripcion: 'sub_viejo', al: new Date(), motivo: 'baja', intentos: 2 };
    aLaTercera();
    devolverLoNoUsado
      .mockResolvedValueOnce({ kind: 'no-se-sabe', sinDevolver: [{ ...FALTA, moneda: 'usd' }] })
      .mockResolvedValueOnce({ kind: 'no-se-sabe', sinDevolver: [FALTA] });
    expect(await StripeBilling.cancel({ userId: 'u1' })).toEqual({
      ok: true,
      devolucionAMano: true,
    });
  });
});

/**
 * **El reintento desde el aviso de baja**: Stripe repite el aviso que se contesta
 * con error, y eso es lo que reintenta una devolución pendiente.
 */
describe('saldar una devolución pendiente desde el webhook', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('nadie la espera: nada; la base no contesta: reintentar', async () => {
    quienEsperaReembolso.mockResolvedValueOnce('no-existe');
    expect(await saldarReembolsoDe('sub_1')).toBe('nada');
    quienEsperaReembolso.mockResolvedValueOnce('error');
    expect(await saldarReembolsoDe('sub_1')).toBe('reintentar');
  });

  it('la salda, o pide que se repita si no sale o la está haciendo otro', async () => {
    quienEsperaReembolso.mockResolvedValue({ userId: 'u1' });
    debida = {
      suscripcion: 'sub_1',
      al: new Date('2026-11-01T00:00:00Z'),
      motivo: 'baja',
      intentos: 0,
    };
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    devolverLoNoUsado.mockResolvedValueOnce(NO_SALE);
    expect(await saldarReembolsoDe('sub_1')).toBe('reintentar');
    expect(debida).not.toBeNull();

    expect(await saldarReembolsoDe('sub_1')).toBe('hecho');
    expect(debida).toBeNull();

    fetchFalso.mockClear();
    candado = false;
    expect(await saldarReembolsoDe('sub_1')).toBe('reintentar');
    expect(fetchFalso).not.toHaveBeenCalled();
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
    fetchFalso.mockImplementation(async () => contesta({ error: {} }, 500));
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
    fetchFalso.mockImplementation(async () =>
      contesta(conPeriodo({ cancel_at_period_end: false })),
    );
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
    fetchFalso.mockImplementation(async () => contesta(conPeriodo({})));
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
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));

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

  it('con otra devolución en curso, o sin poder apuntar, se desmarca y es un error', async () => {
    candado = false;
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    candado = true;
    apuntado = false;
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    expect(soltarDesistimiento).toHaveBeenCalledTimes(2);
    expect(devolverLoNoUsado).not.toHaveBeenCalled();
    expect(soltarSuscripcion).not.toHaveBeenCalled();
  });

  /**
   * **El desistimiento soltado.** Cortar contestaba mal, se desmarcaba el
   * desistimiento y se borraba lo apuntado; si Stripe sí había cortado, el aviso de
   * baja soltaba la suscripción y volver a pulsar contestaba `fuera-de-plazo` sin
   * haber devuelto nada.
   */
  it('si no se sabe si se ha cortado, no se desmarca, y volver a pulsar lo termina', async () => {
    fetchFalso.mockImplementation(async () => contesta({ error: {} }, 500));
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    expect(devolverLoNoUsado).not.toHaveBeenCalled();
    expect(soltarDesistimiento).not.toHaveBeenCalled();
    expect(debida).toMatchObject({ suscripcion: 'sub_1', motivo: 'desistimiento' });

    // El contrato ya figura como desistido, y lo apuntado dice que está a medias.
    contratoParaDesistir.mockResolvedValue(null);
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    devolverLoNoUsado.mockResolvedValue({ kind: 'ok', devuelto: 466 });
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({
      kind: 'hecho',
      devuelto: 466,
    });
    expect(reclamarDesistimiento).toHaveBeenCalledTimes(1);
    expect(soltarSuscripcion).toHaveBeenCalledWith('u1');
  });

  it('volver a pulsar con el corte a medias y aún sin saber sigue siendo un error', async () => {
    contratoParaDesistir.mockResolvedValue(null);
    debida = { suscripcion: 'sub_1', al: new Date(), motivo: 'desistimiento', intentos: 0 };
    fetchFalso.mockImplementation(async () => contesta({ error: {} }, 500));
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    expect(soltarDesistimiento).not.toHaveBeenCalled();

    debida = 'error';
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
  });

  it('si se corta y no se puede devolver, el desistimiento queda hecho y la devolución apuntada', async () => {
    fetchFalso.mockImplementation(async () => contesta(suscripcion('canceled')));
    devolverLoNoUsado.mockResolvedValue(NO_SALE);

    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({
      kind: 'devolucion-pendiente',
    });
    expect(soltarDesistimiento).not.toHaveBeenCalled();
    expect(soltarSuscripcion).toHaveBeenCalledWith('u1');
    expect(debida).toMatchObject({ suscripcion: 'sub_1', motivo: 'desistimiento' });

    // Volver a pulsar, ya sin suscripción guardada, salda lo debido.
    suscripcionDe.mockResolvedValue({ customerId: 'cus_1', subscriptionId: null });
    devolverLoNoUsado.mockResolvedValueOnce(NO_SALE);
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({
      kind: 'devolucion-pendiente',
    });
    devolverLoNoUsado.mockResolvedValueOnce({ kind: 'ok', devuelto: 466 });
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({
      kind: 'hecho',
      devuelto: 466,
    });
    expect(debida).toBeNull();

    // Y si la base no contesta, o la está haciendo otro, es un error.
    debida = 'error';
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    debida = { suscripcion: 'sub_1', al: new Date(), motivo: null, intentos: 0 };
    candado = false;
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
  });

  it('fuera de plazo, ya desistido o sin suscripción: no hay de qué', async () => {
    contratoParaDesistir.mockResolvedValueOnce(null);
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'fuera-de-plazo' });
    // Lo apuntado de otra suscripción no es un corte a medias de esta.
    debida = { suscripcion: 'sub_viejo', al: new Date(), motivo: 'baja', intentos: 0 };
    contratoParaDesistir.mockResolvedValueOnce(null);
    expect(await StripeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'fuera-de-plazo' });
    debida = null;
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
