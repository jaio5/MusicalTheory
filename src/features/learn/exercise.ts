/**
 * El ejercicio de tocar —una escala o un arpegio—: qué nota toca ahora y cuándo
 * se da por buena.
 *
 * Es una máquina de estados pura. El instante entra por parámetro, igual que en
 * el dominio, así que se puede probar un ejercicio entero sin esperar ni un
 * milisegundo real.
 */

import {
  arpegioEnLaTonalidad,
  midiToPitchClass,
  normalizePitchClass,
  SCALES,
  scaleTonic,
  spellScaleOf,
  spelledName,
} from '@core/music';
import type { ArpegioId, KeyMode, PitchClass, PitchReading, PlayUnit, ScaleId } from '@core/music';

/**
 * Cuánto hay que sostener la nota para que cuente. El ataque de la púa tarda
 * unos 30 ms en estabilizarse, así que validar en la primera lectura daría por
 * buenas notas que ni siquiera han sonado.
 */
export const HOLD_MS = 350;

/**
 * Margen de afinación del ejercicio. Más ancho que el del afinador: aquí se
 * practica la escala, no se afina la guitarra, y un cuarto de semitono es lo
 * que separa una nota de su vecina.
 */
export const EXERCISE_TOLERANCE_CENTS = 25;

/** La cuerda al aire más grave, para no empezar el ejercicio bajo el mástil. */
const LOWEST_MIDI = 40;

export interface ExerciseStep {
  readonly index: number;
  readonly midi: number;
  readonly pitchClass: PitchClass;
  /**
   * Cómo se escribe: con la letra de su grado en la escala que se toca. En Fa#
   * mayor la séptima es E#, y con los doce nombres de `noteName` salía F: la
   * letra de la tónica repetida, y lo contrario de lo que dice la lección. Para
   * validar no cuenta: el micro compara alturas, no nombres.
   */
  readonly name: string;
  /** Si es la vuelta, para poder dibujar la ida y la vuelta distintas. */
  readonly descending: boolean;
  /**
   * En un arpegio, el acorde al que pertenece la nota, cifrado: `C/E`. Es lo que
   * dice dónde buscarla —la tercera de qué— y lo que agrupa las notas en
   * pantalla. En una escala no hay acorde y no va.
   */
  readonly acorde?: string;
}

export interface Exercise {
  readonly tonic: PitchClass;
  readonly steps: readonly ExerciseStep[];
}

export interface ExerciseProgress {
  /** Paso en el que está. Igual a `steps.length` cuando ha terminado. */
  readonly index: number;
  /** Desde cuándo se sostiene la nota correcta, o null si no suena. */
  readonly heldSince: number | null;
  readonly done: boolean;
  /**
   * Los pasos que se han soltado antes de conseguir sostenerlos, con cuántas
   * veces cada uno.
   *
   * Existe porque una unidad de tocar no tiene preguntas que fallar: o la haces
   * o no la haces, y una escala que sale regular no se apuntaba en ninguna
   * parte. Esto es lo que la apunta. Encontrarla y soltarla tres veces antes de
   * que cuente es exactamente lo que significa «esa nota no la tengo».
   *
   * Se cuenta por paso y no por nota: la misma nota subiendo y bajando son dos
   * sitios distintos del mástil, y la que se atraganta suele ser una de las dos.
   */
  readonly stumbles: Readonly<Record<number, number>>;
}

export const INITIAL_PROGRESS: ExerciseProgress = {
  index: 0,
  heldSince: null,
  done: false,
  stumbles: {},
};

/**
 * Cuántas veces hay que soltar una nota para que cuente como que cuesta.
 *
 * Dos, no una. Soltarla una vez es normal —se busca el traste, se roza la
 * cuerda de al lado— y apuntar eso llenaría la cola de repaso con la escala
 * entera cada vez. A la segunda ya no es buscar: es que no está.
 */
const STUMBLE_THRESHOLD = 2;

/** Los pasos que costaron lo bastante como para volver a verlos. */
export function stumbledSteps(
  progress: ExerciseProgress,
  threshold: number = STUMBLE_THRESHOLD,
): number[] {
  return Object.entries(progress.stumbles)
    .filter(([, veces]) => veces >= threshold)
    .map(([index]) => Number(index))
    .sort((a, b) => a - b);
}

/** La nota más grave con esa clase de altura que cae dentro del mástil. */
function lowestMidiFor(pitchClass: PitchClass): number {
  const offset = normalizePitchClass(pitchClass - midiToPitchClass(LOWEST_MIDI));
  return LOWEST_MIDI + offset;
}

/**
 * La escala subiendo hasta la octava y bajando otra vez, sin repetir la nota
 * del pico ni la del final.
 */
export function createExercise(tonic: PitchClass, scaleId: ScaleId, mode?: KeyMode): Exercise {
  const root = lowestMidiFor(tonic);
  // Con el modo, la escala de tonos parte de la tónica como la escribe la
  // tonalidad, y dice las mismas notas que la lección y el mástil.
  const names = spellScaleOf(scaleTonic(tonic, scaleId, mode), scaleId).map(spelledName);
  const ascending = [
    ...SCALES[scaleId].intervals.map((interval, degree) => ({
      midi: root + interval,
      name: names[degree]!,
    })),
    { midi: root + 12, name: names[0]! },
  ];
  const descending = [...ascending].reverse().slice(1);

  const steps = [...ascending, ...descending].map(({ midi, name }, index) => ({
    index,
    midi,
    pitchClass: midiToPitchClass(midi),
    name,
    descending: index >= ascending.length,
  }));

  return { tonic, steps };
}

