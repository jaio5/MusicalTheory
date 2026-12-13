/**
 * El webhook de la pasarela: lo que cambia el plan cuando Stripe dice algo.
 *
 * **La firma se comprueba antes que nada, y sin secreto no se acepta nada.** Un
 * webhook sin comprobar es un formulario público para darse un plan de pago: basta
 * con saber la dirección y mandar un JSON. Por eso la comprobación es lo primero
 * que hay en la función y por eso `verifyStripeSignature` está probado aparte.
 *
 * **Y antes de la firma, su cabecera.** Sin ella no hay nada que comprobar, así
 * que se contesta 400 sin leer el cuerpo; y el cuerpo se lee **acotado**
 * (`textoAcotado`): con `request.text()` cualquiera podía mandar cincuenta megas
 * que el servidor juntaba enteros antes de descubrir que la firma no valía.
 *
 * El cuerpo se lee como **texto crudo** y no con `.json()`. No es un detalle: la
 * firma se calcula sobre los bytes que mandó Stripe, y volver a serializar el
 * objeto cambia espacios y orden de claves. Es el fallo clásico de esta
 * integración.
 *
 * Diez avisos, con los nombres y campos de la documentación de Stripe para la
 * versión fijada (`VERSION_DE_STRIPE`; `billing/subscriptions/webhooks`,
 * `api/checkout/sessions/object`, `api/invoices/object`), en tres grupos
 * (adr/0174):
 *
 * **El pago de entrada.**
 *
 * - `checkout.session.completed`: se ha pagado. Trae `client_reference_id`,
 *   `customer`, `subscription` —identificadores, sin expandir—, `payment_status` y
 *   nuestros `metadata`. **No trae `line_items`**: Stripe no los incluye si no se
 *   piden, así que el plan sale de los metadatos que escribimos al crear la
 *   sesión, junto con el precio de ese mismo plan.
 * - `checkout.session.async_payment_succeeded`: lo mismo, cuando el pago tardó.
 * - `checkout.session.async_payment_failed`: el pago que tardaba no ha entrado.
 *   Como nunca se dio el plan —`payment_status` era `unpaid`—, casi siempre no
 *   encuentra a nadie; si la suscripción estuviera guardada, se le aplica lo que
 *   diga Stripe de ella hoy.
 *
 * **La suscripción y sus facturas.** De todos se usa solo **qué suscripción es**:
 * el estado y el precio se le preguntan a Stripe (`alCambiar`, adr/0114), porque
 * el aviso dice cómo estaba al mandarse y puede llegar días tarde.
 *
 * - `customer.subscription.updated`: cambio de precio, de estado o renovación.
 * - `customer.subscription.deleted`: se acabó.
 * - `invoice.paid`: se ha cobrado una factura. Es lo que pide la guía de Stripe:
 *   al llegar, preguntar por la suscripción y dar el plan si está `active`. Acaba
 *   el plazo de gracia.
 * - `invoice.payment_failed`: un cobro ha fallado. Si Stripe dice `past_due`,
 *   empieza la gracia y **se le escribe a quien paga** (`avisarDelImpago`).
 *
 * La suscripción de una factura está en `parent.subscription_details.subscription`
 * (`suscripcionDeLaFactura`), no en `metadata`.
 *
 * **El riesgo**: `charge.refunded`, `charge.dispute.created` y
 * `radar.early_fraud_warning.created`. Se sube del cargo a su factura y de ahí a la
 * suscripción y a la cuenta (`suscripcionesDeUnPago`) y se escribe en el registro.
 * El reembolso y la disputa **no tocan el plan**; el aviso de fraude **cancela la
 * suscripción y baja el plan** en el acto (adr/0182).
 *
 * **El pago confirmado da de alta el pedido** y manda la confirmación del contrato
 * por correo (`conAlta`, adr/0181).
 *
 * Es idempotente: lo que hace con el plan es ponerlo, y ponerlo dos veces deja lo
 * mismo; lo único que no lo sería, el correo, se apunta por el `id` del aviso
 * (`avisos_de_cobro`). Stripe reintenta los webhooks que no contesta 2xx, así que
 * esto pasa de verdad.
 *
 * **El orden, que Stripe no garantiza, no se le deja al aviso.** Los de la
 * suscripción se aplican a quien la tenga guardada, y una que ya se soltó no
 * encuentra a nadie. El del pago, en cambio, trae el nombre de la cuenta, y por sí
 * solo no sabe si llega tarde: un `checkout.session.completed` reintentado después
 * de la baja volvía a dar el plan de una suscripción muerta. Por eso, antes de
 * vincular, **se le pregunta a Stripe cómo está ahora** (`suscripcionEnStripe`), y
 * una terminada no da nada.
 *
 * **Y una cuenta tiene una suscripción, no dos.** Con dos Checkout pagados a la
 * vez, el segundo aviso pisaba al primero: aquella seguía cobrando y sus avisos ya
 * no encontraban a nadie. Ahora el segundo no pisa (`vincularSuscripcion`): si la
 * guardada sigue viva, **la nueva se cancela en Stripe** y se deja escrito en el
 * registro; si está muerta, la nueva ocupa su sitio.
 */

