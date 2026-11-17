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
 * Todo pide sesión, y **todo lleva tope por cuenta** (`frenoPorCuenta`): leer
 * también, que cada lectura es una consulta a la pasarela, y cada acción una
 * escritura en ella, y el desistimiento mueve dinero. Por cuenta y no por
 * dirección: quien actúa es la cuenta, y sin `TRUSTED_PROXY_HOPS` todas las
 * direcciones comparten contador, así que uno solo frenaba a todos.
 */

import { NextResponse } from 'next/server';

import { billing } from '@server/billing';
import { currentSession } from '@server/entitlements';
import type { RateLimitOptions } from '@server/rate-limit';
import { readJsonBody } from '@server/request-body';
import { frenoPorCuenta } from '@server/tope-por-cuenta';

export const runtime = 'nodejs';

/** Diez acciones por minuto y cuenta: cada una va a la pasarela. */
const TOPE_DE_ACCIONES: RateLimitOptions = { limit: 10, windowMs: 60_000 };
/** Treinta lecturas por minuto y cuenta: la pantalla de «Cuenta» lee al pintar. */
const TOPE_DE_LECTURAS: RateLimitOptions = { limit: 30, windowMs: 60_000 };

const ACCIONES = ['cancelar', 'seguir', 'desistir'] as const;
type Accion = (typeof ACCIONES)[number];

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
  const frenado = await frenoPorCuenta('suscripcion-estado', session.userId, TOPE_DE_LECTURAS);
  if (frenado !== null) {
    return frenado;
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
  'devolucion-pendiente':
    'Has desistido: el plan ha terminado y no se te volverá a cobrar. La devolución no ha salido todavía; queda apuntada y la reintentamos sola. Si en unos días no la ves, escríbenos.',
} as const;

function fallo(code: keyof typeof MENSAJES, status: number): NextResponse {
  return NextResponse.json({ error: { code, message: MENSAJES[code] } }, { status });
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = await currentSession();
  if (session === null) {
    return sinSesion();
  }

  // **La acción se mira antes de contar**: una que no existe no va a ninguna parte,
  // y gastarle el tope dejaba sin cancelar a quien se equivocaba diez veces.
  const { accion } = await readJsonBody(request);
  if (!ACCIONES.includes(accion as Accion)) {
    return fallo('accion-desconocida', 400);
  }
  const userId = session.userId;
  const frenado = await frenoPorCuenta('suscripcion', userId, TOPE_DE_ACCIONES);
  if (frenado !== null) {
    return frenado;
  }

  const cobrador = billing();
  if (accion !== 'desistir') {
    const { ok } = await cobrador.programarBaja({ userId, seguir: accion === 'seguir' });
    return ok ? NextResponse.json({ ok: true }) : fallo('no-hecho', 502);
  }
  const hecho = await cobrador.desistir({ userId });
  switch (hecho.kind) {
    case 'hecho':
      return NextResponse.json({ ok: true, devuelto: hecho.devuelto });
    case 'fuera-de-plazo':
      return fallo('fuera-de-plazo', 409);
    case 'devolucion-pendiente':
      return fallo('devolucion-pendiente', 502);
    default:
      return fallo('no-hecho', 502);
  }
}
