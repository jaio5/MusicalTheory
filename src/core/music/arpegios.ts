/**
 * Los arpegios que se tocan en el camino: acordes de la tonalidad, nota a nota.
 *
 * Una unidad de tocar pedía solo escalas, y se terminaban los diez cursos sin
 * haber tocado un acorde. Tocarlo **plaqueado** no se puede verificar todavía
 * —lo valida el croma, que con una guitarra de verdad falla (`docs/ROADMAP.md`)—,
 * pero arpegiado son notas sueltas, y eso el motor monofónico sí lo sabe oír con
 * el mismo criterio que una escala. Es el acorde en el mástil, comprobado.
 *
 * Aquí solo hay datos y su ortografía: qué acordes lleva cada arpegio, en grados,
 * y qué notas salen en una tonalidad. Las alturas exactas y el «cuándo cuenta»
 * son del ejercicio (`features/learn/exercise.ts`), igual que con las escalas.
 *
 * **Se escribe en grados de la tonalidad y con su modo**, no en semitonos sobre
 * la tónica: así el V/V de Do es D7 con F# y no con Gb, y el ii–V–i de La menor
 * lleva su Bm7b5. Una escala del temario trae su modo puesto —la dórica es
 * dórica en cualquier tonalidad—, pero un arpegio de los acordes de la tonalidad
 * no tiene sentido fuera de ella: en menor, los tonales son i, iv y V.
 */

import type { KeyMode } from './keys';
import { normalizePitchClass, type PitchClass } from './notes';
import { keyDegree, spellAt, spelledName, type SpelledNote } from './spelling';

/** Los arpegios del temario. Cada uno lo toca una sola unidad. */
export type ArpegioId = 'tonales' | 'inversiones' | 'septimas' | 'ii-v-i' | 'secundaria';

/** La especie del acorde, que decide su pila de terceras. */
type Especie = 'mayor' | 'menor' | 'maj7' | '7' | 'm7' | 'm7b5';

/**
 * Cada nota de la especie como **letras y semitonos** sobre la fundamental.
 *
 * Las dos cosas, porque con los semitonos solos no se sabe escribir: la tercera
 * de B7 son cuatro semitonos y es D#, no Eb. Las letras van de dos en dos porque
 * un acorde son terceras apiladas.
 */
const PILAS: Readonly<Record<Especie, readonly (readonly [number, number])[]>> = {
  mayor: [
    [0, 0],
    [2, 4],
    [4, 7],
  ],
  menor: [
    [0, 0],
    [2, 3],
    [4, 7],
  ],
  maj7: [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 11],
  ],
  '7': [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 10],
  ],
  m7: [
    [0, 0],
    [2, 3],
    [4, 7],
    [6, 10],
  ],
  m7b5: [
    [0, 0],
    [2, 3],
    [4, 6],
    [6, 10],
  ],
};

/** El sufijo del cifrado americano, el mismo que escribe `chords.ts`. */
const SUFIJO: Readonly<Record<Especie, string>> = {
  mayor: '',
  menor: 'm',
  maj7: 'maj7',
  '7': '7',
  m7: 'm7',
  m7b5: 'm7b5',
};

/** Un acorde del arpegio, dicho en la tonalidad y no en notas. */
interface AcordeEnGrados {
  /** Cómo se lee en grados: «V7/V», «I6». Es lo que se enseña al lado del cifrado. */
  readonly romano: string;
  /** El grado de la tonalidad sobre el que se levanta, del 1 al 7. */
  readonly grado: number;
  readonly especie: Especie;
  /** Qué nota del acorde va abajo: 0 la fundamental, 1 la tercera, 2 la quinta. */
  readonly inversion?: 0 | 1 | 2;
}

export interface Arpegio {
  readonly nombre: string;
  /** Los acordes, en el orden en que se tocan, para cada modo. */
  readonly acordes: Readonly<Record<KeyMode, readonly AcordeEnGrados[]>>;
}

/** Atajo para no escribir cuatro claves por acorde. */
function a(romano: string, grado: number, especie: Especie, inversion?: 0 | 1 | 2): AcordeEnGrados {
  return inversion === undefined
    ? { romano, grado, especie }
    : { romano, grado, especie, inversion };
}

/**
 * El catálogo. Cada arpegio termina donde la armonía descansa —en la tónica—,
 * salvo el de las tres séptimas, que no es un camino sino una comparación: la
 * misma fundamental con las tres especies que más se usan.
 */
