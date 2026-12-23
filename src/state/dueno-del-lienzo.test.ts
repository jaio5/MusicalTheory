import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writtenBlock, type Arrangement } from '@core/music';

import { CapasEnIndexedDb } from './capas-guardadas';
import type * as Dueno from './dueno-del-lienzo';
import { claveDelLienzo, CLAVE_SIN_CUENTA, LienzosEnIndexedDb } from './session-storage';

/**
 * De quién es el lienzo: lo dice la cuenta y lo escucha el almacén del montaje.
 *
 * Cada test con el módulo recién cargado, porque guarda quién mira en una
 * variable del módulo y un test no puede heredar el dueño del anterior.
 */

let d: typeof Dueno;

beforeEach(async () => {
  vi.resetModules();
  d = await import('./dueno-del-lienzo');
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
});

afterEach(() => {
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
  delete (globalThis as { IDBKeyRange?: unknown }).IDBKeyRange;
});

const CANCION: Arrangement = {
  parts: [{ id: 'p', name: 'P', blocks: [writtenBlock('a', 'I', 4)], notes: [], bars: 4 }],
};

describe('quién mira', () => {
  it('no se sabe hasta que la cuenta lo dice', () => {
    expect(d.duenoDelLienzo()).toBeUndefined();

    d.ponerElDuenoDelLienzo(null);

    expect(d.duenoDelLienzo()).toBeNull();
  });

  it('avisa al cambiar, con el correo como lo guarda el servidor, y solo si cambia', () => {
    const oido = vi.fn();
    const dejar = d.alCambiarElDuenoDelLienzo(oido);

    d.ponerElDuenoDelLienzo(' Ana@Example.com');
    d.ponerElDuenoDelLienzo('ana@example.com');
    d.ponerElDuenoDelLienzo(null);
    dejar();
    d.ponerElDuenoDelLienzo('bea@example.com');

    expect(oido.mock.calls).toEqual([['ana@example.com'], [null]]);
  });
});

describe('olvidar el lienzo de una cuenta', () => {
  it('se lleva también sus capas grabadas, y deja las de los demás (adr/0279)', async () => {
    const capas = new CapasEnIndexedDb();
    const claveDeAna = (await claveDelLienzo('ana@example.com'))!;
    const capa = {
      id: 'a',
      nombre: 'Capa 1',
      samples: new Float32Array([0.5]),
      sampleRate: 48_000,
      segundos: 1,
      desfaseMs: 0,
      ajusteMs: 0,
      volumen: 1,
      suena: true,
      bpm: 100,
    };
    await capas.guardar(claveDeAna, capa, 0);
    await capas.guardar(CLAVE_SIN_CUENTA, capa, 0);

    await d.olvidarElLienzoDe('ana@example.com');

    expect(await capas.leer(claveDeAna)).toEqual([]);
    expect(await capas.leer(CLAVE_SIN_CUENTA)).toHaveLength(1);
  });

  it('primero para a quien lo guarda y después lo borra, dejando el de los demás', async () => {
    const lienzos = new LienzosEnIndexedDb();
    const claveDeAna = (await claveDelLienzo('ana@example.com'))!;
    await lienzos.de(claveDeAna).guardar(CANCION);
    await lienzos.de(CLAVE_SIN_CUENTA).guardar(CANCION);
    const orden: string[] = [];
    const dejar = d.alOlvidarUnaCuenta(async (correo) => {
      orden.push(`parar ${correo}`);
      // A esta altura todavía no se ha borrado: si quien guarda escribiera ahora,
      // el borrado de después se lo llevaría.
      orden.push((await lienzos.de(claveDeAna).leer()) === null ? 'ya borrado' : 'aún está');
    });

    await d.olvidarElLienzoDe('Ana@Example.com');
    dejar();

    expect(orden).toEqual(['parar ana@example.com', 'aún está']);
    expect(await lienzos.de(claveDeAna).leer()).toBeNull();
    expect(await lienzos.de(CLAVE_SIN_CUENTA).leer()).toEqual(CANCION);
  });

  it('sin `crypto.subtle` no hay nada guardado de la cuenta, y no borra el de sin cuenta', async () => {
    const lienzos = new LienzosEnIndexedDb();
    await lienzos.de(CLAVE_SIN_CUENTA).guardar(CANCION);
    const original = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
    try {
      await d.olvidarElLienzoDe('ana@example.com');
    } finally {
      Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true });
    }

    expect(await lienzos.de(CLAVE_SIN_CUENTA).leer()).toEqual(CANCION);
  });

  // La cuenta ya está borrada en el servidor: un navegador que no deja escribir
  // no puede convertir eso en un error delante de quien acaba de borrarse.
  it('si quien guarda falla, no lanza', async () => {
    d.alOlvidarUnaCuenta(() => Promise.reject(new Error('no')));

    await expect(d.olvidarElLienzoDe('ana@example.com')).resolves.toBeUndefined();
  });
});
