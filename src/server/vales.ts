/**
 * El vale de un solo uso que viaja por correo, para lo que sea que viaje.
 *
 * Nació para recuperar la contraseña (`password-reset.ts`) y ahora sirve también
 * para confirmar la dirección (`verificar-correo.ts`). **Lo que comparten es todo
 * menos qué se hace al gastarlo**: azar que no se adivina, guardado como huella,
 * con caducidad, uno vivo por cuenta y gastado en una sola sentencia. Escrito dos
 * veces, el arreglo de una carrera en uno se quedaba sin aplicar en el otro.
 *
 * `para` separa los dos usos en la misma tabla, y **se mira al gastar**: un vale
 * de confirmar el correo no pone una contraseña nueva, aunque lleguen al mismo
 * buzón. Sin ese filtro, el enlace menos vigilado —el de confirmar, que dura un
 * día— abría la puerta del más delicado.
 */

import { randomBytes, createHash } from 'node:crypto';

import { and, eq, gt, isNull } from 'drizzle-orm';

import { sameHex } from './constant-time';
import type { Database } from './db/client';
import { passwordResets } from './db/schema';

/** Para qué es un vale. Es lo que se guarda en `para`. */
export type ParaQue = 'contrasena' | 'correo';

/**
 * Lo largo que es el vale, en bytes de azar.
 *
 * Treinta y dos bytes son doscientos cincuenta y seis bits: no se adivina
 * probando. Va en base64 apto para direcciones porque viaja dentro de un enlace,
 * y un `+` o un `/` dentro de una dirección se rompen por el camino.
 */
const TOKEN_BYTES = 32;

export function createResetToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/**
 * La huella de un vale.
 *
 * SHA-256 a secas y no `scrypt`: un vale es azar de doscientos cincuenta y seis
 * bits, no una contraseña que alguien pueda adivinar con un diccionario, así que
 * el coste de cálculo no defiende de nada aquí y sí haría lenta cada
 * comprobación. Lo que se busca es que la tabla no sirva para entrar.
 */
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Crea un vale para esa cuenta y gasta los anteriores **del mismo uso**.
 *
 * Los anteriores se gastan porque pedir tres correos seguidos no puede dejar tres
 * puertas abiertas. Solo los del mismo uso: pedir que te manden otra vez la
 * confirmación no puede anular el enlace de la contraseña que pediste hace un
 * minuto, ni al revés.
 *
 * Devuelve el vale en claro **solo para mandarlo**; aquí se queda la huella.
 * Lanza si la base falla: quien llama decide qué se le dice a quién.
 */
export async function emitirVale(
  database: Database,
  userId: string,
  para: ParaQue,
  duraMs: number,
  now: Date,
): Promise<string> {
  await database
    .update(passwordResets)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResets.userId, userId),
        eq(passwordResets.para, para),
        isNull(passwordResets.usedAt),
      ),
    );

  const token = createResetToken();
  await database.insert(passwordResets).values({
    userId,
    para,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(now.getTime() + duraMs),
  });
  return token;
}

/**
 * Gasta el vale y dice de qué cuenta era, o nulo si no vale.
 *
 * **Gastarlo es lo primero, y en una sola sentencia**: se marca solo si sigue sin
 * usar, sin caducar y es de este uso, y lo que vuelve dice si se ha marcado. Antes
 * se leía, se comprobaba y se marcaba al final, y dos peticiones a la vez con el
 * mismo enlace leían las dos «sin usar». Ahora la segunda no encuentra nada que
 * marcar.
 *
 * Caducado, gastado, de otro uso e inventado son **el mismo nulo**: desde fuera
 * son el mismo caso —ese enlace ya no sirve— y distinguirlos diría si el vale
 * existió alguna vez. Va dentro de la transacción de quien llama, para que si lo
 * que viene después falla el vale no se quede gastado.
 */
export async function gastarVale(
  tx: Pick<Database, 'update'>,
  token: string,
  para: ParaQue,
  now: Date,
): Promise<string | null> {
  const hash = hashResetToken(token);
  const [gastado] = await tx
    .update(passwordResets)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResets.tokenHash, hash),
        eq(passwordResets.para, para),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, now),
      ),
    )
    .returning({ userId: passwordResets.userId, tokenHash: passwordResets.tokenHash });

  // Buscar ya es una comparación, pero la de Postgres no es en tiempo constante,
  // y esta línea cuesta nada.
  return gastado === undefined || !sameHex(gastado.tokenHash, hash) ? null : gastado.userId;
}
