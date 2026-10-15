import { getTableColumns, is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { levantarBaseDePrueba, type BaseDePrueba } from './db/para-tests';
import * as schema from './db/schema';
import { CADA_TABLA, type LoQueSeHace } from './mis-datos';
import type * as MisDatos from './mis-datos';
import type * as Users from './users';

/**
 * «Descargar mis datos»: que salga todo lo de una cuenta, nada de otra, y ningún
 * secreto.
 *
 * La primera mitad no necesita base: lee el esquema y comprueba que cada tabla
 * tiene su decisión. **Es el test que impide olvidar una tabla nueva**: quien
 * añada una a `schema.ts` lo verá fallar hasta que diga en `mis-datos.ts` si se
 * exporta o por qué no es de nadie.
 */

const TABLAS = Object.entries(schema).filter(([, valor]) => is(valor, PgTable)) as [
  string,
  PgTable,
][];

/** Una columna con pinta de secreto, por su nombre en el código o en Postgres. */
const PINTA_DE_SECRETO = /hash|token|secret|password|contrasena|huella|vale/i;

describe('cada tabla del esquema', () => {
  it('tiene su decisión en `CADA_TABLA`, y no hay decisiones de tablas que no existen', () => {
    expect(TABLAS.length).toBeGreaterThan(0);
    expect(Object.keys(CADA_TABLA).sort()).toEqual(TABLAS.map(([nombre]) => nombre).sort());
  });

  it.each(TABLAS)('%s: si apunta a una cuenta, se exporta', (nombre, tabla) => {
    const decision = CADA_TABLA[nombre as keyof typeof CADA_TABLA] as LoQueSeHace;
    const apuntaAUsers = getTableConfig(tabla).foreignKeys.some(
      (clave) => getTableConfig(clave.reference().foreignTable).name === 'users',
    );
    const tieneUsuario = Object.keys(getTableColumns(tabla)).includes('userId');
    if (apuntaAUsers || tieneUsuario || nombre === 'users') {
      expect(decision.se, `${nombre} guarda cosas de una cuenta`).toBe('exporta');
    }
  });

  it.each(TABLAS)(
    '%s: lo que se quita existe, y todo lo que parece secreto se quita',
    (nombre, tabla) => {
      const decision = CADA_TABLA[nombre as keyof typeof CADA_TABLA] as LoQueSeHace;
      if (decision.se === 'no-es-de-nadie') {
        expect(decision.porque.length).toBeGreaterThan(20);
        return;
      }
      const columnas = getTableColumns(tabla);
      for (const quitada of decision.sin) {
        expect(Object.keys(columnas), `${nombre}.${quitada} no existe`).toContain(quitada);
      }
      for (const [clave, columna] of Object.entries(columnas)) {
        if (PINTA_DE_SECRETO.test(clave) || PINTA_DE_SECRETO.test(columna.name)) {
          expect(decision.sin, `${nombre}.${clave} parece un secreto`).toContain(clave);
        }
      }
    },
  );
});

let base: BaseDePrueba;
let datos: typeof MisDatos;
let users: typeof Users;

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  datos = await import('./mis-datos');
  users = await import('./users');
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  await base.limpiar();
  process.env['AUTH_SECRET'] = 'un-secreto-de-pruebas-con-largo-de-sobra';
});

async function cuenta(email: string): Promise<string> {
  const result = await users.createUser({ mayorDe14: true, email, password: 'unaContrasenaLarga' });
  if (result.kind !== 'ok') {
    throw new Error(result.kind);
  }
  return result.user.id;
}

/** Una fila en cada tabla de la cuenta, con algo reconocible dentro. */
async function llenar(userId: string, email: string, marca: string): Promise<void> {
  const { db } = await import('./db/client');
  const { huellaDelCorreo } = await import('./ai-usage');
  const { seudonimo } = await import('./metricas');
  const base = db()!;
  await base.insert(schema.progress).values({ userId, data: { marca } });
  await base.insert(schema.songs).values({ userId, name: `canción ${marca}`, data: { marca } });
  await base
    .insert(schema.aiUsage)
    .values({ userId, month: '2026-10', count: 3, day: '2026-10-15', dayCount: 1 });
  await base
    .insert(schema.aiUsoHeredado)
    .values({ huella: huellaDelCorreo(email), month: '2026-10', count: 7 });
  await base.insert(schema.passwordResets).values({
    userId,
    tokenHash: `vale-secreto-${marca}`,
    expiresAt: new Date('2026-10-15T12:00:00Z'),
  });
  await base.insert(schema.rateLimits).values({
    key: `canciones:cuenta:${userId}`,
    windowStart: new Date('2026-10-15T12:00:00Z'),
    count: 2,
  });
  const visitante = seudonimo('cuenta', userId);
  await base
    .insert(schema.metricasVisitantes)
    .values({ visitante, primerDia: '2026-10-01', ultimoDia: '2026-10-15' });
  await base.insert(schema.metricasDias).values({ visitante, dia: '2026-10-15' });
}

