import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * El webhook del cobro: por donde entra alguien que no es tu navegador.
 *
 * Es la ruta con la superficie más peligrosa de todas, porque **la llama
 * internet**, no la aplicación. Sin comprobar la firma, cualquiera que sepa la
 * dirección se pone el plan Pro con un `curl`.
 *
 * La comprobación criptográfica está probada aparte
 * (`server/billing/stripe-signature.test.ts`); lo que se prueba aquí es que la
 * ruta **la use**, que se plante cuando falla, y que no toque la base de datos
 * hasta que la firma cuadre.
 *
 * **Los avisos tienen la forma que documenta Stripe, y nada más.** El test de
 * antes se inventaba un `metadata.userId` en la suscripción borrada —que Stripe
 * no mandaba, porque se ponía en la sesión— y una `line_items` en la sesión
 * pagada —que Stripe no incluye si no se pide—, y por eso pasaba con un webhook
 * que en la vida real ignoraba las bajas. Lo de abajo sale de
 * `docs.stripe.com/api/checkout/sessions/object` y `/api/subscriptions/object`,
 * recortado a los campos que se leen y alguno que no, para que se note que se
 * ignoran.
 */

const verifyStripeSignature = vi.fn();
const vincularSuscripcion =
  vi.fn<
    (userId: string, pago: unknown, o?: unknown) => Promise<{ kind: string; guardada?: string }>
  >();
const planDeSuscripcion = vi.fn<(id: string, plan: string, o: unknown) => Promise<string>>();
const marcarImpago = vi.fn<(id: string, desde: Date) => Promise<string>>();
const cuentasDeStripe =
  vi.fn<(s: readonly string[], c: readonly string[]) => Promise<readonly string[] | 'error'>>();
const avisarDelImpago =
  vi.fn<(input: { evento: string; subscriptionId: string }) => Promise<string>>();

vi.mock('@server/billing/stripe-signature', () => ({
  verifyStripeSignature: (...a: unknown[]) => verifyStripeSignature(...a),
}));
vi.mock('@server/users', () => ({
  vincularSuscripcion: (u: string, p: unknown, o?: unknown) =>
    o === undefined ? vincularSuscripcion(u, p) : vincularSuscripcion(u, p, o),
  planDeSuscripcion: (id: string, plan: string, o: unknown) => planDeSuscripcion(id, plan, o),
  marcarImpago: (id: string, desde: Date) => marcarImpago(id, desde),
  cuentasDeStripe: (s: readonly string[], c: readonly string[]) => cuentasDeStripe(s, c),
  setPlan: vi.fn(),
}));
// El correo y su idempotencia se prueban contra la base en `aviso-de-impago.test.ts`
// y de punta a punta en `route.con-base.test.ts`; aquí, solo cuándo se pide.
vi.mock('@server/billing/aviso-de-impago', () => ({
  avisarDelImpago: (input: { evento: string; subscriptionId: string }) => avisarDelImpago(input),
}));

// El pedido y su confirmación se prueban contra la base en `contratos.test.ts` y
// en `confirmacion.test.ts`; aquí, solo cuándo se piden.
const darDeAlta =
  vi.fn<(i: { sesion: string; suscripcion: string; ahora: Date }) => Promise<unknown>>();
const confirmarElContrato = vi.fn<(c: unknown) => Promise<string>>();
vi.mock('@server/contratos', () => ({
  darDeAlta: (i: { sesion: string; suscripcion: string; ahora: Date }) => darDeAlta(i),
}));
vi.mock('@server/billing/confirmacion', () => ({
  confirmarElContrato: (c: unknown) => confirmarElContrato(c),
}));

// La devolución pendiente se prueba en `stripe.test.ts` y contra la base en
// `reembolsos.test.ts`; aquí, qué contesta el aviso de baja según salga.
const quienEsperaReembolso = vi.fn<(s: string) => Promise<unknown>>();
const reclamarReembolso = vi.fn<() => Promise<boolean | null>>();
const reembolsoPendiente = vi.fn<() => Promise<unknown>>();
vi.mock('@server/reembolsos', () => ({
  quienEsperaReembolso: (s: string) => quienEsperaReembolso(s),
  reclamarReembolso: () => reclamarReembolso(),
  reembolsoPendiente: () => reembolsoPendiente(),
  soltarReembolso: async () => {},
  apuntarPendiente: async () => true,
  quitarPendiente: async () => true,
  anotarFallo: async () => 1,
  pasarADeuda: async () => true,
}));

// Lo que no se atiende va a Sentry (adr/0184); aquí, que se pida y con qué.
const avisarASentry = vi.fn<(aviso: unknown) => void>();
vi.mock('@server/errores', () => ({
  avisarASentry: (aviso: unknown) => avisarASentry(aviso),
}));

const { POST } = await import('./route');
const { DIAS_DE_GRACIA } = await import('@core/billing');
const { VERSION_DE_STRIPE } = await import('@server/billing/stripe');

function aviso(cuerpo: unknown, firma: string | null = 't=1,v1=loquesea'): Request {
  return new Request('http://x/api/pago/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(firma === null ? {} : { 'stripe-signature': firma }),
    },
    body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });
}

/** Un evento de Stripe: `id`, `object`, `type` y el objeto en `data.object`. */
function evento(
  type: string,
  object: Record<string, unknown>,
  cambios: { id?: string; previous_attributes?: Record<string, unknown> } = {},
) {
  const { id = 'evt_1', previous_attributes } = cambios;
  return {
    id,
    object: 'event',
    api_version: VERSION_DE_STRIPE,
    type,
    data: { object, ...(previous_attributes === undefined ? {} : { previous_attributes }) },
  };
}

/** La sesión que llega con `checkout.session.completed`, recortada. */
function sesion(cambios: Record<string, unknown> = {}) {
  return {
    id: 'cs_test_1',
    object: 'checkout.session',
    mode: 'subscription',
    status: 'complete',
    payment_status: 'paid',
    client_reference_id: 'u1',
    customer: 'cus_1',
    customer_email: 'a@b.c',
    subscription: 'sub_1',
    metadata: { userId: 'u1', plan: 'medio' },
    ...cambios,
  };
}

/** La suscripción que llega con `customer.subscription.*`, recortada. */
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

const PAGADO = evento('checkout.session.completed', sesion());

/**
 * Stripe de mentira: lo que contesta `GET /v1/subscriptions/:id` y `DELETE` de
 * lo mismo, con la forma de su documentación. Por defecto, cada suscripción
 * está `active` con el precio del plan medio.
 */
const fetchFalso = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
let enStripe: Record<string, { status: number; body: unknown }> = {};

