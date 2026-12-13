/**
 * Devolver lo que no se ha usado de una suscripción, en Stripe.
 *
 * Lo piden dos decisiones, las dos provisionales hasta que las revise un abogado:
 *
 * - **Borrar la cuenta corta la suscripción y devuelve lo no usado**
 *   ([adr/0178](../../../docs/adr/0178-cancelar-sigue-hasta-el-final-y-borrar-la-cuenta-devuelve-lo-no-usado.md)).
 * - **Desistir en los catorce días devuelve el precio menos los días tenidos**
 *   (TRLGDCU art. 108.4,
 *   [adr/0179](../../../docs/adr/0179-el-desistimiento-es-de-un-servicio-y-se-paga-lo-usado.md)).
 *
 * Las dos son la misma cuenta: de cada factura cobrada que paga días que aún no han
 * pasado, se devuelve la parte de los días que faltan (`loQueSeDevuelve`). Por
 * factura y no por suscripción, porque un cambio de plan a mitad de periodo deja dos
 * —la del periodo y la del prorrateo—, cada una con su tramo de días.
 *
 * **No se devuelve dos veces.** Antes de devolver se suma lo que ya se ha devuelto
 * de ese pago, por quien sea —esta aplicación, el panel o Link—, y solo se devuelve
 * lo que falta. Y cada reembolso va con su `Idempotency-Key`, que depende solo del
 * pago, de lo ya devuelto y de cuántos reembolsos tiene: dos peticiones que lleguen
 * a la vez a Stripe son un reembolso aunque calculen importes distintos. Que no lleguen a la vez lo
 * asegura antes el candado de la cuenta (`../reembolsos.ts`).
 *
 * El camino de objetos es el de la versión fijada (`VERSION_DE_STRIPE`): las
 * facturas de la suscripción, sus líneas con el `period` que pagan, sus pagos
 * (`invoice_payments`, con el `payment_intent`) y los reembolsos de cada uno.
 * **Nada de esto se ha ejecutado contra Stripe** (`docs/PARA-PUBLICAR.md`).
 */

import { diasUsados, loQueSeDevuelve } from '@core/billing';

import { bien, cadena, objeto, stripeFetch, stripeGet, type Contestado } from './stripe-api';

/**
 * Lo que no ha salido de un pago: cuál, cuánto —en la unidad menor de `moneda`— y
 * con qué código lo rechazó Stripe. Nulo lo que no se llegó a saber: sin `pago` es
 * una factura entera, o la suscripción entera si Stripe no dio ni las facturas.
 */
export interface SinDevolver {
  readonly pago: string | null;
  readonly importe: number | null;
  readonly moneda: string | null;
  readonly fallo: string | null;
}

export type Devolucion =
  /** Hecho: lo devuelto ahora, en la unidad menor de la moneda de cada cobro. */
  | { readonly kind: 'ok'; readonly devuelto: number }
  /**
   * Algo no ha salido, o Stripe no ha contestado lo que hacía falta, y `sinDevolver`
   * dice qué. Nada a medias que deshacer: se puede repetir, y lo ya devuelto no se
   * devuelve otra vez.
   */
  | {
      readonly kind: 'no-se-sabe';
      readonly sinDevolver: readonly [SinDevolver, ...SinDevolver[]];
    };

const NADA_SABIDO: SinDevolver = { pago: null, importe: null, moneda: null, fallo: null };

/** Por qué se devuelve: va en los metadatos del reembolso, y no en su clave. */
export type Motivo = 'desistimiento' | 'baja';

/** Los datos de una lista de Stripe, o nulo si no ha contestado una lista. */
function lista(respuesta: Contestado | null): Record<string, unknown>[] | null {
  const datos = bien(respuesta) ? respuesta.body['data'] : undefined;
  return Array.isArray(datos) ? datos.map(objeto).filter((d) => d !== null) : null;
}

/** Un número entero, o cero. */
function entero(valor: unknown): number {
  return typeof valor === 'number' && Number.isInteger(valor) ? valor : 0;
}

/**
 * El tramo de días que paga una factura: del principio más temprano al final más
 * tardío de sus líneas. Nulo si no trae líneas con periodo.
 */
function tramoDe(factura: Record<string, unknown>): { inicio: Date; fin: Date } | null {
  const lineas = lista({ status: 200, body: objeto(factura['lines']) ?? {} }) ?? [];
  const periodos = lineas
    .map((linea) => objeto(linea['period']))
    .filter((p) => p !== null)
    .map((p) => ({ inicio: entero(p['start']), fin: entero(p['end']) }))
    .filter((p) => p.fin > p.inicio);
  if (periodos.length === 0) {
    return null;
  }
  return {
    inicio: new Date(Math.min(...periodos.map((p) => p.inicio)) * 1000),
    fin: new Date(Math.max(...periodos.map((p) => p.fin)) * 1000),
  };
}

/**
 * Lo ya devuelto de un pago, contando lo pendiente —un reembolso en curso también
 * cuenta—, y cuántos reembolsos tiene en cualquier estado, para la clave.
 */
