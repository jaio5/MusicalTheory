/**
 * Las capas, guardadas en este navegador
 * ([adr/0279](../../docs/adr/0279-las-capas-se-guardan-en-el-navegador.md)).
 *
 * Van a IndexedDB, a la misma base que el lienzo y **bajo la misma clave de
 * quien mira** (`claveDelLienzo`): sin cuenta, o la huella de cada cuenta. Así
 * un navegador compartido no enseña —ni deja oír— lo de otro.
 *
 * **El sonido y su ficha se guardan aparte.** El sonido de una capa son megas y
 * no cambia nunca; la ficha —volumen, interruptor, ajuste— cambia con cada
 * toque del mando. Juntos, mover el volumen reescribiría megas.
 *
 * **Nada de esto sale del equipo**: no hay ni una línea de subida, y la canción
 * que se guarda en la cuenta va sin sus capas (regla 4 de CLAUDE.md).
 */

import { aPcm16, dePcm16, MAX_CAPAS } from '@core/music';

import type { Capa, EstadoDeLasCapas } from './capas';
import { CAPAS, openDatabase, pedirAlNavegadorQueNoLoBorre, runRequest } from './session-storage';

/** La versión de lo guardado. Lo de una versión que no se conoce no se lee. */
export const VERSION_DE_LAS_CAPAS = 1;

/** Lo que se guarda de una capa además de su sonido. */
interface FichaGuardada extends Omit<Capa, 'samples'> {
  readonly version: typeof VERSION_DE_LAS_CAPAS;
  /** Su sitio en la lista: las claves no guardan el orden en que se grabaron. */
  readonly orden: number;
}

export interface AlmacenDeCapas {
  /** Guarda una capa entera: su sonido y su ficha. */
  guardar(clave: string, capa: Capa, orden: number): Promise<void>;
  /** Solo la ficha: el sonido ya está y no cambia. */
  guardarFicha(clave: string, capa: Capa, orden: number): Promise<void>;
  /** Las de esa clave, en su orden. Lo que no se entiende se cae sin tumbar lo demás. */
  leer(clave: string): Promise<Capa[]>;
  quitar(clave: string, id: string): Promise<void>;
  /** Todas las de esa clave. */
  vaciar(clave: string): Promise<void>;
}

const claveDeLaFicha = (clave: string, id: string) => `${clave}/${id}/ficha`;
const claveDelSonido = (clave: string, id: string) => `${clave}/${id}/sonido`;

function ficha(capa: Capa, orden: number): FichaGuardada {
  return {
    version: VERSION_DE_LAS_CAPAS,
    orden,
    id: capa.id,
    nombre: capa.nombre,
    sampleRate: capa.sampleRate,
    segundos: capa.segundos,
    desfaseMs: capa.desfaseMs,
    ajusteMs: capa.ajusteMs,
    volumen: capa.volumen,
    suena: capa.suena,
    bpm: capa.bpm,
  };
}

const esNumero = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isFinite(valor);

/**
 * Una capa, de lo guardado, si se entiende. Tolerante como el lienzo
 * (`leerLienzoGuardado`): basura en la base no puede dejar `/componer` sin abrir.
 */
export function leerCapaGuardada(
  fichaCruda: unknown,
  sonido: unknown,
): (Capa & { orden: number }) | null {
  if (typeof fichaCruda !== 'object' || fichaCruda === null || !(sonido instanceof Int16Array)) {
    return null;
  }
  const f = fichaCruda as Record<string, unknown>;
  if (
    f['version'] !== VERSION_DE_LAS_CAPAS ||
    typeof f['id'] !== 'string' ||
    typeof f['nombre'] !== 'string' ||
    typeof f['suena'] !== 'boolean' ||
    !esNumero(f['sampleRate']) ||
    !esNumero(f['segundos']) ||
    !esNumero(f['desfaseMs']) ||
    !esNumero(f['ajusteMs']) ||
    !esNumero(f['volumen']) ||
    !esNumero(f['bpm']) ||
    !esNumero(f['orden']) ||
    sonido.length === 0
  ) {
    return null;
  }
  return {
    id: f['id'],
    nombre: f['nombre'],
    samples: dePcm16(sonido),
    sampleRate: f['sampleRate'],
    segundos: f['segundos'],
    desfaseMs: f['desfaseMs'],
    ajusteMs: f['ajusteMs'],
    volumen: f['volumen'],
    suena: f['suena'],
    bpm: f['bpm'],
    orden: f['orden'],
  };
}