function contesta(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Las peticiones que se le han hecho a Stripe, como «MÉTODO id». */
function peticiones(): string[] {
  return fetchFalso.mock.calls.map(
    ([url, init]) => `${init?.method ?? 'GET'} ${url.split('/').at(-1) ?? ''}`,
  );
}

beforeEach(() => {
  verifyStripeSignature.mockReset();
  verifyStripeSignature.mockReturnValue('ok');
  vincularSuscripcion.mockReset();
  vincularSuscripcion.mockResolvedValue({ kind: 'ok' });
  planDeSuscripcion.mockReset();
  planDeSuscripcion.mockResolvedValue('ok');
  marcarImpago.mockReset();
  marcarImpago.mockResolvedValue('ok');
  cuentasDeStripe.mockReset();
  cuentasDeStripe.mockResolvedValue(['u1']);
  avisarDelImpago.mockReset();
  avisarDelImpago.mockResolvedValue('mandado');
  darDeAlta.mockReset();
  darDeAlta.mockResolvedValue({ id: 'p1' });
  quienEsperaReembolso.mockReset();
  quienEsperaReembolso.mockResolvedValue('no-existe');
  reclamarReembolso.mockReset();
  reclamarReembolso.mockResolvedValue(true);
  reembolsoPendiente.mockReset();
  reembolsoPendiente.mockResolvedValue(null);
  confirmarElContrato.mockReset();
  confirmarElContrato.mockResolvedValue('mandada');
  process.env['STRIPE_PRICE_BASICO'] = 'price_basico';
  process.env['STRIPE_PRICE_MEDIO'] = 'price_medio';
  process.env['STRIPE_PRICE_BASICO_ANUAL'] = 'price_basico_anual';
  process.env['STRIPE_PRICE_MEDIO_ANUAL'] = 'price_medio_anual';
  enStripe = {};
  fetchFalso.mockReset();
  fetchFalso.mockImplementation(async (url, init) => {
    const id = url.split('/').at(-1) ?? '';
    const hay = enStripe[id] ?? {
      status: 200,
      body: { ...suscripcion('active', 'price_medio'), id },
    };
    if (init?.method === 'DELETE' && hay.status === 200) {
      return contesta({ ...(hay.body as object), status: 'canceled' });
    }
    return contesta(hay.body, hay.status);
  });
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const k of [
    'STRIPE_PRICE_BASICO',
    'STRIPE_PRICE_MEDIO',
    'STRIPE_PRICE_BASICO_ANUAL',
    'STRIPE_PRICE_MEDIO_ANUAL',
  ]) {
    delete process.env[k];
  }
});

describe('la firma', () => {
  it('se comprueba siempre, con el cuerpo tal y como llegó', async () => {
    // El cuerpo se firma en crudo: interpretarlo antes de comprobar la firma
    // cambiaría los bytes y la comprobación dejaría de valer.
    await POST(aviso(PAGADO));

    expect(verifyStripeSignature).toHaveBeenCalledTimes(1);
    const args = verifyStripeSignature.mock.calls[0]?.[0] as { header: string; body: string };
    expect(args.header).toBe('t=1,v1=loquesea');
    expect(args.body).toBe(JSON.stringify(PAGADO));
  });

  it('si la firma no cuadra, 400 y no se toca la base de datos', async () => {
    // Es lo único que separa este endpoint de que cualquiera se ponga el plan Pro
    // con un `curl`.
    verifyStripeSignature.mockReturnValue('firma');

    const res = await POST(aviso(PAGADO));

    expect(res.status).toBe(400);
    expect(vincularSuscripcion).not.toHaveBeenCalled();
  });

  it('sin cabecera de firma, 400 sin leer el cuerpo', async () => {
    const sinFirma = aviso(PAGADO, null);

    const res = await POST(sinFirma);

    expect(res.status).toBe(400);
    expect(sinFirma.bodyUsed).toBe(false);
    expect(verifyStripeSignature).not.toHaveBeenCalled();

    expect((await POST(aviso(PAGADO, ''))).status).toBe(400);
  });

  it('un cuerpo enorme se corta sin juntarlo entero, aunque traiga firma', async () => {
    // Antes `request.text()` se tragaba lo que le mandaran antes de mirar la firma.
    const res = await POST(aviso('x'.repeat(200 * 1024)));

    expect(res.status).toBe(400);
    expect(verifyStripeSignature).not.toHaveBeenCalled();
  });
});

describe('lo que llega dentro', () => {
  it('un cuerpo que no es JSON se rechaza, con firma buena y todo', async () => {
    const res = await POST(aviso('{esto no'));

    expect(res.status).toBe(400);
    expect(vincularSuscripcion).not.toHaveBeenCalled();
  });

  it('un aviso que no conoce no cambia nada, y no es un error', async () => {
    // Stripe manda avisos de cosas que no nos importan. Contestar error haría que
    // los reintentara para siempre.
    const res = await POST(aviso(evento('invoice.created', { id: 'in_1', object: 'invoice' })));

    expect(res.status).toBe(200);
    expect(vincularSuscripcion).not.toHaveBeenCalled();
    expect(planDeSuscripcion).not.toHaveBeenCalled();
  });
});

describe('se ha pagado', () => {
  it('guarda el plan, el cliente y la suscripción de la sesión', async () => {
    const res = await POST(aviso(PAGADO));

    expect(res.status).toBe(200);
    expect(vincularSuscripcion).toHaveBeenCalledWith('u1', {
      plan: 'medio',
      customerId: 'cus_1',
      subscriptionId: 'sub_1',
    });
  });

  it('sin `client_reference_id`, de los metadatos de la sesión', async () => {
    await POST(aviso(evento('checkout.session.completed', sesion({ client_reference_id: null }))));

    expect(vincularSuscripcion).toHaveBeenCalledWith('u1', expect.anything());
  });

  /**
   * **`payment_status` se mira.** Con un adeudo bancario la sesión se completa y
   * el dinero tarda días: subir el plan entonces es regalarlo si el cobro falla.
   */
  it('una sesión completa sin cobrar todavía no sube nada', async () => {
    const res = await POST(
      aviso(evento('checkout.session.completed', sesion({ payment_status: 'unpaid' }))),
    );

    expect(res.status).toBe(200);
    expect(vincularSuscripcion).not.toHaveBeenCalled();
  });

  it('y cuando el cobro tardío entra, sí', async () => {
    await POST(aviso(evento('checkout.session.async_payment_succeeded', sesion())));

    expect(vincularSuscripcion).toHaveBeenCalledTimes(1);
  });

  it('sin pago pendiente —un periodo de prueba— también cuenta como cobrada', async () => {
    await POST(
      aviso(
        evento('checkout.session.completed', sesion({ payment_status: 'no_payment_required' })),
      ),
    );

    expect(vincularSuscripcion).toHaveBeenCalledTimes(1);
  });

  it('sin cuenta, sin plan o sin suscripción se acepta y se ignora', async () => {
    // Venía firmado, así que es de verdad: reintentarlo no lo va a arreglar, y un
    // 500 haría que Stripe lo repitiera durante días.
    for (const roto of [
      sesion({ client_reference_id: null, metadata: {} }),
      sesion({ metadata: { userId: 'u1', plan: 'raro' } }),
      sesion({ metadata: { userId: 'u1', plan: 'gratis' } }),
      sesion({ subscription: null }),
      sesion({ customer: '' }),
    ]) {
      const res = await POST(aviso(evento('checkout.session.completed', roto)));
      expect(res.status).toBe(200);
    }
    expect(vincularSuscripcion).not.toHaveBeenCalled();
  });
});

/**
 * **Lo que el aviso no sabe.** Un `checkout.session.completed` cuenta cómo
 * estaba la suscripción al pagarse, y Stripe lo reintenta durante días y sin
 * orden. Antes de vincular se le pregunta a Stripe cómo está ahora.
 */
