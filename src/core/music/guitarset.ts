/**
 * GuitarSet traducido al `etiquetas.csv` del banco de tomas.
 *
 * GuitarSet (Xi et al., ISMIR 2018; Zenodo 3371780, CC BY 4.0) son 360 tomas de
 * seis guitarristas —`00` a `05`— tocando la misma acústica: cinco estilos, tres
 * progresiones, dos tempos, y cada una dos veces, **acompañando** (`comp`) y
 * **punteando** (`solo`) encima de la misma armonía. Cada toma trae un JAMS con
 * los acordes, sus tiempos y la tonalidad. Es el primer banco de guitarras de
 * verdad que mide el motor (`docs/MEDIR.md`).
 *
 * Lo usa `scripts/guitarset-a-etiquetas.ts`, que lee los JAMS del disco y escribe
 * lo que sale de aquí. La traducción vive en `core/` porque es donde se puede
 * equivocar sin que se note: **un acorde mal traducido no da error**, da un motor
 * que parece fallar.
 *
 * - **Los acordes son los tocados** («performed»): el segundo `chord` del JAMS,
 *   sacado de las notas cuerda a cuerda. El primero es la partitura que se le dio
 *   al guitarrista, y se puede pedir con `fuente: 'partitura'`.
 * - **Las tensiones y el bajo se quitan**: `maj7(11)/4` llega como `maj7`. La
 *   aplicación no escribe ni tensiones sueltas ni inversiones —el croma no las
 *   distingue—, así que exigirlas mediría otra cosa.
 * - **Lo que no es un acorde se queda sin acorde**: `N`, una nota sola `(1)` o un
 *   intervalo que no forma ninguna especie conocida. En el CSV es un hueco en el
 *   tiempo, que el banco cuenta como «no sonaba acorde».
 * - **Los guitarristas 04 y 05 son el conjunto ciego**: se separan antes de
 *   ajustar nada y no se miden hasta el final.
 */

import { CHORD_SHAPES, parseChordSymbol } from './chord-symbols';
import type { Conjunto, Forma } from './medir-tomas';
import { normalizePitchClass } from './notes';

/** Los guitarristas que se guardan sin mirar para la medida final. */
export const GUITARRISTAS_CIEGOS: readonly string[] = ['04', '05'];

/** Qué micro grabó cada carpeta de audio de GuitarSet, y cómo acaba el fichero. */
export const MICROS_DE_GUITARSET = {
  /** `audio_mono-mic`: un Neumann U-87 delante de la guitarra. */
  u87: '_mic.wav',
  /** `audio_mono-pickup_mix`: la pastilla hexafónica, sumada a mono. */
  pastilla: '_mix.wav',
} as const;

export type MicroDeGuitarset = keyof typeof MICROS_DE_GUITARSET;

/** De dónde salen los acordes: lo que se tocó o lo que decía la partitura. */
export type FuenteDeAcordes = 'tocado' | 'partitura';

/**
 * Las abreviaturas de Harte (las del JAMS) en sufijo de la aplicación.
 *
 * Las tres últimas no tienen especie propia aquí y se dejan en la que llevan
 * dentro, igual que se quitan las tensiones entre paréntesis: un `11` es un `7`
 * con dos tensiones, un `minmaj7` es un menor con la séptima mayor.
 */
const SUFIJOS: Readonly<Record<string, string>> = {
  maj: '',
  min: 'm',
  '7': '7',
  maj7: 'maj7',
  min7: 'm7',
  hdim7: 'm7b5',
  dim: 'dim',
  dim7: 'dim7',
  aug: 'aug',
  sus2: 'sus2',
  sus4: 'sus4',
  maj6: '6',
  min6: 'm6',
  '9': '9',
  maj9: 'maj9',
  min9: 'm9',
  '11': '7',
  min11: 'm7',
  minmaj7: 'm',
};

