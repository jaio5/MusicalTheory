/**
 * Una canción para seguir: una tablatura de fuera, un vídeo de YouTube y la
 * manera de hacer que coincidan.
 *
 * No es una canción de `/componer` y no cabe en ella —una parte de allí lleva
 * sesenta y cuatro notas, y una canción entera de alguien son miles—: es un
 * fichero de Guitar Pro que lee alphaTab, guardado tal cual (adr/0207).
 *
 * **El vídeo no se guarda**: se guarda su identificador, once caracteres, y
 * quien lo sirve es YouTube cada vez. **La tablatura sí**: la pista que se toca
 * y, detrás, las demás que quepan en `MAX_FICHERO`, para poder cambiar de pista
 * (adr/0240).
 */

import { isRecordOrEmpty } from '@core/parse';

/** Cuántas canciones para seguir caben en una cuenta. */
export const MAX_TUTORIALES = 30;

/** Lo más largo que puede ser un título. */
export const MAX_TITULO = 80;

/**
 * Lo más que puede pesar la tablatura, ya en base64.
 *
 * El cuerpo de una petición tiene su techo en 128 KB (`server/request-body.ts`)
 * y esto tiene que caber dentro con el título y lo demás. Una pista de una
 * canción entera, exportada por alphaTab, anda entre diez y cuarenta.
 */
export const MAX_FICHERO = 110 * 1024;

/** Las velocidades a las que se puede poner, en el orden en que se recorren. Las tres las da YouTube. */
export const VELOCIDADES = [1, 0.75, 0.5] as const;

/** Cuánto mueve el principio cada pulsación de «antes» o «después». */
export const PASO_DEL_INICIO_MS = 50;

/** Cuánto estira o encoge cada pulsación: dos milésimas. */
export const PASO_DEL_RITMO = 0.002;

/** Entre qué dos ritmos se deja estirar: más allá no es la misma grabación. */
const RITMO_MINIMO = 0.5;
const RITMO_MAXIMO = 2;

/** Cuántos puntos de coincidencia caben en una canción. */
export const MAX_PUNTOS = 16;

/**
 * Un compás clavado a un momento del vídeo: «el compás diecisiete empieza
 * aquí». Para las grabaciones que no llevan un tempo solo (adr/0221).
 */
export interface PuntoDeCoincidencia {
  /** El compás, contando desde uno. Solo para decirlo: quien manda es `tabMs`. */
  readonly compas: number;
  /** Cuándo empieza ese compás en la tablatura. */
  readonly tabMs: number;
  /** Y cuándo suena en el vídeo. */
  readonly videoMs: number;
}

/**
 * Cómo coinciden la tablatura y el vídeo.
 *
 * Dos números, porque el desajuste tiene dos formas. El vídeo empieza con una
 * introducción, un silencio o alguien hablando: eso es `inicioMs`, el momento
 * del vídeo en que suena lo primero de la tablatura. Y la grabación no va
 * exactamente al tempo que dice el fichero: eso es `ritmo`, cuántos
 * milisegundos de vídeo dura un milisegundo de tablatura.
 *
 * Y, cuando con eso no basta porque la grabación cambia de tempo, **puntos**:
 * compases clavados a su momento del vídeo, en orden. Entre el principio y un
 * punto, y entre dos puntos, el tiempo se reparte por igual; del último en
 * adelante vuelve a mandar `ritmo`.
 */
export interface Sincronia {
  readonly inicioMs: number;
  readonly ritmo: number;
  readonly puntos?: readonly PuntoDeCoincidencia[];
}

export const SIN_AJUSTAR: Sincronia = { inicioMs: 0, ritmo: 1 };

interface Ancla {
  readonly tabMs: number;
  readonly videoMs: number;
}

/** El principio y los puntos, en orden: los sitios donde se sabe dónde va cada cosa. */
function anclasDe(sincronia: Sincronia): readonly Ancla[] {
  return [{ tabMs: 0, videoMs: sincronia.inicioMs }, ...(sincronia.puntos ?? [])];
}

/**
 * El tramo en que cae un momento: el ancla de antes y cuánto vídeo dura ahí un
 * milisegundo de tablatura. `de` dice por cuál de los dos relojes se busca.
 */
function tramoDe(
  sincronia: Sincronia,
  ms: number,
  de: 'tabMs' | 'videoMs',
): { readonly ancla: Ancla; readonly ritmo: number } {
  const anclas = anclasDe(sincronia);
  let i = 0;
  while (i + 1 < anclas.length && anclas[i + 1]![de] <= ms) {
    i += 1;
  }
  const ancla = anclas[i]!;
  const siguiente = anclas[i + 1];
  return {
    ancla,
    ritmo:
      siguiente === undefined
        ? sincronia.ritmo
        : (siguiente.videoMs - ancla.videoMs) / (siguiente.tabMs - ancla.tabMs),
  };
}