/**
 * Un arpegio: cada acorde de abajo arriba, uno detrás de otro, sin bajar.
 *
 * Sin la vuelta que lleva la escala: un arpegio que bajara sería el doble de
 * largo sin enseñar nada nuevo, y lo que se practica aquí es encontrar las notas
 * de cada acorde, no recorrerlas en los dos sentidos. Cada acorde empieza en su
 * bajo, contado desde la tónica más grave del mástil: el IV sube desde ella y no
 * cae por debajo de la cuerda al aire más grave.
 */
export function createArpeggioExercise(
  tonic: PitchClass,
  mode: KeyMode,
  arpegio: ArpegioId,
): Exercise {
  const root = lowestMidiFor(tonic);
  const steps = arpegioEnLaTonalidad(arpegio, tonic, mode)
    .flatMap(({ cifrado, notas }) =>
      notas.map(({ nota, semitonos }) => ({ midi: root + semitonos, nota, cifrado })),
    )
    .map(({ midi, nota, cifrado }, index) => ({
      index,
      midi,
      pitchClass: midiToPitchClass(midi),
      name: spelledName(nota),
      descending: false,
      acorde: cifrado,
    }));
  return { tonic, steps };
}

/**
 * El ejercicio de una unidad de tocar en una tonalidad: el de su escala o el de
 * su arpegio. Lo leen la unidad y el repaso, que tienen que generar el mismo:
 * el repaso vuelve al paso que se apuntó, y si los dos lo armaran por su cuenta
 * acabarían preguntando por notas distintas.
 *
 * La escala mira el modo solo para escribir la de tonos —trae el suyo puesto— y
 * el arpegio, para todo, porque sus acordes son los de la tonalidad.
 */
export function ejercicioDeLaUnidad(unit: PlayUnit, tonic: PitchClass, mode: KeyMode): Exercise {
  return unit.arpegio === undefined
    ? createExercise(tonic, unit.scaleId, mode)
    : createArpeggioExercise(tonic, mode, unit.arpegio);
}

/**
 * Si lo que suena es la nota del paso. Se compara la clase de altura y no el
 * número MIDI: la misma nota vale en cualquier octava, que en la guitarra es lo
 * razonable porque cae en varias cuerdas.
 */
export function stepMatches(
  step: ExerciseStep,
  reading: PitchReading | null,
  tolerance: number = EXERCISE_TOLERANCE_CENTS,
): boolean {
  if (reading === null) {
    return false;
  }
  return reading.pitchClass === step.pitchClass && Math.abs(reading.cents) <= tolerance;
}

export interface AdvanceOptions {
  readonly holdMs?: number;
  readonly tolerance?: number;
}

/**
 * Da un paso de la máquina de estados.
 *
 * Devuelve **el mismo objeto** cuando no cambia nada, para que React no vuelva
 * a renderizar veinte veces por segundo mientras se sostiene una nota.
 */
export function advanceExercise(
  progress: ExerciseProgress,
  exercise: Exercise,
  reading: PitchReading | null,
  at: number,
  { holdMs = HOLD_MS, tolerance = EXERCISE_TOLERANCE_CENTS }: AdvanceOptions = {},
): ExerciseProgress {
  if (progress.done) {
    return progress;
  }

  const step = exercise.steps[progress.index];
  /* v8 ignore next 3 -- al pasar el ultimo paso se marca `done`, y arriba se ha vuelto ya si lo estaba */
  if (step === undefined) {
    return progress.done ? progress : { ...progress, done: true };
  }

  if (!stepMatches(step, reading, tolerance)) {
    // Soltar la nota reinicia el contador: hay que sostenerla, no rozarla. Y se
    // apunta, porque soltarla varias veces antes de que cuente es la única
    // señal que da una unidad de tocar de que esa nota no la tienes.
    if (progress.heldSince === null) {
      return progress;
    }
    return {
      ...progress,
      heldSince: null,
      stumbles: {
        ...progress.stumbles,
        [progress.index]: (progress.stumbles[progress.index] ?? 0) + 1,
      },
    };
  }

  if (progress.heldSince === null) {
    return { ...progress, heldSince: at };
  }

  if (at - progress.heldSince < holdMs) {
    return progress;
  }

  const index = progress.index + 1;
  return {
    index,
    heldSince: null,
    done: index >= exercise.steps.length,
    stumbles: progress.stumbles,
  };
}

/** De 0 a 1, para pintar una barra de avance. */
export function exerciseCompletion(progress: ExerciseProgress, exercise: Exercise): number {
  if (exercise.steps.length === 0) {
    return 0;
  }
  return Math.min(1, progress.index / exercise.steps.length);
}

/**
 * Lo que toda pregunta de una unidad necesita, sea de las que se contestan
 * pulsando o de las que se contestan tocando.
 *
 * Estaba escrito igual en `Question` y en `PlayNote`, y quien las coloca
 * —`TheoryUnit`, `EarUnit`, `ReviewSession`— les pasa exactamente lo mismo. Un
 * tipo compartido es lo que impide que una de las dos se quede sin `position`
 * el día que se añada la tercera.
 */
export interface PasoContestable {
  /** Cuál es de cuántas, para poder decir «3 de 4». Empieza en 1. */
  readonly position: number;
  readonly total: number;
  /** Qué dice el botón en la última: «Terminar la unidad», «Terminar el repaso». */
  readonly lastLabel: string;
  /** Se avisa una vez, al contestar, diciendo si se acertó. */
  readonly onAnswered: (correct: boolean) => void;
  readonly onNext: () => void;
}
