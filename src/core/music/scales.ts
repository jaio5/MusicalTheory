/**
 * Escalas como listas de intervalos en semitonos desde la tónica.
 *
 * Una escala aquí no tiene octava: es un conjunto de clases de altura. Quien
 * necesite trastes concretos multiplica por octavas al pintarlos.
 */

import { normalizePitchClass, type Accidental, type PitchClass } from './notes';

import { keyPosition } from './circle-of-fifths';

export type ScaleId =
  | 'major'
  | 'naturalMinor'
  | 'majorPentatonic'
  | 'minorPentatonic'
  | 'blues'
  | 'majorBlues'
  | 'dorian'
  | 'mixolydian'
  | 'phrygian'
  | 'lydian'
  | 'locrian'
  | 'harmonicMinor'
  | 'melodicMinor'
  | 'wholeTone';

/** Escalas de siete notas: las únicas que admiten armonización por terceras. */
export type HeptatonicScaleId = Extract<
  ScaleId,
  | 'major'
  | 'naturalMinor'
  | 'dorian'
  | 'mixolydian'
  | 'phrygian'
  | 'lydian'
  | 'locrian'
  | 'harmonicMinor'
  | 'melodicMinor'
>;

export interface ScaleDefinition {
  readonly id: ScaleId;
  /** Nombre para la interfaz, en español. */
  readonly name: string;
  /** Semitonos desde la tónica, en orden ascendente y empezando por 0. */
  readonly intervals: readonly number[];
  /** Qué aporta al que toca, en una frase. */
  readonly character: string;
  /**
   * Semitonos hasta la tónica de la mayor de la que sale.
   *
   * Es lo que decide si sus alteraciones se escriben con sostenidos o con
   * bemoles: la pentatónica menor de C sale de Eb mayor, y por eso es
   * C Eb F G Bb y no C D# F G A#, que suena igual y no lo escribe nadie.
   */
  readonly parentOffset: number;
}

export const SCALES: Readonly<Record<ScaleId, ScaleDefinition>> = {
  major: {
    id: 'major',
    name: 'Mayor',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    character: 'La referencia. Todo lo demás se explica como una alteración de esta.',
    parentOffset: 0,
  },
  naturalMinor: {
    id: 'naturalMinor',
    name: 'Menor natural',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    character: 'La relativa menor de la mayor: las mismas notas, otro centro.',
    parentOffset: 3,
  },
  majorPentatonic: {
    id: 'majorPentatonic',
    name: 'Pentatónica mayor',
    intervals: [0, 2, 4, 7, 9],
    character: 'A mayor sin los dos grados que chocan. Difícil sonar mal.',
    parentOffset: 0,
  },
  minorPentatonic: {
    id: 'minorPentatonic',
    name: 'Pentatónica menor',
    intervals: [0, 3, 5, 7, 10],
    character: 'La caja del rock. La primera posición que aprende todo el mundo.',
    parentOffset: 3,
  },
  blues: {
    id: 'blues',
    name: 'Blues',
    intervals: [0, 3, 5, 6, 7, 10],
    character: 'La pentatónica menor con la quinta bemol de paso.',
    parentOffset: 3,
  },
  majorBlues: {
    id: 'majorBlues',
    name: 'Blues mayor',
    intervals: [0, 2, 3, 4, 7, 9],
    character: 'La pentatónica mayor con la tercera menor de paso, rozando la mayor.',
    // Sale de la pentatónica mayor, así que se escribe con la armadura de su
    // tónica; la tercera menor es de paso, como la quinta bemol del blues.
    parentOffset: 0,
  },
  dorian: {
    id: 'dorian',
    name: 'Dórico',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    character: 'Menor con la sexta mayor. Menos oscura que la menor natural.',
    parentOffset: 10,
  },
  mixolydian: {
    id: 'mixolydian',
    name: 'Mixolidio',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    character: 'Mayor con la séptima menor. El sonido del riff sobre dominante.',
    parentOffset: 5,
  },
  phrygian: {
    id: 'phrygian',
    name: 'Frigio',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    character: 'Menor con la segunda bemol. El giro español y el metal.',
    parentOffset: 8,
  },
  lydian: {
    id: 'lydian',
    name: 'Lidio',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    character: 'Mayor con la cuarta aumentada. Suena a quedarse flotando.',
    // El cuarto modo: Fa lidio son las notas de Do mayor, una quinta más abajo.
    parentOffset: 7,
  },
  locrian: {
    id: 'locrian',
    name: 'Locrio',
    intervals: [0, 1, 3, 5, 6, 8, 10],
    character: 'Menor con la segunda y la quinta bemoles: su tónica es un acorde disminuido.',
    // El séptimo modo: Si locrio son las notas de Do mayor, un semitono más arriba.
    parentOffset: 1,
  },
  harmonicMinor: {
    id: 'harmonicMinor',
    name: 'Menor armónica',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    character: 'Menor con sensible: crea la dominante que la menor natural no tiene.',
    parentOffset: 3,
  },
  melodicMinor: {
    id: 'melodicMinor',
    name: 'Menor melódica',
    intervals: [0, 2, 3, 5, 7, 9, 11],
    character: 'Menor con la sexta y la séptima mayores: la que se canta subiendo sin saltos.',
    // La ascendente es la mayor con la tercera rebajada, y se escribe con la
    // armadura de la mayor de su tónica. Con la de su relativa —la de la menor
    // armónica— La saldría con Gb y Ab, y Re con Db: la sexta y la séptima suben,
    // y subir pide sostenidos. Con esta solo falla Sol, cuyo Bb sale A#, y lo
    // arregla `spellScaleOf`, que escribe cada nota con su letra. La tónica, en
    // cambio, se nombra como la de la natural: lo decide `accidentalForScale`.
    parentOffset: 0,
  },
  wholeTone: {
    id: 'wholeTone',
    name: 'De tonos',
    intervals: [0, 2, 4, 6, 8, 10],
    character: 'Seis notas a un tono cada una: sin semitonos, nada tira hacia ningún sitio.',
    // No sale de ninguna mayor: se escribe con la armadura de su tónica, que es
    // lo que hace quien la lee como una mayor con la cuarta y la quinta movidas.
    parentOffset: 0,
  },
};