describe('antes de vincular, cómo está la suscripción ahora', () => {
  it('se pregunta a Stripe por la suscripción del aviso', async () => {
    await POST(aviso(PAGADO));

    expect(peticiones()).toEqual(['GET sub_1']);
  });

  /** El hallazgo: el pago reintentado después de la baja volvía a dar el plan. */
  it('un pago repetido después de la baja no vuelve a dar el plan', async () => {
    enStripe['sub_1'] = { status: 200, body: suscripcion('canceled') };

    const res = await POST(aviso(PAGADO));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ignorado: 'esa suscripción ya ha terminado' });
    expect(vincularSuscripcion).not.toHaveBeenCalled();
  });

  it('ni si caducó sin pagarse, ni si Stripe ya no la tiene', async () => {
    enStripe['sub_1'] = { status: 200, body: suscripcion('incomplete_expired') };
    expect((await POST(aviso(PAGADO))).status).toBe(200);

    enStripe['sub_1'] = {
      status: 404,
      body: { error: { type: 'invalid_request_error', code: 'resource_missing' } },
    };
    expect((await POST(aviso(PAGADO))).status).toBe(200);

    expect(vincularSuscripcion).not.toHaveBeenCalled();
  });

  it('si Stripe no contesta, no se decide a ciegas: que lo reintente', async () => {
    enStripe['sub_1'] = { status: 500, body: { error: { type: 'api_error' } } };
    avisarASentry.mockClear();

    expect((await POST(aviso(PAGADO))).status).toBe(500);
    expect(vincularSuscripcion).not.toHaveBeenCalled();
    // Y lo sabe Sentry, con el tipo y el aviso y nada de quien paga.
    expect(avisarASentry).toHaveBeenCalledWith({
      clave: 'cobro-webhook',
      mensaje: 'cobro: el webhook no ha podido atender un aviso y Stripe lo repetirá',
      ids: { tipo: PAGADO.type, aviso: PAGADO.id, estado: 500 },
      huella: ['cobro-webhook', PAGADO.type],
    });
    expect(JSON.stringify(avisarASentry.mock.calls)).not.toContain('a@b.c');
  });

  it('un aviso atendido no va a Sentry', async () => {
    avisarASentry.mockClear();
    await POST(aviso(evento('algo.que.no.interesa', {})));
    expect(avisarASentry).not.toHaveBeenCalled();
  });

  it('el plan es el del precio que cobra hoy, no el de los metadatos de entonces', async () => {
    enStripe['sub_1'] = { status: 200, body: suscripcion('active', 'price_basico_anual') };

    await POST(aviso(PAGADO));

    expect(vincularSuscripcion).toHaveBeenCalledWith('u1', {
      plan: 'basico',
      customerId: 'cus_1',
      subscriptionId: 'sub_1',
    });
  });

  // Una sesión abierta antes de fundir Pro en Medio (adr/0104) dice `pro` en los
  // metadatos; si el precio no dice nada, manda eso, y tiene que dar Medio.
  it('una sesión vieja que dice Pro da Medio', async () => {
    enStripe['sub_1'] = { status: 200, body: suscripcion('active', 'price_otro') };

    await POST(aviso(evento('checkout.session.completed', sesion({ metadata: { plan: 'pro' } }))));

    expect(vincularSuscripcion).toHaveBeenCalledWith('u1', {
      plan: 'medio',
      customerId: 'cus_1',
      subscriptionId: 'sub_1',
    });
  });

  it('con un precio que no es de ningún plan, el de los metadatos', async () => {
    enStripe['sub_1'] = { status: 200, body: suscripcion('trialing', 'price_otro') };

    await POST(aviso(PAGADO));

    expect(vincularSuscripcion).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ plan: 'medio' }),
    );
  });

  // Sin pagar pero sin terminar: se vincula, para que su vuelta a `active`
  // encuentre a su dueño, pero sin plan de pago.
  it('una que ha dejado de cobrar sin terminar se vincula en gratis', async () => {
    enStripe['sub_1'] = { status: 200, body: suscripcion('unpaid') };

    const res = await POST(aviso(PAGADO));

    expect(await res.json()).toEqual({ ok: true, plan: 'gratis', confirmacion: 'mandada' });
    expect(vincularSuscripcion).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ plan: 'gratis' }),
    );
  });
});

/**
 * **Dos Checkout a la vez.** El segundo aviso pisaba la suscripción del primero:
 * aquella seguía cobrando y sus avisos no encontraban a nadie.
 */
describe('la cuenta ya tenía otra suscripción', () => {
  beforeEach(() => {
    vincularSuscripcion.mockResolvedValueOnce({ kind: 'otra', guardada: 'sub_viejo' });
  });

  it('si la otra sigue viva, la nueva se cancela en Stripe y queda en el registro', async () => {
    const registro = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const res = await POST(aviso(PAGADO));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      ignorado: 'ya tenía otra suscripción: la nueva se ha cancelado',
    });
    expect(peticiones()).toEqual(['GET sub_1', 'GET sub_viejo', 'DELETE sub_1']);
    expect(vincularSuscripcion).toHaveBeenCalledTimes(1);
    expect(registro).toHaveBeenCalledTimes(1);
    expect(registro.mock.calls[0]?.[0]).toContain('sub_viejo');
    expect(registro.mock.calls[0]?.[0]).toContain('sub_1');
    // Identificadores y nada más: ni correo ni nombre.
    expect(registro.mock.calls[0]?.[0]).not.toContain('a@b.c');
  });

  it('si no se puede cancelar la nueva, que Stripe lo reintente', async () => {
    fetchFalso.mockImplementation(async (url, init) =>
      init?.method === 'DELETE'
        ? contesta({ error: { type: 'api_error' } }, 500)
        : contesta({ ...suscripcion('active'), id: url.split('/').at(-1) }),
    );

    expect((await POST(aviso(PAGADO))).status).toBe(500);
  });

  it('si la otra está muerta, la nueva ocupa su sitio', async () => {
    enStripe['sub_viejo'] = { status: 200, body: suscripcion('canceled') };

    const res = await POST(aviso(PAGADO));

    expect(await res.json()).toEqual({ ok: true, plan: 'medio', confirmacion: 'mandada' });
    expect(vincularSuscripcion).toHaveBeenLastCalledWith(
      'u1',
      { plan: 'medio', customerId: 'cus_1', subscriptionId: 'sub_1' },
      { reemplaza: 'sub_viejo' },
    );
    expect(peticiones()).not.toContain('DELETE sub_1');
  });

  it('si la otra está muerta y no se puede escribir la nueva, ni alta ni correo', async () => {
    enStripe['sub_viejo'] = { status: 200, body: suscripcion('canceled') };
    vincularSuscripcion.mockResolvedValueOnce({ kind: 'error' });

    expect((await POST(aviso(PAGADO))).status).toBe(500);
    expect(darDeAlta).not.toHaveBeenCalled();
  });

  it('si entre medias la guardada ha vuelto a cambiar, se reintenta', async () => {
    enStripe['sub_viejo'] = { status: 404, body: { error: { code: 'resource_missing' } } };
    vincularSuscripcion.mockResolvedValueOnce({ kind: 'otra', guardada: 'sub_tercera' });

    expect((await POST(aviso(PAGADO))).status).toBe(500);
  });

  it('si no se sabe cómo está la otra, tampoco se decide', async () => {
    enStripe['sub_viejo'] = { status: 500, body: { error: { type: 'api_error' } } };

    expect((await POST(aviso(PAGADO))).status).toBe(500);
    expect(peticiones()).not.toContain('DELETE sub_1');
  });
});

