/**
 * El correo a quien paga cuando su cobro falla.
 *
 * Es lo que pide la guía de suscripciones de Stripe al pasar a `past_due`:
 * **avisar, no cortar**. Hasta ahora se empezaba el plazo de gracia y no se le
 * decía nada a nadie, así que el primer aviso de que la tarjeta había caducado era
 * descubrir, siete días después, que el plan se había ido.
 *
 * Dice tres cosas: que el cobro no ha entrado, **cuántos días le quedan** con el
 * plan —con la misma cuenta que lo quita (`diasDeGraciaQueQuedan`)— y **dónde se
 * cambia la tarjeta**: en «Cuenta», con el botón que abre el portal de Stripe. No
 * se pone en el correo el enlace del portal, que es una sesión que caduca en
 * minutos (`BillingPortalLink`): llegaría muerto a quien lo abra por la tarde.
 *
 * **Un aviso por fallo y ninguno repetido el mismo día** (`avisos_de_cobro`): se
 * apunta antes de mandar, con el `id` del aviso de Stripe y el día. Si el correo
 * no sale se borra lo apuntado, para que el siguiente fallo vuelva a intentarlo.
 *
 * **Nunca cambia lo que se le contesta a Stripe.** El plan ya está escrito cuando
 * se llega aquí; un proveedor de correo caído no puede hacer que Stripe repita
 * durante días un aviso que ya se ha atendido.
 */

import { and, eq } from 'drizzle-orm';

import { diasDeGraciaQueQuedan, finDeLaGracia } from '@core/billing';

import { appUrl } from '../app-url';
import { db, type Database } from '../db/client';
import { avisosDeCobro } from '../db/schema';
import { mailer } from '../mail';
import type { Mail } from '../mail/port';
import { quienPagaLaSuscripcion } from '../users';

export type AvisoDelImpago =
  /** Ha salido. */
  | 'mandado'
  /** Ese aviso de Stripe ya se atendió, o hoy ya se le escribió. */
  | 'ya-avisado'
  /** Nadie tiene guardada esa suscripción. */
  | 'sin-cuenta'
  /** Entre medias se ha cobrado: ya no hay impago del que avisar. */
  | 'al-corriente'
  /** Esta copia no manda correo (`NoMailer` en producción). */
  | 'sin-correo'
  /** El proveedor no lo ha aceptado, o la base no ha contestado. */
  | 'no-ha-salido';

/** El día en UTC, como lo guarda la columna `date`. */
function diaDe(ahora: Date): string {
  return ahora.toISOString().slice(0, 10);
}

/**
 * El correo, en texto llano.
 *
 * La fecha en la hora de Madrid, que es la de quien publica: la gracia acaba a
 * una hora concreta y para un día de diferencia no compensa preguntar a nadie su
 * zona.
 */
export function cartaDelImpago(input: {
  readonly to: string;
  readonly impagadaDesde: Date;
  readonly ahora: Date;
}): Mail {
  const quedan = diasDeGraciaQueQuedan(input.impagadaDesde, input.ahora);
  const hasta = new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Madrid',
  }).format(finDeLaGracia(input.impagadaDesde));
  const plazo =
    quedan === 0
      ? 'El plazo para conservar el plan ya ha pasado: tu cuenta funciona como la gratis hasta que se cobre, y el plan vuelve solo en cuanto entre el pago.'
      : `Conservas tu plan ${quedan === 1 ? 'un día más' : `${quedan} días más`}, hasta el ${hasta}. Si para entonces no se ha cobrado, tu cuenta pasa a funcionar como la gratis, y el plan vuelve solo en cuanto entre el pago.`;
  return {
    to: input.to,
    subject: 'No se ha podido cobrar tu plan de Caos ordenado',
    text: [
      'El último cobro de tu plan no ha entrado. Suele ser una tarjeta caducada o sin saldo, y el banco lo volverá a intentar en los próximos días.',
      '',
      plazo,
      'No se borra nada de lo que tienes guardado.',
      '',
      'Para cambiar la tarjeta, entra en tu cuenta y pulsa «Tarjeta y facturas»:',
      `${appUrl()}/cuenta`,
      'Te lleva al portal de Stripe, que es quien cobra. Aquí no se escribe ningún número de tarjeta.',
      '',
      'Si ya lo has arreglado, no tienes que hacer nada más.',
    ].join('\n'),
  };
}

/**
 * Apunta el aviso: dice si es el primero de ese evento y de ese día.
 *
 * `on conflict do nothing` sin columna: vale para las dos restricciones, la del
 * evento y la de cuenta y día. Nulo es que la base no ha contestado.
 */
async function apuntar(
  database: Database,
  evento: string,
  userId: string,
  dia: string,
): Promise<boolean | null> {
  try {
    const filas = await database
      .insert(avisosDeCobro)
      .values({ evento, userId, dia })
      .onConflictDoNothing()
      .returning({ evento: avisosDeCobro.evento });
    return filas.length > 0;
  } catch {
    return null;
  }
}

/** Borra lo apuntado si el correo no ha salido. Si no se puede, ese aviso se pierde. */
async function desapuntar(database: Database, evento: string, userId: string): Promise<void> {
  try {
    await database
      .delete(avisosDeCobro)
      .where(and(eq(avisosDeCobro.evento, evento), eq(avisosDeCobro.userId, userId)));
  } catch {
    // Queda apuntado sin haber salido: el siguiente fallo de cobro, otro día, sí
    // avisará. Peor sería repetir el correo.
  }
}

/**
 * Avisa a quien tiene guardada esa suscripción, si no se le ha avisado ya por ese
 * evento ni hoy.
 *
 * `evento` es el `id` del aviso de Stripe (`evt_…`): Stripe lo repite igual en
 * cada reintento, y por eso es lo que hace que llegar dos veces sea avisar una.
 */
export async function avisarDelImpago(input: {
  readonly evento: string;
  readonly subscriptionId: string;
  readonly ahora?: Date;
}): Promise<AvisoDelImpago> {
  const correo = mailer();
  if (!correo.sends) {
    return 'sin-correo';
  }
  const quien = await quienPagaLaSuscripcion(input.subscriptionId);
  if (quien === 'no-existe') {
    return 'sin-cuenta';
  }
  if (quien === 'error') {
    return 'no-ha-salido';
  }
  if (quien.impagadaDesde === null) {
    // Quien llama acaba de marcar el impago: si ya no está, otro aviso —el del
    // cobro que entró— lo ha borrado entre medias.
    return 'al-corriente';
  }
  const impagadaDesde = quien.impagadaDesde;
  const database = db();
  /* v8 ignore next 3 -- `quienPagaLaSuscripcion` acaba de leer la base: sin ella habría dicho «error» */
  if (database === null) {
    return 'no-ha-salido';
  }

  const ahora = input.ahora ?? new Date();
  const primero = await apuntar(database, input.evento, quien.userId, diaDe(ahora));
  if (primero === null) {
    return 'no-ha-salido';
  }
  if (!primero) {
    return 'ya-avisado';
  }

  const salio = await correo.send(
    cartaDelImpago({
      to: quien.email,
      impagadaDesde,
      ahora,
    }),
  );
  if (!salio) {
    await desapuntar(database, input.evento, quien.userId);
    return 'no-ha-salido';
  }
  return 'mandado';
}
