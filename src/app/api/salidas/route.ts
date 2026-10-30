import type { NextResponse } from 'next/server';

import {
  parseSalidasRequest,
  porQueNoValeLaPeticion,
  salidasError,
} from '@features/salidas/contract';
import { responderConElDominio } from '@server/ai-route';
import { SlidingWindowRateLimiter } from '@server/rate-limit';

import { SALIDAS } from './salidas';

/**
 * Route handler de las salidas: las ideas de «Ideas» en `/componer`.
 *
 * **Lo que sube son grados y pulsos**, y su contexto en símbolos: la especie de
 * cada compás, las alturas del punteo que suenan encima, el estilo y el compás, y
 * el texto libre de «Cómo quieres que suene». Ni una muestra de audio: lo que se
 * graba o se sube se analiza en el navegador y viajan sus grados (adr/0154). Es lo
 * que mantiene en pie la regla 4 de la arquitectura.
 *
 * **Las ideas las elige el dominio, y la IA solo entiende lo que escribes**
 * (adr/0155): contesta siempre el dominio (`respuestaDelDominio`), y el modelo
 * solo se llama para leer tus directrices cuando el diccionario no las entiende
 * (`traducirInspiracion`). Sin texto libre, o con uno que el diccionario lee, no
 * se llama a ningún modelo ni se gasta cupo. Pedirlas es del plan Medio
 * (adr/0066). El contrato completo está en docs/AI.md.
 */

export const runtime = 'nodejs';

/** En memoria y por instancia, con la misma limitación que la otra ruta. */
const limiter = new SlidingWindowRateLimiter();

export async function POST(request: Request): Promise<NextResponse> {
  return responderConElDominio(request, {
    limiter,
    error: salidasError,
    puerta: { feature: 'salidas', loQueEs: 'Las ideas para tu canción', plural: true },
    parse: parseSalidasRequest,
    // Treinta y un compases y «Continuar» no son «nos falta la progresión».
    porQueNoVale: porQueNoValeLaPeticion,
    // Cuándo hace falta el modelo, cómo se lee el texto libre y lo que contesta el
    // dominio, en `salidas.ts`: los usa tal cual el examen de las salidas.
    ...SALIDAS,
  });
}
