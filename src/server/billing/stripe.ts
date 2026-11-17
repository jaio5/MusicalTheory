/**
 * El cobrador de verdad.
 *
 * Habla con la API de Stripe por HTTP, sin el SDK: crear una sesión de Checkout,
 * leer y cancelar una suscripción y abrir el portal, más la comprobación de la
 * firma del webhook, que está en `stripe-signature.ts`. Meter el SDK entero por
 * eso sería una dependencia más que actualizar y auditar, y es la misma razón por
 * la que las contraseñas usan `scrypt` de Node y no bcrypt.
 *
 * **Aquí no se sube ningún plan.** `start` manda a pagar y termina; quien sube el
 * plan es el webhook, cuando Stripe confirma que el dinero ha entrado. Subirlo
 * antes convertiría «he pulsado pagar» en «he pagado», y eso es exactamente lo
 * que se evita teniendo una pasarela. Bajarlo sí se baja aquí, al cancelar, y
 * solo después de que Stripe haya dejado de cobrar.
 *
 * **Nada de esto se ha ejecutado contra Stripe.** Los nombres de los campos y de
 * los estados salen de su documentación (`docs.stripe.com/api`, 2 de octubre de
 * 2026), y los tests comprueban la petición que se construye y qué se hace con lo
 * que conteste; que Stripe la acepte pide una clave de pruebas
 * (`docs/PARA-PUBLICAR.md`).
 */

import {
  finDelDesistimiento,
  PAID_PLANS,
  PERIODOS,
  type Periodo,
  type PlanId,
} from '@core/billing';

import { appUrl } from '../app-url';
import {
  contratoParaDesistir,
  reclamarDesistimiento,
  soltarDesistimiento,
  vincularSesion,
} from '../contratos';
import { soltarSuscripcion, suscripcionDe } from '../users';

import type { Billing, Desistimiento, EstadoDeLaSuscripcion, StartResult } from './port';
import { devolverLoNoUsado } from './reembolso';
import {
  bien,
  cadena,
  objeto,
  stripeFetch,
  stripeGet,
  VERSION_DE_STRIPE,
  type Contestado,
} from './stripe-api';

export { VERSION_DE_STRIPE };

/**
 * Qué precio de Stripe corresponde a cada plan y cada periodo.
 *
 * Los identificadores viven en el entorno y no en el código: son distintos en la
 * cuenta de pruebas y en la de verdad, y tenerlos escritos aquí obligaría a un
 * despliegue para cambiarlos y garantizaría que algún día se cobra en la cuenta
 * equivocada.
 *
 * Cuatro: `STRIPE_PRICE_BASICO`, `STRIPE_PRICE_MEDIO` y los dos `_ANUAL`. El
 * nombre sale del plan y del periodo, no de una lista escrita aquí: al fundir
 * Pro en Medio (adr/0104) y añadir el anual (adr/0106), una lista a mano era otro
 * sitio que había que acordarse de tocar.
 */
export function variableDelPrecio(plan: PlanId, periodo: Periodo): string {
  return `STRIPE_PRICE_${plan.toUpperCase()}${periodo === 'anual' ? '_ANUAL' : ''}`;
}

function priceIdOf(plan: PlanId, periodo: Periodo): string | null {
  const price = process.env[variableDelPrecio(plan, periodo)];
  return price === undefined || price === '' ? null : price;
}

/** Cada plan de pago en cada periodo: lo que tiene que tener precio para cobrar. */
const PRECIOS: ReadonlyArray<{ readonly plan: PlanId; readonly periodo: Periodo }> =
  PAID_PLANS.flatMap((plan) => PERIODOS.map((periodo) => ({ plan: plan.id, periodo })));

/**
 * El plan que corresponde a un precio. Es lo que traduce el webhook.
 *
 * Mensual o anual da el mismo plan: lo que abre es lo mismo y el cupo también.
 * Un precio que no es de ninguno —el del Pro que ya no se vende, por ejemplo—
 * no da plan.
 */
