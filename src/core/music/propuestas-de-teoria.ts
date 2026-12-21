/**
 * **Lo que la teoría propone cambiar en lo que se oyó** (adr/0194).
 *
 * Al tocar, el motor escribe lo que oye, y a veces lo que oye no es lo que se
 * quería: un dedo medio traste al lado, un acorde que el croma confundió con su
 * vecino. «No lo oí claro» ya pregunta por lo que el motor no tenía claro; esto
 * mira **lo que sí tenía claro pero choca con la teoría**, y lo propone en otro
 * color, con su porqué, para aceptarlo o dejarlo.
 *
 * **Lo propone el dominio y no un modelo** (adr/0127, adr/0155): una lista
 * cerrada de reglas que se comprueban con un test, sin cupo y sin red. Y **solo
 * sobre lo oído**: lo que se escribió a mano se escribió queriendo, y una nota
 * fuera de la tonalidad puesta a propósito no es un error.
 *
 * Las dos reglas, y por qué son tan estrechas (revisadas por oficio, adr/0194):
 *
 * - **Una nota oída que no es de la tonalidad ni del acorde que suena, que dura
 *   un pulso o más y está a un semitono de una nota del acorde.** Una nota de
 *   paso cromática es música; una nota larga que roza el acorde a un semitono es
 *   lo que suena a «me he equivocado de traste». Se propone la nota del acorde.
 *   No se mira sobre un acorde de fuera de la tonalidad (allí la tonalidad no
 *   dice qué es roce), ni si la nota siguiente es justo la del acorde: eso es una
 *   apoyatura ya resuelta. Las notas de blues sí se marcan —el Mib por Mi sobre
 *   Do es el traste equivocado más común—, y la frase dice que pueden buscarse.
 * - **Un acorde oído que no es de la tonalidad, cuando el motor dudó con uno que
 *   sí lo es.** Un acorde de fuera es música, y por eso no se propone cambiarlo a
 *   secas: solo si lo que el motor consideró también era de la tonalidad, y no si
 *   el acorde de al lado lo explica (una dominante secundaria seguida de su
 *   destino, el napolitano antes del V, el iv del mayor junto al IV o al I). Los
 *   dudosos no entran: de esos ya pregunta «No lo oí claro».
 *
 * «De la tonalidad» se decide por las notas: todas en la escala mayor, o en la
 * menor natural con su sensible (el V mayor del menor).
 */

import { blockChord, isDoubtful, tonicaDe, type Arrangement, type Block } from './arrangement';
import { enPulsos } from '../cifras';
import { keyName, type KeyMode } from './keys';
import { midiOf, writeNote, type LeadNote } from './melody';
import { normalizePitchClass, noteName, type PitchClass } from './notes';
import type { DegreeSymbol } from './progressions';
import { scaleNotes } from './scales';

export type PropuestaDeTeoria =
  | {
      readonly tipo: 'nota';
      readonly partId: string;
      /** La nota de la canción a la que se refiere. */
      readonly id: string;
      /** La altura propuesta, en semitonos sobre la tónica, como `LeadNote.offset`. */
      readonly offset: number;
      readonly de: string;
      readonly a: string;
      readonly porque: string;
    }
  | {
      readonly tipo: 'acorde';
      readonly partId: string;
      /** El bloque de la canción al que se refiere. */
      readonly id: string;
      readonly degree: DegreeSymbol;
      readonly de: string;
      readonly a: string;
      readonly porque: string;
    };

/** Lo que dura como mínimo una nota para que su roce cuente: un pulso. */
export const DURA_LO_QUE_SE_OYE = 1;

/** Las notas de la tonalidad: la escala, y en menor también su sensible. */
export function notasDeLaTonalidad(tonic: PitchClass, mode: KeyMode): ReadonlySet<PitchClass> {
  const escala = scaleNotes(tonic, mode === 'major' ? 'major' : 'naturalMinor');
  return new Set(mode === 'major' ? escala : [...escala, normalizePitchClass(tonic + 11)]);
}

function nombreDeNota(note: LeadNote, tonic: PitchClass, mode: KeyMode): string {
  const escrita = writeNote(note, tonic, mode);
  return `${escrita.letter}${escrita.accidental}`;
}

/** El bloque que suena en el pulso `pulso` de una parte, o nulo si ahí no hay acorde. */
function acordeEn(blocks: readonly Block[], pulso: number): Block | null {
  let inicio = 0;
  for (const block of blocks) {
    if (pulso >= inicio && pulso < inicio + block.beats) {
      return block;
    }
    inicio += block.beats;
  }
  return null;
}