/** Lo que dirá Stripe de `sub_1` cuando se le pregunte. */
function enStripeEsta(status: string, price = 'price_medio'): void {
  enStripe['sub_1'] = { status: 200, body: suscripcion(status, price) };
}

describe('cambia la suscripción', () => {
  it('activa con otro precio: el plan de ese precio, que es lo que se cobra', async () => {
    // Pasa al confirmar en el portal el cambio de plan que manda `start`.
    // Pasar de mensual a anual también llega así, y el plan es el mismo.
    enStripeEsta('active', 'price_basico_anual');
    await POST(
      aviso(evento('customer.subscription.updated', suscripcion('active', 'price_basico_anual'))),
    );

    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'basico', { soltar: false });
  });

  it('activa pero sin elementos, o un aviso sin objeto, no cambia nada', async () => {
    enStripe['sub_1'] = { status: 200, body: { ...suscripcion('active'), items: undefined } };
    const sinElementos = { ...suscripcion('active'), items: undefined };
    expect((await POST(aviso(evento('customer.subscription.updated', sinElementos)))).status).toBe(
      200,
    );
    expect((await POST(aviso({ type: 'customer.subscription.updated' }))).status).toBe(200);

    expect(planDeSuscripcion).not.toHaveBeenCalled();
  });

  it('un precio que no es de ningún plan no cambia nada', async () => {
    enStripeEsta('active', 'price_otro');
    const res = await POST(
      aviso(evento('customer.subscription.updated', suscripcion('active', 'price_otro'))),
    );

    expect(res.status).toBe(200);
    expect(planDeSuscripcion).not.toHaveBeenCalled();
  });

  /**
   * **`past_due` no corta en el momento, pero tiene plazo** (adr/0114): el cobro
   * ha fallado y Stripe lo reintenta, y su guía pide avisar, no quitar el acceso.
   * Lo que no puede es conservar el plan **para siempre**, que es lo que hacía
   * si Stripe no estaba configurado para acabar en `unpaid`: ahora empieza el
   * plazo de gracia. **`unpaid` sí corta**: los reintentos se agotaron.
   */
  it('con el cobro reintentándose empieza la gracia; sin pagar, se baja a gratis', async () => {
    enStripeEsta('past_due');
    const res = await POST(aviso(evento('customer.subscription.updated', suscripcion('past_due'))));
    expect(await res.json()).toEqual({ ok: true, gracia: DIAS_DE_GRACIA });
    expect(marcarImpago).toHaveBeenCalledWith('sub_1', expect.any(Date));
    expect(planDeSuscripcion).not.toHaveBeenCalled();

    enStripeEsta('unpaid');
    await POST(aviso(evento('customer.subscription.updated', suscripcion('unpaid'))));
    // Sin soltarla: si se paga, vuelve a `active` y tiene que encontrar a su dueño.
    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'gratis', { soltar: false });
  });

  it('si no se puede marcar la gracia, que Stripe lo repita; sin dueño, se ignora', async () => {
    enStripeEsta('past_due');
    marcarImpago.mockResolvedValueOnce('error');
    expect(
      (await POST(aviso(evento('customer.subscription.updated', suscripcion('past_due'))))).status,
    ).toBe(500);

    marcarImpago.mockResolvedValueOnce('no-existe');
    expect(
      await (
        await POST(aviso(evento('customer.subscription.updated', suscripcion('past_due'))))
      ).json(),
    ).toEqual({ ignorado: 'esa cuenta ya no está' });
  });

  it('incompleta todavía no toca nada: llegará otro aviso', async () => {
    enStripeEsta('incomplete');
    const res = await POST(
      aviso(evento('customer.subscription.updated', suscripcion('incomplete'))),
    );

    expect(await res.json()).toEqual({ ignorado: 'estado incomplete' });
    expect(planDeSuscripcion).not.toHaveBeenCalled();
    expect(marcarImpago).not.toHaveBeenCalled();
  });

  it('cancelada en un cambio también baja, y se suelta', async () => {
    enStripeEsta('canceled');
    await POST(aviso(evento('customer.subscription.updated', suscripcion('canceled'))));

    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'gratis', { soltar: true });
  });

  it('sin identificador se acepta y se ignora, sin preguntar a Stripe', async () => {
    const res = await POST(
      aviso(evento('customer.subscription.updated', { object: 'subscription' })),
    );

    expect(res.status).toBe(200);
    expect(planDeSuscripcion).not.toHaveBeenCalled();
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  /**
   * **El ataque de la auditoría** (adr/0114): Stripe reintenta durante días lo que
   * no se contestó 2xx, y sin orden. Un `updated(active)` cuya primera entrega
   * falló llegaba **después** del `updated(unpaid)` y, fiándose del estado del
   * aviso, devolvía el plan a quien había dejado de pagar. Ahora manda lo que
   * diga Stripe hoy.
   */
  it('un active viejo que llega tras el unpaid no devuelve el plan', async () => {
    enStripeEsta('unpaid');

    await POST(aviso(evento('customer.subscription.updated', suscripcion('unpaid'))));
    await POST(aviso(evento('customer.subscription.updated', suscripcion('active'))));

    expect(planDeSuscripcion.mock.calls.map(([, plan]) => plan)).toEqual(['gratis', 'gratis']);
    expect(peticiones()).toEqual(['GET sub_1', 'GET sub_1']);
  });

  it('y al revés: un unpaid viejo tras volver a pagar no quita el plan', async () => {
    enStripeEsta('active');

    await POST(aviso(evento('customer.subscription.updated', suscripcion('unpaid'))));

    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'medio', { soltar: false });
  });

  it('sin poder preguntar a Stripe no se decide nada: 500, y lo repite', async () => {
    enStripe['sub_1'] = { status: 503, body: { error: 'caído' } };

    const res = await POST(aviso(evento('customer.subscription.updated', suscripcion('active'))));

    expect(res.status).toBe(500);
    expect(planDeSuscripcion).not.toHaveBeenCalled();
  });
});

describe('se acaba la suscripción', () => {
  /**
   * **La baja que se ignoraba.** El aviso trae la suscripción, y el
   * identificador de la cuenta estaba en la sesión: «sin cuenta», 200, y el plan
   * de pago se quedaba para siempre. Ahora se busca por la suscripción guardada.
   */
  it('baja a gratis a quien la tenía, sin mirar metadatos', async () => {
    enStripeEsta('canceled');
    const sinMetadatos = { ...suscripcion('canceled'), metadata: {} };

    await POST(aviso(evento('customer.subscription.deleted', sinMetadatos)));

    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'gratis', { soltar: true });
  });

  it('y si Stripe ya no la tiene, también', async () => {
    enStripe['sub_1'] = { status: 404, body: { error: { code: 'resource_missing' } } };

    await POST(aviso(evento('customer.subscription.deleted', suscripcion('canceled'))));

    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'gratis', { soltar: true });
  });

  it('una baja sin suscripción se ignora, sin buscar devoluciones', async () => {
    const sinId = { ...suscripcion('canceled'), id: undefined };
    const res = await POST(aviso(evento('customer.subscription.deleted', sinId)));

    expect(await res.json()).toEqual({ ignorado: 'sin suscripción' });
    expect(quienEsperaReembolso).not.toHaveBeenCalled();
  });
});

