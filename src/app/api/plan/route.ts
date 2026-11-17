/**
 * Cambiar de plan.
 *
 * La ruta no cobra: le pide al cobrador que empiece el cambio y devuelve lo que
 * el cobrador diga. Hoy el cobrador es el de mentira y contesta «listo» en el
 * momento; el día que sea Stripe contestará «ir-a-pagar» con una dirección, y
 * esta ruta no cambia ni una línea.
 *
 * Bajarse de plan se pide igual, con `plan: 'gratis'`, y es cancelar al final de
 * lo pagado (adr/0178). Y se paga al mes o al año con `periodo` (adr/0106); sin
 * él, al mes.
 *
 * **Un plan de pago se pide con tres declaraciones**, y sin ellas no se sale a
 * pagar: la versión de las condiciones que se han enseñado (`condiciones`), la
 * solicitud de que el servicio empiece ya (`empezarYa`, TRLGDCU art. 98.8,
 * adr/0179) y la mayoría de edad (`mayorDeEdad`, adr/0180). Las dos últimas tienen
 * que ser `true` y nada más, como la de los catorce años al crear la cuenta. Se
 * apuntan con la fecha antes de ir a la pasarela (`apuntarPedido`, adr/0181), y
 * **solo si se va a contratar**: el cobrador llama a apuntarlo cuando abre un pago
 * nuevo, y no cuando manda al portal a cambiar la suscripción que ya hay.
 *
 * `POST` lleva **tope por cuenta** (`frenoPorCuenta`), contado después de mirar
 * que el pedido tiene sentido: cada uno es una llamada a la pasarela, y sin tope
 * un bucle abría sesiones de pago sin parar.
 */

import { NextResponse } from 'next/server';

import { PERIODOS, planOf, PLANS, VERSION_DE_LAS_CONDICIONES } from '@core/billing';
import { authAvailable } from '@server/auth';
import { billing } from '@server/billing';
import { apuntarPedido } from '@server/contratos';
import { currentSession } from '@server/entitlements';
import type { RateLimitOptions } from '@server/rate-limit';
import { readJsonBody } from '@server/request-body';
import { frenoPorCuenta } from '@server/tope-por-cuenta';

export const runtime = 'nodejs';

/** Diez cambios de plan por minuto y cuenta: cada uno va a la pasarela. */
const TOPE_DE_CAMBIOS: RateLimitOptions = { limit: 10, windowMs: 60_000 };

export async function GET(): Promise<NextResponse> {
  const cobrador = billing();
  return NextResponse.json({
    // El catálogo lo sirve el servidor para que la pantalla de planes no tenga
    // que traerse el dominio entero al navegador solo para pintar tres precios.
    plans: PLANS,
    billing: { name: cobrador.name, charges: cobrador.charges },
    accounts: authAvailable(),
  });
}

/**
 * A dónde ir a cambiar la tarjeta o ver las facturas.
 *
 * Es `PUT` y no `GET` porque abrir el portal **crea una sesión** en la pasarela:
 * no es una consulta, aunque lo parezca desde fuera. Un `GET` que crea algo lo
 * acaba creando un rastreador de enlaces.
 *
 * Devuelve 404 cuando no hay adónde ir, que es lo que pasa sin pasarela puesta y
 * también con una cuenta que nunca ha pagado. La pantalla no enseña el enlace en
 * ninguno de los dos casos, así que esto es la red de debajo.
 */
export async function PUT(): Promise<NextResponse> {
  const session = await currentSession();
  if (session === null) {
    return NextResponse.json(
      { error: { code: 'sin-cuenta', message: 'Entra con tu cuenta.' } },
      { status: 401 },
    );
  }

  const url = await billing().portal({
    userId: session.userId,
    email: session.account.email ?? '',
  });

  return url === null
    ? NextResponse.json(
        {
          error: {
            code: 'sin-portal',
            message: 'Aquí no hay facturas todavía: esta cuenta no ha pagado nada.',
          },
        },
        { status: 404 },
      )
    : NextResponse.json({ url });
}