export function planOfPrice(priceId: unknown): PlanId | null {
  if (typeof priceId !== 'string' || priceId === '') {
    return null;
  }
  return PRECIOS.find(({ plan, periodo }) => priceIdOf(plan, periodo) === priceId)?.plan ?? null;
}

/**
 * Si están puestas las variables que hacen falta para cobrar de verdad.
 *
 * **Las cuatro de precio**, también las anuales: la pantalla de planes ofrece
 * pagar al año siempre, y una copia que cobrara al mes y fallara al año
 * enseñaría un botón que no lleva a ninguna parte.
 */
export function stripeConfigured(): boolean {
  const key = process.env['STRIPE_SECRET_KEY'];
  return (
    typeof key === 'string' &&
    key !== '' &&
    PRECIOS.every(({ plan, periodo }) => priceIdOf(plan, periodo) !== null)
  );
}

/**
 * Qué se hace con el plan según el estado de la suscripción en Stripe.
 *
 * Es lo que recomienda su guía de suscripciones (`billing/subscriptions/webhooks`):
 * se da el plan con `active` y `trialing`; se quita con `canceled` y `unpaid`, y
 * con `incomplete_expired` y `paused`, que tampoco cobran. Con `past_due` y
 * `incomplete` **no se toca nada**: el cobro ha fallado y Stripe lo está
 * reintentando, y su guía pide avisar a quien paga, no cortarle. Si los
 * reintentos se agotan, llega `unpaid` o `canceled` y entonces sí.
 *
 * Cualquier estado que no conozcamos tampoco toca nada: un estado nuevo de
 * Stripe no puede dar ni quitar planes por su cuenta.
 */
export function accesoDe(status: unknown): 'dar' | 'quitar' | 'esperar' {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'dar';
    case 'canceled':
    case 'unpaid':
    case 'incomplete_expired':
    case 'paused':
      return 'quitar';
    default:
      return 'esperar';
  }
}

/**
 * Si una suscripción ya no puede volver a cobrar.
 *
 * Son los dos estados terminales de Stripe. Con cualquier otro la suscripción
 * sigue ahí, y abrir un Checkout nuevo sería cobrar dos veces.
 */
function terminada(status: unknown): boolean {
  return status === 'canceled' || status === 'incomplete_expired';
}

/** La dirección de una sesión que contesta Stripe, o nulo si no la trae. */
function urlDe(respuesta: Contestado | null): string | null {
  const url = bien(respuesta) ? respuesta.body['url'] : undefined;
  return typeof url === 'string' && url !== '' ? url : null;
}

function primerElemento(body: Record<string, unknown>): Record<string, unknown> | undefined {
  const items = body['items'] as { data?: unknown } | undefined;
  const primero: unknown = Array.isArray(items?.data) ? items.data[0] : undefined;
  return typeof primero === 'object' && primero !== null
    ? (primero as Record<string, unknown>)
    : undefined;
}

/**
 * Lo que Stripe dice hoy de una suscripción, para el webhook.
 *
 * - `terminada`: `canceled` o `incomplete_expired`, o un 404 —ya no existe—. No
 *   vuelve a cobrar, así que no da plan a nadie.
 * - `viva`: cualquier otro estado, con el plan de su precio si es de alguno.
 * - `no-se-sabe`: la red, o Stripe contestando otra cosa. No se decide nada a
 *   ciegas: el webhook contesta error y Stripe lo reintenta.
 *
 * Existe porque **un aviso no dice cómo está la suscripción ahora**, sino cómo
 * estaba cuando se mandó, y Stripe reintenta los que no se contestan durante
 * días y sin respetar el orden: un `checkout.session.completed` repetido después
 * de la baja volvía a dar el plan de una suscripción muerta.
 */
export type SuscripcionEnStripe =
  | { readonly kind: 'terminada' }
  | { readonly kind: 'viva'; readonly status: string; readonly plan: PlanId | null }
  | { readonly kind: 'no-se-sabe' };

