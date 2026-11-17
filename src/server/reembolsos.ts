/**
 * El candado y la deuda de los reembolsos de una cuenta, en la base.
 *
 * **Un reembolso por cuenta a la vez.** Desistir y borrar la cuenta devuelven lo
 * mismo —lo no usado de la suscripción—, y pulsados a la vez calculaban cada uno
 * su importe con lo devuelto hasta entonces, cero, y los dos lo devolvían. La
 * clave de idempotencia no lo paraba: llevaba el motivo y el importe, y esos
 * cambian entre una y otra, o al pasar la medianoche. Ahora quien va a devolver
 * reclama el candado con un `update … where` que solo escribe si nadie lo tiene,
 * como el desistimiento en `contratos.ts`, y lo suelta al acabar o al fallar.
 *
 * **Y la devolución que se debe se apunta antes de cortar.** Primero se corta la
 * suscripción y después se devuelve, para que un fallo no deje dinero devuelto y
 * la suscripción cobrando; si lo que falla es la devolución, queda apuntada aquí
 * —qué suscripción y a qué fecha se cortó, que es con lo que se calcula— y se
 * reintenta con la misma clave (`docs/PARA-PUBLICAR.md`).
 *
 * Todo devuelve un resultado con nombre y no una excepción, como `users.ts`.
 */

import { and, eq, isNull, lt, or } from 'drizzle-orm';

import { db } from './db/client';
import { users } from './db/schema';

/**
 * Cuánto vale un candado que nadie ha soltado.
 *
 * Quien lo reclama lo suelta siempre en un `finally`; esto es para la función que
 * muere a medias —un despliegue, un tiempo agotado— sin llegar a soltarlo. Más
 * que lo que puede durar una función en Vercel (300 s): uno que caducara con su
 * dueño vivo dejaría pasar a otro.
 */
export const CADUCIDAD_DEL_CANDADO_MS = 15 * 60 * 1000;

/**
 * Reclama el candado de los reembolsos de la cuenta: `true` si es esta llamada
 * quien lo tiene, `false` si lo tiene otra, nulo si la base no contesta.
 */
export async function reclamarReembolso(userId: string, ahora: Date): Promise<boolean | null> {
  const database = db();
  if (database === null) {
    return null;
  }
  try {
    const filas = await database
      .update(users)
      .set({ reembolsoEnCursoDesde: ahora })
      .where(
        and(
          eq(users.id, userId),
          or(
            isNull(users.reembolsoEnCursoDesde),
            lt(users.reembolsoEnCursoDesde, new Date(ahora.getTime() - CADUCIDAD_DEL_CANDADO_MS)),
          ),
        ),
      )
      .returning({ id: users.id });
    return filas.length > 0;
  } catch {
    return null;
  }
}

/** Suelta el candado. Si no se puede, caduca solo (`CADUCIDAD_DEL_CANDADO_MS`). */
export async function soltarReembolso(userId: string): Promise<void> {
  const database = db();
  /* v8 ignore next 3 -- se suelta justo después de reclamar, que ya ha leído la base */
  if (database === null) {
    return;
  }
  try {
    await database.update(users).set({ reembolsoEnCursoDesde: null }).where(eq(users.id, userId));
  } catch {
    // Caduca solo: mientras tanto, quien vuelva a pulsar oye que hay uno en curso.
  }
}

/** La devolución que se debe: la suscripción cortada y cuándo se cortó. */
export interface Pendiente {
  readonly suscripcion: string;
  readonly al: Date;
}

/** La devolución que debe la cuenta, nula si no debe ninguna, o `error`. */
export async function reembolsoPendiente(userId: string): Promise<Pendiente | null | 'error'> {
  const database = db();
  if (database === null) {
    return 'error';
  }
  try {
    const [fila] = await database
      .select({ suscripcion: users.reembolsoPendiente, al: users.reembolsoPendienteAl })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return fila?.suscripcion == null || fila.al === null
      ? null
      : { suscripcion: fila.suscripcion, al: fila.al };
  } catch {
    return 'error';
  }
}

/** Apunta lo que se debe, antes de cortar. Dice si se ha escrito. */
export async function apuntarPendiente(userId: string, pendiente: Pendiente): Promise<boolean> {
  const database = db();
  if (database === null) {
    return false;
  }
  try {
    const filas = await database
      .update(users)
      .set({ reembolsoPendiente: pendiente.suscripcion, reembolsoPendienteAl: pendiente.al })
      .where(eq(users.id, userId))
      .returning({ id: users.id });
    return filas.length > 0;
  } catch {
    return false;
  }
}

/**
 * Lo debido ya está devuelto. Si no se puede borrar, no pasa nada: el reintento
 * resta lo ya devuelto de cada pago y no vuelve a devolver.
 */
export async function quitarPendiente(userId: string): Promise<void> {
  const database = db();
  /* v8 ignore next 3 -- se quita después de haber apuntado, que ya ha leído la base */
  if (database === null) {
    return;
  }
  try {
    await database
      .update(users)
      .set({ reembolsoPendiente: null, reembolsoPendienteAl: null })
      .where(eq(users.id, userId));
  } catch {
    // Ver arriba.
  }
}

/**
 * La cuenta que debe la devolución de esa suscripción, para el aviso de baja de
 * Stripe: `no-existe` si ninguna.
 */
export async function quienEsperaReembolso(
  suscripcion: string,
): Promise<{ readonly userId: string } | 'no-existe' | 'error'> {
  const database = db();
  if (database === null) {
    return 'error';
  }
  try {
    const [fila] = await database
      .select({ id: users.id })
      .from(users)
      .where(eq(users.reembolsoPendiente, suscripcion))
      .limit(1);
    return fila === undefined ? 'no-existe' : { userId: fila.id };
  } catch {
    return 'error';
  }
}
