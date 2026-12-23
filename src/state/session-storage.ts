/**
 * Persistencia local de sesiones, y del lienzo de componer.
 *
 * Sin cuenta y sin servidor: todo vive en el equipo. La interfaz existe para
 * que el resto no dependa de IndexedDB, y para poder probar la lógica con una
 * implementación en memoria.
 */

import { leerMontaje, type Arrangement, type ScaleId } from '@core/music';

import type { SessionKey } from './session-store';

/** Lo que merece la pena recordar de una sesión. */
export interface StoredSession {
  readonly id: string;
  /** Milisegundos desde epoch. Entra por parámetro: aquí no se lee el reloj. */
  readonly savedAt: number;
  readonly key: SessionKey | null;
  readonly scaleId: ScaleId;
  /** Nombres de las notas tocadas, no el audio. */
  readonly notes: readonly string[];
  /** Cifrados de las progresiones que se han probado. */
  readonly chords: readonly string[];
}

export interface SessionStorage {
  save(session: StoredSession): Promise<void>;
  list(): Promise<StoredSession[]>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

/** Cuántas sesiones se conservan. Más allá, la lista deja de ser útil. */
export const MAX_STORED_SESSIONS = 20;

/**
 * Se queda con las más recientes. Es la regla de retención, y está aparte de la
 * base de datos para poder probarla.
 */
export function pruneSessions(
  sessions: readonly StoredSession[],
  limit: number = MAX_STORED_SESSIONS,
): StoredSession[] {
  return [...sessions].sort((a, b) => b.savedAt - a.savedAt).slice(0, limit);
}

/** Resumen de una línea para la lista, en español. */
export function describeSession(session: StoredSession): string {
  const when = new Date(session.savedAt);
  const stamp = `${String(when.getDate()).padStart(2, '0')}/${String(when.getMonth() + 1).padStart(
    2,
    '0',
  )} ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`;

  const notes = session.notes.length;
  const detail = notes === 0 ? 'sin notas' : `${notes} ${notes === 1 ? 'nota' : 'notas'}`;

  return `${stamp} · ${detail}`;
}

/** Implementación en memoria: la que usan los tests y el renderizado en servidor. */
export class MemorySessionStorage implements SessionStorage {
  #sessions: StoredSession[] = [];

  async save(session: StoredSession): Promise<void> {
    this.#sessions = pruneSessions([
      session,
      ...this.#sessions.filter((stored) => stored.id !== session.id),
    ]);
  }

  async list(): Promise<StoredSession[]> {
    return pruneSessions(this.#sessions);
  }

  async remove(id: string): Promise<void> {
    this.#sessions = this.#sessions.filter((stored) => stored.id !== id);
  }

  async clear(): Promise<void> {
    this.#sessions = [];
  }
}

const DB_NAME = 'caos-ordenado';
/**
 * La 2 trae el almacén del lienzo y la 3 el de las capas (adr/0279). **Subirla no
 * borra nada**: `onupgradeneeded` solo crea lo que falta, así que lo de quien
 * venía de una anterior sigue ahí.
 */
const DB_VERSION = 3;
const STORE = 'sessions';
const LIENZO = 'lienzo';
/** El almacén de las capas grabadas (`capas-guardadas.ts`). */
export const CAPAS = 'capas';

export function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      // Cada almacén se crea si falta, y no según de qué versión se venga: con la
      // base nueva faltan los dos, y viniendo de la 1 solo el del lienzo.
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
      /* v8 ignore next 3 -- solo se llega aqui subiendo a la 2, y antes de la 2 este almacen no existia */
      if (!db.objectStoreNames.contains(LIENZO)) {
        db.createObjectStore(LIENZO);
      }
      /* v8 ignore next 3 -- siempre falta: o la base es nueva o viene de antes de la 3, que es la que lo trae */
      if (!db.objectStoreNames.contains(CAPAS)) {
        db.createObjectStore(CAPAS);
      }
    };
    request.onsuccess = () => resolve(request.result);
    /* v8 ignore next -- abrir la base solo falla con permisos denegados, y entonces trae su error */
    request.onerror = () => reject(request.error ?? new Error('No se ha podido abrir la base.'));
  });
}

export function runRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    /* v8 ignore next -- una peticion fallida siempre trae su error; la frase es el ultimo recurso */
    request.onerror = () => reject(request.error ?? new Error('La operación ha fallado.'));
  });
}

