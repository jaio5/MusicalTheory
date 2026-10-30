/**
 * Qué acorde suena, sabiendo **qué notas** suenan y no qué espectro.
 *
 * El diferido de serie (`audio/offline-chords.ts`) lee cada ventana del
 * espectro: croma, armónicos descontados, y de ahí el acorde. Un transcriptor
 * de notas —el prototipo con basic-pitch, `audio/acordes-basic-pitch.ts`— ya
 * ha hecho el trabajo de los armónicos y entrega notas con su principio, su
 * final y su confianza. Esto es lo que queda: de esas notas, el croma, el bajo y
 * la lectura de `readChord`, ventana a ventana y con las mismas ventanas que el
 * diferido, para que la programación dinámica de después sea la misma.
 *
 * TypeScript puro: entran notas en segundos y salen ventanas leídas.
 */

import { readChord } from './chord-matching';
import { midiToPitchClass, type Accidental, type PitchClass } from './notes';

/** Una nota que el transcriptor ha oído. Tiempos en segundos. */
export interface NotaOida {
  readonly midi: number;
  readonly desde: number;
  readonly hasta: number;
  /** De 0 a 1: lo seguro que estaba el transcriptor de que sonaba. */
  readonly confianza: number;
}

/** Una nota dentro de una ventana: su altura y cuánto ha pesado en ella. */
export interface NotaEnLaVentana {
  readonly midi: number;
  /** Confianza por segundos sonando dentro de la ventana. */
  readonly peso: number;
}

/**
 * Lo que tiene que pesar una clase de altura, frente a la más fuerte, para
 * contar como nota que suena.
 *
 * Un transcriptor deja colas: una nota del acorde anterior que se apaga cuando
 * ya suena el siguiente, o un armónico que se le escapa con poca confianza. Con
 * un décimo se quedan fuera sin tocar una tercera que suene floja.
 */
const PESO_MINIMO = 0.1;

/**
 * Cuántas clases de altura distintas tienen que sonar para que haya acorde.
 *
 * **Con una o dos no se inventa ninguno.** Una nota sola el reconocedor la lee
 * como su quinta (`C5`), y dos notas encajan casi enteras en varios acordes a la
 * vez. Esa ventana sale sin acorde, que es como el diferido apunta la duda que
 * no puede resolver: no se escribe nada en vez de escribir algo a ciegas.
 */
export const CLASES_MINIMAS = 3;

/** Lo que el diferido exige a una ventana para parecerse a un acorde. */
const PARECIDO_DEL_DIFERIDO = 0.7;

/** Cuántos segundos de la nota caen dentro de la ventana. */
function solape(nota: NotaOida, desde: number, hasta: number): number {
  return Math.max(0, Math.min(nota.hasta, hasta) - Math.max(nota.desde, desde));
}

/**
 * Las notas que suenan en una ventana, una por altura y de grave a agudo.
 *
 * El peso es **la confianza por la duración dentro de la ventana**: una nota
 * que solo roza el borde pesa poco aunque el transcriptor estuviera seguro, y
 * una que dura toda la ventana con poca confianza también. La misma altura
 * partida en dos notas —un rasgueo repetido— suma.
 */
export function notasDeLaVentana(
  notas: readonly NotaOida[],
  desde: number,
  hasta: number,
): NotaEnLaVentana[] {
  const pesos = new Map<number, number>();
  for (const nota of notas) {
    const dentro = solape(nota, desde, hasta);
    if (dentro > 0 && nota.confianza > 0) {
      pesos.set(nota.midi, (pesos.get(nota.midi) ?? 0) + nota.confianza * dentro);
    }
  }
  return [...pesos.entries()]
    .map(([midi, peso]) => ({ midi, peso }))
    .sort((a, b) => a.midi - b.midi);
}

/**
 * Quita las notas fantasma de octava que asoman por debajo del bajo.
 *
 * Un transcriptor de notas se equivoca de octava hacia abajo: con un Do mayor
 * abierto, basic-pitch dio un Do2 que nadie tocaba debajo del Do3. Para el
 * croma da igual —es la misma clase—, pero el bajo sale de la nota más grave, y
 * un fantasma bajo otra nota —un Mi2 bajo el Mi3 de un Do/Mi— cambia la
 * inversión, que es lo que desempata `Am7` y `C6` en `readChord`.
 *
 * La más grave es fantasma si **suena su octava de arriba más fuerte que ella y
 * nada entre las dos**. La segunda condición es la que separa el fantasma de un
 * bajo doblado de verdad: un Do3 con su Do4 encima lleva el Mi y el Sol en
 * medio; un Do2 fantasma bajo el Do3 deja una octava vacía, que en una guitarra
 * no deja nadie.
 */