async function yaDevuelto(
  paymentIntent: string,
): Promise<{ readonly ya: number; readonly cuantos: number } | null> {
  const consulta = new URLSearchParams({ payment_intent: paymentIntent, limit: '100' });
  const reembolsos = lista(await stripeGet(`/refunds?${consulta.toString()}`));
  if (reembolsos === null) {
    return null;
  }
  const ya = reembolsos
    .filter((r) => r['status'] !== 'failed' && r['status'] !== 'canceled')
    .reduce((suma, r) => suma + entero(r['amount']), 0);
  return { ya, cuantos: reembolsos.length };
}

/**
 * Devuelve de un pago lo que falta hasta `objetivo`: lo devuelto, o lo que ha
 * faltado —nulo el importe si ni siquiera se ha podido saber lo ya devuelto—.
 */
async function devolverDeUnPago(
  paymentIntent: string,
  objetivo: number,
  motivo: Motivo,
): Promise<
  | { readonly kind: 'ok'; readonly devuelto: number }
  | { readonly kind: 'falta'; readonly importe: number | null; readonly fallo: string | null }
> {
  const antes = await yaDevuelto(paymentIntent);
  if (antes === null) {
    return { kind: 'falta', importe: null, fallo: null };
  }
  const falta = objetivo - antes.ya;
  if (falta <= 0) {
    return { kind: 'ok', devuelto: 0 };
  }
  const hecho = await stripeFetch(
    '/refunds',
    {
      payment_intent: paymentIntent,
      amount: `${falta}`,
      reason: 'requested_by_customer',
      'metadata[motivo]': motivo,
    },
    'POST',
    // **Ni el motivo ni el importe van en la clave**: desistir y borrar a la vez,
    // o dos borrados a ambos lados de la medianoche, calculan importes distintos
    // con lo mismo ya devuelto, y con ellos en la clave eran dos reembolsos. Con
    // el pago y lo ya devuelto, el segundo choca con el primero y Stripe no lo
    // hace. Lo de delante es el candado de la cuenta (`reembolsos.ts`).
    //
    // **Y cuántos reembolsos tiene el pago, en cualquier estado**: uno que pasa a
    // `failed` o `canceled` deja lo devuelto como estaba, y sin esto el siguiente
    // intento llevaba la misma clave que él y Stripe contestaba lo guardado sin
    // devolver nada. El motivo, que sí viaja, es el apuntado con la deuda y no
    // cambia entre reintentos (`reembolsos.ts`): la misma clave con otros
    // parámetros es un `idempotency_error`.
    `reembolso-${paymentIntent}-${antes.ya}-${antes.cuantos}`,
  );
  // El código del error antes de mirar si ha ido bien: `bien` deja el tipo en nulo.
  const fallo = cadena(objeto(hecho?.body['error'])?.['code']);
  return bien(hecho) ? { kind: 'ok', devuelto: falta } : { kind: 'falta', importe: falta, fallo };
}

/**
 * Devuelve lo no usado de una suscripción a `ahora`.
 *
 * Mira las diez últimas facturas cobradas —un mes o un año pagados son una o dos,
 * y un cambio de plan una más—; las que pagan días que ya han pasado del todo no
 * tienen nada que devolver.
 */
export async function devolverLoNoUsado(input: {
  readonly suscripcion: string;
  readonly ahora: Date;
  readonly motivo: Motivo;
}): Promise<Devolucion> {
  const consulta = new URLSearchParams({
    subscription: input.suscripcion,
    status: 'paid',
    limit: '10',
  });
  const facturas = lista(await stripeGet(`/invoices?${consulta.toString()}`));
  if (facturas === null) {
    return { kind: 'no-se-sabe', sinDevolver: [NADA_SABIDO] };
  }

  // **Lo que no sale de un pago no para los demás**: se devuelve todo lo que se
  // deja, y de lo otro se dice qué falta, que es lo que se apunta para
  // devolverlo a mano si la cuenta se borra igualmente (adr/0183).
  let devuelto = 0;
  const sinDevolver: SinDevolver[] = [];
  for (const factura of facturas) {
    const tramo = tramoDe(factura);
    const id = cadena(factura['id']);
    if (tramo === null || id === null || tramo.fin.getTime() <= input.ahora.getTime()) {
      continue;
    }
    const dias = diasUsados({ ...tramo, ahora: input.ahora });
    const pagosConsulta = new URLSearchParams({ invoice: id, status: 'paid', limit: '100' });
    const pagos = lista(await stripeGet(`/invoice_payments?${pagosConsulta.toString()}`));
    if (pagos === null) {
      sinDevolver.push({ ...NADA_SABIDO, moneda: cadena(factura['currency']) });
      continue;
    }
    for (const pago of pagos) {
      const intento = cadena(objeto(pago['payment'])?.['payment_intent']);
      if (intento === null) {
        continue;
      }
      const hecho = await devolverDeUnPago(
        intento,
        loQueSeDevuelve(entero(pago['amount_paid']), dias),
        input.motivo,
      );
      if (hecho.kind === 'ok') {
        devuelto += hecho.devuelto;
      } else {
        sinDevolver.push({
          pago: intento,
          importe: hecho.importe,
          moneda: cadena(pago['currency']) ?? cadena(factura['currency']),
          fallo: hecho.fallo,
        });
      }
    }
  }
  const [primero, ...resto] = sinDevolver;
  return primero === undefined
    ? { kind: 'ok', devuelto }
    : { kind: 'no-se-sabe', sinDevolver: [primero, ...resto] };
}