/**
 * IndexedDB y no localStorage porque una sesión puede llevar cientos de notas y
 * localStorage es síncrono: escribir ahí bloquearía el hilo que está
 * analizando el audio.
 */
export class IndexedDbSessionStorage implements SessionStorage {
  async save(session: StoredSession): Promise<void> {
    const db = await openDatabase();
    try {
      await runRequest(db.transaction(STORE, 'readwrite').objectStore(STORE).put(session));

      // **Se pregunta por todas, no por `list()`.** `list()` ya viene podada al
      // tope, así que lo que sobraba salía siempre vacío y la base crecía sin
      // fin: la lista enseñaba veinte y debajo había las que fueran. No se veía
      // mirando la pantalla, solo el espacio que el navegador iba dando.
      const todas = await runRequest<StoredSession[]>(
        db.transaction(STORE, 'readonly').objectStore(STORE).getAll(),
      );
      for (const vieja of pruneSessions(todas, Number.POSITIVE_INFINITY).slice(
        MAX_STORED_SESSIONS,
      )) {
        await runRequest(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(vieja.id));
      }
    } finally {
      db.close();
    }
  }

  async list(): Promise<StoredSession[]> {
    const db = await openDatabase();
    try {
      const all = await runRequest<StoredSession[]>(
        db.transaction(STORE, 'readonly').objectStore(STORE).getAll(),
      );
      return pruneSessions(all);
    } finally {
      db.close();
    }
  }

  async remove(id: string): Promise<void> {
    const db = await openDatabase();
    try {
      await runRequest(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id));
    } finally {
      db.close();
    }
  }

  async clear(): Promise<void> {
    const db = await openDatabase();
    try {
      await runRequest(db.transaction(STORE, 'readwrite').objectStore(STORE).clear());
    } finally {
      db.close();
    }
  }
}

/** La que toca según dónde se ejecute: sin IndexedDB, en memoria. */
export function createSessionStorage(): SessionStorage {
  return typeof indexedDB === 'undefined'
    ? new MemorySessionStorage()
    : new IndexedDbSessionStorage();
}

/**
 * **Pide al navegador que no borre lo guardado aquí** cuando le falte sitio o
 * cuando lleve días sin visitarse la página (adr/0198).
 *
 * Sin pedirlo, lo que se guarda es «lo que se puede tirar»: Safari lo borra tras
 * siete días de uso sin pasar por la página, y todos lo tiran antes que nada
 * cuando el disco se llena. Sin cuenta, la canción solo vive aquí.
 *
 * Chrome y Safari contestan solos, por lo que se ha usado la página; **Firefox
 * enseña un permiso**, y por eso se pide al guardar la primera canción con algo
 * dentro y no al abrir: entonces quien lo lee sabe qué se le está guardando. Si
 * ya está concedido no se vuelve a pedir, y lo que conteste no cambia nada más:
 * guardar funciona igual, solo dura menos.
 */
export async function pedirAlNavegadorQueNoLoBorre(
  almacenamiento: Pick<StorageManager, 'persist' | 'persisted'> | undefined = typeof navigator ===
  'undefined'
    ? undefined
    : navigator.storage,
): Promise<void> {
  // Sin `persist` —un navegador viejo, un contexto sin HTTPS— no hay a quién pedirlo.
  if (almacenamiento?.persist === undefined) {
    return;
  }
  try {
    if (!(await almacenamiento.persisted())) {
      await almacenamiento.persist();
    }
  } catch {
    // Que el navegador no conteste no es un fallo de guardar: se sigue igual.
  }
}

/**
 * El lienzo de componer, guardado en este navegador.
 *
 * **Existe porque la canción se perdía al recargar.** Sin plan no hay canciones
 * en la cuenta, y aunque lo hubiera, guardarla es un botón que hay que acordarse
 * de pulsar: quien monta una canción en muchas sesiones la perdía entera con un
 * F5 o con el navegador cerrándose solo. Esto guarda **el lienzo que hay**, uno
 * solo, sin nombre: no es una canción guardada, es no perder lo que tenías
 * delante.
 *
 * Va a IndexedDB, a la misma base que las sesiones, y no a localStorage por la
 * misma razón que ellas: localStorage es síncrono, y escribir ahí en mitad de una
 * toma bloquearía el hilo que analiza el audio. **No sale del navegador**: son
 * grados, pulsos y notas, y no viajan a ningún sitio (regla 4 de CLAUDE.md).
 */