export function sinFantasmasDeOctava(notas: readonly NotaEnLaVentana[]): NotaEnLaVentana[] {
  const quedan = [...notas].sort((a, b) => a.midi - b.midi);
  for (;;) {
    const [grave] = quedan;
    if (grave === undefined) {
      return quedan;
    }
    const octava = quedan.find((nota) => nota.midi === grave.midi + 12);
    const enMedio = quedan.some((nota) => nota.midi > grave.midi && nota.midi < grave.midi + 12);
    if (octava === undefined || enMedio || grave.peso >= octava.peso) {
      return quedan;
    }
    quedan.shift();
  }
}

/** Una ventana leída: el acorde que explica sus notas, o nada, y su duda. */
export interface VentanaDeNotas {
  /** Milisegundos: el centro de la ventana, como en el diferido. */
  readonly at: number;
  readonly chord: { readonly root: PitchClass; readonly notes: readonly PitchClass[] } | null;
  readonly score: number;
  readonly margin: number;
  /** La clase de la nota más grave que cuenta, o nulo si no suena nada. */
  readonly bajo: PitchClass | null;
  /** Cuántas clases de altura distintas suenan. */
  readonly clases: number;
}

export interface OpcionesDeLectura {
  readonly accidental?: Accidental;
  /** Por debajo de esto no se parece a ningún acorde. El del diferido, 0,7. */
  readonly minScore?: number;
}

/**
 * El acorde de una ventana, a partir de las notas que suenan en ella.
 *
 * Croma con los pesos de cada clase, sin los fantasmas de octava y sin las
 * clases que no llegan al mínimo; bajo de la más grave que queda; y lectura con
 * `readChord`, la misma que hace el diferido con su croma del espectro.
 */
export function leerNotas(
  notas: readonly NotaOida[],
  desde: number,
  hasta: number,
  opciones: OpcionesDeLectura = {},
): VentanaDeNotas {
  const at = Math.round(((desde + hasta) / 2) * 1000);
  const suenan = sinFantasmasDeOctava(notasDeLaVentana(notas, desde, hasta));

  const croma = new Array<number>(12).fill(0);
  for (const nota of suenan) {
    croma[midiToPitchClass(nota.midi)]! += nota.peso;
  }
  const fuerte = Math.max(...croma);
  for (const [clase, peso] of croma.entries()) {
    if (peso < fuerte * PESO_MINIMO) {
      croma[clase] = 0;
    }
  }

  const clases = croma.filter((peso) => peso > 0).length;
  const grave = suenan.find((nota) => croma[midiToPitchClass(nota.midi)]! > 0);
  const bajo = grave === undefined ? null : midiToPitchClass(grave.midi);

  if (clases < CLASES_MINIMAS) {
    return { at, chord: null, score: 0, margin: 0, bajo, clases };
  }

  const lectura = readChord(croma, {
    accidental: opciones.accidental ?? 'sharp',
    minScore: opciones.minScore ?? PARECIDO_DEL_DIFERIDO,
    bajo,
  });
  // Lo mismo si suenan tres pero el que mejor las explica es una quinta: la
  // tercera era una cola o un armónico tan flojo que no cuenta, y lo que queda
  // son dos notas.
  if (lectura === null || lectura.best.notes.length < CLASES_MINIMAS) {
    return { at, chord: null, score: 0, margin: 0, bajo, clases };
  }
  return {
    at,
    chord: { root: lectura.best.root, notes: lectura.best.notes },
    score: lectura.best.score,
    margin: lectura.margin,
    bajo,
    clases,
  };
}

/**
 * Ventana y salto del diferido, en segundos: 16384 y 4096 muestras a 48 kHz.
 *
 * Los mismos a propósito. El premio por quedarse en un acorde de la
 * programación dinámica está pensado para ventanas de un tercio de segundo, y
 * con otras el banco mediría también el cambio de ventana.
 */
export const VENTANA_DEL_DIFERIDO = 16_384 / 48_000;
export const SALTO_DEL_DIFERIDO = 4096 / 48_000;

/** Todas las ventanas de una grabación leídas desde sus notas. */
export function leerVentanasDeNotas(
  notas: readonly NotaOida[],
  duracion: number,
  opciones: OpcionesDeLectura & { readonly ventana?: number; readonly salto?: number } = {},
): VentanaDeNotas[] {
  const ventana = opciones.ventana ?? VENTANA_DEL_DIFERIDO;
  const salto = opciones.salto ?? SALTO_DEL_DIFERIDO;
  const ventanas: VentanaDeNotas[] = [];
  // Multiplicando y no sumando el salto: sumado, el error de coma flotante se
  // acumula y la última ventana entra o no según el largo de la grabación.
  for (let i = 0; i * salto + ventana <= duracion; i += 1) {
    ventanas.push(leerNotas(notas, i * salto, i * salto + ventana, opciones));
  }
  return ventanas;
}
