import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_CAPAS } from '@core/music';

import { useCapas, type Capa } from './capas';
import {
  CapasEnIndexedDb,
  CapasEnMemoria,
  createAlmacenDeCapas,
  lasCapasDeQuienMira,
  leerCapaGuardada,
  seguirGuardando,
  VERSION_DE_LAS_CAPAS,
  type AlmacenDeCapas,
} from './capas-guardadas';
import { openDatabase } from './session-storage';

/**
 * Las capas, guardadas en este navegador (adr/0279): cada una bajo la clave de
 * quien mira, su sonido aparte de su ficha, y lo que no se entiende no se lee.
 *
 * `fake-indexeddb` es la misma implementación que usa el navegador, en memoria.
 */

const capa = (id: string, cambios: Partial<Capa> = {}): Capa => ({
  id,
  nombre: `Capa ${id}`,
  samples: new Float32Array([0, 0.5, -0.5, 0.25]),
  sampleRate: 48_000,
  segundos: 12,
  desfaseMs: 2400,
  ajusteMs: 0,
  volumen: 1,
  suena: true,
  bpm: 100,
  ...cambios,
});

const acciones = () => useCapas.getState().acciones;
const enMemoria = () => useCapas.getState().capas;
/** Lo pendiente: las promesas de la fila de guardado. */
const pasar = () => new Promise((listo) => setTimeout(listo, 20));

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
  acciones().vaciar();
  acciones().avisarDeQueNoSeGuardan(false);
});

afterEach(() => {
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
  delete (globalThis as { IDBKeyRange?: unknown }).IDBKeyRange;
  acciones().vaciar();
});

describe.each([
  ['en IndexedDB', () => new CapasEnIndexedDb()],
  ['en memoria', () => new CapasEnMemoria()],
])('el almacén %s', (_nombre, crear) => {
  let almacen: AlmacenDeCapas;
  beforeEach(() => {
    almacen = crear();
  });

  it('lo guardado vuelve con su sonido y su ficha, en su orden', async () => {
    await almacen.guardar('actual', capa('b', { volumen: 0.4 }), 1);
    await almacen.guardar('actual', capa('a'), 0);

    const leidas = await almacen.leer('actual');

    expect(leidas.map((una) => una.id)).toEqual(['a', 'b']);
    expect(leidas[1]).toMatchObject({ nombre: 'Capa b', volumen: 0.4, bpm: 100, desfaseMs: 2400 });
    expect(leidas[1]).not.toHaveProperty('orden');
    expect(leidas[0]!.samples).toBeInstanceOf(Float32Array);
    expect(leidas[0]!.samples[1]).toBeCloseTo(0.5, 4);
  });

  it('cada clave tiene las suyas: lo de una cuenta no se lee desde otra', async () => {
    await almacen.guardar('cuenta:ana', capa('a'), 0);
    await almacen.guardar('actual', capa('b'), 0);

    expect((await almacen.leer('cuenta:ana')).map((una) => una.id)).toEqual(['a']);
    expect((await almacen.leer('actual')).map((una) => una.id)).toEqual(['b']);
    expect(await almacen.leer('cuenta:eva')).toEqual([]);
  });

  it('la ficha se cambia sin volver a escribir el sonido', async () => {
    await almacen.guardar('actual', capa('a'), 0);

    await almacen.guardarFicha(
      'actual',
      capa('a', { volumen: 0.2, suena: false, ajusteMs: 30 }),
      0,
    );

    expect(await almacen.leer('actual')).toMatchObject([
      { volumen: 0.2, suena: false, ajusteMs: 30 },
    ]);
  });

  it('quitar una se lleva su sonido y su ficha, y deja las otras', async () => {
    await almacen.guardar('actual', capa('a'), 0);
    await almacen.guardar('actual', capa('b'), 1);

    await almacen.quitar('actual', 'a');

    expect((await almacen.leer('actual')).map((una) => una.id)).toEqual(['b']);
  });

  it('vaciar borra las de esa clave y solo esas', async () => {
    await almacen.guardar('actual', capa('a'), 0);
    await almacen.guardar('cuenta:ana', capa('b'), 0);

    await almacen.vaciar('actual');

    expect(await almacen.leer('actual')).toEqual([]);
    expect(await almacen.leer('cuenta:ana')).toHaveLength(1);
  });

  it('una ficha sin su sonido no es una capa', async () => {
    await almacen.guardarFicha('actual', capa('a'), 0);

    expect(await almacen.leer('actual')).toEqual([]);
  });

  it('no se leen más de las que caben', async () => {
    for (let i = 0; i < MAX_CAPAS + 2; i += 1) {
      await almacen.guardar('actual', capa(`c${i}`), i);
    }

    expect(await almacen.leer('actual')).toHaveLength(MAX_CAPAS);
  });
});