import { NextResponse } from 'next/server';

import { DIAS_DE_GRACIA, planOf, type PlanId } from '@core/billing';
import { accesoDe } from '@server/billing';
import { avisarDelImpago } from '@server/billing/aviso-de-impago';
import { confirmarElContrato } from '@server/billing/confirmacion';
import {
  cancelarEnStripe,
  pagoDeUnCargo,
  saldarReembolsoDe,
  suscripcionDeLaFactura,
  suscripcionEnStripe,
  suscripcionesDeUnPago,
  VERSION_DE_STRIPE,
} from '@server/billing/stripe';
import { verifyStripeSignature } from '@server/billing/stripe-signature';
import { darDeAlta } from '@server/contratos';
import { avisarASentry } from '@server/errores';
import { textoAcotado } from '@server/request-body';
import {
  cuentasDeStripe,
  marcarImpago,
  planDeSuscripcion,
  vincularSuscripcion,
  type SetPlanResult,
} from '@server/users';

export const runtime = 'nodejs';

/** Los avisos que nos importan. Todo lo demás se acepta y se ignora. */
const PAGADO = 'checkout.session.completed';
const PAGADO_MAS_TARDE = 'checkout.session.async_payment_succeeded';
const PAGO_TARDIO_FALLIDO = 'checkout.session.async_payment_failed';
const CAMBIADA = 'customer.subscription.updated';
const BORRADA = 'customer.subscription.deleted';
const FACTURA_COBRADA = 'invoice.paid';
const FACTURA_FALLIDA = 'invoice.payment_failed';
const REEMBOLSADO = 'charge.refunded';
const DISPUTADO = 'charge.dispute.created';
const AVISO_DE_FRAUDE = 'radar.early_fraud_warning.created';

function get(value: unknown, ...path: readonly string[]): unknown {
  let actual = value;
  for (const key of path) {
    if (typeof actual !== 'object' || actual === null) {
      return undefined;
    }
    actual = (actual as Record<string, unknown>)[key];
  }
  return actual;
}

