import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { IDBFactory } from 'fake-indexeddb';

import { pitchClassFromName, writtenBlock, type Arrangement } from '@core/music';

import {
  claveDelLienzo,
  CLAVE_SIN_CUENTA,
  createLosLienzos,
  createSessionStorage,
  IndexedDbLienzo,
  IndexedDbSessionStorage,
  LienzosEnIndexedDb,
  LienzosEnMemoria,
  MemoriaDelLienzo,
  MAX_PASOS_GUARDADOS,
  VERSION_DEL_LIENZO,
  MAX_STORED_SESSIONS,
  MemorySessionStorage,
  type StoredSession,
} from './session-storage';

/**
 * El almacén de verdad: IndexedDB.
 *
 * El otro test de esto prueba la regla de retención y el resumen de una línea,
 * que son matemática y cadenas. Lo que quedaba sin probar era **la mitad que
 * habla con el navegador**, y ahí está lo que se puede romper sin que nadie se
 * entere: que la sesión abierta se guarde encima de la anterior en vez de
 * duplicarse, que la poda borre de la base y no solo de la lista, y que cerrar
 * la conexión ocurra también cuando la operación falla.
 *
 * `fake-indexeddb` es la misma implementación que usa el navegador, en memoria.
 * No es un doble que conteste lo que le pidamos: si el código pide una
 * transacción mal, aquí falla igual.
 */

function sesion(id: string, savedAt: number, notas = ['A', 'C', 'E']): StoredSession {
  return {
    id,
    savedAt,
    key: { tonic: pitchClassFromName('A'), mode: 'minor' },
    scaleId: 'minorPentatonic',
    notes: notas,
    chords: ['Am'],
  };
}

let almacen: IndexedDbSessionStorage;

/**
 * Cuántas filas hay **en la base**, sin pasar por `list()`.
 *
 * Hace falta porque `list()` viene podada al tope: preguntándole a ella, el
 * tope se cumple siempre aunque debajo hubiera mil sesiones. Es justo lo que
 * escondía que la poda no borraba nada.
 */
function cuantasHayEnLaBase(): Promise<number> {
  return new Promise((listo, fallo) => {
    const abrir = indexedDB.open('caos-ordenado');
    abrir.onsuccess = () => {
      const db = abrir.result;
      const cuenta = db.transaction('sessions', 'readonly').objectStore('sessions').count();
      cuenta.onsuccess = () => {
        listo(cuenta.result);
        db.close();
      };
      cuenta.onerror = () => fallo(cuenta.error);
    };
    abrir.onerror = () => fallo(abrir.error);
  });
}

beforeEach(() => {
  // Una base nueva por test: sin esto, lo guardado en uno aparece en el siguiente.
  globalThis.indexedDB = new IDBFactory();
  almacen = new IndexedDbSessionStorage();
});

