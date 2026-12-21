/**
 * Las canciones para seguir, habladas con el servidor.
 *
 * Funciones sueltas y no un almacén: quien las usa es una sola pantalla, y lo
 * que trae cada una se queda en ella. Todas devuelven lo mismo —lo pedido, o
 * una frase que se puede enseñar tal cual—, y ninguna lanza: un `fetch` que no
 * llega es «no hay conexión», no una pantalla rota.
 */

import { parseResumen, parseTutorial, type ResumenDeTutorial, type Tutorial } from '@core/tutorial';
import { isRecordOrEmpty } from '@core/parse';

import { apiErrorOf } from './api-error';

export type Traido<T> =
  | { readonly ok: true; readonly valor: T }
  /** `code` es el del servidor: «sin-cuenta» y «plan-necesario» se pintan distinto. */
  | { readonly ok: false; readonly code: string | null; readonly message: string };

const RUTA = '/api/tutoriales';
const SIN_RED = 'No hay conexión con el servidor. Prueba otra vez en un momento.';

async function pedir(
  direccion: string,
  init?: RequestInit,
): Promise<Traido<Record<string, unknown>>> {
  try {
    const res = await fetch(direccion, {
      ...init,
      ...(init?.body === undefined ? {} : { headers: { 'Content-Type': 'application/json' } }),
    });
    const cuerpo: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, ...apiErrorOf(cuerpo, 'No hemos podido hacerlo ahora mismo.') };
    }
    return { ok: true, valor: isRecordOrEmpty(cuerpo) };
  } catch {
    return { ok: false, code: null, message: SIN_RED };
  }
}

const ROTA: Traido<never> = {
  ok: false,
  code: null,
  message: 'El servidor ha contestado algo que no se entiende.',
};

function resumenDe(dato: unknown): ResumenDeTutorial | null {
  const record = isRecordOrEmpty(dato);
  const id = record['id'];
  const updatedAt = record['updatedAt'];
  return typeof id === 'string'
    ? parseResumen(record, id, typeof updatedAt === 'number' ? updatedAt : 0)
    : null;
}

export async function traerTutoriales(): Promise<Traido<readonly ResumenDeTutorial[]>> {
  const traido = await pedir(RUTA);
  if (!traido.ok) {
    return traido;
  }
  const lista = traido.valor['tutoriales'];
  return Array.isArray(lista)
    ? {
        ok: true,
        valor: lista.map(resumenDe).filter((uno): uno is ResumenDeTutorial => uno !== null),
      }
    : ROTA;
}

export async function traerTutorial(id: string): Promise<Traido<Tutorial>> {
  const traido = await pedir(`${RUTA}?id=${encodeURIComponent(id)}`);
  if (!traido.ok) {
    return traido;
  }
  const record = isRecordOrEmpty(traido.valor['tutorial']);
  const updatedAt = record['updatedAt'];
  const tutorial = parseTutorial(record, id, typeof updatedAt === 'number' ? updatedAt : 0);
  return tutorial === null ? ROTA : { ok: true, valor: tutorial };
}

async function guardar(
  metodo: 'POST' | 'PUT',
  cuerpo: Record<string, unknown>,
): Promise<Traido<ResumenDeTutorial>> {
  const traido = await pedir(RUTA, { method: metodo, body: JSON.stringify(cuerpo) });
  if (!traido.ok) {
    return traido;
  }
  const resumen = resumenDe(traido.valor['tutorial']);
  return resumen === null ? ROTA : { ok: true, valor: resumen };
}

/** Lo que hace falta para guardar una nueva: todo menos lo que pone el servidor. */
export type TutorialNuevo = Omit<Tutorial, 'id' | 'updatedAt'>;

export function crearTutorial(nuevo: TutorialNuevo): Promise<Traido<ResumenDeTutorial>> {
  return guardar('POST', { ...nuevo });
}

/** Escribe encima del título, el vídeo y la coincidencia. La tablatura solo viaja al cambiar de pista. */
export function retocarTutorial(
  resumen: ResumenDeTutorial & { readonly fichero?: string },
): Promise<Traido<ResumenDeTutorial>> {
  return guardar('PUT', { ...resumen });
}

export async function borrarTutorial(id: string): Promise<Traido<true>> {
  const traido = await pedir(RUTA, { method: 'DELETE', body: JSON.stringify({ id }) });
  return traido.ok ? { ok: true, valor: true } : traido;
}
