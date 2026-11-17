/**
 * Tu suscripción, desde «Cuenta»: cómo está, cancelarla, deshacerlo y desistir.
 *
 * Antes no había en la aplicación ningún botón para cancelar: la API lo admitía y
 * ninguna pantalla lo llamaba, y lo que quedaba era borrar la cuenta o ir al portal
 * de Stripe. La ley pide poder terminar el contrato «en la misma forma en que se
 * celebró» (TRLGDCU art. 62.3), y aquí se celebra con un botón.
 *
 * - `GET`: cómo está, para pintar los botones (`EstadoDeLaSuscripcion`).
 * - `POST` con `accion`:
 *   - `cancelar`: sigue hasta el final de lo pagado y no se renueva (adr/0178).
 *   - `seguir`: deshace lo anterior mientras no haya acabado.
 *   - `desistir`: dentro de los catorce días, termina ya y devuelve el precio menos
 *     los días tenidos (adr/0179).
 *
 * Todo pide sesión, y las acciones van con el mismo tope que tocar la cuenta: cada
 * una es una llamada a la pasarela, y el desistimiento mueve dinero.
 */

import { NextResponse } from 'next/server';

import { tooManyRequests } from '@server/api-response';
import { billing } from '@server/billing';
import { currentSession } from '@server/entitlements';
import { esperaPorFrecuencia } from '@server/rate-limit-db';
import { SlidingWindowRateLimiter } from '@server/rate-limit';
import { readJsonBody } from '@server/request-body';

export const runtime = 'nodejs';

const LIMITE = { limit: 10, windowMs: 60_000 } as const;
const limiter = new SlidingWindowRateLimiter(LIMITE);

function sinSesion(): NextResponse {
  return NextResponse.json(
    { error: { code: 'sin-sesion', message: 'Entra con tu cuenta para ver tu suscripción.' } },
    { status: 401 },
  );
}

function fecha(valor: Date | null): string | null {
  return valor === null ? null : valor.toISOString();
}

export async function GET(): Promise<NextResponse> {
  const session = await currentSession();
  if (session === null) {
    return sinSesion();
  }
  const estado = await billing().estado({ userId: session.userId });
  if (estado.kind !== 'viva') {
    return NextResponse.json({ estado: estado.kind });
  }
  return NextResponse.json({
    estado: 'viva',
    seCancelaEl: fecha(estado.seCancelaEl),
    renuevaEl: fecha(estado.renuevaEl),
    desistirHasta: fecha(estado.desistirHasta),
  });
}

const MENSAJES = {
  'accion-desconocida': 'Eso no se puede hacer con una suscripción.',
  'no-hecho': 'No hemos podido hacerlo. Vuelve a intentarlo en un minuto.',
  'fuera-de-plazo':
    'Ya no se puede desistir: han pasado los catorce días desde el alta, o ya lo hiciste. Puedes cancelar, y el plan sigue hasta el final de lo pagado.',
} as const;

function fallo(code: keyof typeof MENSAJES, status: number): NextResponse {
  return NextResponse.json({ error: { code, message: MENSAJES[code] } }, { status });
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = await currentSession();
  if (session === null) {
    return sinSesion();
  }
  const espera = await esperaPorFrecuencia(request, limiter, 'suscripcion', LIMITE);
  if (espera !== null) {
    return tooManyRequests(espera);
  }

  const { accion } = await readJsonBody(request);
  const cobrador = billing();
  const userId = session.userId;

  if (accion === 'cancelar' || accion === 'seguir') {
    const { ok } = await cobrador.programarBaja({ userId, seguir: accion === 'seguir' });
    return ok ? NextResponse.json({ ok: true }) : fallo('no-hecho', 502);
  }
  if (accion === 'desistir') {
    const hecho = await cobrador.desistir({ userId });
    if (hecho.kind === 'hecho') {
      return NextResponse.json({ ok: true, devuelto: hecho.devuelto });
    }
    return hecho.kind === 'fuera-de-plazo' ? fallo('fuera-de-plazo', 409) : fallo('no-hecho', 502);
  }
  return fallo('accion-desconocida', 400);
}