/** A qué momento de la tablatura corresponde uno del vídeo. */
export function enLaTablatura(videoMs: number, sincronia: Sincronia): number {
  const { ancla, ritmo } = tramoDe(sincronia, videoMs, 'videoMs');
  return ancla.tabMs + (videoMs - ancla.videoMs) / ritmo;
}

/** A qué momento del vídeo corresponde uno de la tablatura. */
export function enElVideo(tabMs: number, sincronia: Sincronia): number {
  const { ancla, ritmo } = tramoDe(sincronia, tabMs, 'tabMs');
  return ancla.videoMs + (tabMs - ancla.tabMs) * ritmo;
}

/**
 * La tablatura empieza `pasos` pulsaciones más tarde (o antes, en negativo).
 * Con puntos, no pasa del primero: el principio va antes que todo lo demás.
 */
export function moverElInicio(sincronia: Sincronia, pasos: number): Sincronia {
  const tope = (sincronia.puntos?.[0]?.videoMs ?? Infinity) - 1;
  const inicioMs = Math.min(tope, sincronia.inicioMs + pasos * PASO_DEL_INICIO_MS);
  return { ...sincronia, inicioMs: Math.max(0, inicioMs) };
}

/** La tablatura va `pasos` pulsaciones más lenta (o más rápida, en negativo). */
export function estirar(sincronia: Sincronia, pasos: number): Sincronia {
  const ritmo = sincronia.ritmo + pasos * PASO_DEL_RITMO;
  return {
    ...sincronia,
    // Redondeado a la milésima: sumar 0,002 veinte veces no da 0,04 exacto.
    ritmo: Math.round(Math.min(RITMO_MAXIMO, Math.max(RITMO_MINIMO, ritmo)) * 1000) / 1000,
  };
}

/**
 * Clava un compás al momento del vídeo en que suena.
 *
 * El primer compás es el principio, y mueve `inicioMs`. Los puntos que dejan
 * de tener sentido con el nuevo —uno de un compás anterior que sonaría después,
 * o al revés— se quitan: manda lo último que se ha dicho. Lo que no se puede
 * clavar —antes del principio, o cuando ya no cabe otro— deja todo como estaba.
 */
export function fijarPunto(
  sincronia: Sincronia,
  compas: { readonly compas: number; readonly tabMs: number },
  videoMs: number,
): Sincronia {
  const video = Math.max(0, Math.round(videoMs));
  const tab = Math.round(compas.tabMs);
  const antes = sincronia.puntos ?? [];
  if (tab <= 0) {
    return {
      ...sincronia,
      inicioMs: video,
      // Sin puntos no se inventa el campo: la coincidencia de dos números sigue siéndolo.
      ...(sincronia.puntos !== undefined && { puntos: antes.filter((uno) => uno.videoMs > video) }),
    };
  }
  if (video <= sincronia.inicioMs) {
    return sincronia;
  }
  const quedan = antes.filter(
    (uno) => (uno.tabMs < tab && uno.videoMs < video) || (uno.tabMs > tab && uno.videoMs > video),
  );
  if (quedan.length >= MAX_PUNTOS) {
    return sincronia;
  }
  const puntos = [...quedan, { compas: compas.compas, tabMs: tab, videoMs: video }];
  return { ...sincronia, puntos: puntos.sort((a, b) => a.tabMs - b.tabMs) };
}

/** Quita el punto de un compás. */
export function quitarPunto(sincronia: Sincronia, compas: number): Sincronia {
  return {
    ...sincronia,
    puntos: (sincronia.puntos ?? []).filter((uno) => uno.compas !== compas),
  };
}

/**
 * El punto de un compás suena `pasos` pulsaciones más tarde (o antes), sin
 * cruzarse con el principio ni con los puntos de al lado.
 */
export function moverPunto(sincronia: Sincronia, compas: number, pasos: number): Sincronia {
  const antes = sincronia.puntos ?? [];
  const i = antes.findIndex((uno) => uno.compas === compas);
  const punto = antes[i];
  if (punto === undefined) {
    return sincronia;
  }
  const suelo = (antes[i - 1]?.videoMs ?? sincronia.inicioMs) + 1;
  const techo = (antes[i + 1]?.videoMs ?? Infinity) - 1;
  const videoMs = Math.max(suelo, Math.min(techo, punto.videoMs + pasos * PASO_DEL_INICIO_MS));
  return {
    ...sincronia,
    puntos: antes.map((uno) => (uno === punto ? { ...punto, videoMs } : uno)),
  };
}

