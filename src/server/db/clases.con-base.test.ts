import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { Database } from './client';
import { levantarBaseDePrueba, type BaseDePrueba } from './para-tests';
import * as schema from './schema';

/**
 * Las tablas del modo clase contra Postgres: que la migración 0009 las crea con
 * sus restricciones, y que borrar se lleva todo lo que cuelga.
 *
 * El esquema ya dice `on delete cascade` (`schema.test.ts`); esto comprueba que
 * la migración que se aplica de verdad dice lo mismo, que es lo que borra filas.
 * La integración continua lo repite contra Postgres 17 con el rol `caos_app`, que
 * hereda los permisos de las tablas nuevas sin `grant` a mano (adr/0117, adr/0121).
 */

let base: BaseDePrueba;
let db: Database;

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  const cliente = await import('./client');
  db = cliente.db()!;
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  await base.limpiar();
});

const TRIMESTRES = {
  inicio: '2026-09-01',
  finPrimero: '2026-12-22',
  finSegundo: '2027-03-20',
  fin: '2027-06-30',
};

async function profesor(email: string): Promise<string> {
  const [fila] = await db
    .insert(schema.users)
    .values({ email, passwordHash: 'no-es-una-contrasena' })
    .returning();
  return fila!.id;
}

/** Una clase con un alumno, y una fila en cada tabla que cuelga de los dos. */
async function claseLlena(profesorId: string, codigo: string) {
  const [clase] = await db
    .insert(schema.clases)
    .values({ profesorId, nombre: 'Lenguaje 1.º', codigo, ...TRIMESTRES })
    .returning();
  const [alumno] = await db
    .insert(schema.alumnosDeClase)
    .values({ claseId: clase!.id, alias: 'Ana', pinHuella: 'huella' })
    .returning();
  const [tarea] = await db
    .insert(schema.tareas)
    .values({ claseId: clase!.id, unidades: [], desde: '2026-11-01', hasta: '2026-11-06' })
    .returning();
  await db.insert(schema.tareasPara).values({ tareaId: tarea!.id, alumnoId: alumno!.id });
  await db.insert(schema.avanceDeAlumno).values({ alumnoId: alumno!.id, data: {} });
  await db
    .insert(schema.hitosDeAlumno)
    .values({ alumnoId: alumno!.id, unitId: 'e1-notas', leccion: 1, dia: '2026-11-03' });
  await db.insert(schema.simulacrosDeAlumno).values({
    alumnoId: alumno!.id,
    tareaId: tarea!.id,
    dia: '2026-11-04',
    notas: { media: 7 },
  });
  return { clase: clase!, alumno: alumno!, tarea: tarea! };
}

/** Cuántas filas quedan en cada tabla del modo clase. */
async function cuantas(): Promise<Record<string, number>> {
  const tablas = {
    clases: schema.clases,
    alumnos: schema.alumnosDeClase,
    avance: schema.avanceDeAlumno,
    hitos: schema.hitosDeAlumno,
    tareas: schema.tareas,
    tareasPara: schema.tareasPara,
    simulacros: schema.simulacrosDeAlumno,
  };
  const cuenta: Record<string, number> = {};
  for (const [nombre, tabla] of Object.entries(tablas)) {
    const [fila] = await db.select({ n: sql<number>`count(*)::int` }).from(tabla);
    cuenta[nombre] = fila!.n;
  }
  return cuenta;
}

const NADA = {
  clases: 0,
  alumnos: 0,
  avance: 0,
  hitos: 0,
  tareas: 0,
  tareasPara: 0,
  simulacros: 0,
};

describe('la migración del modo clase', () => {
  it('crea las siete tablas y deja escribir en todas', async () => {
    await claseLlena(await profesor('profe@example.com'), 'K7QM4XRT');

    expect(await cuantas()).toEqual({
      clases: 1,
      alumnos: 1,
      avance: 1,
      hitos: 1,
      tareas: 1,
      tareasPara: 1,
      simulacros: 1,
    });
  });

  it('el código es único entre clases', async () => {
    const id = await profesor('profe@example.com');
    await claseLlena(id, 'K7QM4XRT');

    await expect(
      db
        .insert(schema.clases)
        .values({ profesorId: id, nombre: 'otra', codigo: 'K7QM4XRT', ...TRIMESTRES }),
    ).rejects.toThrow();
  });

  it('el alias es único en su clase sin mirar mayúsculas, y se repite entre clases', async () => {
    const id = await profesor('profe@example.com');
    const { clase } = await claseLlena(id, 'K7QM4XRT');
    const otra = await claseLlena(id, 'ZZZZ0000');

    await expect(
      db.insert(schema.alumnosDeClase).values({ claseId: clase.id, alias: 'ANA', pinHuella: 'h' }),
    ).rejects.toThrow();
    expect(otra.alumno.alias).toBe('Ana');
  });

  it('una lección se apunta una vez: repetirla no la duplica ni le cambia el día', async () => {
    const { alumno } = await claseLlena(await profesor('profe@example.com'), 'K7QM4XRT');

    await db
      .insert(schema.hitosDeAlumno)
      .values({ alumnoId: alumno.id, unitId: 'e1-notas', leccion: 1, dia: '2026-12-01' })
      .onConflictDoNothing();

    const hitos = await db.select().from(schema.hitosDeAlumno);
    expect(hitos).toEqual([
      { alumnoId: alumno.id, unitId: 'e1-notas', leccion: 1, dia: '2026-11-03' },
    ]);
  });
});

describe('borrar en cascada', () => {
  it('quitar a un alumno se lleva su avance, sus hitos, sus tareas solo suyas y sus notas', async () => {
    const { alumno } = await claseLlena(await profesor('profe@example.com'), 'K7QM4XRT');

    await db.delete(schema.alumnosDeClase).where(eq(schema.alumnosDeClase.id, alumno.id));

    expect(await cuantas()).toEqual({ ...NADA, clases: 1, tareas: 1 });
  });

  it('borrar una tarea se lleva a quién iba y sus notas', async () => {
    const { tarea } = await claseLlena(await profesor('profe@example.com'), 'K7QM4XRT');

    await db.delete(schema.tareas).where(eq(schema.tareas.id, tarea.id));

    expect(await cuantas()).toEqual({ ...NADA, clases: 1, alumnos: 1, avance: 1, hitos: 1 });
  });

  it('borrar una clase deja cero filas en todo lo que cuelga, y no toca las de otra', async () => {
    const id = await profesor('profe@example.com');
    const { clase } = await claseLlena(id, 'K7QM4XRT');
    await claseLlena(id, 'ZZZZ0000');

    await db.delete(schema.clases).where(eq(schema.clases.id, clase.id));

    expect(await cuantas()).toEqual({
      clases: 1,
      alumnos: 1,
      avance: 1,
      hitos: 1,
      tareas: 1,
      tareasPara: 1,
      simulacros: 1,
    });
  });

  it('borrar al profesor se lleva sus clases y todo lo que cuelga de ellas', async () => {
    const id = await profesor('profe@example.com');
    await claseLlena(id, 'K7QM4XRT');
    await claseLlena(id, 'ZZZZ0000');

    await db.delete(schema.users).where(eq(schema.users.id, id));

    expect(await cuantas()).toEqual(NADA);
  });
});
