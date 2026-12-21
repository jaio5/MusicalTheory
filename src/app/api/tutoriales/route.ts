/**
 * Las canciones para seguir de la cuenta (adr/0207).
 *
 * `GET` las lista sin su tablatura, y con `?id=` da una entera; `POST` crea una,
 * `PUT` retoca el título, el vídeo y la coincidencia de una que ya existe —sin
 * volver a subir la tablatura, salvo al cambiar de pista (adr/0240)— y `DELETE` borra.
 *
 * Lo que sube son **las pistas de una tablatura que caben, un identificador de
 * vídeo y dos números**. El vídeo no pasa por aquí: lo sirve YouTube a quien lo mira.
 *
 * La puerta es la de las canciones —cuenta y un plan que las guarde— y crear y
 * retocar llevan su tope por cuenta, por lo mismo que allí: cada escritura
 * puede pesar lo que pesa un cuerpo entero.
 */

import { NextResponse } from 'next/server';

import { can, cheapestPlanWith, needsPlanMessage } from '@core/billing';
import { MAX_TUTORIALES, parseResumen, parseTutorial } from '@core/tutorial';
import { currentSession } from '@server/entitlements';
import { readJsonBody } from '@server/request-body';
import { frenoPorCuenta, TOPE_DE_TUTORIALES } from '@server/tope-por-cuenta';
import {
  borrarTutorial,
  crearTutorial,
  leerTutorial,
  listarTutoriales,
  retocarTutorial,
  type GuardarTutorial,
} from '@server/tutoriales-repo';

export const runtime = 'nodejs';

/** No existir y no ser tuya se contestan igual: decir cuál confirmaría que existe. */
const NO_ESTA = 'Esa canción ya no está en tu cuenta.';

function fallo(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

const noEsta = (): NextResponse => fallo(404, 'no-existe', NO_ESTA);

type Puerta =
  | { readonly ok: true; readonly userId: string }
  | { readonly ok: false; readonly res: NextResponse };

async function puerta(): Promise<Puerta> {
  const session = await currentSession();
  if (session === null) {
    return {
      ok: false,
      res: fallo(401, 'sin-cuenta', 'Entra con tu cuenta para guardar canciones para seguir.'),
    };
  }
  if (!can(session.account.plan, 'canciones')) {
    return {
      ok: false,
      res: fallo(
        402,
        'plan-necesario',
        needsPlanMessage(cheapestPlanWith('canciones'), 'Guardar canciones para seguir'),
      ),
    };
  }
  return { ok: true, userId: session.userId };
}

async function puertaDeEscribir(): Promise<Puerta> {
  const puerto = await puerta();
  if (!puerto.ok) {
    return puerto;
  }
  const frenado = await frenoPorCuenta('tutoriales', puerto.userId, TOPE_DE_TUTORIALES);
  return frenado === null ? puerto : { ok: false, res: frenado };
}

function respuesta(resultado: GuardarTutorial): NextResponse {
  switch (resultado.kind) {
    case 'ok':
      return NextResponse.json({ tutorial: resultado.tutorial });
    case 'no-existe':
      return noEsta();
    case 'llena':
      return fallo(
        409,
        'llena',
        `Ya tienes ${MAX_TUTORIALES} canciones para seguir. Borra alguna para guardar otra.`,
      );
    default:
      return fallo(502, 'no-guardado', 'No hemos podido guardar la canción.');
  }
}

const incompleta = (): NextResponse =>
  fallo(
    400,
    'incompleta',
    'A la canción le falta el título, el vídeo de YouTube o la tablatura, o la tablatura pesa demasiado.',
  );

export async function GET(request: Request): Promise<NextResponse> {
  const puerto = await puerta();
  if (!puerto.ok) {
    return puerto.res;
  }

  const id = new URL(request.url).searchParams.get('id');
  if (id === null) {
    const lista = await listarTutoriales(puerto.userId);
    return lista === null
      ? fallo(502, 'no-leido', 'No hemos podido leer tus canciones ahora mismo.')
      : NextResponse.json({ tutoriales: lista });
  }

  const leido = await leerTutorial(puerto.userId, id);
  switch (leido.kind) {
    case 'ok':
      return NextResponse.json({ tutorial: leido.tutorial });
    case 'no-existe':
      return noEsta();
    default:
      return fallo(502, 'no-leido', 'No hemos podido leer esa canción ahora mismo.');
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const puerto = await puertaDeEscribir();
  if (!puerto.ok) {
    return puerto.res;
  }

  // El identificador que venga en el cuerpo se ignora: el de verdad lo pone Postgres.
  const tutorial = parseTutorial(await readJsonBody(request), 'nueva');
  return tutorial === null ? incompleta() : respuesta(await crearTutorial(puerto.userId, tutorial));
}

export async function PUT(request: Request): Promise<NextResponse> {
  const puerto = await puertaDeEscribir();
  if (!puerto.ok) {
    return puerto.res;
  }

  const cuerpo = await readJsonBody(request);
  const id = cuerpo['id'];
  if (typeof id !== 'string') {
    return noEsta();
  }
  // Con tablatura es que se ha cambiado de pista (adr/0240): se mide como al crearla,
  // y una que no vale no se cuela dejando la de antes y diciendo que sí.
  const resumen = 'fichero' in cuerpo ? parseTutorial(cuerpo, id) : parseResumen(cuerpo, id);
  return resumen === null ? incompleta() : respuesta(await retocarTutorial(puerto.userId, resumen));
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const puerto = await puerta();
  if (!puerto.ok) {
    return puerto.res;
  }

  const cuerpo = await readJsonBody(request);
  switch (await borrarTutorial(puerto.userId, cuerpo['id'])) {
    case 'ok':
      return NextResponse.json({ borrada: true });
    case 'no-existe':
      return noEsta();
    default:
      return fallo(502, 'no-borrado', 'No hemos podido borrar la canción.');
  }
}