export async function suscripcionEnStripe(id: string): Promise<SuscripcionEnStripe> {
  const respuesta = await stripeGet(`/subscriptions/${encodeURIComponent(id)}`);
  if (respuesta?.status === 404) {
    return { kind: 'terminada' };
  }
  const status = bien(respuesta) ? respuesta.body['status'] : undefined;
  if (typeof status !== 'string') {
    return { kind: 'no-se-sabe' };
  }
  if (terminada(status)) {
    return { kind: 'terminada' };
  }
  const precio = primerElemento((respuesta as Contestado).body)?.['price'] as
    { id?: unknown } | undefined;
  return { kind: 'viva', status, plan: planOfPrice(precio?.id) };
}

/**
 * El `PaymentIntent` de un cargo, preguntándole a Stripe por el cargo.
 *
 * Lo pide una disputa o un aviso de fraude que llegan sin `payment_intent`, que
 * Stripe documenta como nulable. Nulo es que el cargo no tiene: un cargo directo
 * antiguo, que no sale de ninguna factura.
 */
export async function pagoDeUnCargo(
  chargeId: string,
): Promise<
  { readonly kind: 'ok'; readonly paymentIntent: string | null } | { readonly kind: 'no-se-sabe' }
> {
  const respuesta = await stripeGet(`/charges/${encodeURIComponent(chargeId)}`);
  if (!bien(respuesta)) {
    return { kind: 'no-se-sabe' };
  }
  return { kind: 'ok', paymentIntent: cadena(respuesta.body['payment_intent']) };
}

/** Lo que se encuentra subiendo de un pago a sus facturas: suscripciones y clientes. */
export type DeUnPago =
  | {
      readonly kind: 'ok';
      readonly suscripciones: readonly string[];
      readonly clientes: readonly string[];
    }
  | { readonly kind: 'no-se-sabe' };

/**
 * Cuántas páginas de cien pagos se recorren como mucho.
 *
 * Un `PaymentIntent` de esta aplicación paga una factura; Stripe dice que puede
 * pagar varias, y por eso se pagina. El tope es para que una respuesta rara con
 * `has_more` siempre a `true` no deje el webhook dando vueltas.
 */
const PAGINAS_DE_PAGOS = 5;

/**
 * Las suscripciones —y los clientes— que paga un `PaymentIntent`, por el camino
 * que documenta Stripe para la versión fijada (`billing/subscriptions/webhooks`,
 * «Handle refund, dispute, and early fraud warning events»):
 *
 * 1. Los pagos de factura de ese `PaymentIntent` ya cobrados:
 *    `GET /v1/invoice_payments?payment[type]=payment_intent&payment[payment_intent]=…&status=paid`,
 *    paginando mientras `has_more`.
 * 2. Cada factura (`invoice`), y de ella, si `parent.type` es
 *    `subscription_details`, `parent.subscription_details.subscription`. Y su
 *    `customer`.
 *
 * **No se mira ningún metadato**, que es lo que pide la guía de Stripe: los
 * metadatos los escribe quien crea el objeto y no todos los objetos los heredan;
 * el grafo lo escribe Stripe. Cualquier respuesta que no sea un sí es
 * `no-se-sabe`, y el webhook pide que se lo repitan.
 */
