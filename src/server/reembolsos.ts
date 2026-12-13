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
 * —qué suscripción, a qué fecha, por qué y cuántas veces ha fallado— y se
 * reintenta con la misma clave (`docs/PARA-PUBLICAR.md`). **Al tercer fallo, borrar
 * la cuenta deja de esperar**: lo debido pasa a `devoluciones_debidas` para
 * devolverlo a mano (`pasarADeuda`, adr/0183).
 *
 * Todo devuelve un resultado con nombre y no una excepción, como `users.ts`.
 */

import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';

import type { Motivo } from './billing/reembolso';
import { db } from './db/client';
import { devolucionesDebidas, users } from './db/schema';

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

/**
 * Suelta el candado, **solo si sigue siendo el suyo**: el que se reclamó con la
 * marca `desde`. Una función que tardó más que `CADUCIDAD_DEL_CANDADO_MS` ha
 * perdido el candado a manos de otra, y soltarlo a ciegas dejaba entrar a una
 * tercera con la segunda aún devolviendo. Si no se puede, caduca solo.
 */
export async function soltarReembolso(userId: string, desde: Date): Promise<void> {
  const database = db();
  /* v8 ignore next 3 -- se suelta justo después de reclamar, que ya ha leído la base */
  if (database === null) {
    return;
  }
  try {
    await database
      .update(users)
      .set({ reembolsoEnCursoDesde: null })
      .where(and(eq(users.id, userId), eq(users.reembolsoEnCursoDesde, desde)));
  } catch {
    // Caduca solo: mientras tanto, quien vuelva a pulsar oye que hay uno en curso.
  }
}

/**
 * La devolución que se debe: la suscripción cortada, cuándo se apuntó —la fecha con
 * la que se calcula si Stripe no dice otra—, por qué y cuántas veces ha fallado.
 * `motivo` es nulo en lo apuntado antes de guardarlo: vale el de quien reintenta.
 */
export interface Pendiente {
  readonly suscripcion: string;
  readonly al: Date;
  readonly motivo: Motivo | null;
  readonly intentos: number;
}

function motivoDe(valor: string | null): Motivo | null {
  return valor === 'baja' || valor === 'desistimiento' ? valor : null;
}

/** La devolución que debe la cuenta, nula si no debe ninguna, o `error`. */
export async function reembolsoPendiente(userId: string): Promise<Pendiente | null | 'error'> {
  const database = db();
  if (database === null) {
    return 'error';
  }
  try {
    const [fila] = await database
      .select({
        suscripcion: users.reembolsoPendiente,
        al: users.reembolsoPendienteAl,
        motivo: users.reembolsoPendienteMotivo,
        intentos: users.reembolsoPendienteIntentos,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return fila?.suscripcion == null || fila.al === null
      ? null
      : {
          suscripcion: fila.suscripcion,
          al: fila.al,
          motivo: motivoDe(fila.motivo),
          intentos: fila.intentos,
        };
  } catch {
    return 'error';
  }
}

/** Apunta lo que se debe, antes de cortar, con los intentos a cero. Dice si se ha escrito. */
export async function apuntarPendiente(
  userId: string,
  pendiente: { readonly suscripcion: string; readonly al: Date; readonly motivo: Motivo },
): Promise<boolean> {
  const database = db();
  if (database === null) {
    return false;
  }
  try {
    const filas = await database
      .update(users)
      .set({
        reembolsoPendiente: pendiente.suscripcion,
        reembolsoPendienteAl: pendiente.al,
        reembolsoPendienteMotivo: pendiente.motivo,
        reembolsoPendienteIntentos: 0,
      })
      .where(eq(users.id, userId))
      .returning({ id: users.id });
    return filas.length > 0;
  } catch {
    return false;
  }
}

/**
 * Un intento fallido más de la devolución apuntada. Devuelve cuántos lleva, o nulo
 * si no se ha podido contar —y entonces no cuenta—.
 */
export async function anotarFallo(userId: string): Promise<number | null> {
  const database = db();
  /* v8 ignore next 3 -- se anota después de haber leído lo apuntado, que ya ha leído la base */
  if (database === null) {
    return null;
  }
  try {
    const [fila] = await database
      .update(users)
      .set({ reembolsoPendienteIntentos: sql`${users.reembolsoPendienteIntentos} + 1` })
      .where(eq(users.id, userId))
      .returning({ intentos: users.reembolsoPendienteIntentos });
    return fila?.intentos ?? null;
  } catch {
    return null;
  }
}

const SIN_PENDIENTE = {
  reembolsoPendiente: null,
  reembolsoPendienteAl: null,
  reembolsoPendienteMotivo: null,
  reembolsoPendienteIntentos: 0,
} as const;

/**
 * Lo debido ya está devuelto: se borra lo apuntado. **Dice si se ha podido**, para
 * que quien llama lo deje en el registro: lo apuntado que se queda no devuelve dos
 * veces —el reintento resta lo ya devuelto de cada pago—, pero vuelve a cortar y a
 * consultar, y alguien tiene que saber por qué.
 */
export async function quitarPendiente(userId: string): Promise<boolean> {
  const database = db();
  /* v8 ignore next 3 -- se quita después de haber apuntado, que ya ha leído la base */
  if (database === null) {
    return false;
  }
  try {
    await database.update(users).set(SIN_PENDIENTE).where(eq(users.id, userId));
    return true;
  } catch {
    return false;
  }
}

/** Una fila de lo que se debe devolver a mano (`devoluciones_debidas`). */
export interface Deuda {
  readonly cliente: string | null;
  readonly suscripcion: string;
  readonly pago: string | null;
  readonly importe: number | null;
  readonly moneda: string | null;
  readonly motivo: Motivo;
  readonly fallo: string | null;
  readonly cortadaEl: Date;
}

/**
 * **Lo que no se ha podido devolver pasa a deberse a mano** (adr/0183): se apunta en
 * `devoluciones_debidas` y se quita de la cuenta, **las dos cosas o ninguna**. Si se
 * apuntara la deuda y no se quitara de la cuenta, el reintento la devolvería y el
 * titular también; al revés, se perdería.
 */
export async function pasarADeuda(userId: string, deudas: readonly Deuda[]): Promise<boolean> {
  const database = db();
  /* v8 ignore next 3 -- se pasa después de haber leído lo apuntado, que ya ha leído la base */
  if (database === null) {
    return false;
  }
  try {
    await database.transaction(async (tx) => {
      await tx.insert(devolucionesDebidas).values([...deudas]);
      await tx.update(users).set(SIN_PENDIENTE).where(eq(users.id, userId));
    });
    return true;
  } catch {
    return false;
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
