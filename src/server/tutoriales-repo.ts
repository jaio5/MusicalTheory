/**
 * Las canciones para seguir, en Postgres.
 *
 * El mismo trato que `songs-repo.ts`: una fila por canción, el dueño se
 * comprueba en la misma sentencia que lee o escribe, y sin base todo contesta
 * «no se pudo» en vez de romper.
 *
 * Lo que cambia es que **la lista no trae la tablatura**. Es lo único que pesa
 * —hasta cien kilobytes por fila—, y para pintar treinta títulos no hace falta
 * leer tres megas: se pide aparte, al abrir una.
 */

import { and, count, desc, eq } from 'drizzle-orm';

import {
  MAX_TUTORIALES,
  type PuntoDeCoincidencia,
  type ResumenDeTutorial,
  type Tutorial,
} from '@core/tutorial';

import { db } from './db/client';
import { tutoriales, users } from './db/schema';
import { isSongId } from './songs-repo';

export type GuardarTutorial =
  | { readonly kind: 'ok'; readonly tutorial: ResumenDeTutorial }
  | { readonly kind: 'no-existe' }
  | { readonly kind: 'llena' }
  | { readonly kind: 'error' };

const RESUMEN = {
  id: tutoriales.id,
  titulo: tutoriales.titulo,
  video: tutoriales.video,
  inicioMs: tutoriales.inicioMs,
  ritmoMilesimas: tutoriales.ritmoMilesimas,
  puntos: tutoriales.puntos,
  updatedAt: tutoriales.updatedAt,
} as const;

interface FilaDeResumen {
  readonly id: string;
  readonly titulo: string;
  readonly video: string;
  readonly inicioMs: number;
  readonly ritmoMilesimas: number;
  readonly puntos: readonly PuntoDeCoincidencia[];
  readonly updatedAt: Date;
}

function resumenDe(fila: FilaDeResumen): ResumenDeTutorial {
  return {
    id: fila.id,
    titulo: fila.titulo,
    video: fila.video,
    inicioMs: fila.inicioMs,
    ritmo: fila.ritmoMilesimas / 1000,
    updatedAt: fila.updatedAt.getTime(),
    ...(fila.puntos.length > 0 && { puntos: fila.puntos }),
  };
}

function columnasDe(tutorial: ResumenDeTutorial) {
  return {
    titulo: tutorial.titulo,
    video: tutorial.video,
    inicioMs: Math.round(tutorial.inicioMs),
    ritmoMilesimas: Math.round(tutorial.ritmo * 1000),
    puntos: tutorial.puntos ?? [],
  };
}

/** Las de una cuenta, la última tocada primero y sin tablatura. Nulo si no se pudo leer. */
export async function listarTutoriales(userId: string): Promise<ResumenDeTutorial[] | null> {
  const base = db();
  if (base === null) {
    return null;
  }
  try {
    const filas = await base
      .select(RESUMEN)
      .from(tutoriales)
      .where(eq(tutoriales.userId, userId))
      .orderBy(desc(tutoriales.updatedAt))
      .limit(MAX_TUTORIALES);
    return filas.map(resumenDe);
  } catch {
    return null;
  }
}

export type LeerTutorial =
  | { readonly kind: 'ok'; readonly tutorial: Tutorial }
  | { readonly kind: 'no-existe' }
  | { readonly kind: 'error' };

/** Una entera, con su tablatura. */
export async function leerTutorial(userId: string, id: unknown): Promise<LeerTutorial> {
  const base = db();
  if (base === null) {
    return { kind: 'error' };
  }
  if (!isSongId(id)) {
    return { kind: 'no-existe' };
  }
  try {
    const [fila] = await base
      .select({ ...RESUMEN, fichero: tutoriales.fichero })
      .from(tutoriales)
      .where(and(eq(tutoriales.id, id), eq(tutoriales.userId, userId)));
    return fila === undefined
      ? { kind: 'no-existe' }
      : { kind: 'ok', tutorial: { ...resumenDe(fila), fichero: fila.fichero } };
  } catch {
    return { kind: 'error' };
  }
}

/**
 * Guarda una nueva, si cabe.
 *
 * Contar e insertar van en una transacción con la fila de la cuenta bloqueada,
 * como las canciones: sin eso, dos guardados a la vez leen los dos «quedan
 * sitios» y entran los dos.
 */
export async function crearTutorial(userId: string, tutorial: Tutorial): Promise<GuardarTutorial> {
  const base = db();
  if (base === null) {
    return { kind: 'error' };
  }
  try {
    return await base.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const [hay] = await tx
        .select({ total: count() })
        .from(tutoriales)
        .where(eq(tutoriales.userId, userId));
      // `count()` siempre da una fila: el cero de respaldo es para el tipo.
      /* v8 ignore next -- una consulta de `count()` sin agrupar no devuelve cero filas */
      if ((hay?.total ?? 0) >= MAX_TUTORIALES) {
        return { kind: 'llena' } as const;
      }
      const [fila] = await tx
        .insert(tutoriales)
        .values({ userId, ...columnasDe(tutorial), fichero: tutorial.fichero })
        .returning(RESUMEN);
      /* v8 ignore next 3 -- un `insert ... returning` que no falla devuelve su fila */
      if (fila === undefined) {
        return { kind: 'error' } as const;
      }
      return { kind: 'ok', tutorial: resumenDe(fila) } as const;
    });
  } catch {
    return { kind: 'error' };
  }
}

/**
 * Escribe encima del título, el vídeo y la coincidencia. **La tablatura solo se
 * toca si viene**: corregir cuándo empieza no tiene que volver a subir cien
 * kilobytes, y cambiar de pista sí la trae, con la nueva delante (adr/0240).
 */
export async function retocarTutorial(
  userId: string,
  tutorial: ResumenDeTutorial & { readonly fichero?: string },
): Promise<GuardarTutorial> {
  const base = db();
  if (base === null) {
    return { kind: 'error' };
  }
  if (!isSongId(tutorial.id)) {
    return { kind: 'no-existe' };
  }
  try {
    const [fila] = await base
      .update(tutoriales)
      .set({
        ...columnasDe(tutorial),
        ...(tutorial.fichero !== undefined && { fichero: tutorial.fichero }),
        updatedAt: new Date(),
      })
      .where(and(eq(tutoriales.id, tutorial.id), eq(tutoriales.userId, userId)))
      .returning(RESUMEN);
    return fila === undefined ? { kind: 'no-existe' } : { kind: 'ok', tutorial: resumenDe(fila) };
  } catch {
    return { kind: 'error' };
  }
}

export type BorrarTutorial = 'ok' | 'no-existe' | 'error';

export async function borrarTutorial(userId: string, id: unknown): Promise<BorrarTutorial> {
  const base = db();
  if (base === null) {
    return 'error';
  }
  if (!isSongId(id)) {
    return 'no-existe';
  }
  try {
    const filas = await base
      .delete(tutoriales)
      .where(and(eq(tutoriales.id, id), eq(tutoriales.userId, userId)))
      .returning({ id: tutoriales.id });
    return filas.length === 0 ? 'no-existe' : 'ok';
  } catch {
    return 'error';
  }
}