afterEach(() => {
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

describe('guardar y recuperar', () => {
  it('lo guardado se recupera entero', async () => {
    const una = sesion('a', 1000);

    await almacen.save(una);

    expect(await almacen.list()).toEqual([una]);
  });

  it('la base se crea sola la primera vez', async () => {
    // Nadie ejecuta migraciones aquí: si el `onupgradeneeded` no crea el almacén,
    // la primera sesión de cualquiera se pierde con un error de transacción.
    expect(await almacen.list()).toEqual([]);
  });

  it('guardar la misma sesion otra vez la actualiza, no la duplica', async () => {
    // Es lo que pasa mientras se toca: la sesión abierta se guarda cada poco.
    await almacen.save(sesion('a', 1000, ['A']));
    await almacen.save(sesion('a', 2000, ['A', 'C', 'E']));

    const guardadas = await almacen.list();

    expect(guardadas).toHaveLength(1);
    expect(guardadas[0]!.notes).toEqual(['A', 'C', 'E']);
  });

  it('las mas recientes primero', async () => {
    await almacen.save(sesion('vieja', 1000));
    await almacen.save(sesion('nueva', 5000));

    expect((await almacen.list()).map((s) => s.id)).toEqual(['nueva', 'vieja']);
  });
});

describe('la poda', () => {
  it('borra de la base, no solo de la lista', async () => {
    // Si solo se filtrara al listar, la base crecería sin tope con cada sesión y
    // nadie lo vería hasta que el navegador se quejara del espacio.
    for (let i = 0; i < MAX_STORED_SESSIONS + 5; i += 1) {
      await almacen.save(sesion(`s${i}`, i * 1000));
    }

    // Se mira **la base**, no `list()`: la lista viene podada al tope, así que
    // preguntándole a ella el tope se cumple aunque debajo hubiera mil.
    expect(await cuantasHayEnLaBase()).toBe(MAX_STORED_SESSIONS);

    const todas = await almacen.list();
    expect(todas).toHaveLength(MAX_STORED_SESSIONS);
    expect(todas.map((s) => s.id)).not.toContain('s0');
  });
});

describe('borrar', () => {
  it('una sola', async () => {
    await almacen.save(sesion('a', 1000));
    await almacen.save(sesion('b', 2000));

    await almacen.remove('a');

    expect((await almacen.list()).map((s) => s.id)).toEqual(['b']);
  });

  it('una que no esta no es un error', async () => {
    await expect(almacen.remove('no-existe')).resolves.toBeUndefined();
  });

  it('todas', async () => {
    await almacen.save(sesion('a', 1000));
    await almacen.save(sesion('b', 2000));

    await almacen.clear();

    expect(await almacen.list()).toEqual([]);
  });
});

describe('cual se usa segun donde se ejecute', () => {
  it('con IndexedDB, la de verdad', () => {
    expect(createSessionStorage()).toBeInstanceOf(IndexedDbSessionStorage);
  });

  it('sin IndexedDB, la de memoria', () => {
    // Es lo que pasa al renderizar en el servidor: sin esto, cada pantalla que
    // lea sesiones reventaría antes de llegar al navegador.
    delete (globalThis as { indexedDB?: unknown }).indexedDB;

    expect(createSessionStorage()).toBeInstanceOf(MemorySessionStorage);
  });
});

describe('cuando la base falla', () => {
  /**
   * Un error de IndexedDB no puede quedarse en silencio: quien guarda tiene que
   * enterarse de que no se ha guardado. Se provoca con algo que el navegador no
   * sabe clonar —una función—, que es lo que pasa de verdad cuando se cuela un
   * objeto raro en la sesión.
   */
  it('guardar algo que no se puede clonar se cuenta', async () => {
    const rara = { ...sesion('rara', 1000), notes: [() => 0] } as unknown as StoredSession;

    await expect(almacen.save(rara)).rejects.toThrow();
  });

  /**
   * Y una sesión sin identificador tampoco entra: la base la guarda por su `id`,
   * y sin él la petición falla. Lo que importa es que el fallo llegue a quien
   * llamó y no se quede en un `onerror` que nadie escucha.
   */
  it('una sesion sin identificador se rechaza', async () => {
    const sinId = { ...sesion('x', 1000), id: undefined } as unknown as StoredSession;

    await expect(almacen.save(sinId)).rejects.toBeDefined();
  });
});

/** Una canción corta: dos acordes y una nota. */
const CANCION: Arrangement = {
  parts: [
    {
      id: 'estrofa',
      name: 'Estrofa',
      blocks: [writtenBlock('a', 'I', 4), writtenBlock('b', 'vi', 4, 'minor7')],
      notes: [{ id: 'n', offset: 4, start: 1, length: 1 }],
      bars: 4,
    },
  ],
};

/** Escribe tal cual en el almacén del lienzo, para probar qué pasa con lo raro. */
function escribirEnElLienzo(valor: unknown): Promise<void> {
  return new Promise((listo, fallo) => {
    // En la versión de hoy, con sus tres almacenes: abrirla en una anterior
    // falla en cuanto la aplicación la ha abierto antes.
    const abrir = indexedDB.open('caos-ordenado', 3);
    abrir.onupgradeneeded = () => {
      abrir.result.createObjectStore('sessions', { keyPath: 'id' });
      abrir.result.createObjectStore('lienzo');
      abrir.result.createObjectStore('capas');
    };
    abrir.onsuccess = () => {
      const db = abrir.result;
      const poner = db
        .transaction('lienzo', 'readwrite')
        .objectStore('lienzo')
        .put(valor, 'actual');
      poner.onsuccess = () => {
        db.close();
        listo();
      };
      poner.onerror = () => fallo(poner.error);
    };
    abrir.onerror = () => fallo(abrir.error);
  });
}

/**
 * El lienzo de componer, guardado en el navegador.
 *
 * Existe porque la canción se perdía al recargar sin plan. Lo que se prueba aquí
 * es la mitad que habla con IndexedDB: que lo guardado vuelva entero, que subir
 * la versión de la base no se lleve las sesiones y que lo raro no tumbe nada.
 */
describe('el lienzo guardado', () => {
  it('lo guardado vuelve entero', async () => {
    const lienzo = new IndexedDbLienzo();

    await lienzo.guardar(CANCION);

    expect(await lienzo.leer()).toEqual(CANCION);
  });

  it('sin nada guardado, nada', async () => {
    expect(await new IndexedDbLienzo().leer()).toBeNull();
  });

  it('guardar otra vez pisa lo de antes: hay un solo lienzo', async () => {
    const lienzo = new IndexedDbLienzo();
    await lienzo.guardar(CANCION);
    await lienzo.guardar({ parts: [] });

    expect(await lienzo.leer()).toEqual({ parts: [] });
  });

  /**
   * Quien venía de la versión 1 de la base tiene sus sesiones dentro. Subir a
   * la 2 para meter el lienzo no puede llevárselas: `onupgradeneeded` crea lo
   * que falta y no toca lo que hay.
   */
  it('subir la base de versión no borra las sesiones', async () => {
    await new Promise<void>((listo, fallo) => {
      const abrir = indexedDB.open('caos-ordenado', 1);
      abrir.onupgradeneeded = () => {
        abrir.result.createObjectStore('sessions', { keyPath: 'id' }).put(sesion('de-antes', 1000));
      };
      abrir.onsuccess = () => {
        abrir.result.close();
        listo();
      };
      abrir.onerror = () => fallo(abrir.error);
    });

    await new IndexedDbLienzo().guardar(CANCION);

    expect((await almacen.list()).map((s) => s.id)).toEqual(['de-antes']);
    expect(await new IndexedDbLienzo().leer()).toEqual(CANCION);
  });

  // Lo de otra versión, o basura en la clave, no se lee: `/componer` tiene que
  // abrir aunque el navegador guarde cualquier cosa.
  it.each([
    ['basura', 'texto'],
    ['una lista', []],
    ['nulo', null],
    ['otra versión', { version: VERSION_DEL_LIENZO + 1, arrangement: CANCION }],
    ['sin montaje', { version: VERSION_DEL_LIENZO }],
  ])('%s no se lee', async (_, valor) => {
    await escribirEnElLienzo(valor);

    expect(await new IndexedDbLienzo().leer()).toBeNull();
  });

  it('en memoria hace lo mismo, y lo leído es una copia', async () => {
    const lienzo = new MemoriaDelLienzo();
    expect(await lienzo.leer()).toBeNull();

    const cancion = structuredClone(CANCION);
    await lienzo.guardar(cancion);
    (cancion.parts as unknown[]).length = 0;

    expect(await lienzo.leer()).toEqual(CANCION);
  });

  /** El deshacer va en la misma ficha que el lienzo (adr/0243). */
  it.each([
    ['en IndexedDB', () => new IndexedDbLienzo()],
    ['en memoria', () => new MemoriaDelLienzo()],
  ])('%s: los pasos del deshacer vuelven con él, el último primero', async (_, crear) => {
    const lienzo = crear();
    expect(await lienzo.leerElDeshacer()).toEqual([]);

    await lienzo.guardar(CANCION, [{ parts: [] }, CANCION]);

    expect(await lienzo.leer()).toEqual(CANCION);
    expect(await lienzo.leerElDeshacer()).toEqual([{ parts: [] }, CANCION]);
  });

  it('guardado sin pasos, o antes de que se guardaran, no hay deshacer', async () => {
    const lienzo = new IndexedDbLienzo();
    await lienzo.guardar(CANCION);
    expect(await lienzo.leerElDeshacer()).toEqual([]);

    await escribirEnElLienzo({ version: VERSION_DEL_LIENZO, arrangement: CANCION });
    expect(await lienzo.leerElDeshacer()).toEqual([]);
  });

  it('un paso que no se entiende se cae sin llevarse a los demás, y no se leen más de veinte', async () => {
    await escribirEnElLienzo({
      version: VERSION_DEL_LIENZO,
      arrangement: CANCION,
      atras: ['basura', CANCION, null],
    });
    expect(await new IndexedDbLienzo().leerElDeshacer()).toEqual([CANCION]);

    await escribirEnElLienzo({
      version: VERSION_DEL_LIENZO,
      arrangement: CANCION,
      atras: new Array(30).fill(CANCION),
    });
    expect(await new IndexedDbLienzo().leerElDeshacer()).toHaveLength(MAX_PASOS_GUARDADOS);
  });

  it('sin un lienzo que valga tampoco hay pasos: no se deshace hacia lo que no se leyó', async () => {
    await escribirEnElLienzo({
      version: VERSION_DEL_LIENZO + 1,
      arrangement: CANCION,
      atras: [CANCION],
    });

    expect(await new IndexedDbLienzo().leerElDeshacer()).toEqual([]);
  });

  it('con IndexedDB, el de verdad; sin ella, el de memoria', () => {
    expect(createLosLienzos()).toBeInstanceOf(LienzosEnIndexedDb);
    expect(createLosLienzos().de('x')).toBeInstanceOf(IndexedDbLienzo);

    delete (globalThis as { indexedDB?: unknown }).indexedDB;
    expect(createLosLienzos()).toBeInstanceOf(LienzosEnMemoria);
    expect(createLosLienzos().de('x')).toBeInstanceOf(MemoriaDelLienzo);
  });
});

/**
 * Un lienzo por quien mira, para que un navegador compartido no enseñe la
 * canción de otro. Aquí, que las claves no se pisan y que borrar una se lleva
 * solo la suya.
 */
describe('los lienzos de cada cual', () => {
  it.each([
    ['en IndexedDB', () => new LienzosEnIndexedDb()],
    ['en memoria', () => new LienzosEnMemoria()],
  ])('%s: cada clave tiene el suyo, y borrar uno deja los demás', async (_, crear) => {
    const lienzos = crear();
    const otra: Arrangement = { parts: [{ ...CANCION.parts[0]!, id: 'otra' }] };
    await lienzos.de('cuenta:ana').guardar(CANCION);
    await lienzos.de(CLAVE_SIN_CUENTA).guardar(otra);

    expect(await lienzos.de('cuenta:ana').leer()).toEqual(CANCION);
    expect(await lienzos.de('cuenta:bea').leer()).toBeNull();

    await lienzos.borrar('cuenta:ana');

    expect(await lienzos.de('cuenta:ana').leer()).toBeNull();
    expect(await lienzos.de(CLAVE_SIN_CUENTA).leer()).toEqual(otra);
  });

  it('sin cuenta es la clave de siempre: lo de antes de separarlos sigue ahí', async () => {
    await escribirEnElLienzo({ version: VERSION_DEL_LIENZO, arrangement: CANCION });

    expect(await claveDelLienzo(null)).toBe('actual');
    expect(await new LienzosEnIndexedDb().de(CLAVE_SIN_CUENTA).leer()).toEqual(CANCION);
  });

  it('la de una cuenta es una huella del correo, el mismo escrito como se escriba', async () => {
    const clave = await claveDelLienzo('Ana@Example.com ');

    expect(clave).toMatch(/^cuenta:[0-9a-f]{32}$/);
    expect(clave).not.toContain('ana');
    expect(await claveDelLienzo('ana@example.com')).toBe(clave);
    expect(await claveDelLienzo('bea@example.com')).not.toBe(clave);
  });

  // Fuera de https no hay `crypto.subtle`: antes que el correo en claro, nada.
  it('sin `crypto.subtle` una cuenta no tiene clave, y sin cuenta sí', async () => {
    const original = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
    try {
      expect(await claveDelLienzo('ana@example.com')).toBeNull();
      expect(await claveDelLienzo(null)).toBe(CLAVE_SIN_CUENTA);
    } finally {
      Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true });
    }
  });
});