export const SCALE_IDS: readonly ScaleId[] = Object.keys(SCALES) as ScaleId[];

export const HEPTATONIC_SCALE_IDS: readonly HeptatonicScaleId[] = [
  'major',
  'naturalMinor',
  'dorian',
  'mixolydian',
  'phrygian',
  'lydian',
  'locrian',
  'harmonicMinor',
  'melodicMinor',
];

export function isHeptatonic(id: ScaleId): id is HeptatonicScaleId {
  return SCALES[id].intervals.length === 7;
}

/** Las clases de altura de la escala, ordenadas desde la tónica. */
/**
 * Cómo se escriben las alteraciones de esta escala sobre esta tónica.
 *
 * Cada escala se escribe con la armadura de la mayor de la que sale, que es la
 * regla de toda la vida: C mixolidio viene de F mayor, así que su séptima es
 * Bb; B menor viene de D mayor, así que su tercera es F# y no Gb.
 */
export function accidentalForScale(tonic: PitchClass, id: ScaleId): Accidental {
  /*
    La melódica sale de la mayor de su tónica, pero esa tónica es la de una
    menor: la de C# es Db mayor, y por ahí salía «Db melódica» al lado de «C#
    natural» y «C# armónica», tres nombres para la misma tónica y dos letras. Cuando
    la tónica es tecla negra se nombra como la natural; con tónica natural no hay
    nombre que elegir y sigue mandando la mayor, que da los sostenidos de la sexta
    y la séptima.
  */
  if (id === 'melodicMinor' && TECLAS_NEGRAS.includes(normalizePitchClass(tonic))) {
    return accidentalForScale(tonic, 'naturalMinor');
  }
  /*
    La de tonos no sale de ninguna mayor, y la armadura de su tónica la escribía
    al revés de como se lee: Do salía C D E Gb Ab Bb y Fa, F G A B Db Eb, con
    bemoles en una escala que solo sube —su cuarta, su quinta y su sexta son
    aumentadas, no rebajadas—. Con tónica natural se escribe con sostenidos, que
    es como la escriben los métodos: C D E F# G# A#. Con tónica negra manda la
    tónica, y eso lo decide la rueda.
  */
  if (id === 'wholeTone' && !TECLAS_NEGRAS.includes(normalizePitchClass(tonic))) {
    return 'sharp';
  }
  const position = keyPosition(normalizePitchClass(tonic + SCALES[id].parentOffset), 'major');

  // Cuando la mayor de la que sale es C no hay armadura que mande, y entonces
  // decide la escala: si rebaja algún grado se escribe con bemoles. Es lo que
  // hace que el blues de A tenga Eb y no D#.
  if (position === 0) {
    return SCALES[id].intervals.some((interval) => LOWERED.includes(interval)) ? 'flat' : 'sharp';
  }
  // En la sexta casilla la rueda junta F# y Gb, y se escoge F#. Pero F# mayor
  // escribe el Fa como E#, así que una escala con tónica en Fa que salga de ahí
  // —Fa locrio, el único del catálogo— saldría F F# G# A# B C# D#: la tónica
  // natural y el resto con sostenidos. De Gb mayor sale F Gb Ab Bb Cb Db Eb.
  if (position === 6 && normalizePitchClass(tonic) === F_PITCH) {
    return 'flat';
  }
  return position <= 6 ? 'sharp' : 'flat';
}

/** Las tónicas que se pueden escribir con dos letras: C#/Db, D#/Eb, F#/Gb, G#/Ab y A#/Bb. */
const TECLAS_NEGRAS: readonly number[] = [1, 3, 6, 8, 10];

/** La clase de altura de Fa, la tónica que la sexta casilla escribe E#. */
const F_PITCH = 5;

/** Intervalos que solo aparecen rebajando un grado de la mayor. */
const LOWERED: readonly number[] = [1, 3, 6, 8, 10];

export function scaleNotes(tonic: PitchClass, id: ScaleId): PitchClass[] {
  return SCALES[id].intervals.map((interval) => normalizePitchClass(tonic + interval));
}

export function isInScale(pitchClass: PitchClass, tonic: PitchClass, id: ScaleId): boolean {
  return scaleNotes(tonic, id).includes(pitchClass);
}

/**
 * Grado de la nota dentro de la escala, empezando por 1 en la tónica.
 * Devuelve null si la nota no pertenece a la escala.
 */
export function scaleDegree(pitchClass: PitchClass, tonic: PitchClass, id: ScaleId): number | null {
  const index = scaleNotes(tonic, id).indexOf(pitchClass);
  return index === -1 ? null : index + 1;
}