/**
 * **El reintento de la devolución pendiente** (`docs/PARA-PUBLICAR.md`): si al
 * cortar no salió, el aviso de baja de esa suscripción la vuelve a intentar, y
 * mientras no salga contesta 500 para que Stripe lo repita.
 */
describe('la baja de una suscripción con la devolución pendiente', () => {
  const BAJA = evento('customer.subscription.deleted', suscripcion('canceled'));

  beforeEach(() => {
    enStripeEsta('canceled');
    quienEsperaReembolso.mockResolvedValue({ userId: 'u1' });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('saldada, 200', async () => {
    const res = await POST(aviso(BAJA));

    expect(res.status).toBe(200);
    expect(quienEsperaReembolso).toHaveBeenCalledWith('sub_1');
    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'gratis', { soltar: true });
  });

  it('si no sale, o la está haciendo otro, 500 para que Stripe lo repita', async () => {
    // La factura no contesta: la devolución no sale y sigue apuntada.
    reembolsoPendiente.mockResolvedValue({
      suscripcion: 'sub_1',
      al: new Date(),
      motivo: 'baja',
      intentos: 0,
    });
    expect((await POST(aviso(BAJA))).status).toBe(500);

    reclamarReembolso.mockResolvedValue(false);
    expect((await POST(aviso(BAJA))).status).toBe(500);
  });

  it('si no se ha podido bajar el plan, no se intenta: ya lo repetirá Stripe', async () => {
    planDeSuscripcion.mockResolvedValue('error');

    expect((await POST(aviso(BAJA))).status).toBe(500);
    expect(quienEsperaReembolso).not.toHaveBeenCalled();
  });
});

describe('qué se le contesta a Stripe', () => {
  it('una cuenta que ya no está se acepta: reintentarlo no lo va a arreglar', async () => {
    // Es el caso que enseñó esto: devolvía 500 y el evento se quedaba en la cola
    // de reintentos durante días sin que nunca fuera a salir bien.
    vincularSuscripcion.mockResolvedValue({ kind: 'no-existe' });

    const respuesta = await POST(aviso(PAGADO));

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({ ignorado: 'esa cuenta ya no está' });
  });

  it('si no se puede guardar, se contesta error para que reintente', async () => {
    // Al revés que el caso de arriba: aquí sí interesa que Stripe vuelva a
    // intentarlo, porque el pago se hizo y el plan no se ha puesto.
    vincularSuscripcion.mockResolvedValue({ kind: 'error' });
    expect((await POST(aviso(PAGADO))).status).toBe(500);

    planDeSuscripcion.mockResolvedValue('error');
    enStripeEsta('canceled');
    const baja = evento('customer.subscription.deleted', suscripcion('canceled'));
    expect((await POST(aviso(baja))).status).toBe(500);
  });

  it('una suscripción que nadie tiene guardada se acepta y se ignora', async () => {
    // Un aviso viejo que llega tarde, de una suscripción que ya se soltó.
    planDeSuscripcion.mockResolvedValue('no-existe');

    const respuesta = await POST(
      aviso(evento('customer.subscription.updated', suscripcion('active'))),
    );

    expect(respuesta.status).toBe(200);
  });
});

/**
 * La factura que llega con `invoice.paid` e `invoice.payment_failed`, recortada,
 * con la forma de la versión fijada (`docs.stripe.com/api/invoices/object`): la
 * suscripción está en `parent.subscription_details.subscription`, y no en
 * `subscription` ni en los metadatos.
 */
function factura(cambios: Record<string, unknown> = {}) {
  return {
    id: 'in_1',
    object: 'invoice',
    customer: 'cus_1',
    customer_email: 'a@b.c',
    status: 'open',
    billing_reason: 'subscription_cycle',
    attempt_count: 1,
    metadata: {},
    parent: {
      type: 'subscription_details',
      quote_details: null,
      subscription_details: { metadata: { userId: 'otro' }, subscription: 'sub_1' },
    },
    ...cambios,
  };
}

describe('el pago que tardaba no ha entrado', () => {
  it('se aplica lo que diga Stripe hoy de su suscripción, a quien la tenga', async () => {
    // Casi nunca hay nadie: con `payment_status` en `unpaid` no se vinculó. Si
    // la hubiera, manda Stripe, como en todos los demás.
    enStripeEsta('incomplete_expired');

    const res = await POST(
      aviso(evento('checkout.session.async_payment_failed', sesion({ payment_status: 'unpaid' }))),
    );

    expect(res.status).toBe(200);
    expect(peticiones()).toEqual(['GET sub_1']);
    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'gratis', { soltar: true });
    expect(vincularSuscripcion).not.toHaveBeenCalled();
  });

  it('sin suscripción en la sesión no pregunta nada', async () => {
    const res = await POST(
      aviso(evento('checkout.session.async_payment_failed', sesion({ subscription: null }))),
    );

    expect(await res.json()).toEqual({ ignorado: 'sin suscripción' });
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe('se ha cobrado una factura', () => {
  it('pregunta por la suscripción y, activa, da el plan de su precio y acaba la gracia', async () => {
    // Lo que pide la guía de Stripe: al llegar `invoice.paid`, comprobar que la
    // suscripción está `active` antes de dar acceso.
    enStripeEsta('active', 'price_basico');

    const res = await POST(aviso(evento('invoice.paid', factura({ status: 'paid' }))));

    expect(await res.json()).toEqual({ ok: true, plan: 'basico' });
    expect(peticiones()).toEqual(['GET sub_1']);
    // `planDeSuscripcion` borra `impagadaDesde`: es lo que acaba la gracia.
    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'basico', { soltar: false });
  });

  it('por la suscripción del grafo, no por los metadatos', async () => {
    // La factura trae un `userId` en los metadatos de su padre que no es de
    // nadie: no se mira.
    enStripeEsta('active');

    await POST(aviso(evento('invoice.paid', factura())));

    expect(vincularSuscripcion).not.toHaveBeenCalled();
    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'medio', { soltar: false });
  });

  it('una factura suelta, sin suscripción, se acepta y se ignora sin preguntar', async () => {
    for (const suelta of [
      factura({ parent: null }),
      factura({ parent: { type: 'quote_details', quote_details: { quote: 'qt_1' } } }),
      factura({ parent: { type: 'subscription_details', subscription_details: null } }),
    ]) {
      const res = await POST(aviso(evento('invoice.paid', suelta)));
      expect(await res.json()).toEqual({ ignorado: 'sin suscripción' });
    }
    expect((await POST(aviso({ id: 'evt_1', type: 'invoice.paid' }))).status).toBe(200);

    expect(fetchFalso).not.toHaveBeenCalled();
    expect(planDeSuscripcion).not.toHaveBeenCalled();
  });

  it('una factura cobrada de una suscripción que ya terminó no da nada', async () => {
    enStripeEsta('canceled');

    await POST(aviso(evento('invoice.paid', factura({ status: 'paid' }))));

    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'gratis', { soltar: true });
  });
});

describe('ha fallado el cobro de una factura', () => {
  it('con la suscripción en past_due empieza la gracia y se avisa a quien paga', async () => {
    enStripeEsta('past_due');

    const res = await POST(aviso(evento('invoice.payment_failed', factura())));

    expect(await res.json()).toEqual({ ok: true, gracia: DIAS_DE_GRACIA, aviso: 'mandado' });
    expect(marcarImpago).toHaveBeenCalledWith('sub_1', expect.any(Date));
    expect(avisarDelImpago).toHaveBeenCalledWith({ evento: 'evt_1', subscriptionId: 'sub_1' });
  });

  it('el mismo aviso dos veces pide el correo con el mismo id: lo para la tabla', async () => {
    enStripeEsta('past_due');
    const fallo = evento('invoice.payment_failed', factura(), { id: 'evt_fallo' });

    await POST(aviso(fallo));
    avisarDelImpago.mockResolvedValueOnce('ya-avisado');
    const segunda = await POST(aviso(fallo));

    expect(await segunda.json()).toEqual({ ok: true, gracia: DIAS_DE_GRACIA, aviso: 'ya-avisado' });
    expect(avisarDelImpago.mock.calls.map(([input]) => input.evento)).toEqual([
      'evt_fallo',
      'evt_fallo',
    ]);
    // El plazo no vuelve a empezar: `marcarImpago` escribe con `coalesce`.
    expect(marcarImpago).toHaveBeenCalledTimes(2);
  });

  it('si el correo no sale, se contesta 200 igual: el plan ya está escrito', async () => {
    enStripeEsta('past_due');
    avisarDelImpago.mockResolvedValueOnce('no-ha-salido');

    const res = await POST(aviso(evento('invoice.payment_failed', factura())));

    expect(res.status).toBe(200);
  });

  it('si Stripe ya la da por cobrada, ni gracia ni correo', async () => {
    // El aviso del fallo llega tarde, después de que el reintento entrara.
    enStripeEsta('active');

    await POST(aviso(evento('invoice.payment_failed', factura())));

    expect(marcarImpago).not.toHaveBeenCalled();
    expect(avisarDelImpago).not.toHaveBeenCalled();
    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'medio', { soltar: false });
  });

  it('el primer cobro de una suscripción que no se ha llegado a dar no avisa', async () => {
    // `incomplete`: es quien está en el Checkout, que ya le dice que no ha ido.
    enStripeEsta('incomplete');

    const res = await POST(
      aviso(evento('invoice.payment_failed', factura({ billing_reason: 'subscription_create' }))),
    );

    expect(await res.json()).toEqual({ ignorado: 'estado incomplete' });
    expect(avisarDelImpago).not.toHaveBeenCalled();
  });

  it('sin id de aviso no hay con qué apuntarlo, y no se escribe a nadie', async () => {
    enStripeEsta('past_due');

    const res = await POST(aviso({ type: 'invoice.payment_failed', data: { object: factura() } }));

    expect(await res.json()).toEqual({ ok: true, gracia: DIAS_DE_GRACIA });
    expect(avisarDelImpago).not.toHaveBeenCalled();
  });
});

