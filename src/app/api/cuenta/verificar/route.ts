/**
 * Confirmar el correo: pedir el enlace otra vez, y gastarlo.
 *
 * `POST` manda otro enlace a quien ha entrado y no ha confirmado. `PUT` gasta el
 * vale del enlace y deja el correo confirmado. Los dos en la misma ruta, como
 * `/olvidada`, porque son el mismo recurso —el vale— y el mismo trámite partido
 * por un correo.
 *
 * Aquí **sí** se dice si ya está confirmado, y no es la regla de `/olvidada` al
 * revés: `POST` pide haber entrado, así que de quien pregunta ya se sabe que
 * tiene cuenta y cuál es. No hay a quién descubrirle nada.
 */

import { after, NextResponse } from 'next/server';

import { tooManyRequests } from '@server/api-response';
import { currentSession } from '@server/entitlements';
import { mailer } from '@server/mail';
import { esperaPorFrecuencia, limitRequest } from '@server/rate-limit-db';
import { claveDeCuenta, SlidingWindowRateLimiter } from '@server/rate-limit';
import { readJsonBody } from '@server/request-body';
import { confirmarCorreo, mandarConfirmacion } from '@server/verificar-correo';

export const runtime = 'nodejs';

/**
 * Tres enlaces por hora y cuenta.
 *
 * **Por cuenta y no por dirección**: con cambiar de dirección no se manda uno más.
 * Y pocos, porque cada uno es un correo a un buzón que no ha dicho todavía que
 * sea de quien lo pide —registrarse con el correo de otro y pulsar el botón es
 * justo la forma de usar esto para molestar—. Tres dan para el que no llegó y el
 * que se borró sin querer.
 */
const LIMITE_POR_CUENTA = { limit: 3, windowMs: 60 * 60_000 } as const;
const porCuenta = new SlidingWindowRateLimiter(LIMITE_POR_CUENTA);

/**
 * Diez intentos de gastar un vale por minuto y dirección: con doscientos
 * cincuenta y seis bits no se adivina ninguno, y esto solo frena a quien aporrea.
 */
const LIMITE_VALE = { limit: 10, windowMs: 60_000 } as const;
const porDireccion = new SlidingWindowRateLimiter(LIMITE_VALE);

const SIN_CORREO = {
  error: {
    code: 'sin-correo',
    message:
      'Esta copia de la aplicación no manda correo, así que no se puede confirmar tu dirección desde aquí. Todo funciona menos la IA.',
  },
} as const;

export async function POST(): Promise<NextResponse> {
  const session = await currentSession();
  if (session === null) {
    return NextResponse.json(
      { error: { code: 'sin-sesion', message: 'Entra con tu cuenta para confirmar el correo.' } },
      { status: 401 },
    );
  }

  if (session.account.correo === 'confirmado') {
    return NextResponse.json({ confirmado: true, message: 'Tu correo ya está confirmado.' });
  }

  const correo = mailer();
  if (!correo.sends) {
    // Sin proveedor no hay enlace que prometer: decirlo es mejor que dejar a
    // alguien esperando delante de un buzón vacío.
    return NextResponse.json(SIN_CORREO, { status: 501 });
  }

  const { allowed, retryAfterSeconds } = await limitRequest({
    memoria: porCuenta,
    key: claveDeCuenta('verificar', session.userId),
    now: Date.now(),
    options: LIMITE_POR_CUENTA,
  });
  if (!allowed) {
    return tooManyRequests(retryAfterSeconds);
  }

  // Después de contestar, como en `/olvidada`: el proveedor de correo puede tardar
  // y la pantalla no tiene por qué esperarlo.
  after(() => mandarConfirmacion(session.userId, correo));

  return NextResponse.json({
    confirmado: false,
    message: 'Te hemos mandado otro enlace. Caduca en un día y solo vale una vez.',
  });
}

const MENSAJES = {
  'vale-no-vale':
    'Ese enlace ya no sirve: o ha caducado, o ya se usó. Si tu correo sigue sin confirmar, pide otro desde tu cuenta.',
  'sin-base-de-datos': 'Esta copia de la aplicación no tiene cuentas.',
  error: 'No hemos podido confirmar el correo. Vuelve a intentarlo en un minuto.',
} as const;

const ESTADOS = { 'vale-no-vale': 400, 'sin-base-de-datos': 501, error: 500 } as const;

export async function PUT(request: Request): Promise<NextResponse> {
  const espera = await esperaPorFrecuencia(request, porDireccion, 'verificar-vale', LIMITE_VALE);
  if (espera !== null) {
    return tooManyRequests(espera);
  }

  const result = await confirmarCorreo((await readJsonBody(request))['vale'], new Date());
  if (result !== 'ok') {
    return NextResponse.json(
      { error: { code: result, message: MENSAJES[result] } },
      { status: ESTADOS[result] },
    );
  }
  return NextResponse.json({ confirmado: true });
}