describe('lo que sale', () => {
  it('trae todo lo de la cuenta, con qué es cada cosa y cuándo se sacó', async () => {
    const id = await cuenta('ana@example.com');
    await llenar(id, 'ana@example.com', 'ana');

    const sacado = await datos.misDatos(
      { userId: id, email: 'ana@example.com' },
      new Date('2026-10-15T13:00:00Z'),
    );

    expect(sacado?.sacadoEl).toBe('2026-10-15T13:00:00.000Z');
    const d = sacado!.datos;
    expect(d['cuenta']?.filas).toEqual([
      expect.objectContaining({ id, email: 'ana@example.com', plan: 'gratis' }),
    ]);
    expect(d['avance']?.filas).toEqual([expect.objectContaining({ data: { marca: 'ana' } })]);
    expect(d['canciones']?.filas).toEqual([expect.objectContaining({ name: 'canción ana' })]);
    expect(d['usoDeLaIa']?.filas).toEqual([
      expect.objectContaining({ month: '2026-10', count: 3 }),
    ]);
    expect(d['usoDeLaIaDeUnaCuentaBorrada']?.filas).toEqual([{ month: '2026-10', count: 7 }]);
    expect(d['valesPorCorreo']?.filas).toEqual([expect.objectContaining({ usedAt: null })]);
    expect(d['topesDeFrecuencia']?.filas).toEqual([
      expect.objectContaining({ para: 'canciones', count: 2 }),
    ]);
    expect(d['visitas']?.filas).toEqual([{ primerDia: '2026-10-01', ultimoDia: '2026-10-15' }]);
    expect(d['diasQueEntraste']?.filas).toEqual([{ dia: '2026-10-15' }]);
    for (const seccion of Object.values(d)) {
      expect(seccion.queEs.length).toBeGreaterThan(20);
    }
    expect(sacado!.loQueNoVa.join(' ')).toMatch(/audio/);
  });

  it('no trae ni la contraseña cifrada, ni la huella del vale, ni claves con el identificador', async () => {
    const id = await cuenta('ana@example.com');
    await llenar(id, 'ana@example.com', 'ana');
    const { db } = await import('./db/client');
    const [fila] = await db()!.select().from(schema.users);

    const texto = JSON.stringify(await datos.misDatos({ userId: id, email: 'ana@example.com' }));

    expect(texto).not.toContain(fila!.passwordHash);
    expect(texto).not.toContain('passwordHash');
    expect(texto).not.toContain('vale-secreto-ana');
    expect(texto).not.toContain('tokenHash');
    expect(texto).not.toContain(`canciones:cuenta:`);
  });

  it('no trae nada de otra cuenta, ni sus topes de entrar con la dirección de otro', async () => {
    const ana = await cuenta('ana@example.com');
    const bea = await cuenta('bea@example.com');
    await llenar(ana, 'ana@example.com', 'ana');
    await llenar(bea, 'bea@example.com', 'bea');
    const { db } = await import('./db/client');
    await db()!
      .insert(schema.rateLimits)
      .values({ key: 'entrar:correo:loquesea', windowStart: new Date(), count: 1 });

    const texto = JSON.stringify(await datos.misDatos({ userId: ana, email: 'ana@example.com' }));

    expect(texto).not.toContain('bea@example.com');
    expect(texto).not.toContain('canción bea');
    expect(texto).not.toContain(bea);
    expect(texto).not.toContain('entrar');
  });

  it('trae los topes de la IA y de confirmar el correo, y ninguno de otra cuenta', async () => {
    // Los dos escribían `ia:userId` y `verificar:userId`, y la descarga solo
    // buscaba `:cuenta:userId`: quedaban fuera filas con tu identificador.
    const { claveDeCuenta } = await import('./rate-limit');
    const { db } = await import('./db/client');
    const ana = await cuenta('ana@example.com');
    const bea = await cuenta('bea@example.com');
    const ahora = new Date('2026-10-15T12:00:00Z');
    await db()!
      .insert(schema.rateLimits)
      .values([
        { key: claveDeCuenta('ia', ana), windowStart: ahora, count: 4 },
        { key: claveDeCuenta('verificar', ana), windowStart: ahora, count: 2 },
        { key: claveDeCuenta('ia', bea), windowStart: ahora, count: 9 },
        // Lo que acaba en el identificador de Ana sin ser `:cuenta:` no es suyo.
        { key: `entrar:${ana}`, windowStart: ahora, count: 1 },
      ]);

    const sacado = await datos.misDatos({ userId: ana, email: 'ana@example.com' });

    const topes = sacado!.datos['topesDeFrecuencia']?.filas as { para: string; count: number }[];
    expect(
      topes.map(({ para, count }) => ({ para, count })).sort((a, b) => a.count - b.count),
    ).toEqual([
      { para: 'verificar', count: 2 },
      { para: 'ia', count: 4 },
    ]);
  });

  it('una cuenta sin nada más que la fila sale con las secciones vacías, no sin ellas', async () => {
    const id = await cuenta('ana@example.com');

    const sacado = await datos.misDatos({ userId: id, email: 'ana@example.com' });

    expect(sacado!.datos['canciones']?.filas).toEqual([]);
    expect(Object.keys(sacado!.datos)).toHaveLength(
      Object.values(CADA_TABLA).filter((t) => t.se === 'exporta').length,
    );
  });

  it('sin base de datos contesta nulo', async () => {
    const url = process.env['DATABASE_URL'];
    delete process.env['DATABASE_URL'];
    try {
      expect(await datos.misDatos({ userId: 'x', email: 'x@y.z' })).toBeNull();
    } finally {
      process.env['DATABASE_URL'] = url;
    }
  });
});
