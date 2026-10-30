/**
 * Los acordes de una grabación con croma NNLS: un prototipo para el diferido.
 *
 * **No es el motor de producción** y nada de la aplicación lo llama todavía. Está
 * para que el banco de grabaciones lo compare con `chordsOfRecording` igual con
 * igual: entran las mismas muestras, salen los mismos `CapturedChord[]`, y lo
 * único que cambia es **cómo se saca el croma de cada ventana**. Allí, picos y un
 * descuento de armónicos pico a pico (`leerEspectro`, adr/0107); aquí, el
 * espectro explicado como una suma no negativa de notas con su serie entera
 * (`@core/nnls`, Mauch y Dixon, 2010).
 *
 * Todo lo demás es lo del diferido: la misma ventana y el mismo salto, el mismo
 * suelo de ruido medido en la propia grabación (copiado: allí es privado), la
 * misma lectura de acordes (`readChord` con el mismo mínimo y el bajo como
 * desempate) y **la misma programación dinámica, importada y no copiada**
 * (`tramosDeLasVentanas`), para que lo que mida el banco sea la lectura y no el
 * suavizado.
 *
 * El audio no sale del equipo: entran muestras en memoria y salen símbolos.
 */

import {
  chromaOfWeights,
  logSpectrum,
  nnlsSolve,
  noteDictionary,
  projectOnDictionary,
  subtractBackground,
  type NnlsChroma,
  type NoteDictionary,
} from '@core/nnls';
import { readChord, type CapturedChord, type PitchClass } from '@core/music';

import { dbToLinear } from './chroma';
import { spectrumDb } from './fft';
import { tramosDeLasVentanas, type Frame } from './offline-chords';

/** Lo que dura una ventana: 341 ms, los del diferido (16384 muestras a 48 kHz). */
const WINDOW_SECONDS = 16_384 / 48_000;

/** Las mismas que el diferido: el mínimo de parecido y las ventanas de un acorde. */
const MIN_SCORE = 0.7;
const MIN_FRAMES = 2;

/**
 * Media octava a cada lado, en casillas de tercio de semitono: el ancho del
 * fondo que se resta (`subtractBackground`).
 */
const BACKGROUND_HALF_WIDTH = 18;

/**
 * Lo que tiene que pesar una clase en el croma, frente a la más fuerte, para
 * contar como nota que suena.
 *
 * **Hace falta por el `5` del catálogo.** Un croma con una sola clase limpia se
 * parece a su acorde de quinta en 0,707 —una de sus dos notas, al cien—, y el
 * mínimo del diferido es 0,7: una nota sola se leería `A5` aunque el resolvedor
 * no hubiera dejado ni rastro de la quinta. Un acorde son dos clases como poco,
 * y la segunda tiene que sonar de verdad: una quinta de potencia la pone una
 * cuerda entera, no un resto. Medido en la guitarra sintética: sin esto, las once
 * notas sueltas probadas daban un acorde; con esto, seis, y ningún acorde de los
 * doce se pierde.
 */
const PRESENT = 0.25;

/** La ventana más cercana en potencias de dos a la del diferido, para otra frecuencia de muestreo. */
export function windowFor(sampleRate: number): number {
  return 2 ** Math.round(Math.log2(sampleRate * WINDOW_SECONDS));
}

/** El ruido de fondo de esta grabación, medido en ella misma: lo del diferido. */
function noiseFloor(energies: readonly number[]): number {
  const sorted = [...energies].sort((a, b) => a - b);
  const p10 = sorted[Math.floor(sorted.length * 0.1)]!;
  const median = sorted[Math.floor(sorted.length * 0.5)]!;
  return Math.min(p10 * 2.5, median * 0.25);
}

function rms(samples: Float32Array, from: number, howMany: number): number {
  let sum = 0;
  for (let i = from; i < from + howMany; i += 1) {
    sum += samples[i]! * samples[i]!;
  }
  return Math.sqrt(sum / howMany);
}

/**
 * Lo que el banco puede variar sin tocar el código. El contrato son los dos
 * primeros argumentos; esto es un tercero opcional para barrer el perfil.
 */
export interface NnlsOptions {
  /** Lo que cae cada armónico frente al anterior (`noteDictionary`). 0,8 si no se dice. */
  readonly harmonicDecay?: number;
  /** El exponente de la compresión del espectro (`COMPRESSION`). */
  readonly compression?: number;
}

/**
 * El espectro entra al resolvedor **con raíz cuadrada**, no en magnitud lineal.
 *
 * La cuerda pulsada no tiene una serie fija: la púa la excita con un golpe
 * irregular y cada armónico sale con su propia suerte —en la guitarra sintética,
 * que excita con ruido, el quinto de un Mi grave mide tres veces la fundamental—.
 * En lineal, cada uno de esos excesos es una nota que el perfil no explica y que
 * el resolvedor se inventa. Comprimido, el exceso de tres veces se queda en 1,7,
 * y la serie entera se parece más a un perfil. Es la misma raíz con la que
 * `matchChords` compara el croma, por la misma razón: lo que importa es qué
 * suena, no cuánto. Medido: con lineal, 6 de 12 acordes de la guitarra
 * sintética; con raíz, 11.
 */