export async function suscripcionesDeUnPago(paymentIntent: string): Promise<DeUnPago> {
  const facturas: string[] = [];
  let despues: string | null = null;
  for (let pagina = 0; pagina < PAGINAS_DE_PAGOS; pagina += 1) {
    const consulta = new URLSearchParams({
      'payment[type]': 'payment_intent',
      'payment[payment_intent]': paymentIntent,
      status: 'paid',
      limit: '100',
      ...(despues === null ? {} : { starting_after: despues }),
    });
    const lista = await stripeGet(`/invoice_payments?${consulta.toString()}`);
    const datos = bien(lista) ? lista.body['data'] : undefined;
    if (!Array.isArray(datos)) {
      return { kind: 'no-se-sabe' };
    }
    const pagos = datos.map(objeto).filter((p) => p !== null);
    facturas.push(...pagos.map((p) => cadena(p['invoice'])).filter((f) => f !== null));
    despues = cadena(pagos.at(-1)?.['id']);
    if ((lista as Contestado).body['has_more'] !== true || despues === null) {
      break;
    }
  }

  const suscripciones = new Set<string>();
  const clientes = new Set<string>();
  for (const factura of new Set(facturas)) {
    const leida = await stripeGet(`/invoices/${encodeURIComponent(factura)}`);
    if (!bien(leida)) {
      return { kind: 'no-se-sabe' };
    }
    const cliente = cadena(leida.body['customer']);
    if (cliente !== null) {
      clientes.add(cliente);
    }
    const suscripcion = suscripcionDeLaFactura(leida.body);
    if (suscripcion !== null) {
      suscripciones.add(suscripcion);
    }
  }
  return { kind: 'ok', suscripciones: [...suscripciones], clientes: [...clientes] };
}

/**
 * La suscripción de una factura, con la forma de la versión fijada: en
 * `parent.subscription_details.subscription`, y solo si `parent.type` es
 * `subscription_details`. Una factura suelta —hecha a mano en el panel— no tiene.
 *
 * La usa también el webhook con la factura que traen `invoice.paid` e
 * `invoice.payment_failed`.
 */
export function suscripcionDeLaFactura(factura: unknown): string | null {
  const padre = objeto(objeto(factura)?.['parent']);
  if (padre?.['type'] !== 'subscription_details') {
    return null;
  }
  return cadena(objeto(padre['subscription_details'])?.['subscription']);
}

/**
 * Cancela una suscripción en Stripe ya, sin esperar al final del periodo.
 *
 * Dice si ha dejado de cobrar: un 404 también, que es que ya no existía.
 */
export async function cancelarEnStripe(id: string): Promise<boolean> {
  const cancelada = await stripeFetch(`/subscriptions/${encodeURIComponent(id)}`, {}, 'DELETE');
  return cancelada?.status === 404 || bien(cancelada);
}

/**
 * Cambiar de un plan de pago a otro, sin un segundo Checkout.
 *
 * **Abrir otro Checkout teniendo ya suscripción cobraba dos veces**: Stripe crea
 * una suscripción nueva y la vieja sigue cobrando. Lo que se hace es mandar al
 * portal a confirmar el cambio de precio de la suscripción que ya hay —el flujo
 * `subscription_update_confirm`—, que es donde Stripe enseña el prorrateo, cobra la
 * diferencia y pide la autenticación de la tarjeta si hace falta. El plan nuevo
 * llega luego con `customer.subscription.updated`.
 *
 * Pide que el portal esté configurado para cambiar de plan con esos precios
 * (`docs/DESPLIEGUE.md`).
 */
async function cambiarDePlan(
  suscripcion: Contestado,
  subscriptionId: string,
  price: string,
): Promise<StartResult> {
  const customer = suscripcion.body['customer'];
  const item = primerElemento(suscripcion.body)?.['id'];
  if (typeof customer !== 'string' || typeof item !== 'string') {
    return { kind: 'error', reason: 'la suscripción no tiene la forma esperada' };
  }
  const portal = await stripeFetch('/billing_portal/sessions', {
    customer,
    return_url: `${appUrl()}/cuenta`,
    'flow_data[type]': 'subscription_update_confirm',
    'flow_data[subscription_update_confirm][subscription]': subscriptionId,
    'flow_data[subscription_update_confirm][items][0][id]': item,
    'flow_data[subscription_update_confirm][items][0][price]': price,
    'flow_data[subscription_update_confirm][items][0][quantity]': '1',
    'flow_data[after_completion][type]': 'redirect',
    'flow_data[after_completion][redirect][return_url]': `${appUrl()}/cuenta?pago=hecho`,
  });
  const url = urlDe(portal);
  return url === null
    ? { kind: 'error', reason: 'la pasarela no ha devuelto una dirección para cambiar de plan' }
    : { kind: 'ir-a-pagar', url };
}