function propuestaDeNota(
  partId: string,
  note: LeadNote,
  siguiente: LeadNote | undefined,
  blocks: readonly Block[],
  tonic: PitchClass,
  mode: KeyMode,
  deLaTonalidad: ReadonlySet<PitchClass>,
): PropuestaDeTeoria | null {
  if (note.clarity === undefined || note.length < DURA_LO_QUE_SE_OYE) {
    return null;
  }
  const block = acordeEn(blocks, note.start);
  if (block === null) {
    return null;
  }
  const acorde = blockChord(tonic, mode, block);
  const clase = normalizePitchClass(midiOf(note, tonic));
  if (
    deLaTonalidad.has(clase) ||
    acorde.notes.includes(clase) ||
    !acorde.notes.every((nota) => deLaTonalidad.has(nota))
  ) {
    return null;
  }
  // A un semitono, arriba o abajo, y si las dos son del acorde —con una cuatríada
  // pasa—, la de arriba. Las dos vecinas de una nota que no es de la tonalidad sí
  // lo son: ni en mayor ni en menor con su sensible hay dos fuera seguidas.
  const paso = [1, -1].find((uno) => acorde.notes.includes(normalizePitchClass(clase + uno)));
  if (paso === undefined) {
    return null;
  }
  const propuesta = { ...note, offset: note.offset + paso };
  // Ya resuelta: la siguiente entra justo al acabar esta y es la del acorde.
  if (
    siguiente !== undefined &&
    siguiente.start === note.start + note.length &&
    siguiente.offset === propuesta.offset
  ) {
    return null;
  }
  // Se escribe por a dónde va, no por la armadura: la que sube a la del acorde
  // lleva sostenido (D# → E) y la que baja, bemol (Ab → G).
  const de = noteName(clase, paso === 1 ? 'sharp' : 'flat');
  const a = nombreDeNota(propuesta, tonic, mode);
  return {
    tipo: 'nota',
    partId,
    id: note.id,
    offset: propuesta.offset,
    de,
    a,
    porque: `${de} dura ${enPulsos(note.length)} y roza a ${a}, que está a un semitono y es de ${acorde.symbol}. Si querías ${a}, cámbiala; si la buscabas (una nota de blues, una apoyatura), déjala.`,
  };
}

/** Los acordes del modo menor que el mayor toma prestados más a menudo. */
const PRESTADOS_DEL_MENOR: readonly DegreeSymbol[] = ['bIII', 'iv', 'bVI', 'bVII'];

/**
 * Si el acorde de al lado explica el que se oyó: entonces es música y no se
 * propone cambiarlo.
 */
function loExplicaSuVecino(
  degree: DegreeSymbol,
  antes: Block | undefined,
  despues: Block | undefined,
  mode: KeyMode,
): boolean {
  if (degree.startsWith('V/')) {
    return despues?.degree === degree.slice(2);
  }
  if (degree === 'bII') {
    return despues?.degree === 'V';
  }
  if (mode === 'major' && degree === 'iv') {
    return [antes?.degree, despues?.degree].some((vecino) => vecino === 'IV' || vecino === 'I');
  }
  return false;
}

/** Qué es el acorde de fuera, dicho para quien quizá lo buscaba. */
function queEs(degree: DegreeSymbol, tonic: PitchClass, mode: KeyMode): string {
  if (degree.startsWith('V/')) {
    const destino = blockChord(tonic, mode, { degree: degree.slice(2) as DegreeSymbol }).symbol;
    return `es la dominante de ${destino}, y suele ir justo antes de él`;
  }
  if (degree === 'bII') {
    return 'es el acorde napolitano';
  }
  if (mode === 'major' && PRESTADOS_DEL_MENOR.includes(degree)) {
    return `es un acorde prestado de ${keyName(tonic, 'minor')}`;
  }
  return 'los acordes de fuera de la tonalidad también se usan';
}

function propuestaDeAcorde(
  partId: string,
  blocks: readonly Block[],
  indice: number,
  tonic: PitchClass,
  mode: KeyMode,
  deLaTonalidad: ReadonlySet<PitchClass>,
): PropuestaDeTeoria | null {
  const block = blocks[indice]!;
  if (block.source !== 'heard' || isDoubtful(block)) {
    return null;
  }
  const oido = blockChord(tonic, mode, block);
  const esDeLaTonalidad = (notas: readonly PitchClass[]) =>
    notas.every((nota) => deLaTonalidad.has(nota));
  if (
    esDeLaTonalidad(oido.notes) ||
    loExplicaSuVecino(block.degree, blocks[indice - 1], blocks[indice + 1], mode)
  ) {
    return null;
  }
  const otro = block.alternatives.find((degree) =>
    esDeLaTonalidad(blockChord(tonic, mode, { degree }).notes),
  );
  if (otro === undefined) {
    return null;
  }
  const de = oido.symbol;
  // Con la misma fundamental que la tónica, «A es de fuera de A menor» se lee como
  // un absurdo: se dice que es el acorde.
  const sujeto = oido.root === tonic ? `El acorde ${de}` : de;
  const a = blockChord(tonic, mode, { degree: otro }).symbol;
  return {
    tipo: 'acorde',
    partId,
    id: block.id,
    degree: otro,
    de,
    a,
    porque: `${sujeto} es de fuera de ${keyName(tonic, mode)}, y al oírlo dudé con ${a}, que sí es de ella. Si buscabas ${de}, déjalo: ${queEs(block.degree, tonic, mode)}.`,
  };
}

/**
 * Lo que la teoría propone cambiar, parte a parte y en el orden de la canción:
 * los acordes de cada parte y luego sus notas.
 */
export function propuestasDeTeoria(
  arrangement: Arrangement,
  deLaCancion: PitchClass,
  mode: KeyMode,
): PropuestaDeTeoria[] {
  return arrangement.parts.flatMap((part) => {
    // Cada parte en su tono: una que sube tiene otras notas propias (adr/0253).
    const tonic = tonicaDe(deLaCancion, part);
    const deLaTonalidad = notasDeLaTonalidad(tonic, mode);
    const notas = [...part.notes].sort((a, b) => a.start - b.start);
    return [
      ...part.blocks.flatMap((_, indice) => {
        const propuesta = propuestaDeAcorde(
          part.id,
          part.blocks,
          indice,
          tonic,
          mode,
          deLaTonalidad,
        );
        return propuesta === null ? [] : [propuesta];
      }),
      ...notas.flatMap((note, indice) => {
        const propuesta = propuestaDeNota(
          part.id,
          note,
          notas[indice + 1],
          part.blocks,
          tonic,
          mode,
          deLaTonalidad,
        );
        return propuesta === null ? [] : [propuesta];
      }),
    ];
  });
}