export interface AlmacenDelLienzo {
  /**
   * Guarda el lienzo y, con él, los pasos del deshacer, el último primero
   * (adr/0243). Van en la misma ficha: lo que borra el lienzo de alguien se lleva
   * también lo que había antes en él.
   */
  guardar(arrangement: Arrangement, atras?: readonly Arrangement[]): Promise<void>;
  /** Lo guardado, o nulo si no hay nada o no se entiende. */
  leer(): Promise<Arrangement | null>;
  /** Los pasos del deshacer guardados con el lienzo. Vacío si no hay o no se entienden. */
  leerElDeshacer(): Promise<Arrangement[]>;
}

/** Cuántos pasos del deshacer se leen como mucho: los que guarda el lienzo (`MAX_UNDO`). */
export const MAX_PASOS_GUARDADOS = 20;

/**
 * La versión de lo que se guarda.
 *
 * Va escrita para que una versión futura pueda saber qué está leyendo. Hoy solo
 * hay una, y lo de una versión que no se conoce se descarta: leerlo con las
 * reglas de esta podría dar por buenos campos que significan otra cosa.
 */
export const VERSION_DEL_LIENZO = 1;

interface LienzoGuardado {
  readonly version: typeof VERSION_DEL_LIENZO;
  readonly arrangement: Arrangement;
  /** Los pasos del deshacer. Falta en lo guardado antes de que se guardaran. */
  readonly atras?: readonly Arrangement[];
}

function envolver(arrangement: Arrangement, atras: readonly Arrangement[] = []): LienzoGuardado {
  return { version: VERSION_DEL_LIENZO, arrangement, atras };
}

/**
 * Lo guardado, si se entiende.
 *
 * Tolerante como el resto de lo que se lee de fuera (`workspace.ts`,
 * `parseSong`): lo que no cuadra se cae sin tumbar lo demás, y lo que no es un
 * lienzo de esta versión no se lee. Basura en la clave no puede dejar
 * `/componer` sin abrir.
 */
function leerLienzoGuardado(raw: unknown): Arrangement | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  if (record['version'] !== VERSION_DEL_LIENZO) {
    return null;
  }
  return leerMontaje(record['arrangement']);
}

/**
 * Los pasos del deshacer de lo guardado, cada uno leído como un montaje: el que
 * no se entiende se cae sin llevarse a los demás. Sin lienzo que valga no hay
 * pasos: deshacer hacia una canción que no se pudo leer no es deshacer.
 */
function leerDeshacerGuardado(raw: unknown): Arrangement[] {
  if (leerLienzoGuardado(raw) === null) {
    return [];
  }
  const atras = (raw as Record<string, unknown>)['atras'];
  return (Array.isArray(atras) ? atras : [])
    .slice(0, MAX_PASOS_GUARDADOS)
    .map((paso) => leerMontaje(paso))
    .filter((paso): paso is Arrangement => paso !== null);
}

/**
 * La clave del lienzo de quien no ha entrado.
 *
 * Es la que tenía el único lienzo que había antes de separarlos por cuenta, y por
 * eso no cambia: lo que alguien dejara escrito antes sigue donde estaba, a la
 * vista de quien entre sin cuenta, que es justo quien ya lo veía.
 */
export const CLAVE_SIN_CUENTA = 'actual';

/**
 * Lo que se pone delante del correo antes de sacarle la huella.
 *
 * Para que la huella no sea el SHA-256 desnudo de un correo, que es lo primero
 * que se calcula quien tiene una lista de correos. No es un secreto —viaja en el
 * paquete— y no pretende serlo: aquí no hay servidor que guarde uno.
 */
const SAL_DEL_LIENZO = 'caos-ordenado:lienzo:';

/**
 * La clave del lienzo de una cuenta, o la de sin cuenta con nulo.
 *
 * **La huella del correo, no el correo.** Las claves se ven en las herramientas
 * del navegador, y en un navegador compartido decir en claro qué correos han
 * entrado ahí ya es contar algo de alguien. La huella deja comprobar un correo
 * que ya se sabe, no leerlo.
 *
 * Nulo cuando el navegador no da `crypto.subtle`, que solo existe en un contexto
 * seguro —https o `localhost`—: entonces el lienzo de una cuenta no se guarda y
 * vive lo que vive la pestaña. Guardarlo con el correo en claro sería peor que no
 * guardarlo.
 */
