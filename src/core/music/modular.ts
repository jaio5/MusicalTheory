/**
 * Modular a una tonalidad vecina con un acorde pivote
 * ([adr/0259](../../../docs/adr/0259-una-parte-nueva-en-la-tonalidad-vecina.md)).
 *
 * **Un pivote es un acorde que está en las dos tonalidades**: se oye como de la
 * que se deja y, por lo que viene detrás, resulta ser de la que llega. Aquí van
 * las dos vecinas que cambian la armadura —la de la dominante y la de la
 * subdominante—, cada una con su pivote y la parte que la asienta: el pivote, la
 * dominante de la tonalidad nueva y su tónica.
 *
 * **Y la vuelta va escrita**
 * ([adr/0260](../../../docs/adr/0260-el-puente-acaba-en-la-dominante-de-la-cancion.md)):
 * el último acorde es la dominante de la tonalidad de la canción, dicha como
 * grado de la vecina. Desde la de la dominante es su propia tónica —Sol es el I
 * de Sol y el V de Do—; desde la de la subdominante, su dominante de la
 * dominante.
 *
 * **La relativa también**
 * ([adr/0261](../../../docs/adr/0261-el-puente-en-la-relativa-no-cambia-el-tono-de-la-parte.md)):
 * tiene las mismas notas, así que su puente se escribe con grados de la propia
 * tonalidad y la parte no lleva subida. Lo que la hace sonar a otra tonalidad es
 * su dominante: `V/vi` hacia la relativa menor, `VII` hacia la relativa mayor.
 */

import type { KeyMode } from './keys';
import { normalizePitchClass, type PitchClass } from './notes';
import type { DegreeSymbol } from './progressions';
import type { Subida } from './song';

export interface Modulacion {
  /** A dónde va: la vecina una quinta arriba, una cuarta arriba o la relativa. */
  readonly a: 'dominante' | 'subdominante' | 'relativa';
  /**
   * Lo que sube la parte nueva sobre la tonalidad de la canción (`Part.sube`).
   * A la relativa no sube: se escribe con los grados de la canción.
   */
  readonly sube?: Extract<Subida, 5 | 7>;
  /** El pivote, dicho como grado de la tonalidad que se deja y de la que llega. */
  readonly pivote: { readonly antes: DegreeSymbol; readonly despues: DegreeSymbol };
  /**
   * Los grados de la parte nueva, **escritos en el tono de la parte** —la vecina,
   * o la tonalidad de la canción si va a la relativa—, uno por compás. El
   * primero es el pivote, la dominante nueva va antes que su tónica y el último
   * es la vuelta.
   */
  readonly degrees: readonly DegreeSymbol[];
  /**
   * El acorde que trae de vuelta: la dominante de la tonalidad de la canción,
   * escrita como grado del tono de la parte. Es el último de `degrees`.
   */
  readonly vuelta: DegreeSymbol;
}

const MODULACIONES: Readonly<Record<KeyMode, readonly Modulacion[]>> = {
  major: [
    // De Do a Sol: Am es vi allí y ii aquí. Am – Em – D – G, y ese Sol en el que
    // cae la cadencia es la dominante de Do.
    {
      a: 'dominante',
      sube: 7,
      pivote: { antes: 'vi', despues: 'ii' },
      degrees: ['ii', 'vi', 'V', 'I'],
      vuelta: 'I',
    },
    // De Do a Fa: Dm es ii allí y vi aquí. Dm – C – F – G: el Sol no es de Fa, es
    // su dominante de la dominante, y en Do es la dominante a secas.
    {
      a: 'subdominante',
      sube: 5,
      pivote: { antes: 'ii', despues: 'vi' },
      degrees: ['vi', 'V', 'I', 'V/V'],
      vuelta: 'V/V',
    },
    // De Do a La menor: Am es el vi aquí y el i allí. Am – E – Am – G: el Mi
    // mayor, con su Sol sostenido, es lo que la hace tonalidad y no un descanso.
    {
      a: 'relativa',
      pivote: { antes: 'vi', despues: 'i' },
      degrees: ['vi', 'V/vi', 'vi', 'V'],
      vuelta: 'V',
    },
  ],
  minor: [
    // De La menor a Mi menor: la tónica que se deja es el iv. Am – B – Em – E: la
    // tónica nueva se hace mayor y es la dominante de La menor.
    {
      a: 'dominante',
      sube: 7,
      pivote: { antes: 'i', despues: 'iv' },
      degrees: ['iv', 'V', 'i', 'V/iv'],
      vuelta: 'V/iv',
    },
    // De La menor a Re menor: Fa es VI allí y III aquí. F – A – Dm – E.
    {
      a: 'subdominante',
      sube: 5,
      pivote: { antes: 'VI', despues: 'III' },
      degrees: ['III', 'V', 'i', 'V/V'],
      vuelta: 'V/V',
    },
    // De La menor a Do: C es el III aquí y el I allí. C – G – C – E: el Sol
    // natural es la dominante de Do, y el Mi mayor devuelve a La menor.
    {
      a: 'relativa',
      pivote: { antes: 'III', despues: 'I' },
      degrees: ['III', 'VII', 'III', 'V'],
      vuelta: 'V',
    },
  ],
};

/**
 * La tonalidad a la que llega una modulación: la vecina en el mismo modo, o la
 * relativa en el otro —una tercera menor abajo desde mayor, arriba desde menor—.
 */
export function tonalidadDeLlegada(
  tonic: PitchClass,
  mode: KeyMode,
  modulacion: Pick<Modulacion, 'sube'>,
): { readonly tonic: PitchClass; readonly mode: KeyMode } {
  if (modulacion.sube !== undefined) {
    return { tonic: normalizePitchClass(tonic + modulacion.sube), mode };
  }
  return mode === 'major'
    ? { tonic: normalizePitchClass(tonic + 9), mode: 'minor' }
    : { tonic: normalizePitchClass(tonic + 3), mode: 'major' };
}

/** Las tres modulaciones que se proponen desde una tonalidad de este modo. */
export function modulaciones(mode: KeyMode): readonly Modulacion[] {
  return MODULACIONES[mode];
}
