/**
 * Por dónde se cobra. La interfaz, no el cobrador.
 *
 * Es el mismo patrón que `AudioInput`, `MicInput` y `SessionStorage`: la
 * aplicación habla con una interfaz y la implementación se elige al arrancar. Ahí
 * se ganó poder probar el afinador sin micrófono; aquí se gana poder tener los
 * tres planes funcionando y probados **antes** de que exista una cuenta de
 * Stripe, y enchufar Stripe después sin tocar ni las rutas ni las pantallas.
 *
 * Detrás hay tres: `FakeBilling` en desarrollo, que cambia el plan al pulsar y no
 * cobra nada; `CobroCerrado` en producción sin pasarela, que no deja subir de plan
 * —publicar sin Stripe no puede regalar planes—; y `StripeBilling`, que devuelve
 * una dirección de Checkout y espera a que su webhook confirme. La diferencia
 * entre las dos está en `start`: una termina el cambio en el momento y la otra
 * manda a otro sitio y termina más tarde. Todo lo demás es igual, y por eso el
 * resultado tiene esas dos formas y no una.
 */

import type { Periodo, PlanId } from '@core/billing';

export type StartResult =
  /** Cambiado ya. No hay nada más que hacer. */
  | { readonly kind: 'listo'; readonly plan: PlanId }
  /** Hay que ir a pagar a otro sitio; el plan cambiará cuando lo confirmen. */
  | { readonly kind: 'ir-a-pagar'; readonly url: string }
  | { readonly kind: 'error'; readonly reason: string };

/**
 * Cómo está la suscripción de una cuenta, para la pantalla de «Cuenta».
 *
 * - `sin-suscripcion`: no paga nada, o paga sin pasarela que lo sepa.
 * - `viva`: cobra; `seCancelaEl` es cuándo acaba si se ha pedido cancelar, y
 *   `renuevaEl`, cuándo vuelve a cobrar si no. `desistirHasta` es el último
 *   instante para desistir, o nulo si ya no se puede (adr/0179).
 * - `no-se-sabe`: la pasarela o la base no contestan.
 */
export type EstadoDeLaSuscripcion =
  | { readonly kind: 'sin-suscripcion' }
  | {
      readonly kind: 'viva';
      readonly seCancelaEl: Date | null;
      readonly renuevaEl: Date | null;
      readonly desistirHasta: Date | null;
    }
  | { readonly kind: 'no-se-sabe' };

/** Lo que pasa al desistir. */
export type Desistimiento =
  /** Hecho: el plan ha terminado y se ha devuelto `devuelto` (unidad menor de la moneda). */
  | { readonly kind: 'hecho'; readonly devuelto: number }
  /** No hay contrato del que desistir: fuera de plazo, o ya desistido. */
  | { readonly kind: 'fuera-de-plazo' }
  /**
   * El plan ha terminado y la suscripción está cortada, pero la devolución no ha
   * salido: queda apuntada y se reintenta (`reembolsos.ts`).
   */
  | { readonly kind: 'devolucion-pendiente' }
  | { readonly kind: 'error' };

export interface Billing {
  /** Cómo se llama, para poder decir en la pantalla qué pasarela hay puesta. */
  readonly name: string;
  /**
   * Si esta pasarela cobra dinero de verdad.
   *
   * Lo pregunta la pantalla para avisar de que no se está cobrando nada. Una
   * pantalla de pago que no cobra y no lo dice es una pantalla que engaña.
   */
  readonly charges: boolean;
  /**
   * Empieza el cambio al plan pedido, pagado al mes o al año.
   *
   * El periodo solo decide **qué precio** se cobra: el plan, lo que abre y el
   * cupo son los mismos (adr/0106). Por eso no se guarda en la cuenta, y por eso
   * pasar de mensual a anual con la suscripción viva va por el portal de la
   * pasarela, como cambiar de plan (adr/0077).
   */
  start(input: {
    userId: string;
    email: string;
    plan: PlanId;
    periodo: Periodo;
    /**
     * Apunta el pedido con lo que se aceptó (`contratos.ts`) y da su id, o nulo si
     * no se ha podido. **Se llama solo si se va a contratar**: la pasarela lo ata
     * a su sesión de pago y el cobro sin pasarela lo da de alta al momento, pero
     * un cambio de plan que va al portal o un cobro cerrado no apuntan nada.
     */
    pedido: () => Promise<string | null>;
  }): Promise<StartResult>;
  /**
   * **Corta ya y devuelve lo no usado**, y deja la cuenta en gratis. Es lo que
   * pasa al borrar la cuenta (adr/0178): una cuenta borrada no puede seguir con
   * un plan hasta fin de mes, y lo pagado por adelantado no se pierde.
   *
   * Con `devolucionPendiente`, la suscripción ya está cortada y lo que falla es la
   * devolución, que queda apuntada para reintentarla: la cuenta no se borra
   * todavía. Tras unos pocos intentos fallidos se borra igualmente y lo debido
   * pasa a devolverse a mano: eso es `devolucionAMano` (adr/0183), con
   * `centimosAMano` si se sabe cuánto en euros. Es un número y nada más: ni de
   * qué pago ni de quién.
   */
  cancel(input: { userId: string }): Promise<{
    readonly ok: boolean;
    readonly devolucionPendiente?: true;
    readonly devolucionAMano?: true;
    readonly centimosAMano?: number;
  }>;
  /**
   * **Cancelar desde «Cuenta»**: la suscripción sigue hasta el final del periodo
   * pagado y no se renueva (adr/0178). Con `seguir`, se deshace mientras no acabe.
   */
  programarBaja(input: { userId: string; seguir: boolean }): Promise<{ ok: boolean }>;
  /** Cómo está la suscripción, para pintar los botones de «Cuenta». */
  estado(input: { userId: string }): Promise<EstadoDeLaSuscripcion>;
  /**
   * **Desistir en los catorce días** (adr/0179): termina ya y devuelve el precio
   * menos la parte de los días tenidos.
   */
  desistir(input: { userId: string }): Promise<Desistimiento>;
  /**
   * A dónde se va a cambiar la tarjeta o ver las facturas, si esa pasarela lo
   * ofrece.
   *
   * Devuelve nulo cuando no hay adónde ir, y eso son dos casos que desde fuera
   * son el mismo: el cobrador que no cobra no tiene facturas que enseñar, y una
   * cuenta que nunca ha pagado tampoco. La pantalla no enseña el enlace en
   * ninguno de los dos, que es lo correcto en los dos.
   *
   * **Esto no se reimplementa aquí, ni se debe.** Cambiar una tarjeta es
   * recibir un número de tarjeta, y el motivo de tener pasarela es que esos
   * números no pasen nunca por este servidor.
   */
  portal(input: { userId: string; email: string }): Promise<string | null>;
}