const COMPRESSION = 0.5;

/** Los diccionarios se reusan: dependen solo de la frecuencia y la ventana. */
const dictionaries = new Map<string, NoteDictionary>();

function dictionaryFor(sampleRate: number, fftSize: number, options: NnlsOptions): NoteDictionary {
  const key = `${sampleRate}:${fftSize}:${options.harmonicDecay ?? ''}`;
  let dictionary = dictionaries.get(key);
  if (dictionary === undefined) {
    dictionary = noteDictionary({
      sampleRate,
      fftSize,
      ...(options.harmonicDecay === undefined ? {} : { harmonicDecay: options.harmonicDecay }),
    });
    dictionaries.set(key, dictionary);
  }
  return dictionary;
}

/**
 * El croma NNLS de un bloque de muestras: espectro, rejilla logarítmica, fondo
 * fuera y la mezcla de notas que mejor lo explica.
 *
 * Exportado para medirlo suelto: es lo único que este prototipo cambia.
 */
export function nnlsChromaOfBlock(
  block: Float32Array,
  sampleRate: number,
  options: NnlsOptions = {},
): NnlsChroma {
  const dictionary = dictionaryFor(sampleRate, block.length, options);
  const exponent = options.compression ?? COMPRESSION;
  const magnitudes = spectrumDb(block).map((db) => dbToLinear(db) ** exponent);
  const spectrum = subtractBackground(logSpectrum(magnitudes, dictionary), BACKGROUND_HALF_WIDTH);
  const weights = nnlsSolve(dictionary.gram, projectOnDictionary(dictionary, spectrum));
  return chromaOfWeights(dictionary.notes, weights);
}

/** Lo que se oyó en una ventana: lo mismo que guarda el diferido. */
export type NnlsFrame = Frame;

/** Lo que se lee de una ventana con sonido: el acorde, o nada si no lo es. */
function readFrame(lectura: NnlsChroma, at: number): NnlsFrame {
  const sounding = lectura.chroma.filter((value) => value >= PRESENT).length;
  const reading =
    sounding < 2
      ? null
      : readChord(lectura.chroma, {
          accidental: 'sharp',
          minScore: MIN_SCORE,
          bajo: lectura.bass as PitchClass | null,
        });
  const match = reading?.best ?? null;
  return {
    at,
    chord: match === null ? null : { root: match.root, notes: match.notes },
    score: match?.score ?? 0,
    margin: reading?.margin ?? 0,
  };
}

/**
 * Los acordes de una grabación, leídos con croma NNLS.
 *
 * El contrato del banco: muestras y frecuencia de muestreo, y una promesa con lo
 * mismo que devuelve el diferido. Es asíncrona por el contrato, no porque espere
 * a nada.
 */
export async function acordesConNnls(
  samples: Float32Array,
  sampleRate: number,
  options: NnlsOptions = {},
): Promise<CapturedChord[]> {
  const fftSize = windowFor(sampleRate);
  const hop = fftSize / 4;
  if (samples.length < fftSize) {
    return [];
  }

  const energies: number[] = [];
  for (let i = 0; i + fftSize <= samples.length; i += hop) {
    energies.push(rms(samples, i, fftSize));
  }
  const floor = noiseFloor(energies);

  const frames: NnlsFrame[] = energies.map((energy, index) => {
    const from = index * hop;
    const at = Math.round(((from + fftSize / 2) / sampleRate) * 1000);
    if (energy < floor) {
      return { at, chord: null, score: 0, margin: 0 };
    }
    return readFrame(
      nnlsChromaOfBlock(samples.subarray(from, from + fftSize), sampleRate, options),
      at,
    );
  });

  return segmentsOf(frames);
}

/**
 * De las ventanas leídas a los acordes, **con la misma decisión que el diferido**
 * (`tramosDeLasVentanas`): la secuencia entera de una vez, las ventanas seguidas
 * del mismo acorde en un solo tramo y los tramos cortos fuera. Sin tonalidad,
 * porque el banco no la pasa: así el diferido solo premia que un acorde dure.
 */
export function segmentsOf(frames: readonly NnlsFrame[]): CapturedChord[] {
  return tramosDeLasVentanas(frames, { minFrames: MIN_FRAMES }).map((tramo) => ({
    root: tramo.chord.root,
    notes: tramo.chord.notes,
    at: frames[tramo.from]!.at,
    score: tramo.score,
    margin: tramo.margin,
  }));
}
