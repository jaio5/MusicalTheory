import type { NextResponse } from 'next/server';

import { errorDeLaCancion } from '@features/salidas/pregunta-por-la-cancion';
import { responderConModelo } from '@server/ai-route';
import { SlidingWindowRateLimiter } from '@server/rate-limit';

import { CANCION, leerPeticion } from './prompt';

/**
 * «Pregúntale por tu canción»: la IA lee la canción entera y contesta con un
 * consejo y hasta tres variantes de una parte (adr/0208).
 *
 * **Lo que sube son símbolos**: grados, pulsos, alturas, cuerdas y trastes, con
 * tope (`TOPE_DE_LA_CANCION_EN_TOKENS`); los nombres de las partes y tu pregunta,
 * que son texto libre, acotados y entre marcas. Ni una muestra de audio. El
 * cuerpo —las puertas, el reintento y qué contestar en cada final— lo pone
 * `server/ai-route.ts`, el mismo del profesor. El contrato está en docs/AI.md.
 */

export const runtime = 'nodejs';

/** En memoria y por instancia, como las otras dos rutas. */
const limiter = new SlidingWindowRateLimiter();

export async function POST(request: Request): Promise<NextResponse> {
  return responderConModelo(request, {
    limiter,
    error: errorDeLaCancion,
    puerta: { feature: 'cancion', loQueEs: 'Preguntar por tu canción', plural: false },
    parse: leerPeticion,
    ...CANCION,
  });
}
