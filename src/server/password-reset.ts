/**
 * Recuperar la contraseña: el vale de un solo uso.
 *
 * Sin esto, alguien que paga 19,99 € y olvida la contraseña pierde la cuenta y
 * el dinero. Era una decisión defendible mientras no se cobraba —y estaba dicha
 * en la pantalla, no escondida— y deja de serlo en cuanto se cobra.
 *
 * Cuatro reglas, y ninguna es de adorno:
 *
 * 1. **El vale se guarda cifrado, no en claro.** Lo que viaja en el correo es el
 *    vale; lo que hay en la base de datos es su huella. Si alguien se lleva la
 *    tabla entera no puede entrar en ninguna cuenta con lo que hay dentro, que es
 *    exactamente el mismo motivo por el que las contraseñas tampoco se guardan.
 * 2. **Caduca.** Una hora. Un vale que vale para siempre es una segunda
 *    contraseña que nadie sabe que tiene, escrita en un buzón de correo.
 * 3. **Un solo uso, y atómico.** Se marca al gastarlo en la misma sentencia que
 *    comprueba que no estaba gastado, y los anteriores de esa cuenta se invalidan
 *    al pedir uno nuevo: si no, pedir tres correos dejaría tres puertas abiertas.
 * 4. **Usarlo echa a las demás sesiones**, subiendo `sessionVersion`. Quien
 *    recupera la contraseña suele estar haciéndolo porque alguien más entró.
 */

import { eq, lt, sql } from 'drizzle-orm';

import { MIN_PASSWORD_LENGTH } from '@core/billing';

import { db } from './db/client';
import { passwordResets, users } from './db/schema';
import { contrasenaDeMedida, hashPassword } from './password';
import { baseYCorreo } from './users';
import { emitirVale, gastarVale } from './vales';

// El vale en sí —el azar, la huella, emitirlo y gastarlo— es el mismo que el de
// confirmar el correo, y vive en `vales.ts`. Se sigue pudiendo pedir desde aquí.
export { createResetToken, hashResetToken } from './vales';

/**
 * Cuánto dura el vale.
 *
 * Una hora: tiempo de sobra para abrir el correo y bastante poco para que un
 * buzón olvidado en un ordenador prestado no sea una llave.
 */
export const RESET_TTL_MS = 60 * 60 * 1000;

/**
 * Pide un vale para ese correo.
 *
 * Devuelve el vale en claro **solo para poder mandarlo por correo**, y nulo
 * cuando ese correo no tiene cuenta. Quien llama no puede distinguir los dos
 * casos de cara al usuario: la ruta contesta lo mismo siempre, porque contestar
 * distinto convertiría esta pantalla en un buscador de quién tiene cuenta aquí.
 */
export async function requestReset(
  rawEmail: unknown,
  now: Date,
): Promise<{ token: string; email: string } | null> {
  const abierto = baseYCorreo(rawEmail);
  if (abierto === null) {
    return null;
  }
  const { database, email } = abierto;

  try {
    const [user] = await database
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (user === undefined) {
      return null;
    }

    // Los anteriores de esta cuenta se gastan al pedir uno nuevo: pedir tres
    // correos seguidos no puede dejar tres puertas abiertas (`vales.ts`).
    const token = await emitirVale(database, user.id, 'contrasena', RESET_TTL_MS, now);

    return { token, email };
  } catch {
    return null;
  }
}

export type ResetResult =
  'ok' | 'vale-no-vale' | 'contrasena-corta' | 'sin-base-de-datos' | 'error';

/**
 * Gasta el vale y pone la contraseña nueva.
 *
 * Caducado, gastado e inventado devuelven **lo mismo**: desde fuera son el mismo
 * caso —ese enlace ya no sirve— y distinguirlos diría si el vale existió alguna
 * vez, que es información sobre la cuenta de otra persona.
 */
export async function resetPassword(
  token: unknown,
  nueva: unknown,
  now: Date,
): Promise<ResetResult> {
  const database = db();
  if (database === null) {
    return 'sin-base-de-datos';
  }
  if (typeof token !== 'string' || token === '') {
    return 'vale-no-vale';
  }
  // Corta o enorme, `contrasena-corta`: fuera de medida (adr/0113).
  if (!contrasenaDeMedida(nueva, MIN_PASSWORD_LENGTH)) {
    return 'contrasena-corta';
  }

  try {
    return await database.transaction(async (tx) => {
      // Gastarlo es lo primero, y en una sola sentencia (`gastarVale`): dos
      // peticiones a la vez con el mismo enlace no cambian las dos la contraseña.
      const userId = await gastarVale(tx, token, 'contrasena', now);
      if (userId === null) {
        return 'vale-no-vale';
      }

      // En la misma transacción: si cambiar la contraseña falla, el vale no se
      // queda gastado y el enlace sigue sirviendo.
      await tx
        .update(users)
        .set({
          passwordHash: await hashPassword(nueva),
          // Quien recupera la contraseña suele estar haciéndolo porque alguien
          // más entró. Dejar viva la sesión de esa persona sería recuperar la
          // cuenta a medias. Se suma en la base, no leyendo antes el número.
          sessionVersion: sql`${users.sessionVersion} + 1`,
          // Y el correo queda confirmado: el enlace ha llegado a ese buzón y
          // alguien lo ha abierto, que es justo lo que pide confirmarlo. Sin
          // pisar la fecha si ya lo estaba.
          correoVerificadoEn: sql`coalesce(${users.correoVerificadoEn}, ${now.toISOString()}::timestamptz)`,
        })
        .where(eq(users.id, userId));

      return 'ok';
    });
  } catch {
    return 'error';
  }
}

/**
 * Suelta los vales que ya no valen.
 *
 * Los caducados y nada más: los gastados se quedan un tiempo a propósito, porque
 * un enlace pulsado dos veces —el correo reenviado, el botón de atrás— tiene que
 * poder distinguirse de uno inventado mientras la fila exista.
 */
export async function pruneResets(before: Date): Promise<void> {
  const database = db();
  if (database === null) {
    return;
  }
  try {
    await database.delete(passwordResets).where(lt(passwordResets.expiresAt, before));
  } catch {
    // Que no se pueda limpiar no tumba la petición que venía a otra cosa.
  }
}