/** Lo que se lista: todo menos la tablatura, que pesa y solo hace falta al abrir. */
export interface ResumenDeTutorial extends Sincronia {
  readonly id: string;
  readonly titulo: string;
  /** El identificador del vídeo en YouTube, o `SIN_VIDEO`. */
  readonly video: string;
  readonly updatedAt: number;
}

export interface Tutorial extends ResumenDeTutorial {
  /** Las pistas que caben, la que se toca delante, como Guitar Pro en base64. */
  readonly fichero: string;
}

const ID_DE_VIDEO = /^[A-Za-z0-9_-]{11}$/;

/**
 * Lo que lleva `video` cuando la canción se toca con un vídeo o un sonido del
 * equipo: nada. Ese fichero no se guarda en ningún sitio, y al abrir la canción
 * se vuelve a pedir (adr/0220).
 */
export const SIN_VIDEO = '';
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Lo más largo que se mira de lo que alguien pega: una dirección cabe de sobra. */
const MAX_ENLACE = 300;

/**
 * El identificador de un vídeo, sacado de lo que alguien pegue.
 *
 * Vale la dirección de siempre (`watch?v=`), la corta (`youtu.be/`), la de un
 * corto, la de incrustar y el identificador pelado. Nulo si no es de YouTube:
 * no se incrusta un marco de cualquier sitio.
 */
export function idDeYouTube(pegado: string): string | null {
  const texto = pegado.trim().slice(0, MAX_ENLACE);
  if (ID_DE_VIDEO.test(texto)) {
    return texto;
  }
  let direccion: URL;
  try {
    direccion = new URL(/^https?:\/\//i.test(texto) ? texto : `https://${texto}`);
  } catch {
    return null;
  }
  const sitio = direccion.hostname.replace(/^(www\.|m\.|music\.)/, '');
  let candidato: string | null = null;
  if (sitio === 'youtu.be') {
    candidato = direccion.pathname.slice(1);
  } else if (sitio === 'youtube.com' || sitio === 'youtube-nocookie.com') {
    const [, primero, segundo] = direccion.pathname.split('/');
    candidato =
      primero === 'watch'
        ? direccion.searchParams.get('v')
        : primero === 'shorts' || primero === 'embed' || primero === 'live'
          ? (segundo ?? null)
          : null;
  }
  return candidato !== null && ID_DE_VIDEO.test(candidato) ? candidato : null;
}

function texto(valor: unknown, maximo: number): string | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const limpio = valor.trim().slice(0, maximo);
  return limpio === '' ? null : limpio;
}

function numeroEntre(valor: unknown, minimo: number, maximo: number): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= minimo && valor <= maximo
    ? valor
    : null;
}

/** Un día entero: ningún vídeo empieza más tarde. */
const MAX_INICIO_MS = 24 * 60 * 60 * 1000;

/**
 * Todo menos la tablatura, leído sin creerse nada. Nulo si falta algo.
 *
 * El `id` y la fecha no salen del documento: los pone quien llama, que es quien
 * sabe de quién es la fila.
 */
export function parseResumen(
  dato: unknown,
  id: string,
  updatedAt: number = 0,
): ResumenDeTutorial | null {
  const record = isRecordOrEmpty(dato);
  const titulo = texto(record['titulo'], MAX_TITULO);
  // Sin el campo no es «sin vídeo»: es un dato roto, y no se lee.
  const video = typeof record['video'] === 'string' ? record['video'] : null;
  const inicioMs = numeroEntre(record['inicioMs'], 0, MAX_INICIO_MS);
  const ritmo = numeroEntre(record['ritmo'], RITMO_MINIMO, RITMO_MAXIMO);
  // Sin vídeo es una canción que se toca con un fichero del equipo (adr/0220).
  if (
    titulo === null ||
    video === null ||
    (video !== SIN_VIDEO && !ID_DE_VIDEO.test(video)) ||
    inicioMs === null ||
    ritmo === null
  ) {
    return null;
  }
  const puntos = leerPuntos(record['puntos'], inicioMs);
  if (puntos === null) {
    return null;
  }
  // Sin puntos no va el campo: es lo que hay en casi todas, y lo que había antes.
  return { id, titulo, video, inicioMs, ritmo, updatedAt, ...(puntos.length > 0 && { puntos }) };
}

/** Ningún fichero trae más compases que estos. */
const MAX_COMPAS = 10_000;