/** De pares clave-valor de una clave de dueño a sus capas, en orden. */
function montar(entradas: ReadonlyMap<string, unknown>, clave: string): Capa[] {
  const capas: (Capa & { orden: number })[] = [];
  for (const [llave, valor] of entradas) {
    if (!llave.startsWith(`${clave}/`) || !llave.endsWith('/ficha')) {
      continue;
    }
    const id = llave.slice(clave.length + 1, -'/ficha'.length);
    const capa = leerCapaGuardada(valor, entradas.get(claveDelSonido(clave, id)));
    if (capa !== null) {
      capas.push(capa);
    }
  }
  return capas
    .sort((a, b) => a.orden - b.orden)
    .slice(0, MAX_CAPAS)
    .map((capa) => ({
      id: capa.id,
      nombre: capa.nombre,
      samples: capa.samples,
      sampleRate: capa.sampleRate,
      segundos: capa.segundos,
      desfaseMs: capa.desfaseMs,
      ajusteMs: capa.ajusteMs,
      volumen: capa.volumen,
      suena: capa.suena,
      bpm: capa.bpm,
    }));
}

/** En memoria: la de los tests y la de donde no hay IndexedDB. */
export class CapasEnMemoria implements AlmacenDeCapas {
  readonly #entradas = new Map<string, unknown>();

  async guardar(clave: string, capa: Capa, orden: number): Promise<void> {
    this.#entradas.set(claveDelSonido(clave, capa.id), aPcm16(capa.samples));
    this.#entradas.set(claveDeLaFicha(clave, capa.id), ficha(capa, orden));
  }

  async guardarFicha(clave: string, capa: Capa, orden: number): Promise<void> {
    this.#entradas.set(claveDeLaFicha(clave, capa.id), ficha(capa, orden));
  }