/** Una cadena con algo dentro, o nulo. */
function texto(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/**
 * A quién le toca el pago.
 *
 * Sale de `client_reference_id` o de los metadatos de la sesión, que es lo que se
 * mandó al crearla. **No se busca por correo**: un correo se cambia, y dos
 * cuentas pueden acabar con el mismo si algún día se permite cambiarlo.
 */
function userIdOf(session: unknown): string | null {
  return texto(get(session, 'client_reference_id')) ?? texto(get(session, 'metadata', 'userId'));
}

/**
 * El plan de una sesión pagada, de los metadatos que escribimos al crearla.
 *
 * Es de fiar porque solo este servidor crea sesiones —hace falta la clave— y las
 * crea con el precio de ese mismo plan. El precio no viene en el aviso.
 */
function planDeLaSesion(session: unknown): PlanId | null {
  const guardado = get(session, 'metadata', 'plan');
  // Por `planOf`, que entiende los nombres viejos: una sesión abierta antes de
  // fundir Pro en Medio (adr/0104) dice `pro` y tiene que dar Medio, no nada. Lo
  // que no es un plan de pago no da nada: `planOf` lo deja en gratis.
  const plan = planOf(guardado);
  return plan.monthlyCents > 0 ? plan.id : null;
}

/**
 * Si el dinero de esta sesión ha entrado.
 *
 * `paid`, o `no_payment_required` —un periodo de prueba o un cobro diferido—. Con
 * `unpaid` la sesión está completa pero el dinero no: un adeudo bancario tarda
 * días, y para eso llega `async_payment_succeeded` cuando entra.
 */
function cobrada(session: unknown): boolean {
  const estado = get(session, 'payment_status');
  return estado === 'paid' || estado === 'no_payment_required';
}

/**
 * Qué contestarle a Stripe según lo que pasara al escribir.
 *
 * **Stripe reintenta lo que no contesta 2xx**, así que el estado no es
 * decoración: es lo que decide si ese evento vuelve mañana. Solo se pide
 * reintento cuando reintentar puede arreglarlo.
 *
 * Una cuenta que ya no está es el caso que enseñó esto: devolvía 500 y el evento
 * se quedaba en la cola de reintentos durante días sin que nunca fuera a salir
 * bien. Se vio al ejecutar el webhook por primera vez.
 */
/**
 * Que Stripe lo vuelva a mandar: **el único 500 de la ruta**, y solo para lo que
 * reintentar puede arreglar —no se ha podido escribir, o no se ha podido
 * preguntar a Stripe—.
 *
 * Una función y no una respuesta guardada: el cuerpo de una respuesta se lee una
 * vez, y la misma servida a dos avisos llegaría vacía al segundo.
 */
function reintentar(error: string): NextResponse {
  return NextResponse.json({ error }, { status: 500 });
}

function respuestaDe(resultado: SetPlanResult, plan: PlanId): NextResponse {
  switch (resultado) {
    case 'ok':
      return NextResponse.json({ ok: true, plan });
    case 'no-existe':
      return NextResponse.json({ ignorado: 'esa cuenta ya no está' });
    default:
      // Aquí sí: no se ha podido escribir, y el reintento es lo que queremos.
      return reintentar('no guardado');
  }
}

/**
 * **Cuándo se contrató**: cuando pasó lo que cuenta el aviso —su `created`—, y no
 * cuando llega. Stripe reintenta durante días el aviso que no se contesta bien, y
 * con la hora de llegada un primer intento fallido alargaba el plazo de desistir
 * tantos días como tardara el bueno.
 *
 * Del evento y no de la sesión de Checkout: la sesión se crea al salir a pagar, y
 * puede llevar horas abierta antes del pago; contar desde ahí acortaría el plazo
 * de quien contrata. Sin `created` en el evento —no debería faltar nunca—, el de
 * la sesión, y sin ninguno, ahora.
 */
function cuandoSeContrato(event: unknown, session: unknown): Date {
  const segundos = get(event, 'created') ?? get(session, 'created');
  return typeof segundos === 'number' && segundos > 0 ? new Date(segundos * 1000) : new Date();
}

/** Lo que hace un pago confirmado: plan, cliente y suscripción, juntos. */
async function alPagar(session: unknown, contratadoEn: Date): Promise<NextResponse> {
  if (!cobrada(session)) {
    // 200 a propósito: el aviso es de verdad, solo que el dinero aún no ha
    // entrado. Llegará otro cuando entre.
    return NextResponse.json({ ignorado: 'sin cobrar todavía' });
  }
  const userId = userIdOf(session);
  const plan = planDeLaSesion(session);
  const customerId = texto(get(session, 'customer'));
  const subscriptionId = texto(get(session, 'subscription'));
  if (userId === null || plan === null || customerId === null || subscriptionId === null) {
    // 200 a propósito: el evento venía firmado y es de verdad, así que
    // reintentarlo no lo va a arreglar. Un 500 haría que Stripe lo repitiera
    // durante días.
    return NextResponse.json({ ignorado: 'sin cuenta, sin plan o sin suscripción' });
  }

  // Cómo está ahora, y no cómo estaba al mandar el aviso.
  const ahora = await suscripcionEnStripe(subscriptionId);
  if (ahora.kind === 'no-se-sabe') {
    return reintentar('no se ha podido consultar');
  }
  if (ahora.kind === 'terminada') {
    // 200: es un aviso viejo de una suscripción que ya no cobra. Reintentarlo
    // no lo va a arreglar, y vincularla daría un plan que nadie paga.
    return NextResponse.json({ ignorado: 'esa suscripción ya ha terminado' });
  }
  // El plan, del precio que cobra hoy: si se cambió en el portal después del
  // pago, el aviso repetido devolvería el de entonces. Y una que ha dejado de
  // cobrar sin terminar —`unpaid`, `paused`— se vincula, para que su vuelta a
  // `active` encuentre a su dueño, pero sin plan de pago.
  const hoy = accesoDe(ahora.status) === 'quitar' ? 'gratis' : (ahora.plan ?? plan);
  const pago = { plan: hoy, customerId, subscriptionId };

  const vinculo = await vincularSuscripcion(userId, pago);
  if (vinculo.kind === 'otra') {
    return conOtraGuardada(userId, pago, vinculo.guardada, {
      sesion: texto(get(session, 'id')),
      contratadoEn,
    });
  }
  if (vinculo.kind !== 'ok') {
    return respuestaDe(vinculo.kind, hoy);
  }
  return conAlta({ sesion: texto(get(session, 'id')), contratadoEn }, subscriptionId, hoy);
}

/** La sesión de Checkout del pago y cuándo se contrató (`cuandoSeContrato`). */
interface Alta {
  readonly sesion: string | null;
  readonly contratadoEn: Date;
}

/**
 * **El alta del pedido y la confirmación del contrato**, con el plan ya escrito
 * (adr/0181): el pedido de esa sesión se marca como contratado —de ahí cuentan los
 * catorce días para desistir— y se le manda a quien paga el correo con las
 * condiciones (TRLGDCU art. 98.7).
 *
 * Si la base no contesta, 500 y Stripe lo repite: sin alta no hay plazo de
 * desistimiento que enseñar ni confirmación que mandar, y repetir el aviso es
 * idempotente. Una sesión sin pedido —de antes de que se apuntaran, o creada en el
 * panel— se queda con el plan y sin confirmación, y se dice en el registro. **Lo
 * que pase con el correo no cambia la respuesta**, como el del impago.
 */
async function conAlta(
  { sesion, contratadoEn }: Alta,
  subscriptionId: string,
  plan: PlanId,
): Promise<NextResponse> {
  const alta =
    sesion === null
      ? 'sin-pedido'
      : await darDeAlta({ sesion, suscripcion: subscriptionId, ahora: contratadoEn });
  if (alta === 'error') {
    return reintentar('no se ha podido dar de alta');
  }
  if (alta === 'sin-pedido') {
    console.warn(
      `[cobro] la sesión ${sesion ?? 'sin id'} de ${subscriptionId} no tiene pedido apuntado: no hay confirmación del contrato que mandar.`,
    );
    return NextResponse.json({ ok: true, plan, confirmacion: 'sin-pedido' });
  }
  return NextResponse.json({ ok: true, plan, confirmacion: await confirmarElContrato(alta) });
}

/**
 * La cuenta ya tenía otra suscripción guardada: o esa está muerta y la nueva
 * ocupa su sitio, o esa sigue cobrando y la nueva se cancela.
 *
 * Cancelar la nueva y no la vieja porque la vieja es la que la cuenta conoce: la
 * que cancela el botón de «Cuenta» y la que encuentran los avisos. Quedarse con
 * la nueva dejaría la vieja cobrando sin que nada de aquí la viera.
 */
async function conOtraGuardada(
  userId: string,
  pago: { plan: PlanId; customerId: string; subscriptionId: string },
  guardada: string,
  alta: Alta,
): Promise<NextResponse> {
  const vieja = await suscripcionEnStripe(guardada);
  if (vieja.kind === 'no-se-sabe') {
    return reintentar('no se ha podido consultar');
  }
  if (vieja.kind === 'terminada') {
    // Su baja aún no ha llegado, o se perdió. La nueva ocupa su sitio, solo si
    // sigue siendo esa la guardada: si ha cambiado entre medias, sale «otra» y se
    // reintenta.
    const vinculo = await vincularSuscripcion(userId, pago, { reemplaza: guardada });
    if (vinculo.kind === 'otra') {
      return reintentar('ha cambiado entre medias');
    }
    return vinculo.kind === 'ok'
      ? conAlta(alta, pago.subscriptionId, pago.plan)
      : respuestaDe(vinculo.kind, pago.plan);
  }

  if (!(await cancelarEnStripe(pago.subscriptionId))) {
    // Sin cancelar, la nueva sigue cobrando: que Stripe lo repita y se vuelva a
    // intentar.
    return reintentar('no se ha podido cancelar la que sobra');
  }
  // Al registro, con identificadores y nada más: es lo que hace falta para
  // devolver el primer cobro de la cancelada desde el panel de Stripe, que
  // cancelar no lo devuelve.
  console.warn(
    `[cobro] la cuenta ${userId} ya pagaba ${guardada}: se ha cancelado ${pago.subscriptionId}, que llegó después. Su primer cobro no se ha devuelto.`,
  );
  return NextResponse.json({ ignorado: 'ya tenía otra suscripción: la nueva se ha cancelado' });
}

/**
 * Lo que diga Stripe de una suscripción **hoy**, aplicado a quien la tenga.
 *
 * **No se fía del estado que trae el aviso** (adr/0114), igual que `alPagar`.
 * Stripe no garantiza el orden y reintenta durante días lo que no se contesta
 * 2xx: un `customer.subscription.updated` con `active` cuya primera entrega falló
 * llegaba después del `unpaid` y le devolvía el plan a quien había dejado de
 * pagar. El aviso solo dice **cuál**; cómo está, se le pregunta a Stripe.
 *
 * - **Terminada** —`canceled`, `incomplete_expired` o que ya no existe—: gratis,
 *   y se suelta. Da igual qué aviso fuera.
 * - **`unpaid` o `paused`**: gratis, sin soltar, para que su vuelta a `active`
 *   encuentre a su dueño.
 * - **`past_due`**: empieza el plazo de gracia (`marcarImpago`), y pasado
 *   `DIAS_DE_GRACIA` la cuenta se lee como gratis. Antes conservaba el plan sin
 *   plazo, y dependía de cómo estuviera configurado Stripe. Con `avisarCon` —el
 *   `id` del aviso que lo provoca— **se le escribe a quien paga**, una vez por
 *   aviso y una por día. Lo que pase con el correo no cambia la respuesta.
 * - **`active` o `trialing`**: el plan de su precio de hoy, y se acaba la gracia.
 * - **No se sabe**: 500, y Stripe lo reintenta.
 *
 * Recibe el identificador de la suscripción y no el aviso, porque llega de cinco
 * avisos distintos y cada uno la lleva en otro sitio.
 */
async function alCambiar(id: string | null, avisarCon: string | null): Promise<NextResponse> {
  if (id === null) {
    return NextResponse.json({ ignorado: 'sin suscripción' });
  }

  const ahora = await suscripcionEnStripe(id);
  if (ahora.kind === 'no-se-sabe') {
    return reintentar('no se ha podido consultar');
  }
  if (ahora.kind === 'terminada') {
    return respuestaDe(await planDeSuscripcion(id, 'gratis', { soltar: true }), 'gratis');
  }

  const acceso = accesoDe(ahora.status);
  if (acceso === 'quitar') {
    return respuestaDe(await planDeSuscripcion(id, 'gratis', { soltar: false }), 'gratis');
  }
  if (acceso === 'esperar') {
    if (ahora.status !== 'past_due') {
      // `incomplete`: el primer cobro aún no ha entrado, y llegará otro aviso.
      return NextResponse.json({ ignorado: `estado ${ahora.status}` });
    }
    const marcada = await marcarImpago(id, new Date());
    if (marcada !== 'ok') {
      return respuestaDe(marcada, 'gratis');
    }
    if (avisarCon === null) {
      return NextResponse.json({ ok: true, gracia: DIAS_DE_GRACIA });
    }
    const aviso = await avisarDelImpago({ evento: avisarCon, subscriptionId: id });
    return NextResponse.json({ ok: true, gracia: DIAS_DE_GRACIA, aviso });
  }

  if (ahora.plan === null) {
    return NextResponse.json({ ignorado: 'precio que no es de ningún plan' });
  }
  return respuestaDe(await planDeSuscripcion(id, ahora.plan, { soltar: false }), ahora.plan);
}

/**
 * **El aviso de baja**: lo de `alCambiar`, y después **el reintento de la
 * devolución pendiente** de esa suscripción, si alguien la espera
 * (`saldarReembolsoDe`). Si no sale, 500: Stripe repite el aviso durante tres
 * días, y cada repetición es otro intento. `alCambiar` es idempotente, así que
 * repetirlo no cambia nada.
 */
async function alBorrar(id: string | null): Promise<NextResponse> {
  const cambio = await alCambiar(id, null);
  if (id === null || cambio.status >= 500) {
    return cambio;
  }
  const saldado = await saldarReembolsoDe(id);
  return saldado === 'reintentar' ? reintentar('devolución pendiente') : cambio;
}

/**
 * Si un `customer.subscription.updated` es **el paso** a `past_due`, y no otro
 * cambio de una que ya lo estaba.
 *
 * Stripe pone en `data.previous_attributes` los campos que han cambiado con su
 * valor de antes: si trae `status`, el estado ha cambiado. Sin esto, cada cambio
 * de una suscripción que sigue impagada era un correo. Que **ahora** esté en
 * `past_due` no se lee de aquí: lo dice Stripe en `alCambiar`.
 */
function pasaAImpagada(event: unknown): boolean {
  const antes = get(event, 'data', 'previous_attributes', 'status');
  return typeof antes === 'string' && antes !== 'past_due';
}

/**
 * Un reembolso o una disputa: **se registra y no se toca el plan.** Un aviso de
 * fraude, en cambio, **corta** (`alFraude`).
 *
 * Es lo decidido, provisionalmente, en adr/0182: con Managed Payments las disputas
 * las lleva Stripe y un reembolso puede ser parcial y de buena fe, así que bajar el
 * plan castigaría a quien no ha hecho nada. El aviso se reconoce con 200 y queda en
 * el registro con lo que hace falta para actuar a mano desde el panel de Stripe:
 * qué aviso, qué cargo, qué suscripción y qué cuenta. Identificadores y nada más.
 *
 * La cuenta se busca por el grafo de Stripe, como pide su guía para estos tres
 * avisos: el `PaymentIntent` del objeto —o, si no lo trae, el de su cargo—, sus
 * pagos de factura, la factura y su suscripción. Si Stripe no contesta, 500: un
 * registro sin cuenta no serviría para actuar.
 */
async function alRiesgo(
  type: string,
  eventId: string | null,
  object: unknown,
): Promise<NextResponse> {
  // En el reembolso el objeto es el propio cargo; en los otros dos, lo nombra.
  const cargo = texto(get(object, type === REEMBOLSADO ? 'id' : 'charge'));
  let pago = texto(get(object, 'payment_intent'));
  if (pago === null && type !== REEMBOLSADO && cargo !== null) {
    const leido = await pagoDeUnCargo(cargo);
    if (leido.kind === 'no-se-sabe') {
      return reintentar('no se ha podido consultar');
    }
    pago = leido.paymentIntent;
  }

  let suscripciones: readonly string[] = [];
  let cuentas: readonly string[] = [];
  if (pago !== null) {
    const grafo = await suscripcionesDeUnPago(pago);
    if (grafo.kind === 'no-se-sabe') {
      return reintentar('no se ha podido consultar');
    }
    const encontradas = await cuentasDeStripe(grafo.suscripciones, grafo.clientes);
    if (encontradas === 'error') {
      return reintentar('no se ha podido leer');
    }
    suscripciones = grafo.suscripciones;
    cuentas = encontradas;
  }

  const lista = (ids: readonly string[]) => (ids.length === 0 ? 'ninguna' : ids.join(', '));
  const linea = `[cobro] ${type} ${eventId ?? 'sin id'}: cargo ${cargo ?? 'sin cargo'}, suscripción ${lista(suscripciones)}, cuenta ${lista(cuentas)}.`;
  if (type === AVISO_DE_FRAUDE) {
    return alFraude(suscripciones, linea);
  }
  console.warn(`${linea} El plan no se ha tocado (adr/0174).`);
  return NextResponse.json({ registrado: type, cuentas: cuentas.length });
}

/**
 * **Un aviso de fraude temprano corta** (adr/0182, provisional): cada suscripción
 * que pagó ese cargo se cancela en Stripe en el acto y su cuenta baja a gratis.
 * Suele ser una tarjeta robada, y cada día que sigue con el plan es gasto de IA
 * que no vuelve. **No se devuelve nada desde aquí**: con Managed Payments las
 * disputas y los reembolsos de fraude los lleva Stripe, y devolver por nuestra
 * cuenta podría devolver dos veces.
 *
 * Si Stripe no cancela o la base no escribe, 500 y Stripe lo repite: cancelar dos
 * veces es lo mismo que una (un 404 cuenta como cancelada).
 */
async function alFraude(suscripciones: readonly string[], linea: string): Promise<NextResponse> {
  for (const id of suscripciones) {
    if (!(await cancelarEnStripe(id))) {
      return reintentar('no se ha podido cancelar');
    }
    const bajada = await planDeSuscripcion(id, 'gratis', { soltar: true });
    if (bajada === 'error') {
      return reintentar('no guardado');
    }
  }
  console.warn(`${linea} Canceladas y bajadas a gratis (adr/0182).`);
  return NextResponse.json({ registrado: AVISO_DE_FRAUDE, canceladas: suscripciones.length });
}

/**
 * Si el aviso viene con otra versión de la API que la que se lee, se dice.
 *
 * No se rechaza: casi todo lo que se lee es igual en todas. Pero una factura de
 * antes de `2025-03-31.basil` no trae `parent`, y sus avisos se ignorarían sin
 * que nadie lo supiera. La versión la pone el endpoint al crearse.
 */
function avisarDeLaVersion(event: unknown): void {
  const version = get(event, 'api_version');
  if (typeof version === 'string' && version !== VERSION_DE_STRIPE) {
    console.warn(
      `[cobro] un aviso llega con la versión ${version.slice(0, 40)} de la API y se lee con ${VERSION_DE_STRIPE}: el endpoint del webhook tiene que usar la misma (docs/DESPLIEGUE.md).`,
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const header = request.headers.get('stripe-signature');
  if (header === null || header === '') {
    // Sin cabecera no hay firma que comprobar: no se lee ni un byte del cuerpo.
    return NextResponse.json({ error: 'firma' }, { status: 400 });
  }

  const body = await textoAcotado(request);
  if (body === null) {
    // Ningún aviso de Stripe se acerca al tope, que es de 128 KB.
    return NextResponse.json({ error: 'cuerpo' }, { status: 400 });
  }

  const verdict = verifyStripeSignature({
    body,
    header,
    secret: process.env['STRIPE_WEBHOOK_SECRET'] ?? '',
    now: Math.floor(Date.now() / 1000),
  });

  if (verdict !== 'ok') {
    // Un 400 y nada más. Decir cuál de los tres motivos ha fallado le diría a
    // quien está probando si el secreto existe, si la firma tiene la forma buena
    // o si es la marca de tiempo lo que sobra.
    return NextResponse.json({ error: 'firma' }, { status: 400 });
  }

  let event: unknown;
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: 'cuerpo' }, { status: 400 });
  }

  avisarDeLaVersion(event);
  const type = get(event, 'type');
  // El `id` del aviso, que Stripe repite igual en cada reintento: es lo que hace
  // que un aviso que llega dos veces escriba un correo y no dos.
  const eventId = texto(get(event, 'id'));

  const respuesta = await atender(event, type, eventId);
  if (respuesta.status >= 500) {
    // Stripe lo repetirá durante tres días, y si nunca sale, el plan de alguien
    // se queda mal sin que nadie lo vea en el registro. A Sentry, con el tipo y
    // el `id` del aviso, que es como se busca en el panel de Stripe (adr/0184).
    // Solo los tipos que se atienden llegan a un 500: el resto contesta 200.
    const tipo = String(type);
    avisarASentry({
      clave: 'cobro-webhook',
      mensaje: 'cobro: el webhook no ha podido atender un aviso y Stripe lo repetirá',
      ids: { tipo, aviso: eventId, estado: respuesta.status },
      huella: ['cobro-webhook', tipo],
    });
  }
  return respuesta;
}