/**
 * Los puntos de coincidencia, leídos sin creerse nada. Sin el campo no hay
 * ninguno; con algo que no sean puntos en orden —cada uno más tarde que el
 * anterior en los dos relojes—, nulo.
 */
function leerPuntos(dato: unknown, inicioMs: number): readonly PuntoDeCoincidencia[] | null {
  if (dato === undefined) {
    return [];
  }
  if (!Array.isArray(dato) || dato.length > MAX_PUNTOS) {
    return null;
  }
  const puntos: PuntoDeCoincidencia[] = [];
  let tabAntes = 0;
  let videoAntes = inicioMs;
  for (const uno of dato) {
    const record = isRecordOrEmpty(uno);
    const compas = numeroEntre(record['compas'], 2, MAX_COMPAS);
    const tabMs = numeroEntre(record['tabMs'], tabAntes + 1, MAX_INICIO_MS);
    const videoMs = numeroEntre(record['videoMs'], videoAntes + 1, MAX_INICIO_MS);
    if (compas === null || !Number.isInteger(compas) || tabMs === null || videoMs === null) {
      return null;
    }
    puntos.push({ compas, tabMs, videoMs });
    tabAntes = tabMs;
    videoAntes = videoMs;
  }
  return puntos;
}

/** Lo mismo con su tablatura. Nulo si falta, si no es base64 o si pesa de más. */
export function parseTutorial(dato: unknown, id: string, updatedAt: number = 0): Tutorial | null {
  const resumen = parseResumen(dato, id, updatedAt);
  const fichero = isRecordOrEmpty(dato)['fichero'];
  if (
    resumen === null ||
    typeof fichero !== 'string' ||
    fichero.length === 0 ||
    fichero.length > MAX_FICHERO ||
    // Se mide antes de pasar la expresión: sobre algo acotado no se atasca.
    !BASE64.test(fichero)
  ) {
    return null;
  }
  return { ...resumen, fichero };
}

/** Los bytes de un fichero, como texto que cabe en un JSON. */
export function aBase64(bytes: Uint8Array): string {
  let binario = '';
  // A trozos: `String.fromCharCode(...bytes)` con cien mil argumentos revienta la pila.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

/** Y la vuelta. Nulo si no era base64. */
export function deBase64(texto64: string): Uint8Array | null {
  try {
    const binario = atob(texto64);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i += 1) {
      bytes[i] = binario.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/** `1:04` para un momento en milisegundos. */
export function comoReloj(ms: number): string {
  const segundos = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}

/** Las divisiones de una negra en el reloj de un fichero de tablatura. */
export const TICKS_POR_NEGRA = 960;

/** Una pasada por un compás, en el orden en que suena y en el reloj del fichero. */
export interface PasoDeCompas {
  /** El compás, contando desde cero. */
  readonly compas: number;
  readonly inicioTick: number;
  readonly finTick: number;
  /** Los cambios de tempo que caen dentro, en negras por minuto. */
  readonly tempos: readonly { readonly tick: number; readonly bpm: number }[];
}

export interface TiempoDeCompas {
  readonly inicioMs: number;
  readonly finMs: number;
}

/**
 * Cuándo empieza y acaba cada compás, en milisegundos de la tablatura.
 *
 * Un fichero con repeticiones pasa dos veces por el mismo compás: vale **la
 * primera**, que es la que se oye antes y la que se quiere ensayar. Un compás
 * por el que no se pasa nunca —lo salta una casilla de repetición— queda nulo.
 */
export function tiemposDeLosCompases(
  pasos: readonly PasoDeCompas[],
  compases: number,
): readonly (TiempoDeCompas | null)[] {
  const tiempos = new Array<TiempoDeCompas | null>(compases).fill(null);
  // Un fichero sin tempo escrito va a 120, que es lo que suponen todos los programas.
  let bpm = pasos[0]?.tempos[0]?.bpm ?? 120;
  let ms = 0;
  for (const paso of pasos) {
    const inicioMs = ms;
    let tick = paso.inicioTick;
    for (const cambio of paso.tempos) {
      const hasta = Math.min(Math.max(cambio.tick, tick), paso.finTick);
      ms += ((hasta - tick) * 60_000) / (bpm * TICKS_POR_NEGRA);
      tick = hasta;
      bpm = cambio.bpm;
    }
    ms += ((paso.finTick - tick) * 60_000) / (bpm * TICKS_POR_NEGRA);
    if (paso.compas < compases && tiempos[paso.compas] === null) {
      tiempos[paso.compas] = { inicioMs, finMs: ms };
    }
  }
  return tiempos;
}