describe('lo que hay en la base y no es una capa', () => {
  const sonido = new Int16Array([1, 2, 3]);
  const ficha = {
    version: VERSION_DE_LAS_CAPAS,
    id: 'a',
    nombre: 'Capa 1',
    sampleRate: 48_000,
    segundos: 1,
    desfaseMs: 0,
    ajusteMs: 0,
    volumen: 1,
    suena: true,
    bpm: 100,
    orden: 0,
  };

  it('la entera se lee', () => {
    expect(leerCapaGuardada(ficha, sonido)).toMatchObject({ id: 'a', orden: 0 });
  });

  it.each([
    ['nada', null, sonido],
    ['un texto', 'hola', sonido],
    ['otra versión', { ...ficha, version: VERSION_DE_LAS_CAPAS + 1 }, sonido],
    ['sin id', { ...ficha, id: 7 }, sonido],
    ['sin nombre', { ...ficha, nombre: null }, sonido],
    ['sin interruptor', { ...ficha, suena: 'sí' }, sonido],
    ['una frecuencia que no es un número', { ...ficha, sampleRate: Number.NaN }, sonido],
    ['sin duración', { ...ficha, segundos: '3' }, sonido],
    ['sin desfase', { ...ficha, desfaseMs: undefined }, sonido],
    ['sin ajuste', { ...ficha, ajusteMs: null }, sonido],
    ['sin volumen', { ...ficha, volumen: 'alto' }, sonido],
    ['sin tempo', { ...ficha, bpm: Number.POSITIVE_INFINITY }, sonido],
    ['sin orden', { ...ficha, orden: 'primero' }, sonido],
    ['un sonido que no son muestras', ficha, [1, 2, 3]],
    ['un sonido vacío', ficha, new Int16Array(0)],
  ])('%s no se lee', (_que, f, s) => {
    expect(leerCapaGuardada(f, s)).toBeNull();
  });

  it('basura en la base no tumba a las demás', async () => {
    const almacen = new CapasEnIndexedDb();
    await almacen.guardar('actual', capa('a'), 0);
    const db = await openDatabase();
    await new Promise<void>((listo) => {
      const poner = db.transaction('capas', 'readwrite').objectStore('capas');
      poner.put('basura', 'actual/rota/ficha');
      poner.put('más basura', 'actual/suelta');
      poner.transaction.oncomplete = () => listo();
    });
    db.close();

    expect((await almacen.leer('actual')).map((una) => una.id)).toEqual(['a']);
  });
});

describe('el almacén que toca', () => {
  it('con IndexedDB, ese; sin él, la memoria', () => {
    expect(createAlmacenDeCapas()).toBeInstanceOf(CapasEnIndexedDb);
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
    expect(createAlmacenDeCapas()).toBeInstanceOf(CapasEnMemoria);
  });
});

describe('seguir al almacén y guardar cada cambio', () => {
  const grabar = () =>
    acciones().anadir({
      samples: new Float32Array([0.5]),
      sampleRate: 48_000,
      segundos: 1,
      desfaseMs: 0,
      bpm: 100,
    });

  it('la capa nueva se guarda entera, y le pide al navegador que no la tire', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persist, persisted: async () => false } });
    const almacen = new CapasEnMemoria();
    const terminar = seguirGuardando(useCapas, almacen, 'actual');

    grabar();
    await terminar();

    expect(await almacen.leer('actual')).toHaveLength(1);
    expect(persist).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('mover el volumen escribe solo la ficha', async () => {
    const almacen = new CapasEnMemoria();
    const terminar = seguirGuardando(useCapas, almacen, 'actual');
    grabar();
    await pasar();
    const entera = vi.spyOn(almacen, 'guardar');
    const soloFicha = vi.spyOn(almacen, 'guardarFicha');

    acciones().ponerVolumen(enMemoria()[0]!.id, 0.3);
    await terminar();

    expect(entera).not.toHaveBeenCalled();
    expect(soloFicha).toHaveBeenCalledTimes(1);
    expect(await almacen.leer('actual')).toMatchObject([{ volumen: 0.3 }]);
  });

  it('quitar una la borra, y la que sube de sitio guarda su orden', async () => {
    const almacen = new CapasEnMemoria();
    const terminar = seguirGuardando(useCapas, almacen, 'actual');
    grabar();
    grabar();
    await pasar();
    const [primera, segunda] = enMemoria();

    acciones().quitar(primera!.id);
    await terminar();

    expect((await almacen.leer('actual')).map((una) => una.id)).toEqual([segunda!.id]);
  });

  it('lo que no cambia las capas no escribe nada', async () => {
    const almacen = new CapasEnMemoria();
    const soloFicha = vi.spyOn(almacen, 'guardarFicha');
    const terminar = seguirGuardando(useCapas, almacen, 'actual');

    acciones().avisarDeQueNoSeGuardan(false);
    await terminar();

    expect(soloFicha).not.toHaveBeenCalled();
  });

  it('después de terminar ya no guarda', async () => {
    const almacen = new CapasEnMemoria();
    const terminar = seguirGuardando(useCapas, almacen, 'actual');
    await terminar();

    grabar();
    await pasar();

    expect(await almacen.leer('actual')).toEqual([]);
  });

  it('si el navegador no deja escribir, lo dice; y cuando vuelve a dejar, lo retira', async () => {
    const almacen = new CapasEnMemoria();
    const guardar = vi.spyOn(almacen, 'guardar').mockRejectedValueOnce(new Error('sin sitio'));
    const terminar = seguirGuardando(useCapas, almacen, 'actual');

    grabar();
    await pasar();
    expect(useCapas.getState().noSeGuardan).toBe(true);
    // La capa sigue sonando: no se ha quitado de la memoria.
    expect(enMemoria()).toHaveLength(1);

    grabar();
    await terminar();
    expect(guardar).toHaveBeenCalledTimes(2);
    expect(useCapas.getState().noSeGuardan).toBe(false);
  });
});