export const ARPEGIOS: Readonly<Record<ArpegioId, Arpegio>> = {
  tonales: {
    nombre: 'Los acordes tonales',
    acordes: {
      major: [a('I', 1, 'mayor'), a('IV', 4, 'mayor'), a('V', 5, 'mayor'), a('I', 1, 'mayor')],
      // La dominante mayor, por la armónica: es la que lleva la sensible.
      minor: [a('i', 1, 'menor'), a('iv', 4, 'menor'), a('V', 5, 'mayor'), a('i', 1, 'menor')],
    },
  },
  inversiones: {
    nombre: 'La tónica y sus inversiones',
    acordes: {
      major: [a('I', 1, 'mayor'), a('I6', 1, 'mayor', 1), a('I6/4', 1, 'mayor', 2)],
      minor: [a('i', 1, 'menor'), a('i6', 1, 'menor', 1), a('i6/4', 1, 'menor', 2)],
    },
  },
  septimas: {
    nombre: 'Tres séptimas sobre la misma fundamental',
    // Sobre la tónica en los dos modos: lo que se compara es la especie, y con la
    // fundamental quieta lo único que cambia es la nota que la distingue.
    acordes: {
      major: [a('Imaj7', 1, 'maj7'), a('I7', 1, '7'), a('Im7', 1, 'm7')],
      minor: [a('Imaj7', 1, 'maj7'), a('I7', 1, '7'), a('Im7', 1, 'm7')],
    },
  },
  'ii-v-i': {
    nombre: 'El ii–V–I',
    acordes: {
      major: [a('ii7', 2, 'm7'), a('V7', 5, '7'), a('Imaj7', 1, 'maj7')],
      // En menor el ii es semidisminuido —la quinta del ii es el sexto grado, que
      // en menor está rebajado— y el V, otra vez, el de la armónica.
      minor: [a('iiø7', 2, 'm7b5'), a('V7', 5, '7'), a('i7', 1, 'm7')],
    },
  },
  secundaria: {
    nombre: 'La dominante de la dominante',
    // El V7/V se levanta sobre el segundo grado, con su letra: en Do es D7, con la
    // F# que hace de sensible del V. En menor sale B7 en La, con D#.
    acordes: {
      major: [a('V7/V', 2, '7'), a('V', 5, 'mayor'), a('I', 1, 'mayor')],
      minor: [a('V7/V', 2, '7'), a('V', 5, 'mayor'), a('i', 1, 'menor')],
    },
  },
};

export const ARPEGIO_IDS: readonly ArpegioId[] = Object.keys(ARPEGIOS) as ArpegioId[];

/** Una nota del arpegio: cómo se escribe y a cuántos semitonos está de la tónica. */
export interface NotaDelArpegio {
  readonly nota: SpelledNote;
  /**
   * Semitonos por encima de la tónica, subiendo: lo que el ejercicio suma a la
   * altura de la tónica para saber qué tecla es. Cada acorde va de abajo arriba,
   * así que dentro de él no baja nunca.
   */
  readonly semitonos: number;
}

export interface AcordeArpegiado {
  readonly romano: string;
  /** En cifrado americano, con la barra si va invertido: `C/E`. */
  readonly cifrado: string;
  readonly notas: readonly NotaDelArpegio[];
}

/**
 * Los acordes de un arpegio en una tonalidad, cada nota con la letra que le toca.
 *
 * La fundamental sale de `keyDegree`, que escribe el grado como lo escribe la
 * armadura, y el resto se apila sobre ella por letras: así la tercera de un
 * acorde mayor sobre un grado menor —el V de La menor— sale G# y no Ab.
 */
export function arpegioEnLaTonalidad(
  id: ArpegioId,
  tonic: PitchClass,
  mode: KeyMode,
): AcordeArpegiado[] {
  return ARPEGIOS[id].acordes[mode].map(({ romano, grado, especie, inversion = 0 }) => {
    const fundamental = keyDegree(tonic, mode, grado);
    const desdeLaTonica = normalizePitchClass(fundamental.pitch - tonic);
    const pila = PILAS[especie].map(([letras, semitonos]) => ({
      nota: spellAt(fundamental, letras, semitonos),
      semitonos: desdeLaTonica + semitonos,
    }));
    // Invertir es subir una octava las notas que quedan por debajo del bajo.
    const notas = [
      ...pila.slice(inversion),
      ...pila.slice(0, inversion).map((nota) => ({ ...nota, semitonos: nota.semitonos + 12 })),
    ];
    const bajo = inversion === 0 ? '' : `/${spelledName(notas[0]!.nota)}`;
    return {
      romano,
      cifrado: `${spelledName(fundamental)}${SUFIJO[especie]}${bajo}`,
      notas,
    };
  });
}