describe('el paso a past_due', () => {
  it('avisa cuando el estado acaba de cambiar a past_due', async () => {
    enStripeEsta('past_due');

    const res = await POST(
      aviso(
        evento('customer.subscription.updated', suscripcion('past_due'), {
          id: 'evt_cambio',
          previous_attributes: { status: 'active' },
        }),
      ),
    );

    expect(await res.json()).toEqual({ ok: true, gracia: DIAS_DE_GRACIA, aviso: 'mandado' });
    expect(avisarDelImpago).toHaveBeenCalledWith({ evento: 'evt_cambio', subscriptionId: 'sub_1' });
  });

  it('otro cambio de una que ya estaba en past_due no vuelve a avisar', async () => {
    enStripeEsta('past_due');

    // Sin `status` en lo de antes: ha cambiado otra cosa, no el estado.
    await POST(
      aviso(
        evento('customer.subscription.updated', suscripcion('past_due'), {
          previous_attributes: { cancel_at_period_end: true },
        }),
      ),
    );
    // Y con `status` de antes `past_due` no es un paso a `past_due`.
    await POST(
      aviso(
        evento('customer.subscription.updated', suscripcion('past_due'), {
          previous_attributes: { status: 'past_due' },
        }),
      ),
    );

    expect(marcarImpago).toHaveBeenCalledTimes(2);
    expect(avisarDelImpago).not.toHaveBeenCalled();
  });

  it('si el aviso dice past_due y Stripe hoy no, no se avisa', async () => {
    // El aviso dice cómo estaba; cómo está, lo dice Stripe (adr/0114).
    enStripeEsta('active');

    await POST(
      aviso(
        evento('customer.subscription.updated', suscripcion('past_due'), {
          previous_attributes: { status: 'active' },
        }),
      ),
    );

    expect(avisarDelImpago).not.toHaveBeenCalled();
  });
});

/**
 * **El riesgo**: reembolso, disputa y aviso de fraude (adr/0174). Se sube por el
 * grafo de Stripe hasta la cuenta, se registra y **no se toca el plan**.
 */