function noGuardado(): NextResponse {
  return NextResponse.json(
    {
      error: {
        code: 'no-guardado',
        message: 'No hemos podido cambiar el plan. Vuelve a intentarlo en un minuto.',
      },
    },
    { status: 502 },
  );
}

const DECLARACIONES = {
  'condiciones-cambiadas':
    'Las condiciones de contratación han cambiado desde que abriste esta página. Recárgala para leer las de hoy.',
  'sin-empezar-ya':
    'Para pagar hace falta pedir que el plan empiece ya. Sin eso no se puede activar hasta pasados los catorce días.',
  'sin-mayoria-de-edad': 'Para contratar un plan hace falta ser mayor de edad.',
} as const;

/** La primera declaración que falta en el pedido, o nulo si están las tres. */
function loQueFaltaDeclarar(pedido: Record<string, unknown>): keyof typeof DECLARACIONES | null {
  if (pedido['condiciones'] !== VERSION_DE_LAS_CONDICIONES) {
    return 'condiciones-cambiadas';
  }
  if (pedido['empezarYa'] !== true) {
    return 'sin-empezar-ya';
  }
  if (pedido['mayorDeEdad'] !== true) {
    return 'sin-mayoria-de-edad';
  }
  return null;
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = await currentSession();
  if (session === null) {
    return NextResponse.json(
      {
        error: {
          code: 'sin-cuenta',
          message: 'Entra con tu cuenta para cambiar de plan.',
        },
      },
      { status: 401 },
    );
  }

  const pedido = await readJsonBody(request);

  // `planOf` cae a gratis con lo que no reconoce, así que hay que comprobar
  // aparte que el plan pedido existe de verdad: si no, pedir «premium» bajaría a
  // gratis sin decir nada, que es lo contrario de lo que quería quien lo pidió.
  const plan = PLANS.find((candidate) => candidate.id === pedido['plan']);
  if (plan === undefined) {
    return NextResponse.json(
      { error: { code: 'plan-desconocido', message: 'Ese plan no existe.' } },
      { status: 400 },
    );
  }

  // Sin periodo es al mes, que es lo que se pedía antes de que hubiera anual. Uno
  // que no es ninguno de los dos se rechaza, por lo mismo que un plan que no
  // existe: cobrar al mes a quien pidió otra cosa sería peor que decir que no.
  const periodo = PERIODOS.find((candidato) => candidato === (pedido['periodo'] ?? 'mensual'));
  if (periodo === undefined) {
    return NextResponse.json(
      { error: { code: 'periodo-desconocido', message: 'Se paga al mes o al año.' } },
      { status: 400 },
    );
  }

  if (plan.id === session.account.plan) {
    return NextResponse.json({ kind: 'listo', plan: plan.id });
  }

  const frenado = await frenoPorCuenta('plan', session.userId, TOPE_DE_CAMBIOS);
  if (frenado !== null) {
    return frenado;
  }

  const cobrador = billing();
  if (plan.monthlyCents === 0) {
    const baja = await cobrador.programarBaja({ userId: session.userId, seguir: false });
    return baja.ok ? NextResponse.json({ kind: 'listo', plan: plan.id }) : noGuardado();
  }

  const falta = loQueFaltaDeclarar(pedido);
  if (falta !== null) {
    return NextResponse.json(
      { error: { code: falta, message: DECLARACIONES[falta] } },
      { status: falta === 'condiciones-cambiadas' ? 409 : 400 },
    );
  }
  const declaradoEl = new Date();
  const result = await cobrador.start({
    userId: session.userId,
    email: session.account.email ?? '',
    plan: plan.id,
    periodo,
    pedido: () =>
      apuntarPedido({
        userId: session.userId,
        plan: plan.id,
        periodo,
        condiciones: VERSION_DE_LAS_CONDICIONES,
        ahora: declaradoEl,
      }),
  });

  if (result.kind === 'error') {
    return noGuardado();
  }

  if (result.kind === 'ir-a-pagar') {
    return NextResponse.json(result);
  }

  return NextResponse.json({ kind: 'listo', plan: planOf(result.plan).id });
}
