/**
 * «Descargar mis datos»: todo lo que la base guarda de quien ha entrado, en un
 * JSON que se baja como fichero (RGPD, artículos 15 y 20).
 *
 * `GET` y no `POST` porque no cambia nada y porque así el botón es un enlace: se
 * descarga sin JavaScript, con la cookie de la sesión, y otra web no puede leer
 * la respuesta aunque lo enlace —es de este origen—.
 *
 * Lo que se incluye y lo que no lo decide `server/mis-datos.ts`, no esta ruta:
 * aquí solo se comprueba quién pide y se sirve.
 */

import { NextResponse } from 'next/server';

import { currentSession } from '@server/entitlements';
import { misDatos } from '@server/mis-datos';
import { frenoPorCuenta } from '@server/tope-por-cuenta';

export const runtime = 'nodejs';

/**
 * Cinco por minuto y cuenta. Sacarlo lee todas las tablas de una cuenta; nadie
 * necesita bajarlo dos veces seguidas, y un bucle con la sesión de alguien no
 * puede ocupar la única conexión a Postgres de la instancia (adr/0116).
 */
const TOPE_DE_LOS_DATOS = { limit: 5, windowMs: 60_000 } as const;

export async function GET(): Promise<NextResponse> {
  const session = await currentSession();
  // Sin cuenta, o en una copia sin cuentas —que contesta nulo igual—: no hay
  // nada en la base que sea de quien pregunta.
  if (session === null || session.account.email === null) {
    return NextResponse.json(
      { error: { code: 'sin-sesion', message: 'Entra con tu cuenta para descargar tus datos.' } },
      { status: 401 },
    );
  }

  const frenado = await frenoPorCuenta('datos', session.userId, TOPE_DE_LOS_DATOS);
  if (frenado !== null) {
    return frenado;
  }

  try {
    const datos = await misDatos({ userId: session.userId, email: session.account.email });
    /* v8 ignore next 3 -- con sesion hay base: la sesion se lee de ella, y sin base `currentSession` contesta nulo */
    if (datos === null) {
      throw new Error('Sin base de datos.');
    }
    const dia = datos.sacadoEl.slice(0, 10);
    return new NextResponse(JSON.stringify(datos, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="caos-ordenado-mis-datos-${dia}.json"`,
        // Es la cuenta de alguien: ninguna caché intermedia se la puede quedar.
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    // Un fichero a medias diría que no hay más; mejor un error y volver a pedirlo.
    return NextResponse.json(
      {
        error: {
          code: 'no-leido',
          message:
            'No hemos podido reunir tus datos ahora mismo. Vuelve a intentarlo en un minuto.',
        },
      },
      { status: 502 },
    );
  }
}
