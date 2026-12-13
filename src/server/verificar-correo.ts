/**
 * Confirmar el correo: el vale que llega al buzón, y lo que pasa al gastarlo.
 *
 * **Lo único que lo pide es la IA.** La aplicación funciona sin cuenta, y con
 * cuenta sin confirmar también; lo que no se abre es lo que cuesta dinero por
 * llamada. Sin esto, una dirección inventada eran quince llamadas al modelo
 * pagadas, y el registro admite cinco por minuto.
 *
 * El vale es el de recuperar la contraseña (`vales.ts`) con otro `para`: mismo
 * azar, misma huella, un solo uso y uno vivo por cuenta. Lo que cambia es cuánto
 * dura y qué se hace al gastarlo.
 *
 * **El correo lleva la dirección a la que va y un enlace, y nada más**: ni el
 * nombre, ni el plan, ni nada de lo que hay en la cuenta. Lo que sabe el
 * proveedor de correo es lo mismo que sabría cualquier cartero.
 */

import { eq, sql } from 'drizzle-orm';

import { appUrl } from './app-url';
import { db } from './db/client';
import { users } from './db/schema';
import type { Mailer } from './mail';
import { pruneResets } from './password-reset';
import { emitirVale, gastarVale } from './vales';

/**
 * Cuánto dura el vale: un día.
 *
 * Más que el de la contraseña, que dura una hora, porque protege menos: con él
 * no se entra en ninguna cuenta, solo se dice que el buzón existe. Y quien se
 * registra por la noche abre el correo por la mañana.
 */
export const VERIFICAR_TTL_MS = 24 * 60 * 60 * 1000;

export type PedirResultado =
  | { readonly kind: 'vale'; readonly token: string; readonly email: string }
  | { readonly kind: 'ya-confirmado' }
  | { readonly kind: 'no-se-puede' };

/**
 * Emite el vale de confirmar para esa cuenta, si le hace falta.
 *
 * `ya-confirmado` no emite nada: mandar un enlace que no cambia nada es un correo
 * que no hacía falta. `no-se-puede` junta sin base, cuenta que no está y base que
 * falla, porque quien llama hace lo mismo con los tres —no mandar nada—.
 */
export async function pedirConfirmacion(userId: string, now: Date): Promise<PedirResultado> {
  const database = db();
  if (database === null) {
    return { kind: 'no-se-puede' };
  }
  try {
    const [user] = await database
      .select({ email: users.email, verificado: users.correoVerificadoEn })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (user === undefined) {
      return { kind: 'no-se-puede' };
    }
    if (user.verificado !== null) {
      return { kind: 'ya-confirmado' };
    }
    const token = await emitirVale(database, userId, 'correo', VERIFICAR_TTL_MS, now);
    return { kind: 'vale', token, email: user.email };
  } catch {
    return { kind: 'no-se-puede' };
  }
}

/** El correo, entero. Solo la dirección a la que va y el enlace. */
export function correoDeConfirmacion(
  email: string,
  token: string,
): { to: string; subject: string; text: string } {
  const enlace = `${appUrl()}/verificar?vale=${encodeURIComponent(token)}`;
  return {
    to: email,
    subject: 'Confirma tu correo en Caos ordenado',
    text: [
      'Alguien ha abierto una cuenta en Caos ordenado con esta dirección.',
      '',
      'Si has sido tú, abre este enlace para confirmarla. Caduca en un día y solo vale una vez:',
      enlace,
      '',
      'Sin confirmarla funciona todo menos la IA.',
      '',
      'Si no has sido tú, no hagas nada: sin confirmar, nadie usa la IA con tu correo.',
    ].join('\n'),
  };
}

/**
 * Emite el vale y manda el correo.
 *
 * Nunca lanza: corre cuando la respuesta ya se ha ido —al registrarse y al pedir
 * otro— y no hay a quién contarle un fallo. Si el proveedor no lo acepta, quien lo
 * esperaba lo pide otra vez desde la pantalla, que es justo para lo que está el
 * botón.
 */
export async function mandarConfirmacion(userId: string, correo: Mailer): Promise<void> {
  const now = new Date();
  try {
    const pedido = await pedirConfirmacion(userId, now);
    if (pedido.kind !== 'vale') {
      return;
    }
    await correo.send(correoDeConfirmacion(pedido.email, pedido.token));
    // Como al recuperar la contraseña: se aprovecha para soltar los caducados.
    await pruneResets(now);
  } catch {
    // El proveedor de correo no contesta: no hay respuesta que cambiar, ya salió.
  }
}

export type ConfirmarResultado = 'ok' | 'vale-no-vale' | 'sin-base-de-datos' | 'error';

/**
 * Gasta el vale y deja el correo confirmado.
 *
 * **No hace falta haber entrado**: el enlace se abre donde esté el buzón, que
 * muchas veces es el teléfono y no el ordenador donde se registró. El vale ya dice
 * de qué cuenta es, y no da nada más que la confirmación: no inicia sesión.
 *
 * Caducado, gastado, de la contraseña e inventado son el mismo `vale-no-vale`
 * (`gastarVale`).
 */
export async function confirmarCorreo(token: unknown, now: Date): Promise<ConfirmarResultado> {
  const database = db();
  if (database === null) {
    return 'sin-base-de-datos';
  }
  if (typeof token !== 'string' || token === '') {
    return 'vale-no-vale';
  }
  try {
    return await database.transaction(async (tx) => {
      const userId = await gastarVale(tx, token, 'correo', now);
      if (userId === null) {
        return 'vale-no-vale';
      }
      // `coalesce`: un enlace que siga vivo después de recuperar la contraseña
      // —que también confirma— no mueve la fecha de la primera vez.
      await tx
        .update(users)
        .set({
          correoVerificadoEn: sql`coalesce(${users.correoVerificadoEn}, ${now.toISOString()}::timestamptz)`,
        })
        .where(eq(users.id, userId));
      return 'ok';
    });
  } catch {
    return 'error';
  }
}