export async function claveDelLienzo(correo: string | null): Promise<string | null> {
  if (correo === null) {
    return CLAVE_SIN_CUENTA;
  }
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    return null;
  }
  const bytes = await subtle.digest(
    'SHA-256',
    new TextEncoder().encode(SAL_DEL_LIENZO + correo.trim().toLowerCase()),
  );
  const hex = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  return `cuenta:${hex.slice(0, 32)}`;
}

/**
 * Los lienzos de este navegador, uno por quien mira: sin cuenta, o cada cuenta.
 *
 * **Existe para que un navegador compartido no enseñe la canción de otro**
 * ([adr/0081](../../docs/adr/0081-el-lienzo-se-guarda-solo-en-el-navegador.md)
 * lo dejaba en «es por navegador y no por persona»). Uno por clave, y borrar el de
 * una cuenta es lo que hace olvidarla.
 */
export interface LosLienzos {
  de(clave: string): AlmacenDelLienzo;
  borrar(clave: string): Promise<void>;
}

export class IndexedDbLienzo implements AlmacenDelLienzo {
  /** Sin clave, el de sin cuenta: así lo crea quien solo quiere uno. */
  constructor(private readonly clave: string = CLAVE_SIN_CUENTA) {}

  async guardar(arrangement: Arrangement, atras: readonly Arrangement[] = []): Promise<void> {
    const db = await openDatabase();
    try {
      await runRequest(
        db
          .transaction(LIENZO, 'readwrite')
          .objectStore(LIENZO)
          .put(envolver(arrangement, atras), this.clave),
      );
    } finally {
      db.close();
    }
  }

  async leer(): Promise<Arrangement | null> {
    return leerLienzoGuardado(await this.#ficha());
  }

  async leerElDeshacer(): Promise<Arrangement[]> {
    return leerDeshacerGuardado(await this.#ficha());
  }

  async #ficha(): Promise<unknown> {
    const db = await openDatabase();
    try {
      return await runRequest<unknown>(
        db.transaction(LIENZO, 'readonly').objectStore(LIENZO).get(this.clave),
      );
    } finally {
      db.close();
    }
  }
}

/** En memoria, y pasando por la misma lectura: un test que guarda y lee prueba lo mismo. */
export class MemoriaDelLienzo implements AlmacenDelLienzo {
  #guardado: unknown = undefined;

  async guardar(arrangement: Arrangement, atras: readonly Arrangement[] = []): Promise<void> {
    // Por JSON y no la referencia, para que lo leído sea una copia como lo es
    // en IndexedDB y nadie pueda tocar lo guardado desde fuera.
    this.#guardado = JSON.parse(JSON.stringify(envolver(arrangement, atras)));
  }

  async leer(): Promise<Arrangement | null> {
    return leerLienzoGuardado(this.#guardado);
  }

  async leerElDeshacer(): Promise<Arrangement[]> {
    return leerDeshacerGuardado(this.#guardado);
  }
}

/** Los lienzos en IndexedDB, uno por clave en el mismo almacén. */
export class LienzosEnIndexedDb implements LosLienzos {
  de(clave: string): AlmacenDelLienzo {
    return new IndexedDbLienzo(clave);
  }

  async borrar(clave: string): Promise<void> {
    const db = await openDatabase();
    try {
      await runRequest(db.transaction(LIENZO, 'readwrite').objectStore(LIENZO).delete(clave));
    } finally {
      db.close();
    }
  }
}

/** En memoria, para los tests y para donde no hay IndexedDB. */
export class LienzosEnMemoria implements LosLienzos {
  readonly #lienzos = new Map<string, MemoriaDelLienzo>();

  de(clave: string): AlmacenDelLienzo {
    let lienzo = this.#lienzos.get(clave);
    if (lienzo === undefined) {
      lienzo = new MemoriaDelLienzo();
      this.#lienzos.set(clave, lienzo);
    }
    return lienzo;
  }

  async borrar(clave: string): Promise<void> {
    this.#lienzos.delete(clave);
  }
}

/** Los que tocan según dónde se ejecute: sin IndexedDB, en memoria. */
export function createLosLienzos(): LosLienzos {
  return typeof indexedDB === 'undefined' ? new LienzosEnMemoria() : new LienzosEnIndexedDb();
}
