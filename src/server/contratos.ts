/**
 * Los pedidos de un plan de pago: apuntar lo que se aceptó, el alta, la
 * confirmación por correo y el desistimiento.
 *
 * Es la prueba que pide la ley a quien vende (TRLGDCU arts. 97.5 y 98.9): qué
 * versión de las condiciones, cuándo se pidió que el servicio empezara ya y cuándo
 * se declaró la mayoría de edad. Se apunta antes de salir a pagar, y el webhook lo
 * completa al confirmarse el pago
 * ([adr/0181](../../docs/adr/0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md)).
 *
 * **Lo que no se puede repetir se reclama con una sentencia**: la confirmación por
 * correo y el desistimiento se marcan con un `update … where … is null returning`,
 * y si no devuelve fila es que otro ya lo hizo. Mirar y luego escribir dejaba pasar
 * dos a la vez —dos avisos de Stripe en paralelo, o dos pulsaciones del botón—.
 *
 * Todo devuelve un resultado con nombre y no una excepción, como `users.ts`.
 */

import { and, desc, eq, isNotNull, isNull, lt, sql } from 'drizzle-orm';

import { puedeDesistir, type Periodo, type PlanId } from '@core/billing';

import { db } from './db/client';
import { contratos, users } from './db/schema';

/** Un pedido, como lo leen el correo de confirmación y el desistimiento. */
export interface Contrato {
  readonly id: string;
  readonly userId: string;
  readonly email: string;
  readonly plan: PlanId;
  readonly periodo: Periodo;
  readonly condiciones: string;
  readonly aceptadasEn: Date;
  readonly empezarYaEn: Date;
  readonly mayorDeEdadEn: Date;
  readonly suscripcion: string | null;
  readonly contratadoEn: Date | null;
  readonly confirmadoEn: Date | null;
  readonly desistidoEn: Date | null;
}

const COLUMNAS = {
  id: contratos.id,
  userId: contratos.userId,
  email: users.email,
  plan: contratos.plan,
  periodo: contratos.periodo,
  condiciones: contratos.condiciones,
  aceptadasEn: contratos.aceptadasEn,
  empezarYaEn: contratos.empezarYaEn,
  mayorDeEdadEn: contratos.mayorDeEdadEn,
  suscripcion: contratos.suscripcion,
  contratadoEn: contratos.contratadoEn,
  confirmadoEn: contratos.confirmadoEn,
  desistidoEn: contratos.desistidoEn,
};

/** La fila leída, con el plan y el periodo con su tipo: solo los escribe este fichero. */
function comoContrato(
  fila: { plan: string; periodo: string } & Omit<Contrato, 'plan' | 'periodo'>,
) {
  return { ...fila, plan: fila.plan as PlanId, periodo: fila.periodo as Periodo } as Contrato;
}

/**
 * Apunta un pedido con lo que se declaró al pulsar el botón de pago, y devuelve su
 * identificador; nulo si la base no contesta.
 *
 * Las tres fechas son la misma, `ahora`: se dicen las tres en la misma pantalla y
 * se mandan juntas. **Y si la cuenta no tenía la declaración de los catorce años**
 * —las de antes de que se preguntara—, se rellena con la misma fecha: quien declara
 * ser mayor de edad declara también tener catorce, y es una declaración hecha de
 * verdad ese día, no inventada (adr/0180).
 */
export async function apuntarPedido(input: {
  readonly userId: string;
  readonly plan: PlanId;
  readonly periodo: Periodo;
  readonly condiciones: string;
  readonly ahora: Date;
}): Promise<string | null> {
  const database = db();
  if (database === null) {
    return null;
  }
  try {
    return await database.transaction(async (tx) => {
      const [fila] = await tx
        .insert(contratos)
        .values({
          userId: input.userId,
          plan: input.plan,
          periodo: input.periodo,
          condiciones: input.condiciones,
          aceptadasEn: input.ahora,
          empezarYaEn: input.ahora,
          mayorDeEdadEn: input.ahora,
        })
        .returning({ id: contratos.id });
      await tx
        .update(users)
        .set({ mayorDe14En: input.ahora })
        .where(and(eq(users.id, input.userId), isNull(users.mayorDe14En)));
      return fila!.id;
    });
  } catch {
    return null;
  }
}

/**
 * Cuánto se espera antes de dar por abandonado un pedido sin sesión de pago.
 *
 * Entre apuntarlo y atarle la sesión pasa lo que tarde Stripe en abrirla, unos
 * segundos; con margen de sobra para no barrer el de otra pestaña que va a la vez.
 */
const PEDIDO_ABANDONADO = sql`now() - interval '1 hour'`;

/**
 * Le pone al pedido la sesión de Checkout que se acaba de abrir. Dice si se pudo.
 *
 * **Y barre los pedidos de esa cuenta que se quedaron sin sesión**: los que se
 * apuntaron y no llegaron a la pasarela —Stripe no contestó—. No prueban nada,
 * porque nadie salió a pagar con ellos, y sin barrerlos se acumulaban uno por
 * intento. Los que tienen sesión no se tocan: pueden pagarse todavía.
 */
export async function vincularSesion(id: string, sesion: string): Promise<boolean> {
  const database = db();
  if (database === null) {
    return false;
  }
  try {
    return await database.transaction(async (tx) => {
      const [fila] = await tx
        .update(contratos)
        .set({ sesion })
        .where(eq(contratos.id, id))
        .returning({ userId: contratos.userId });
      if (fila === undefined) {
        return false;
      }
      await tx
        .delete(contratos)
        .where(
          and(
            eq(contratos.userId, fila.userId),
            isNull(contratos.sesion),
            isNull(contratos.contratadoEn),
            lt(contratos.createdAt, PEDIDO_ABANDONADO),
          ),
        );
      return true;
    });
  } catch {
    return false;
  }
}