/** Cada aviso por su camino. Lo que no interesa se acepta y se ignora. */
async function atender(
  event: unknown,
  type: unknown,
  eventId: string | null,
): Promise<NextResponse> {
  const object = get(event, 'data', 'object');

  switch (type) {
    case PAGADO:
    case PAGADO_MAS_TARDE:
      return alPagar(object, cuandoSeContrato(event, object));
    // Todos por el mismo camino: lo que manda es lo que diga Stripe hoy de la
    // suscripción, no qué aviso ha llegado. Cambia dónde la trae cada uno.
    case PAGO_TARDIO_FALLIDO:
      return alCambiar(texto(get(object, 'subscription')), null);
    case CAMBIADA:
      return alCambiar(texto(get(object, 'id')), pasaAImpagada(event) ? eventId : null);
    case BORRADA:
      return alBorrar(texto(get(object, 'id')));
    case FACTURA_COBRADA:
      return alCambiar(suscripcionDeLaFactura(object), null);
    case FACTURA_FALLIDA:
      return alCambiar(suscripcionDeLaFactura(object), eventId);
    case REEMBOLSADO:
    case DISPUTADO:
    case AVISO_DE_FRAUDE:
      return alRiesgo(type, eventId, object);
    default:
      // Todo lo demás se acepta y se ignora. Stripe manda decenas de tipos de
      // evento, y contestar error a los que no nos importan los pone en cola de
      // reintentos para siempre.
      return NextResponse.json({ ignorado: type });
  }
}