describe('reembolsos, disputas y avisos de fraude', () => {
  /** El cargo que llega con `charge.refunded` (`docs.stripe.com/api/charges/object`). */
  const cargo = (cambios: Record<string, unknown> = {}) => ({
    id: 'ch_1',
    object: 'charge',
    amount: 999,
    amount_refunded: 999,
    refunded: true,
    customer: 'cus_1',
    invoice: undefined,
    payment_intent: 'pi_1',
    metadata: {},
    ...cambios,
  });
  /** La disputa (`/api/disputes/object`): nombra el cargo y, si lo hay, el pago. */
  const disputa = (cambios: Record<string, unknown> = {}) => ({
    id: 'dp_1',
    object: 'dispute',
    amount: 999,
    charge: 'ch_1',
    payment_intent: 'pi_1',
    reason: 'fraudulent',
    status: 'needs_response',
    ...cambios,
  });
  /** El aviso de fraude (`/api/radar/early_fraud_warnings/object`). */
  const fraude = (cambios: Record<string, unknown> = {}) => ({
    id: 'issfr_1',
    object: 'radar.early_fraud_warning',
    actionable: true,
    charge: 'ch_1',
    fraud_type: 'made_with_stolen_card',
    payment_intent: 'pi_1',
    ...cambios,
  });

  /** Lo que contesta Stripe a cada ruta; las páginas de pagos, por su cursor. */
  let rutas: Record<string, { status: number; body: unknown }>;

  function pagos(invoices: unknown[], hasMore = false) {
    return {
      status: 200,
      body: {
        object: 'list',
        url: '/v1/invoice_payments',
        has_more: hasMore,
        data: invoices.map((invoice, i) =>
          typeof invoice === 'string'
            ? {
                id: `inpay_${i}_${invoice}`,
                object: 'invoice_payment',
                invoice,
                payment: { type: 'payment_intent', payment_intent: 'pi_1' },
                status: 'paid',
              }
            : invoice,
        ),
      },
    };
  }

  /** Las rutas pedidas, con el cursor si lo llevan. */
  function rutasPedidas(): string[] {
    return fetchFalso.mock.calls.map(([url]) => {
      const u = new URL(url);
      const cursor = u.searchParams.get('starting_after');
      return cursor === null ? u.pathname : `${u.pathname}@${cursor}`;
    });
  }

  let registro: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    registro = vi.spyOn(console, 'warn').mockImplementation(() => {});
    rutas = {
      '/v1/charges/ch_1': { status: 200, body: cargo() },
      '/v1/invoice_payments': pagos(['in_1']),
      '/v1/invoices/in_1': { status: 200, body: factura({ status: 'paid' }) },
    };
    fetchFalso.mockImplementation(async (url) => {
      const u = new URL(url);
      const cursor = u.searchParams.get('starting_after');
      const hay = rutas[cursor === null ? u.pathname : `${u.pathname}@${cursor}`];
      return hay === undefined
        ? contesta({ error: { code: 'resource_missing' } }, 404)
        : contesta(hay.body, hay.status);
    });
  });

  function nadaTocado(): void {
    expect(vincularSuscripcion).not.toHaveBeenCalled();
    expect(planDeSuscripcion).not.toHaveBeenCalled();
    expect(marcarImpago).not.toHaveBeenCalled();
    expect(avisarDelImpago).not.toHaveBeenCalled();
    expect(fetchFalso.mock.calls.every(([, init]) => (init?.method ?? 'GET') === 'GET')).toBe(true);
  }

  it('un reembolso: del cargo a la factura y a la cuenta, al registro, y el plan quieto', async () => {
    const res = await POST(aviso(evento('charge.refunded', cargo(), { id: 'evt_reembolso' })));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ registrado: 'charge.refunded', cuentas: 1 });
    // El cargo ya viene en el aviso: no se pide.
    expect(rutasPedidas()).toEqual(['/v1/invoice_payments', '/v1/invoices/in_1']);
    const consulta = new URL(fetchFalso.mock.calls[0]![0]).searchParams;
    expect(consulta.get('payment[type]')).toBe('payment_intent');
    expect(consulta.get('payment[payment_intent]')).toBe('pi_1');
    expect(consulta.get('status')).toBe('paid');
    expect(cuentasDeStripe).toHaveBeenCalledWith(['sub_1'], ['cus_1']);

    const linea = String(registro.mock.calls[0]?.[0]);
    for (const id of ['charge.refunded', 'evt_reembolso', 'ch_1', 'sub_1', 'u1']) {
      expect(linea).toContain(id);
    }
    // Identificadores y nada más: el correo de la factura no sale al registro.
    expect(linea).not.toContain('a@b.c');
    nadaTocado();
  });

  it('una disputa con su pago: el mismo camino', async () => {
    const res = await POST(aviso(evento('charge.dispute.created', disputa())));

    expect(await res.json()).toEqual({ registrado: 'charge.dispute.created', cuentas: 1 });
    expect(rutasPedidas()).toEqual(['/v1/invoice_payments', '/v1/invoices/in_1']);
    nadaTocado();
  });

  it('una disputa sin pago: se lee el pago del cargo, como dice la guía', async () => {
    const res = await POST(
      aviso(evento('charge.dispute.created', disputa({ payment_intent: null }))),
    );

    expect(res.status).toBe(200);
    expect(rutasPedidas()).toEqual([
      '/v1/charges/ch_1',
      '/v1/invoice_payments',
      '/v1/invoices/in_1',
    ]);
    nadaTocado();
  });

  /**
   * **El fraude corta** (adr/0182): por el mismo camino, y cada suscripción que
   * pagó ese cargo se cancela en Stripe y baja a gratis. Sin devolver nada.
   */
  it('un aviso de fraude: cancela la suscripción y baja el plan', async () => {
    const res = await POST(aviso(evento('radar.early_fraud_warning.created', fraude())));

    expect(await res.json()).toEqual({
      registrado: 'radar.early_fraud_warning.created',
      canceladas: 1,
    });
    const borradas = fetchFalso.mock.calls.filter(([, init]) => init?.method === 'DELETE');
    expect(borradas.map(([url]) => url)).toEqual(['https://api.stripe.com/v1/subscriptions/sub_1']);
    expect(fetchFalso.mock.calls.some(([url]) => url.includes('/refunds'))).toBe(false);
    expect(planDeSuscripcion).toHaveBeenCalledWith('sub_1', 'gratis', { soltar: true });
    expect(String(registro.mock.calls.at(-1)?.[0])).toContain('Canceladas y bajadas a gratis');
  });

  it('un aviso de fraude que no se puede cancelar o escribir se repite', async () => {
    rutas['/v1/subscriptions/sub_1'] = { status: 500, body: { error: {} } };
    expect((await POST(aviso(evento('radar.early_fraud_warning.created', fraude())))).status).toBe(
      500,
    );
    expect(planDeSuscripcion).not.toHaveBeenCalled();

    delete rutas['/v1/subscriptions/sub_1'];
    planDeSuscripcion.mockResolvedValue('error');
    expect((await POST(aviso(evento('radar.early_fraud_warning.created', fraude())))).status).toBe(
      500,
    );
    // Una cuenta que ya no está no es para repetir: la suscripción ya no cobra.
    planDeSuscripcion.mockResolvedValue('no-existe');
    expect((await POST(aviso(evento('radar.early_fraud_warning.created', fraude())))).status).toBe(
      200,
    );
  });

  it('un cargo sin pago —un cargo directo antiguo— se registra sin cuenta', async () => {
    rutas['/v1/charges/ch_1'] = { status: 200, body: cargo({ payment_intent: null }) };

    const reembolso = await POST(aviso(evento('charge.refunded', cargo({ payment_intent: null }))));
    const sinPago = await POST(
      aviso(evento('radar.early_fraud_warning.created', fraude({ payment_intent: null }))),
    );

    expect(await reembolso.json()).toEqual({ registrado: 'charge.refunded', cuentas: 0 });
    expect(await sinPago.json()).toMatchObject({ canceladas: 0 });
    expect(rutasPedidas()).toEqual(['/v1/charges/ch_1']);
    expect(String(registro.mock.calls[0]?.[0])).toContain('cuenta ninguna');
    expect(cuentasDeStripe).not.toHaveBeenCalled();
  });

  it('sin cargo ni pago, ni id: se registra lo que hay', async () => {
    const res = await POST(
      aviso({ type: 'charge.dispute.created', data: { object: { object: 'dispute' } } }),
    );

    expect(res.status).toBe(200);
    expect(fetchFalso).not.toHaveBeenCalled();
    expect(String(registro.mock.calls[0]?.[0])).toContain('sin id: cargo sin cargo');
  });

  it('un pago de una factura sin suscripción da el cliente, y por él la cuenta', async () => {
    // La suscripción se suelta al darse de baja; el cliente se queda.
    rutas['/v1/invoices/in_1'] = { status: 200, body: factura({ parent: null }) };

    await POST(aviso(evento('charge.refunded', cargo())));

    expect(cuentasDeStripe).toHaveBeenCalledWith([], ['cus_1']);
  });

  it('sin factura detrás —un pago suelto— no hay cuenta, y no es un error', async () => {
    rutas['/v1/invoice_payments'] = pagos([]);
    cuentasDeStripe.mockResolvedValue([]);

    const res = await POST(aviso(evento('charge.refunded', cargo())));

    expect(await res.json()).toEqual({ registrado: 'charge.refunded', cuentas: 0 });
    expect(cuentasDeStripe).toHaveBeenCalledWith([], []);
  });

  it('pagina mientras Stripe diga que hay más, y no lee dos veces la misma factura', async () => {
    rutas['/v1/invoice_payments'] = pagos(['in_1', 'in_2'], true);
    rutas['/v1/invoice_payments@inpay_1_in_2'] = pagos(['in_1', 'in_3']);
    rutas['/v1/invoices/in_2'] = {
      status: 200,
      body: factura({
        id: 'in_2',
        customer: null,
        parent: { type: 'subscription_details', subscription_details: { subscription: 'sub_2' } },
      }),
    };
    rutas['/v1/invoices/in_3'] = { status: 200, body: factura({ id: 'in_3' }) };

    await POST(aviso(evento('charge.refunded', cargo())));

    expect(rutasPedidas()).toEqual([
      '/v1/invoice_payments',
      '/v1/invoice_payments@inpay_1_in_2',
      '/v1/invoices/in_1',
      '/v1/invoices/in_2',
      '/v1/invoices/in_3',
    ]);
    expect(cuentasDeStripe).toHaveBeenCalledWith(['sub_1', 'sub_2'], ['cus_1']);
  });

  it('lo que no tiene forma de pago de factura se salta, y sin id no se sigue', async () => {
    // `has_more` a `true` sin un id con el que seguir: se para, no da vueltas.
    rutas['/v1/invoice_payments'] = pagos([null, 7, { id: 7 }, { invoice: 'in_1' }], true);

    const res = await POST(aviso(evento('charge.refunded', cargo())));

    expect(res.status).toBe(200);
    expect(rutasPedidas()).toEqual(['/v1/invoice_payments', '/v1/invoices/in_1']);
  });

  it('una lista que nunca se acaba se deja de pedir', async () => {
    fetchFalso.mockImplementation(async (url) => {
      const u = new URL(url);
      if (u.pathname === '/v1/invoice_payments') {
        const n = Number(u.searchParams.get('starting_after')?.split('_')[1] ?? -1) + 1;
        return contesta({
          has_more: true,
          data: [{ id: `inpay_${n}`, object: 'invoice_payment', invoice: 'in_1' }],
        });
      }
      return contesta(factura());
    });

    const res = await POST(aviso(evento('charge.refunded', cargo())));

    expect(res.status).toBe(200);
    expect(rutasPedidas().filter((r) => r.startsWith('/v1/invoice_payments'))).toHaveLength(5);
  });

  it('si Stripe no contesta en cualquier paso, 500: que lo repita', async () => {
    rutas['/v1/charges/ch_1'] = { status: 500, body: { error: { type: 'api_error' } } };
    expect(
      (await POST(aviso(evento('charge.dispute.created', disputa({ payment_intent: null })))))
        .status,
    ).toBe(500);

    rutas['/v1/invoice_payments'] = { status: 500, body: { error: { type: 'api_error' } } };
    expect((await POST(aviso(evento('charge.refunded', cargo())))).status).toBe(500);

    rutas['/v1/invoice_payments'] = pagos(['in_1']);
    rutas['/v1/invoices/in_1'] = { status: 404, body: { error: { code: 'resource_missing' } } };
    expect((await POST(aviso(evento('charge.refunded', cargo())))).status).toBe(500);

    expect(registro).not.toHaveBeenCalled();
    nadaTocado();
  });

  it('si no se puede leer la base, 500 también', async () => {
    cuentasDeStripe.mockResolvedValue('error');

    expect((await POST(aviso(evento('charge.refunded', cargo())))).status).toBe(500);
    expect(registro).not.toHaveBeenCalled();
  });
});