/**
 * El alta: el pago del pedido de esa sesión se ha confirmado.
 *
 * Escribe la suscripción y la fecha **solo la primera vez**: Stripe repite los
 * avisos, y el alta es de cuando se confirmó, no de cuando llegó el reintento. Y
 * devuelve el pedido igual, ya escrito o no, porque el correo de confirmación puede
 * no haber salido la primera vez y el reintento es su ocasión.
 *
 * `sin-pedido` es una sesión que no salió de un pedido apuntado —una de antes de
 * que existiera esta tabla, o creada desde el panel—.
 */
export async function darDeAlta(input: {
  readonly sesion: string;
  readonly suscripcion: string;
  readonly ahora: Date;
}): Promise<Contrato | 'sin-pedido' | 'error'> {
  const database = db();
  if (database === null) {
    return 'error';
  }
  try {
    await database
      .update(contratos)
      .set({ suscripcion: input.suscripcion, contratadoEn: input.ahora })
      .where(and(eq(contratos.sesion, input.sesion), isNull(contratos.contratadoEn)));
    const [fila] = await database
      .select(COLUMNAS)
      .from(contratos)
      .innerJoin(users, eq(users.id, contratos.userId))
      .where(eq(contratos.sesion, input.sesion))
      .limit(1);
    return fila === undefined ? 'sin-pedido' : comoContrato(fila);
  } catch {
    return 'error';
  }
}

/**
 * El alta de un pedido sin pasarela: el cobro de mentira da el plan en el momento,
 * y el pedido se da por contratado ahí mismo. Sin esto, en desarrollo no habría
 * con qué probar el botón de desistir.
 */
export async function darDeAltaSinPasarela(id: string, ahora: Date): Promise<boolean> {
  const database = db();
  if (database === null) {
    return false;
  }
  try {
    const filas = await database
      .update(contratos)
      .set({ contratadoEn: ahora })
      .where(and(eq(contratos.id, id), isNull(contratos.contratadoEn)))
      .returning({ id: contratos.id });
    return filas.length > 0;
  } catch {
    return false;
  }
}

/**
 * Reclama un hito que solo pasa una vez —la confirmación o el desistimiento—:
 * `true` si es esta llamada la que lo marca, `false` si ya estaba, nulo si la base
 * no contesta.
 */
async function reclamar(
  id: string,
  columna: 'confirmadoEn' | 'desistidoEn',
  ahora: Date,
): Promise<boolean | null> {
  const database = db();
  if (database === null) {
    return null;
  }
  try {
    const filas = await database
      .update(contratos)
      .set({ [columna]: ahora })
      .where(and(eq(contratos.id, id), isNull(contratos[columna])))
      .returning({ id: contratos.id });
    return filas.length > 0;
  } catch {
    return null;
  }
}

/** Deshace lo reclamado si lo que venía detrás no salió. Si no se puede, se queda. */
async function soltar(id: string, columna: 'confirmadoEn' | 'desistidoEn'): Promise<void> {
  const database = db();
  /* v8 ignore next 3 -- se llama justo después de reclamar, que ya ha leído la base */
  if (database === null) {
    return;
  }
  try {
    await database
      .update(contratos)
      .set({ [columna]: null })
      .where(eq(contratos.id, id));
  } catch {
    // Queda marcado sin haberse hecho. Para la confirmación es un correo que no
    // se repite; para el desistimiento, que quien lo pidió vuelva a pulsar y se le
    // diga que ya está: el registro del servidor lo dice, y se arregla a mano.
  }
}

export const reclamarConfirmacion = (id: string, ahora: Date) =>
  reclamar(id, 'confirmadoEn', ahora);
export const soltarConfirmacion = (id: string) => soltar(id, 'confirmadoEn');
export const reclamarDesistimiento = (id: string, ahora: Date) =>
  reclamar(id, 'desistidoEn', ahora);
export const soltarDesistimiento = (id: string) => soltar(id, 'desistidoEn');

/**
 * El contrato del que se puede desistir hoy, o nulo.
 *
 * El último que se dio de alta, sin desistir, dentro de los catorce días y **de la
 * suscripción que la cuenta tiene ahora** —con pasarela—: uno de una suscripción
 * ya cancelada no tiene nada que devolver. Sin pasarela no hay suscripción, y vale
 * el último dado de alta.
 */
export async function contratoParaDesistir(
  userId: string,
  suscripcion: string | null,
  ahora: Date,
): Promise<Contrato | null | 'error'> {
  const database = db();
  if (database === null) {
    return 'error';
  }
  try {
    const [fila] = await database
      .select(COLUMNAS)
      .from(contratos)
      .innerJoin(users, eq(users.id, contratos.userId))
      .where(and(eq(contratos.userId, userId), isNotNull(contratos.contratadoEn)))
      .orderBy(desc(contratos.contratadoEn))
      .limit(1);
    if (fila === undefined) {
      return null;
    }
    const contrato = comoContrato(fila);
    const deEsta = suscripcion === null || contrato.suscripcion === suscripcion;
    return deEsta &&
      contrato.desistidoEn === null &&
      puedeDesistir(contrato.contratadoEn as Date, ahora)
      ? contrato
      : null;
  } catch {
    return 'error';
  }
}