/** Los grados de Harte, en semitonos desde la fundamental. */
const GRADOS: Readonly<Record<string, number>> = {
  '1': 0,
  '2': 2,
  '3': 4,
  '4': 5,
  '5': 7,
  '6': 9,
  '7': 11,
  '9': 2,
  '11': 5,
  '13': 9,
};

function semitonosDe(grado: string): number | null {
  const partes = /^([b#]*)(\d+)$/.exec(grado);
  const base = partes === null ? undefined : GRADOS[partes[2]!];
  if (base === undefined) {
    return null;
  }
  const alteracion = [...partes![1]!].reduce((s, signo) => s + (signo === '#' ? 1 : -1), 0);
  return normalizePitchClass(base + alteracion);
}

/**
 * Una etiqueta de Harte —`D#:maj`, `A:min7/b7`, `C:(1,5)`— en el cifrado de la
 * aplicación, o nulo si no es un acorde que la aplicación sepa escribir.
 */
export function cifradoDeHarte(etiqueta: string): string | null {
  const partes = /^([A-G][#b]?)(?::([^(/]*)(?:\(([^)]*)\))?)?(?:\/.*)?$/.exec(etiqueta.trim());
  if (partes === null) {
    return null;
  }
  const [, fundamental, abreviatura = '', grados] = partes;
  if (abreviatura !== '') {
    const sufijo = SUFIJOS[abreviatura];
    return sufijo === undefined ? null : comprobado(`${fundamental}${sufijo}`);
  }
  if (grados === undefined) {
    // `C` a secas es mayor en Harte.
    return comprobado(fundamental!);
  }
  // Sin abreviatura, los intervalos son todo el acorde: se busca la especie que
  // tenga exactamente esos.
  const semitonos = new Set<number>();
  for (const grado of grados.split(',')) {
    const semitono = semitonosDe(grado.trim());
    if (semitono === null) {
      return null;
    }
    semitonos.add(semitono);
  }
  const forma = Object.values(CHORD_SHAPES).find(
    (shape) =>
      shape.intervals.length === semitonos.size &&
      shape.intervals.every((intervalo) => semitonos.has(intervalo)),
  );
  return forma === undefined ? null : comprobado(`${fundamental}${forma.suffix}`);
}

/** Lo traducido, solo si la aplicación lo lee: si no, no se escribe en el CSV. */
function comprobado(cifrado: string): string | null {
  return parseChordSymbol(cifrado) === null ? null : cifrado;
}

/** «Eb:major» es «Eb»; «F#:minor», «F#m». Otro modo no se apunta. */
export function tonalidadDeHarte(etiqueta: string): string | null {
  const partes = /^([A-G][#b]?):(major|minor)$/.exec(etiqueta.trim());
  if (partes === null) {
    return null;
  }
  return `${partes[1]}${partes[2] === 'minor' ? 'm' : ''}`;
}

/** Lo que dice el nombre de una toma: `00_BN1-129-Eb_comp`. */
export interface NombreDeGuitarset {
  readonly guitarrista: string;
  /** El estilo y la progresión: `BN1`, `Funk3`, `SS2`… */
  readonly pieza: string;
  readonly bpm: number;
  readonly forma: Forma;
}

export function leerNombreDeGuitarset(nombre: string): NombreDeGuitarset | null {
  const partes = /^(\d\d)_([A-Za-z]+\d)-(\d+)-[A-G][#b]?_(comp|solo)$/.exec(nombre);
  if (partes === null) {
    return null;
  }
  return {
    guitarrista: partes[1]!,
    pieza: partes[2]!,
    bpm: Number(partes[3]),
    forma: partes[4] === 'comp' ? 'acompañamiento' : 'punteo',
  };
}

// --- El JAMS ---------------------------------------------------------------------

interface Observacion {
  readonly time: number;
  readonly duration: number;
  readonly value: unknown;
}

interface Anotacion {
  readonly namespace: string;
  readonly data: readonly Observacion[];
}

function anotaciones(jams: unknown): readonly Anotacion[] {
  const lista = (jams as { annotations?: unknown } | null)?.annotations;
  if (!Array.isArray(lista)) {
    throw new SyntaxError('No es un JAMS: no trae «annotations».');
  }
  return lista as Anotacion[];
}

/** Un segundo con tres decimales, que es más de lo que distingue el motor. */
function segundos(valor: number): string {
  return String(Math.round(valor * 1000) / 1000);
}

/**
 * Los acordes de un JAMS en el formato de la columna `acordes`:
 * `D#@0-7.442 G#@7.442-11.163`.
 *
 * Los tramos sin acorde traducible no se escriben —quedan como hueco—, y dos
 * seguidos del mismo acorde se juntan en uno, que es como suenan.
 */
export function acordesDelJams(jams: unknown, fuente: FuenteDeAcordes = 'tocado'): string {
  const deAcordes = anotaciones(jams).filter((a) => a.namespace === 'chord');
  const anotacion = deAcordes[fuente === 'tocado' ? 1 : 0];
  if (anotacion === undefined) {
    throw new SyntaxError(`El JAMS no trae los acordes de la ${fuente}.`);
  }
  const tramos: { cifrado: string; desde: number; hasta: number }[] = [];
  for (const { time, duration, value } of anotacion.data) {
    const cifrado = typeof value === 'string' ? cifradoDeHarte(value) : null;
    if (cifrado === null || duration <= 0) {
      continue;
    }
    const anterior = tramos.at(-1);
    if (anterior?.cifrado === cifrado && Math.abs(anterior.hasta - time) < 1e-6) {
      anterior.hasta = time + duration;
    } else {
      tramos.push({ cifrado, desde: time, hasta: time + duration });
    }
  }
  return tramos.map((t) => `${t.cifrado}@${segundos(t.desde)}-${segundos(t.hasta)}`).join(' ');
}

/** La tonalidad del JAMS en la forma de la columna `tonalidad`, o vacío. */
export function tonalidadDelJams(jams: unknown): string {
  const valor = anotaciones(jams).find((a) => a.namespace === 'key_mode')?.data[0]?.value;
  return (typeof valor === 'string' ? tonalidadDeHarte(valor) : null) ?? '';
}

// --- El CSV ----------------------------------------------------------------------

export const CABECERA_DE_ETIQUETAS = 'fichero;guitarra;micro;acordes;forma;tonalidad;conjunto';

/**
 * Las filas de `etiquetas.csv` de una toma de GuitarSet: una por micro.
 *
 * `nombre` es el del JAMS sin extensión. Una toma sin ningún acorde traducible
 * no da fila —el banco no tendría con qué compararla— y se dice por qué.
 */
export function filasDeGuitarset(
  nombre: string,
  jams: unknown,
  micros: readonly MicroDeGuitarset[],
  fuente: FuenteDeAcordes = 'tocado',
): string[] {
  const toma = leerNombreDeGuitarset(nombre);
  if (toma === null) {
    throw new SyntaxError(`${nombre}: no es un nombre de GuitarSet («00_BN1-129-Eb_comp»).`);
  }
  const acordes = acordesDelJams(jams, fuente);
  if (acordes === '') {
    throw new SyntaxError(`${nombre}: ningún acorde se puede escribir con la aplicación.`);
  }
  const tonalidad = tonalidadDelJams(jams);
  const conjunto: Conjunto = GUITARRISTAS_CIEGOS.includes(toma.guitarrista) ? 'ciego' : 'ajuste';
  return micros.map((micro) =>
    [
      `${nombre}${MICROS_DE_GUITARSET[micro]}`,
      `gs-${toma.guitarrista}`,
      micro,
      acordes,
      toma.forma,
      tonalidad,
      conjunto,
    ].join(';'),
  );
}