describe('las capas de quien mira', () => {
  const grabar = () =>
    acciones().anadir({
      samples: new Float32Array([0.5]),
      sampleRate: 48_000,
      segundos: 1,
      desfaseMs: 0,
      bpm: 100,
    });

  it('al leer, las de memoria se cambian por las guardadas de esa clave', async () => {
    const almacen = new CapasEnMemoria();
    await almacen.guardar('cuenta:ana', capa('de-ana'), 0);
    const deQuienMira = lasCapasDeQuienMira(useCapas, almacen);
    grabar();

    await deQuienMira.seguir('cuenta:ana', 'leer');

    expect(enMemoria().map((una) => una.id)).toEqual(['de-ana']);
    // Y desde ahí se guarda en esa clave.
    acciones().ponerVolumen('de-ana', 0.5);
    await deQuienMira.soltar();
    expect(await almacen.leer('cuenta:ana')).toMatchObject([{ volumen: 0.5 }]);
  });

  it('si leer falla, se queda sin capas y sigue guardando las que se graben', async () => {
    const almacen = new CapasEnMemoria();
    vi.spyOn(almacen, 'leer').mockRejectedValueOnce(new Error('rota'));
    const deQuienMira = lasCapasDeQuienMira(useCapas, almacen);

    await deQuienMira.seguir('actual', 'leer');
    grabar();
    await deQuienMira.soltar();

    expect(await almacen.leer('actual')).toHaveLength(1);
  });

  it('al llevar, las de memoria se escriben en la clave nueva y se borran de la vieja', async () => {
    const almacen = new CapasEnMemoria();
    const deQuienMira = lasCapasDeQuienMira(useCapas, almacen);
    await deQuienMira.seguir('actual', 'leer');
    grabar();
    await pasar();

    await deQuienMira.seguir('cuenta:ana', 'llevar', 'actual');

    expect(enMemoria()).toHaveLength(1);
    expect(await almacen.leer('cuenta:ana')).toHaveLength(1);
    expect(await almacen.leer('actual')).toEqual([]);
  });

  it('llevar sin decir de dónde no borra nada', async () => {
    const almacen = new CapasEnMemoria();
    await almacen.guardar('actual', capa('a'), 0);
    const deQuienMira = lasCapasDeQuienMira(useCapas, almacen);

    await deQuienMira.seguir('cuenta:ana', 'llevar');

    expect(await almacen.leer('actual')).toHaveLength(1);
  });

  it('si llevarlas falla, lo dice y siguen sonando', async () => {
    const almacen = new CapasEnMemoria();
    vi.spyOn(almacen, 'guardar').mockRejectedValueOnce(new Error('sin sitio'));
    const deQuienMira = lasCapasDeQuienMira(useCapas, almacen);
    grabar();

    await deQuienMira.seguir('cuenta:ana', 'llevar', 'actual');

    expect(useCapas.getState().noSeGuardan).toBe(true);
    expect(enMemoria()).toHaveLength(1);
  });

  it('sin dónde guardar, leer las vacía y llevar las deja en la pestaña', async () => {
    const almacen = new CapasEnMemoria();
    const deQuienMira = lasCapasDeQuienMira(useCapas, almacen);
    grabar();

    await deQuienMira.seguir(null, 'llevar');
    expect(enMemoria()).toHaveLength(1);

    await deQuienMira.seguir(null, 'leer');
    expect(enMemoria()).toEqual([]);
  });

  it('olvidar vacía la memoria y borra las guardadas de esa clave', async () => {
    const almacen = new CapasEnMemoria();
    const deQuienMira = lasCapasDeQuienMira(useCapas, almacen);
    await deQuienMira.seguir('cuenta:ana', 'leer');
    grabar();
    await pasar();

    await deQuienMira.olvidar('cuenta:ana');

    expect(enMemoria()).toEqual([]);
    expect(await almacen.leer('cuenta:ana')).toEqual([]);
  });

  it('olvidar sin clave vacía la memoria, y si borrar falla no lanza', async () => {
    const almacen = new CapasEnMemoria();
    vi.spyOn(almacen, 'vaciar').mockRejectedValue(new Error('no deja'));
    const deQuienMira = lasCapasDeQuienMira(useCapas, almacen);
    grabar();

    await deQuienMira.olvidar(null);
    expect(enMemoria()).toEqual([]);
    await expect(deQuienMira.olvidar('cuenta:ana')).resolves.toBeUndefined();
  });
});