  async leer(clave: string): Promise<Capa[]> {
    return montar(this.#entradas, clave);
  }

  async quitar(clave: string, id: string): Promise<void> {
    this.#entradas.delete(claveDeLaFicha(clave, id));
    this.#entradas.delete(claveDelSonido(clave, id));
  }

  async vaciar(clave: string): Promise<void> {
    for (const llave of [...this.#entradas.keys()]) {
      if (llave.startsWith(`${clave}/`)) {
        this.#entradas.delete(llave);
      }
    }
  }
}

/** Todas las llaves de una clave de dueño: de `clave/` a lo último que empiece así. */
const rangoDe = (clave: string) => IDBKeyRange.bound(`${clave}/`, `${clave}/\uffff`);

export class CapasEnIndexedDb implements AlmacenDeCapas {
  async guardar(clave: string, capa: Capa, orden: number): Promise<void> {
    const db = await openDatabase();
    try {
      // El sonido primero: una ficha sin sonido no se lee, y un sonido sin ficha
      // tampoco, pero así lo que quede a medias no enseña una capa muda.
      await runRequest(
        db
          .transaction(CAPAS, 'readwrite')
          .objectStore(CAPAS)
          .put(aPcm16(capa.samples), claveDelSonido(clave, capa.id)),
      );
      await runRequest(
        db
          .transaction(CAPAS, 'readwrite')
          .objectStore(CAPAS)
          .put(ficha(capa, orden), claveDeLaFicha(clave, capa.id)),
      );
    } finally {
      db.close();
    }
  }

  async guardarFicha(clave: string, capa: Capa, orden: number): Promise<void> {
    const db = await openDatabase();
    try {
      await runRequest(
        db
          .transaction(CAPAS, 'readwrite')
          .objectStore(CAPAS)
          .put(ficha(capa, orden), claveDeLaFicha(clave, capa.id)),
      );
    } finally {
      db.close();
    }
  }

  async leer(clave: string): Promise<Capa[]> {
    const db = await openDatabase();
    try {
      const almacen = db.transaction(CAPAS, 'readonly').objectStore(CAPAS);
      const [llaves, valores] = await Promise.all([
        runRequest(almacen.getAllKeys(rangoDe(clave))),
        runRequest<unknown[]>(almacen.getAll(rangoDe(clave))),
      ]);
      return montar(new Map(llaves.map((llave, i) => [String(llave), valores[i]])), clave);
    } finally {
      db.close();
    }
  }

  async quitar(clave: string, id: string): Promise<void> {
    const db = await openDatabase();
    try {
      const almacen = db.transaction(CAPAS, 'readwrite').objectStore(CAPAS);
      await Promise.all([
        runRequest(almacen.delete(claveDeLaFicha(clave, id))),
        runRequest(almacen.delete(claveDelSonido(clave, id))),
      ]);
    } finally {
      db.close();
    }
  }

  async vaciar(clave: string): Promise<void> {
    const db = await openDatabase();
    try {
      await runRequest(
        db.transaction(CAPAS, 'readwrite').objectStore(CAPAS).delete(rangoDe(clave)),
      );
    } finally {
      db.close();
    }
  }
}

/** El que toca según dónde se ejecute: sin IndexedDB, en memoria. */
export function createAlmacenDeCapas(): AlmacenDeCapas {
  return typeof indexedDB === 'undefined' ? new CapasEnMemoria() : new CapasEnIndexedDb();
}

/** Lo que hace falta del almacén de Zustand: leerlo, escribirlo y oírlo. */
export interface CapasQueSeGuardan {
  getState(): EstadoDeLasCapas;
  subscribe(oyente: (estado: EstadoDeLasCapas) => void): () => void;
}

/**
 * Sigue al almacén y guarda en `clave` cada cambio: la capa nueva entera, de la
 * que cambia solo su ficha, y la quitada se borra.
 *
 * **En fila**: dos cambios seguidos no se cruzan, y lo que devuelve espera a
 * que acabe lo pendiente —cambiar de dueño necesita que lo del anterior quede
 * escrito en lo suyo antes de tocar nada del siguiente—.
 *
 * Si el navegador no deja escribir, las capas siguen sonando y el almacén lo
 * dice (`noSeGuardan`): callarlo sería prometer que mañana siguen ahí.
 */
export function seguirGuardando(
  capas: CapasQueSeGuardan,
  almacen: AlmacenDeCapas,
  clave: string,
): () => Promise<void> {
  let antes = capas.getState().capas;
  let fila: Promise<void> = Promise.resolve();

  const dejar = capas.subscribe((estado) => {
    const ahora = estado.capas;
    if (ahora === antes) {
      return;
    }
    const previas = antes;
    antes = ahora;
    fila = fila
      .then(async () => {
        for (const previa of previas) {
          if (!ahora.some((capa) => capa.id === previa.id)) {
            await almacen.quitar(clave, previa.id);
          }
        }
        for (const [orden, capa] of ahora.entries()) {
          const previa = previas.find((una) => una.id === capa.id);
          if (previa === undefined) {
            await almacen.guardar(clave, capa, orden);
            // Al guardar la primera, como el lienzo (adr/0198): que el navegador
            // no la tire cuando le falte sitio.
            void pedirAlNavegadorQueNoLoBorre();
          } else if (previa !== capa || previas.indexOf(previa) !== orden) {
            await almacen.guardarFicha(clave, capa, orden);
          }
        }
        if (capas.getState().noSeGuardan) {
          capas.getState().acciones.avisarDeQueNoSeGuardan(false);
        }
      })
      .catch(() => {
        capas.getState().acciones.avisarDeQueNoSeGuardan(true);
      });
  });

  return async () => {
    dejar();
    await fila;
  };
}

/**
 * Las capas de quien mira: lo que el guardado del lienzo necesita para que las
 * capas cambien de dueño con la canción (`guardarElLienzoDeQuienMira`).
 */
export interface LasCapasDeQuienMira {
  /** Deja de guardar, esperando a lo pendiente. */
  soltar(): Promise<void>;
  /**
   * Empieza a guardar en `clave` —o en ningún sitio, con nulo—.
   *
   * - `leer`: las de memoria se cambian por las guardadas en esa clave.
   * - `llevar`: las de memoria se quedan, se escriben en esa clave y se borran
   *   de `desde`. Es lo que pasa cuando lo escrito sin cuenta se va con la cuenta.
   */
  seguir(clave: string | null, modo: 'leer' | 'llevar', desde?: string): Promise<void>;
  /** Vacía las de memoria sin tocar lo guardado, y borra las guardadas de `clave`. */
  olvidar(clave: string | null): Promise<void>;
}

export function lasCapasDeQuienMira(
  capas: CapasQueSeGuardan,
  almacen: AlmacenDeCapas,
): LasCapasDeQuienMira {
  let terminar: (() => Promise<void>) | null = null;

  const soltar = async (): Promise<void> => {
    const pendiente = terminar;
    terminar = null;
    await pendiente?.();
  };

  return {
    soltar,
    seguir: async (clave, modo, desde) => {
      await soltar();
      const { acciones } = capas.getState();
      acciones.avisarDeQueNoSeGuardan(false);
      if (clave === null) {
        // Sin dónde guardar —un navegador sin `crypto.subtle`—: viven en la pestaña.
        if (modo === 'leer') {
          acciones.vaciar();
        }
        return;
      }
      if (modo === 'leer') {
        acciones.poner(await almacen.leer(clave).catch(() => []));
      } else {
        try {
          for (const [orden, capa] of capas.getState().capas.entries()) {
            await almacen.guardar(clave, capa, orden);
          }
          if (desde !== undefined) {
            await almacen.vaciar(desde);
          }
        } catch {
          acciones.avisarDeQueNoSeGuardan(true);
        }
      }
      terminar = seguirGuardando(capas, almacen, clave);
    },
    olvidar: async (clave) => {
      await soltar();
      capas.getState().acciones.vaciar();
      if (clave !== null) {
        await almacen.vaciar(clave).catch(() => {});
      }
    },
  };
}