describe('la versión de la API', () => {
  it('un aviso con otra versión se atiende, y queda escrito en el registro', async () => {
    const registro = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const viejo = { ...PAGADO, api_version: '2025-02-24.acacia' };
    expect((await POST(aviso(viejo))).status).toBe(200);
    expect(String(registro.mock.calls[0]?.[0])).toContain('2025-02-24.acacia');

    registro.mockClear();
    await POST(aviso(PAGADO));
    expect(registro).not.toHaveBeenCalled();
  });
});

/**
 * **El alta del pedido y la confirmación del contrato** (adr/0181): con el plan ya
 * escrito, el pedido de esa sesión se da de alta y se manda el correo.
 */
describe('el alta del pedido', () => {
  it('se da de alta por la sesión y se confirma por correo', async () => {
    const res = await POST(aviso(PAGADO));

    expect(await res.json()).toEqual({ ok: true, plan: 'medio', confirmacion: 'mandada' });
    expect(darDeAlta).toHaveBeenCalledWith({
      sesion: 'cs_test_1',
      suscripcion: 'sub_1',
      ahora: expect.any(Date),
    });
    expect(confirmarElContrato).toHaveBeenCalledWith({ id: 'p1' });
  });

  /**
   * **El plazo de desistir contaba desde que llegaba el aviso**, y Stripe reintenta
   * durante días: un primer intento fallido alargaba los catorce días.
   */
  it('el alta es de cuando pasó el pago, no de cuando llega el aviso', async () => {
    const pagadoEl = 1_800_000_000;
    await POST(aviso({ ...PAGADO, created: pagadoEl }));
    expect(darDeAlta).toHaveBeenLastCalledWith(
      expect.objectContaining({ ahora: new Date(pagadoEl * 1000) }),
    );

    // Sin la fecha del evento, la de la sesión.
    const abierta = 1_799_990_000;
    await POST(aviso(evento('checkout.session.completed', sesion({ created: abierta }))));
    expect(darDeAlta).toHaveBeenLastCalledWith(
      expect.objectContaining({ ahora: new Date(abierta * 1000) }),
    );
  });

  it('una sesión sin pedido da el plan, sin confirmación, y lo dice en el registro', async () => {
    const registro = vi.spyOn(console, 'warn').mockImplementation(() => {});
    darDeAlta.mockResolvedValue('sin-pedido');

    expect(await (await POST(aviso(PAGADO))).json()).toEqual({
      ok: true,
      plan: 'medio',
      confirmacion: 'sin-pedido',
    });
    expect(String(registro.mock.calls[0]?.[0])).toContain('cs_test_1');

    // Sin `id` en la sesión, tampoco hay pedido que buscar.
    const sinId = evento('checkout.session.completed', sesion({ id: undefined }));
    expect(await (await POST(aviso(sinId))).json()).toMatchObject({ confirmacion: 'sin-pedido' });
    expect(String(registro.mock.calls[1]?.[0])).toContain('sin id');
    expect(confirmarElContrato).not.toHaveBeenCalled();
    registro.mockRestore();
  });

  it('si la base no contesta, Stripe lo repite', async () => {
    darDeAlta.mockResolvedValue('error');
    expect((await POST(aviso(PAGADO))).status).toBe(500);
    expect(confirmarElContrato).not.toHaveBeenCalled();
  });

  it('si no se pudo escribir el plan, ni alta ni correo', async () => {
    vincularSuscripcion.mockResolvedValue({ kind: 'no-existe' });
    expect(await (await POST(aviso(PAGADO))).json()).toEqual({ ignorado: 'esa cuenta ya no está' });
    expect(darDeAlta).not.toHaveBeenCalled();
  });
});