/** Una fecha de Stripe —segundos— o nulo. */
function fechaDe(valor: unknown): Date | null {
  return typeof valor === 'number' && valor > 0 ? new Date(valor * 1000) : null;
}

/**
 * El final del periodo pagado. Desde `2025-03-31.basil` está en cada elemento de
 * la suscripción (`items.data[].current_period_end`) y no arriba.
 */
function finDelPeriodo(suscripcion: Record<string, unknown>): Date | null {
  return fechaDe(primerElemento(suscripcion)?.['current_period_end']);
}

/**
 * Cuándo acaba una suscripción a la que se ha pedido cancelar, o nulo si se
 * renueva. Con `cancel_at`, que es lo que pone Link si se cancela allí con fecha;
 * si no, con `cancel_at_period_end`, el final del periodo.
 */
function cuandoSeCancela(suscripcion: Record<string, unknown>): Date | null {
  return (
    fechaDe(suscripcion['cancel_at']) ??
    (suscripcion['cancel_at_period_end'] === true ? finDelPeriodo(suscripcion) : null)
  );
}

export const StripeBilling: Billing = {
  name: 'Stripe',
  charges: true,

  async start({
    userId,
    email,
    plan,
    periodo,
    pedido,
  }: {
    userId: string;
    email: string;
    plan: PlanId;
    periodo: Periodo;
    pedido: string;
  }): Promise<StartResult> {
    // Bajar de plan no se paga: se cancela al final de lo pagado, como el botón.
    if (plan === 'gratis') {
      return (await this.programarBaja({ userId, seguir: false })).ok
        ? { kind: 'listo', plan: 'gratis' }
        : { kind: 'error', reason: 'no se ha podido cancelar la suscripción' };
    }

    const price = priceIdOf(plan, periodo);
    if (price === null) {
      return { kind: 'error', reason: 'ese plan no tiene precio configurado' };
    }

    // Sin poder leer la cuenta no se sabe si ya paga, y entonces no se abre nada:
    // un Checkout a ciegas es justo como se cobra dos veces.
    const cuenta = await suscripcionDe(userId);
    if (cuenta === null) {
      return { kind: 'error', reason: 'no se ha podido leer la cuenta' };
    }

    if (cuenta.subscriptionId !== null) {
      const id = cuenta.subscriptionId;
      const suscripcion = await stripeGet(`/subscriptions/${encodeURIComponent(id)}`);
      // 404 es una suscripción que Stripe ya no tiene: se paga de nuevo. Cualquier
      // otra cosa que no sea un sí es no saber, y no saber no abre otro cobro.
      if (suscripcion?.status !== 404) {
        if (!bien(suscripcion)) {
          return { kind: 'error', reason: 'no se ha podido consultar la suscripción' };
        }
        if (!terminada(suscripcion.body['status'])) {
          return cambiarDePlan(suscripcion, id, price);
        }
      }
    }

    const session = await stripeFetch('/checkout/sessions', {
      mode: 'subscription',
      // **Stripe como vendedora oficial** (adr/0105): sin esto la venta es nuestra
      // y el IVA de cada país también. Es lo que pide su guía
      // (`payments/managed-payments/update-checkout`), con una versión de la API
      // `2025-03-31.basil` o posterior, que es la fijada en `VERSION_DE_STRIPE`. Y
      // con él no caben `automatic_tax`, `tax_id_collection`,
      // `payment_method_types` ni `customer_update`: aquí no va ninguno.
      'managed_payments[enabled]': 'true',
      'line_items[0][price]': price,
      'line_items[0][quantity]': '1',
      // El cliente de antes si lo hay, para que el portal enseñe todas sus
      // facturas; si no, el correo con el que Stripe creará uno.
      ...(cuenta.customerId === null ? { customer_email: email } : { customer: cuenta.customerId }),
      // El identificador de la cuenta viaja de ida y vuelta: es lo que permite al
      // webhook saber a quién subirle el plan. Sin esto habría que buscar por
      // correo, y un correo se cambia.
      client_reference_id: userId,
      'metadata[userId]': userId,
      'metadata[plan]': plan,
      'metadata[periodo]': periodo,
      // **Y en la suscripción también.** Los metadatos de la sesión se quedan en la
      // sesión: la suscripción que crea nace sin ellos, y los avisos de después —el
      // de baja, el de cambio— llegan con la suscripción. Así se ve de quién es
      // desde el panel de Stripe.
      'subscription_data[metadata][userId]': userId,
      'subscription_data[metadata][plan]': plan,
      'subscription_data[metadata][periodo]': periodo,
      success_url: `${appUrl()}/cuenta?pago=hecho`,
      cancel_url: `${appUrl()}/planes/${plan}?pago=cancelado`,
    });

    const url = urlDe(session);
    const sesion = bien(session) ? cadena(session.body['id']) : null;
    if (url === null || sesion === null) {
      return { kind: 'error', reason: 'la pasarela no ha devuelto una dirección de pago' };
    }
    // **Sin atar el pedido a la sesión no se sale a pagar**: el webhook encuentra
    // por ella lo que se aceptó, y sin eso no habría confirmación del contrato ni
    // prueba de qué condiciones valían. La sesión abierta caduca sola sin cobrar.
    if (!(await vincularSesion(pedido, sesion))) {
      return { kind: 'error', reason: 'no se ha podido guardar el pedido' };
    }
    return { kind: 'ir-a-pagar', url };
  },

  /**
   * **Al borrar la cuenta: se devuelve lo no usado, se corta y se baja el plan**
   * (adr/0178). En ese orden: si Stripe no deja devolver, no se ha cortado nada y
   * quien borra lo vuelve a intentar; si devuelve y luego no corta, el reintento no
   * devuelve dos veces (`devolverLoNoUsado` resta lo ya devuelto).
   *
   * Antes cortaba sin devolver nada, y quien pagaba el año y se iba en febrero
   * perdía diez meses: la «pérdida de las cantidades abonadas por adelantado» del
   * TRLGDCU art. 62.3.
   */
  async cancel({ userId }: { userId: string }): Promise<{ ok: boolean }> {
    const cuenta = await suscripcionDe(userId);
    if (cuenta === null) {
      return { ok: false };
    }

    if (cuenta.subscriptionId !== null) {
      const devuelto = await devolverLoNoUsado({
        suscripcion: cuenta.subscriptionId,
        ahora: new Date(),
        motivo: 'baja',
      });
      // **Primero se para el cobro, y solo luego se baja el plan.** Si Stripe no
      // contesta, no se toca la fila: mejor que quien cancela vuelva a intentarlo
      // que dejarle pagando sin plan. Un 404 es que ya no existe.
      if (devuelto.kind !== 'ok' || !(await cancelarEnStripe(cuenta.subscriptionId))) {
        return { ok: false };
      }
    }

    return { ok: (await soltarSuscripcion(userId)) === 'ok' };
  },

  /**
   * Cancelar desde «Cuenta», o deshacerlo: `cancel_at_period_end` en Stripe. El
   * plan sigue hasta el final de lo pagado, y lo quita el aviso de baja que manda
   * Stripe ese día (adr/0178).
   *
   * Una cuenta de pago sin suscripción —puesta a mano— baja a gratis al cancelar,
   * que es lo único que se puede hacer con ella; y no tiene nada que deshacer.
   */
  async programarBaja({
    userId,
    seguir,
  }: {
    userId: string;
    seguir: boolean;
  }): Promise<{ ok: boolean }> {
    const cuenta = await suscripcionDe(userId);
    if (cuenta === null) {
      return { ok: false };
    }
    if (cuenta.subscriptionId === null) {
      return { ok: !seguir && (await soltarSuscripcion(userId)) === 'ok' };
    }
    const hecho = await stripeFetch(`/subscriptions/${encodeURIComponent(cuenta.subscriptionId)}`, {
      cancel_at_period_end: seguir ? 'false' : 'true',
    });
    return { ok: bien(hecho) };
  },

  async estado({ userId }: { userId: string }): Promise<EstadoDeLaSuscripcion> {
    const cuenta = await suscripcionDe(userId);
    if (cuenta === null) {
      return { kind: 'no-se-sabe' };
    }
    if (cuenta.subscriptionId === null) {
      return { kind: 'sin-suscripcion' };
    }
    const leida = await stripeGet(`/subscriptions/${encodeURIComponent(cuenta.subscriptionId)}`);
    if (leida?.status === 404 || (bien(leida) && terminada(leida.body['status']))) {
      return { kind: 'sin-suscripcion' };
    }
    if (!bien(leida)) {
      return { kind: 'no-se-sabe' };
    }
    const contrato = await contratoParaDesistir(userId, cuenta.subscriptionId, new Date());
    if (contrato === 'error') {
      return { kind: 'no-se-sabe' };
    }
    const seCancelaEl = cuandoSeCancela(leida.body);
    return {
      kind: 'viva',
      seCancelaEl,
      renuevaEl: seCancelaEl === null ? finDelPeriodo(leida.body) : null,
      desistirHasta:
        contrato?.contratadoEn == null ? null : finDelDesistimiento(contrato.contratadoEn),
    };
  },

  /**
   * **Desistir** (adr/0179): se marca el contrato, se devuelve el precio menos los
   * días tenidos, se corta y se baja el plan. Si devolver o cortar fallan, se
   * desmarca, y el reintento no devuelve dos veces.
   */
  async desistir({ userId }: { userId: string }): Promise<Desistimiento> {
    const ahora = new Date();
    const cuenta = await suscripcionDe(userId);
    if (cuenta === null) {
      return { kind: 'error' };
    }
    if (cuenta.subscriptionId === null) {
      return { kind: 'fuera-de-plazo' };
    }
    const contrato = await contratoParaDesistir(userId, cuenta.subscriptionId, ahora);
    if (contrato === 'error') {
      return { kind: 'error' };
    }
    if (contrato === null) {
      return { kind: 'fuera-de-plazo' };
    }
    const reclamado = await reclamarDesistimiento(contrato.id, ahora);
    if (reclamado !== true) {
      return reclamado === null ? { kind: 'error' } : { kind: 'fuera-de-plazo' };
    }

    const devuelto = await devolverLoNoUsado({
      suscripcion: cuenta.subscriptionId,
      ahora,
      motivo: 'desistimiento',
    });
    if (devuelto.kind !== 'ok' || !(await cancelarEnStripe(cuenta.subscriptionId))) {
      await soltarDesistimiento(contrato.id);
      return { kind: 'error' };
    }
    // Si la fila no se escribe, el aviso de baja de Stripe la escribirá: la
    // suscripción ya no existe y el dinero ya ha vuelto.
    await soltarSuscripcion(userId);
    console.warn(
      `[cobro] la cuenta ${userId} ha desistido de ${cuenta.subscriptionId}: devueltos ${devuelto.devuelto} en la unidad menor de su moneda.`,
    );
    return { kind: 'hecho', devuelto: devuelto.devuelto };
  },

  /**
   * El portal de cliente de Stripe: cambiar la tarjeta, ver las facturas.
   *
   * Con el cliente que se guardó al pagar, y no buscándolo por correo como antes:
   * Checkout con `customer_email` crea un cliente nuevo cada vez, así que la
   * búsqueda devolvía uno cualquiera de los de ese correo, y un correo puede
   * cambiar.
   *
   * Sin cliente no hay portal: es alguien que nunca ha pagado, y mandarlo a una
   * página vacía sería peor que no enseñar el enlace.
   */
  async portal({ userId }: { userId: string; email: string }): Promise<string | null> {
    const customer = (await suscripcionDe(userId))?.customerId ?? null;
    if (customer === null) {
      return null;
    }

    return urlDe(
      await stripeFetch('/billing_portal/sessions', {
        customer,
        return_url: `${appUrl()}/cuenta`,
      }),
    );
  },
};
