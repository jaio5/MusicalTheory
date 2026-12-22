/**
 * Ejercicios de oído: suena algo y hay que decir qué era.
 *
 * El camino de aprender tenía dos maneras de preguntar y le faltaba la tercera.
 * `theory` se contesta leyendo —«¿cuál es el V grado de Sol?»— y `play` se
 * contesta con la guitarra. Las dos dan por hecho que ya sabes lo que suena.
 *
 * **Reconocer de oído es lo que convierte la teoría en algo que sirve tocando**,
 * y es lo que hace falta para lo que esta aplicación hace de verdad: si el motor
 * de croma dice «Am» y no sabes si suena a Am, no puedes corregirlo cuando se
 * equivoca. La otra mitad de escuchar es saber escuchar.
 *
 * ## Lo que se pregunta, y por qué casi nunca notas sueltas
 *
 * El entrenamiento auditivo de manual es «esta nota, ¿cuál es?». Aquí se
 * pregunta sobre todo por **acordes, grados y cadencias**, que es de lo que va
 * esta aplicación: no se compone con notas sueltas, se compone con lo que hace
 * cada acorde dentro de una tonalidad.
 *
 * **La excepción son los intervalos**, y es a propósito: en el conservatorio el
 * oído empieza por ellos, porque un acorde son intervalos apilados y sin oír una
 * tercera mayor no se oye por qué un acorde es mayor. Con ellos, el dictado
 * melódico, que son intervalos seguidos: son las dos clases que hacen sonar notas
 * sueltas (`EarNotes`).
 *
 * **Y dos más que no son armonía**, porque el temario las enseña y sin oírlas se
 * quedaban en palabras: una escala entera (`EarEscala`), que es la otra manera de
 * oír un modo, y el dictado rítmico (`EarRitmo`), donde no importa la altura sino
 * cuándo entra cada golpe.
 *
 * Los tipos suben en dificultad y cada uno se apoya en el anterior:
 *
 * - `interval` —dos notas y la distancia entre ellas— es el ladrillo de todo lo
 *   demás.
 * - `quality` —mayor, menor o disminuido— es lo primero que oye cualquiera sin
 *   haber estudiado nada, y es lo que ancla el resto.
 * - `degree` pide **la tónica de referencia sonando antes**: un acorde suelto no
 *   tiene grado, lo tiene dentro de una tonalidad, y por eso siempre suena el I
 *   primero. Sin esa referencia la pregunta no tiene respuesta.
 * - `cadence` es lo último porque no se oye un acorde sino **qué pasa entre
 *   dos**, que es lo que hace que una frase suene terminada o colgada.
 *
 * ## Sin azar
 *
 * Los ejercicios salen fijos de la tonalidad, igual que los de `lessons.ts`. Aquí
 * no hay reloj ni sorteo: el mismo tono da los mismos ejercicios, y eso es lo que
 * permite probarlos comparando estructuras.
 *
 * **Y las opciones salen repartidas**, con la misma baraja sin azar que las
 * lecciones (`baraja.ts`). Se escriben con la buena delante y nadie las movía, así
 * que una unidad de oído se aprobaba entera pulsando la primera sin escuchar.
 */

import { grafiaDeLaFundamental, seventhNotes, seventhSymbol, type SeventhQuality } from './chords';
import { HARMONIC_ROLES } from './harmonic-function';
import { repartidasEnLaUnidad } from './baraja';
import type { Choice } from './lessons';
import type { KeyMode } from './keys';
import { normalizePitchClass, type PitchClass } from './notes';
import { scheduleEvents, voiceForPlayback, type ScheduledStep, type TimedEvent } from './playback';
import { resolveDegree, type DegreeSymbol } from './progressions';
import { SCALES, scaleNotes, type ScaleId } from './scales';
import {
  keyDegree,
  keyTonic,
  spellAt,
  spellScaleOf,
  spelledName,
  type SpelledNote,
} from './spelling';

/** De qué va una unidad de oído. */
export type EarKind =
  | 'interval'
  | 'quality'
  | 'degree'
  | 'circle'
  | 'functions'
  | 'cadence'
  | 'sevenths'
  | 'substitutions'
  | 'borrowed'
  | 'modes'
  | 'inversions'
  | 'seventhKinds'
  | 'secondary'
  | 'progressions'
  | 'melody'
  | 'rhythm'
  | 'syncopation'
  | 'scales'
  | 'modeScales';

/**
 * Un acorde de un ejercicio: un grado, y con qué especie suena.
 *
 * Casi siempre es el grado a secas y suena como tríada, que es lo que hay que
 * oír. **Cuando la pregunta va sobre la séptima, el grado a secas no vale**: la
 * unidad de cuatríadas decía «el mismo acorde, y luego con una nota más» y
 * `resolveDegree` devuelve tríadas, así que sonaba dos veces lo mismo y la nota
 * por la que preguntaba no llegaba a oírse nunca. Se contestaba razonando el
 * enunciado, que es justo lo contrario de un ejercicio de oído.
 *
 * La especie va escrita en el ejercicio y no deducida de la tonalidad a propósito:
 * quien escribe la pregunta es quien sabe qué quiere que suene, y en menor la
 * dominante no es el quinto grado de la escala sino la del menor armónico.
 */
export interface EarChord {
  readonly degree: DegreeSymbol;
  readonly especie: SeventhQuality;
}

/**
 * Notas sueltas, por su grado en la escala de la tonalidad: 1 es la tónica, 3 la
 * mediante y 8 la tónica una octava más arriba. Si hay más de una, suenan a la vez.
 *
 * **Por grado y no por semitonos**, por dos razones. La primera es la de siempre
 * en este fichero: cambiar de tonalidad cambia lo que suena sin tocar el
 * ejercicio. La segunda es que un intervalo **se cuenta por nombres**: seis
 * semitonos son una cuarta aumentada o una quinta disminuida según qué dos notas
 * sean, y con el grado se sabe cuál —en Fa sostenido mayor, de la sensible a la
 * tónica es Mi sostenido–Fa sostenido, no Fa–Fa sostenido—.
 *
 * En menor, los grados son los de la **menor natural**: es la escala de la
 * armadura, y así cada nota se escribe con la letra que le toca sin inventarse
 * alteraciones accidentales.
 *
 * Un intervalo melódico son dos pasos de una nota; uno armónico, un paso de dos.
 */
export interface EarNotes {
  readonly notes: readonly number[];
  /**
   * Semitonos que se alza o se rebaja cada nota sobre su grado, una por nota: la
   * sensible en menor es el séptimo con `1` (adr/0248). Sin él, todas van como
   * las pone la escala.
   */
  readonly alter?: readonly number[];
}

/**
 * Un acorde con otra nota que la fundamental en el bajo: la tercera es la primera
 * inversión (6) y la quinta, la segunda (6/4).
 *
 * **Aparte de `EarChord` y no un campo más suyo**, porque `EarChord` obliga a
 * llevar especie y las inversiones que se preguntan son de tríadas: un campo
 * opcional allí habría hecho opcional la especie en todos los ejercicios que ya la
 * escriben. Y el estado fundamental no se escribe así: es el grado a secas, que
 * suena como ha sonado siempre.
 *
 * La inversión no cambia las notas, cambia **cuál va abajo**: por eso solo la usa
 * `programaDe`, que es quien coloca las alturas.
 */
export interface EarInversion {
  readonly degree: DegreeSymbol;
  readonly bajo: 3 | 5;
}

/** Un paso que es un acorde: el grado a secas, con su séptima o con otro bajo. */
export type EarChordStep = DegreeSymbol | EarChord | EarInversion;

/**
 * Una escala entera sobre la tónica de la tonalidad, de la tónica a su octava.
 *
 * **Un paso que suena como muchos**, y no una lista de `EarNotes`: las notas
 * sueltas son grados de la escala de la armadura, y una escala que no es la de la
 * armadura —la armónica, el dórico— necesitaría alterar grados, distinto en mayor
 * que en menor. Con el `ScaleId` lo que suena sale del catálogo de escalas, el
 * mismo que se toca en las unidades de tocar, y la respuesta buena es su nombre:
 * no puede decir una escala y sonar otra.
 *
 * Cada nota dura los `beats` del ejercicio, como una nota del dictado melódico.
 */
export interface EarEscala {
  readonly escala: ScaleId;
  /** De la octava a la tónica. Sin él, sube. */
  readonly bajando?: true;
}

/** Un golpe de un ritmo: cuánto dura, en negras, y si suena o es un silencio. */
export interface Golpe {
  readonly negras: number;
  readonly suena: boolean;
}

/**
 * Las figuras con las que se escribe un dictado rítmico, agrupadas como se leen.
 *
 * **En celdas y no en figuras sueltas**, porque así se escriben las opciones: una
 * negra con puntillo no se entiende sin la corchea que completa la parte, ni un
 * tresillo es «corchea, corchea, corchea». Cada celda ocupa partes enteras del
 * compás —una o dos en los simples, una en el seis por ocho—, y así la opción
 * escrita se lee parte a parte, que es como se cuenta un ritmo.
 */
export type Celda =
  | 'negra'
  | 'dosCorcheas'
  | 'blanca'
  | 'silencio'
  | 'puntillo'
  | 'sincopa'
  | 'contratiempo'
  | 'tresillo'
  | 'cuatroSemicorcheas'
  | 'corcheaYDosSemicorcheas'
  | 'dosSemicorcheasYCorchea'
  | 'corcheaConPuntilloYSemicorchea'
  | 'tresCorcheas'
  | 'negraYCorchea'
  | 'negraConPuntillo'
  | 'dosillo'
  | 'cuatrillo'
  | 'quintillo'
  | 'seisillo';

const suena = (negras: number): Golpe => ({ negras, suena: true });
const calla = (negras: number): Golpe => ({ negras, suena: false });

/**
 * Cómo se escribe cada celda y qué golpes da.
 *
 * El nombre es lo que se lee en la opción y los golpes lo que suena: los dos salen
 * de aquí, así que la buena no puede decir un ritmo y sonar otro.
 */
export const CELDAS: Readonly<
  Record<Celda, { readonly nombre: string; readonly golpes: readonly Golpe[] }>
> = {
  negra: { nombre: 'negra', golpes: [suena(1)] },
  dosCorcheas: { nombre: 'dos corcheas', golpes: [suena(0.5), suena(0.5)] },
  blanca: { nombre: 'blanca', golpes: [suena(2)] },
  silencio: { nombre: 'silencio de negra', golpes: [calla(1)] },
  puntillo: { nombre: 'negra con puntillo y corchea', golpes: [suena(1.5), suena(0.5)] },
  sincopa: { nombre: 'corchea, negra y corchea', golpes: [suena(0.5), suena(1), suena(0.5)] },
  contratiempo: { nombre: 'silencio de corchea y corchea', golpes: [calla(0.5), suena(0.5)] },
  tresillo: { nombre: 'tresillo de corcheas', golpes: [suena(1 / 3), suena(1 / 3), suena(1 / 3)] },
  // Las de semicorcheas que llenan una parte.
  cuatroSemicorcheas: {
    nombre: 'cuatro semicorcheas',
    golpes: [suena(0.25), suena(0.25), suena(0.25), suena(0.25)],
  },
  corcheaYDosSemicorcheas: {
    nombre: 'corchea y dos semicorcheas',
    golpes: [suena(0.5), suena(0.25), suena(0.25)],
  },
  dosSemicorcheasYCorchea: {
    nombre: 'dos semicorcheas y corchea',
    golpes: [suena(0.25), suena(0.25), suena(0.5)],
  },
  corcheaConPuntilloYSemicorchea: {
    nombre: 'corchea con puntillo y semicorchea',
    golpes: [suena(0.75), suena(0.25)],
  },
  // Dos iguales donde caben tres (adr/0265): cada una dura tres cuartos de negra.
  dosillo: { nombre: 'dosillo de corcheas', golpes: [suena(0.75), suena(0.75)] },
  // Cuatro iguales donde caben tres (adr/0274): cada una, tres octavos de negra.
  cuatrillo: {
    nombre: 'cuatrillo de corcheas',
    golpes: [suena(0.375), suena(0.375), suena(0.375), suena(0.375)],
  },
  // Cinco y seis iguales en una negra (adr/0277): semicorcheas con su número.
  quintillo: {
    nombre: 'quintillo de semicorcheas',
    golpes: Array.from({ length: 5 }, () => suena(1 / 5)),
  },
  seisillo: {
    nombre: 'seisillo de semicorcheas',
    golpes: Array.from({ length: 6 }, () => suena(1 / 6)),
  },
  // Las del seis por ocho: el pulso es una negra con puntillo, tres corcheas.
  tresCorcheas: { nombre: 'tres corcheas', golpes: [suena(0.5), suena(0.5), suena(0.5)] },
  negraYCorchea: { nombre: 'negra y corchea', golpes: [suena(1), suena(0.5)] },
  negraConPuntillo: { nombre: 'negra con puntillo', golpes: [suena(1.5)] },
};

/**
 * Un compás de ritmo, que suena sobre una sola nota con el pulso marcado.
 *
 * **Un paso con sus propias duraciones**, porque es lo único de este fichero en lo
 * que los golpes no duran lo mismo: en todo lo demás cada paso dura los `beats`
 * del ejercicio. Aquí `beats` pasa a ser lo que dura una negra, y cada golpe dura
 * lo que dice su figura. Y es el único paso que hace sonar **dos cosas a la vez**,
 * el pulso y el ritmo: sin el pulso, una síncopa y un ritmo corrido medio pulso más
 * tarde suenan igual, porque nada dice dónde cae la parte.
 */
export interface EarRitmo {
  readonly ritmo: readonly Celda[];
  /** Seis por ocho: el pulso es la negra con puntillo. Sin él, la negra. */
  readonly compuesto?: true;
}

/** Un paso del ejercicio: un acorde, notas sueltas, una escala entera o un ritmo. */
export type EarStep = EarChordStep | EarNotes | EarEscala | EarRitmo;

function esNotas(step: EarStep): step is EarNotes {
  return typeof step !== 'string' && 'notes' in step;
}

function esEscala(step: EarStep): step is EarEscala {
  return typeof step !== 'string' && 'escala' in step;
}

function esRitmo(step: EarStep): step is EarRitmo {
  return typeof step !== 'string' && 'ritmo' in step;
}

/** Los golpes de un compás, en orden: el ritmo tal y como suena. */
export function golpesDe(celdas: readonly Celda[]): Golpe[] {
  return celdas.flatMap((celda) => CELDAS[celda].golpes);
}

/** Cómo se lee un ritmo en una opción: sus celdas, parte a parte. */
export function ritmoEscrito(celdas: readonly Celda[]): string {
  return celdas.map((celda) => CELDAS[celda].nombre).join(' · ');
}

/** El grado de un paso de acorde, lleve especie o no. */
export function gradoDe(step: EarChordStep): DegreeSymbol {
  return typeof step === 'string' ? step : step.degree;
}

/** La especie de un paso, o nulo si suena como tríada. */
function especieDe(step: EarChordStep): SeventhQuality | null {
  return typeof step === 'string' || !('especie' in step) ? null : step.especie;
}

/** Qué nota del acorde va en el bajo: 1 la fundamental, 3 la tercera, 5 la quinta. */
function bajoDelPaso(step: EarChordStep): 1 | 3 | 5 {
  return typeof step !== 'string' && 'bajo' in step ? step.bajo : 1;
}

/** La escala de la que salen los grados de `EarNotes`: la de la armadura. */
function intervalosDeLaEscala(mode: KeyMode): readonly number[] {
  return SCALES[mode === 'major' ? 'major' : 'naturalMinor'].intervals;
}

/** Semitonos de la tónica a ese grado, contando octavas: el 8 son doce. */
function semitonosDelGrado(grado: number, mode: KeyMode): number {
  const escala = intervalosDeLaEscala(mode);
  const octavas = Math.floor((grado - 1) / 7);
  /* v8 ignore next -- el resto de dividir por siete siempre cae dentro de la escala */
  return (escala[(grado - 1) % 7] ?? 0) + 12 * octavas;
}

/**
 * Cómo se escribe ese grado en esa tonalidad: la letra que le toca y la
 * alteración de la armadura.
 *
 * Con la letra y no con `noteName`, que solo sabe doce nombres: en Fa sostenido
 * mayor el séptimo grado es Mi sostenido, y con doce nombres sale «F», que es otra
 * letra y por tanto **otro intervalo** al contar nombres. Lo escribe `spelling.ts`,
 * el mismo que escribe las lecciones: aquí había un tercer deletreador, sacado de
 * la armadura, que tenía que decir lo mismo que los otros dos.
 */
function grafiaDelGrado(grado: number, tonic: PitchClass, mode: KeyMode, alter = 0): string {
  const escrita = keyDegree(tonic, mode, ((grado - 1) % 7) + 1);
  return spelledName({ ...escrita, alter: escrita.alter + alter });
}

/**
 * La octava en la que suenan las notas sueltas: el Do central.
 *
 * Una octava por encima de los acordes (`PLAYBACK_BASE_MIDI`), porque una nota
 * sola en el registro de acompañar se oye sorda y un intervalo melódico ahí abajo
 * cuesta. Desde el Do central, la tónica más alta (Si) y su octava quedan en la
 * zona de la voz, que es donde se canta un intervalo para reconocerlo.
 */
const NOTAS_BASE_MIDI = 60;

/**
 * Las alturas exactas de un paso: el acorde colocado, o las notas sueltas.
 *
 * `bajoAnterior` es la nota más grave del acorde de antes, si lo hay. Solo la
 * usan las inversiones: su bajo se pone en la octava más cercana a él. Sin eso,
 * G/B en Do mayor sonaba B3 entre dos C3, y la sensible, en vez de subir medio
 * tono a la tónica, caía una séptima mayor: lo contrario de lo que el porqué
 * cuenta que se oye. Los acordes en estado fundamental no lo miran, y por eso
 * suenan como han sonado siempre.
 */
function alturasDe(
  step: EarChordStep | EarNotes,
  tonic: PitchClass,
  mode: KeyMode,
  bajoAnterior: number | null,
): number[] {
  if (esNotas(step)) {
    return step.notes.map(
      (grado, i) =>
        NOTAS_BASE_MIDI + tonic + semitonosDelGrado(grado, mode) + (step.alter?.[i] ?? 0),
    );
  }
  const { root, notes } = sonidoDe(step, tonic, mode);
  // Las notas se apilan desde la que va abajo. Con la fundamental es lo de
  // siempre; en una inversión, la tercera o la quinta pasa a ser la más grave y
  // la fundamental sube una octava, que es exactamente lo que es invertir.
  const bajo = bajoDelPaso(step);
  const alturas = voiceForPlayback(bajo === 1 ? root : notes[bajo === 3 ? 1 : 2]!, notes);
  if (bajo === 1 || bajoAnterior === null) {
    return alturas;
  }
  let octavas = 0;
  while (alturas[0]! + octavas - bajoAnterior > 6) octavas -= 12;
  while (bajoAnterior - (alturas[0]! + octavas) > 6) octavas += 12;
  return alturas.map((altura) => altura + octavas);
}

/**
 * Cuándo suena cada paso de un ejercicio y con qué alturas, listo para el
 * reproductor.
 *
 * Existe por los intervalos. La pantalla pasaba cada paso por
 * `scheduleProgression`, que coloca las notas **dentro de una octava fija**: vale
 * para un acorde, que se oye igual empiece donde empiece, pero un intervalo no.
 * De La a Fa sostenido es una sexta mayor subiendo, y colocadas en la misma
 * octava el Fa sostenido caía por debajo y sonaba una tercera menor bajando. La
 * octava, además, eran dos clases de altura iguales y sonaba una nota sola.
 *
 * Los acordes salen exactamente como antes —la misma disposición y los mismos
 * pulsos—, así que las demás clases no notan nada. Las inversiones son lo único
 * que se apila de otra manera: desde la nota que va en el bajo (`EarInversion`).
 *
 * **Cada paso empieza donde acaba el anterior**, y no en `índice × beats`: una
 * escala son ocho notas y un ritmo, dos compases, así que un paso ya no dura
 * siempre lo mismo. Para los que sí, las dos cuentas dan lo mismo.
 */
export function programaDe(
  exercise: EarExercise,
  tonic: PitchClass,
  mode: KeyMode,
  bpm: number,
): ScheduledStep[] {
  let bajoAnterior: number | null = null;
  let cursor = 0;
  const eventos: TimedEvent[] = [];
  for (const step of exercise.degrees) {
    if (esEscala(step) || esRitmo(step)) {
      const { suenan, dura } = esEscala(step)
        ? eventosDeLaEscala(step, tonic, cursor, exercise.beats)
        : eventosDelRitmo(step, tonic, cursor, exercise.beats);
      eventos.push(...suenan);
      cursor += dura;
      bajoAnterior = null;
      continue;
    }
    const altas = alturasDe(step, tonic, mode, bajoAnterior);
    const baja = esNotas(step) ? (exercise.baja ?? 0) : 0;
    const midis = baja === 0 ? altas : altas.map((midi) => midi - baja);
    bajoAnterior = esNotas(step) ? null : Math.min(...midis);
    eventos.push({ startBeat: cursor, beats: exercise.beats, midis });
    cursor += exercise.beats;
  }
  return scheduleEvents(eventos, bpm);
}

/** Las alturas de una escala desde la tónica en el Do central, con su octava arriba. */
function alturasDeLaEscala(step: EarEscala, tonic: PitchClass): number[] {
  const subiendo = [...SCALES[step.escala].intervals, 12].map(
    (semitonos) => NOTAS_BASE_MIDI + tonic + semitonos,
  );
  return step.bajando === true ? subiendo.reverse() : subiendo;
}

/** Una escala, nota a nota, desde `desde`: cada una dura `beats`. */
function eventosDeLaEscala(
  step: EarEscala,
  tonic: PitchClass,
  desde: number,
  beats: number,
): { readonly suenan: TimedEvent[]; readonly dura: number } {
  const alturas = alturasDeLaEscala(step, tonic);
  return {
    suenan: alturas.map((midi, indice) => ({
      startBeat: desde + indice * beats,
      beats,
      midis: [midi],
    })),
    dura: alturas.length * beats,
  };
}

/**
 * El pulso: la tónica dos octavas por encima del ritmo.
 *
 * Agudo y lejos para que no se confunda con los golpes del ritmo, que suenan en el
 * Do central; y la misma nota y no un ruido, porque el reproductor solo sabe hacer
 * sonar alturas.
 */
const PULSO_POR_ENCIMA = 24;

/**
 * Lo que dura cada golpe del pulso, en pulsos del reproductor: lo más corto que
 * sabe sonar (`scheduleEvents`), para que se oiga como un golpe y no como una nota.
 */
const GOLPE_DE_PULSO = 0.5;

/**
 * Un compás de ritmo con el pulso marcado, desde `desde`.
 *
 * **Primero un compás solo de pulso**, como cuenta un director antes de entrar: sin
 * él, el primer golpe del ritmo es el que dice dónde está la parte, y un ritmo que
 * empieza con silencio —el contratiempo— no tiene dónde apoyarse. El pulso sigue
 * sonando por debajo del ritmo.
 *
 * Cada golpe suena lo que vale su figura y los silencios no suenan: una blanca y
 * una negra con su silencio empiezan igual y se distinguen por lo que dura la
 * nota, así que tocarlo todo cortado las haría iguales.
 */
function eventosDelRitmo(
  step: EarRitmo,
  tonic: PitchClass,
  desde: number,
  porNegra: number,
): { readonly suenan: TimedEvent[]; readonly dura: number } {
  const golpes = golpesDe(step.ritmo);
  const negras = golpes.reduce((total, golpe) => total + golpe.negras, 0);
  const pulso = step.compuesto === true ? 1.5 : 1;
  // El compás de entrada y el del ritmo tienen los mismos pulsos.
  const pulsos = Math.round((2 * negras) / pulso);
  const suenan: TimedEvent[] = Array.from({ length: pulsos }, (_, indice) => ({
    startBeat: desde + indice * pulso * porNegra,
    beats: GOLPE_DE_PULSO,
    midis: [NOTAS_BASE_MIDI + tonic + PULSO_POR_ENCIMA],
  }));
  let enNegras = negras;
  for (const golpe of golpes) {
    if (golpe.suena) {
      suenan.push({
        startBeat: desde + enNegras * porNegra,
        beats: golpe.negras * porNegra,
        midis: [NOTAS_BASE_MIDI + tonic],
      });
    }
    enNegras += golpe.negras;
  }
  return { suenan, dura: 2 * negras * porNegra };
}

/** Las escalas que son de la tonalidad menor: su sensible es la de quien estudia. */
const DE_LA_TONALIDAD_MENOR: ReadonlySet<ScaleId> = new Set([
  'naturalMinor',
  'harmonicMinor',
  'melodicMinor',
]);

/**
 * Una escala sobre la tónica de quien estudia, escrita como la escribiría un
 * músico: una letra por grado y **sin dobles alteraciones que nadie pondría**.
 *
 * Desde la tónica de la tonalidad sale bien casi siempre, pero una escala de otro
 * modo sobre esa tónica puede pedir dobles: en Re bemol mayor, la menor de Db
 * lleva Bbb, y en Re sostenido menor, la mayor de D# lleva F## y C##. Nadie
 * escribe «Db menor»: escribe C# menor, que suena igual y se lee sin tropezar. Así
 * que, si la grafía necesita una doble, se escribe sobre la tónica enarmónica. Lo
 * que suena no cambia —la altura es la misma—; cambia cómo se lee.
 *
 * **Menos las menores de la propia tonalidad menor.** Su doble es la sensible
 * —la armónica de Sol# menor lleva F##— y esa sí se escribe: es la de la armadura
 * de quien estudia, y cambiarle la tónica a Ab sería enseñar otra tonalidad.
 */
function escalaEscrita(escala: ScaleId, tonic: PitchClass, mode: KeyMode): SpelledNote[] {
  const tonica = keyTonic(tonic, mode);
  const escrita = spellScaleOf(tonica, escala);
  const conDobles = escrita.some((nota) => Math.abs(nota.alter) > 1);
  if (!conDobles || (mode === 'minor' && DE_LA_TONALIDAD_MENOR.has(escala))) {
    return escrita;
  }
  // Solo una tónica alterada llega aquí, así que la enarmónica es la letra de al
  // lado: de D#, Eb, y de Db, C#.
  return spellScaleOf(spellAt(tonica, tonica.alter > 0 ? 1 : -1, 0), escala);
}

/**
 * Las notas que suenan en un paso, y el cifrado con el que se escribe.
 *
 * Vive aquí y no en la pantalla porque **la pantalla ya se equivocó una vez**:
 * el cifrado de una cuatríada se escribía pegándole el sufijo al de la tríada, y
 * en las doce tonalidades menores salía «Ammaj7».
 *
 * Con notas sueltas, el «cifrado» son sus nombres. Las clases de altura no dicen
 * la octava: para oírlas en su sitio está `programaDe`.
 */
export function sonidoDe(
  step: EarStep,
  tonic: PitchClass,
  mode: KeyMode,
): { readonly root: PitchClass; readonly notes: readonly PitchClass[]; readonly symbol: string } {
  if (esEscala(step)) {
    // Con su letra cada nota: la armónica de Sol# menor lleva F##, no G.
    const nombres = escalaEscrita(step.escala, tonic, mode).map(spelledName);
    // Con la octava, que también suena: de la tónica a la tónica.
    const enOrden = [...nombres, nombres[0]!];
    return {
      root: tonic,
      notes: scaleNotes(tonic, step.escala),
      symbol: (step.bajando === true ? enOrden.reverse() : enOrden).join(' '),
    };
  }
  if (esRitmo(step)) {
    // El ritmo suena sobre la tónica, y lo que se escribe de él es el ritmo.
    return { root: tonic, notes: [tonic], symbol: ritmoEscrito(step.ritmo) };
  }
  if (esNotas(step)) {
    const notes = step.notes.map((grado, i) =>
      normalizePitchClass(tonic + semitonosDelGrado(grado, mode) + (step.alter?.[i] ?? 0)),
    );
    return {
      /* v8 ignore start -- un paso de notas sueltas lleva al menos una */
      root: notes[0] ?? tonic,
      /* v8 ignore stop */
      notes,
      symbol: step.notes
        .map((grado, i) => grafiaDelGrado(grado, tonic, mode, step.alter?.[i] ?? 0))
        .join(' y '),
    };
  }
  const chord = resolveDegree(tonic, mode, gradoDe(step));
  const especie = especieDe(step);
  const bajo = bajoDelPaso(step);
  if (bajo !== 1) {
    // `resolveDegree` da las tríadas como fundamental, tercera y quinta, en ese
    // orden. El cifrado es el de barra, el que se lee tocando: C/E.
    const nota = chord.notes[bajo === 3 ? 1 : 2]!;
    const letras = letrasDelGrado(gradoDe(step)) + bajo - 1;
    return {
      root: chord.root,
      notes: chord.notes,
      symbol: `${cifrado(tonic, mode, gradoDe(step))}/${grafiaEnLaTonalidad(tonic, mode, letras, nota)}`,
    };
  }
  if (especie === null) {
    return { root: chord.root, notes: chord.notes, symbol: cifrado(tonic, mode, gradoDe(step)) };
  }
  /*
    Con la letra de su grado, como las tríadas (`cifrado`): en Fa sostenido mayor
    el vii semidisminuido es E#m7b5 y no Fm7b5, y en Do mayor el bVII7 es Bb7.
    Antes se escribía con doce nombres y la pantalla lo enseñaba así.

    Menos el sustituto tritonal, el bII con séptima de dominante: la lección de
    sustituciones lo nombra por la nota que está a un tritono de la dominante, y
    con bemol —en Db mayor, D7 y no Ebb7—, que es como lo cifra todo el mundo. El
    oído dice lo mismo que la lección.
  */
  const sustitutoTritonal = gradoDe(step) === 'bII' && especie === 'dominant7';
  const conDoceNombres = seventhSymbol(
    chord.root,
    especie,
    grafiaDeLaFundamental(chord.root, chord.symbol),
  );
  return {
    root: chord.root,
    notes: seventhNotes(chord.root, especie),
    symbol: sustitutoTritonal
      ? conDoceNombres
      : `${grafiaEnLaTonalidad(tonic, mode, letrasDelGrado(gradoDe(step)), chord.root)}${conDoceNombres.replace(/^[A-G][#b]?/, '')}`,
  };
}

export interface EarExercise {
  /**
   * Lo que suena, en grados y en orden.
   *
   * En grados y no en cifrados por lo mismo que el resto del proyecto: cambiar
   * de tonalidad cambia lo que suena sin tocar el ejercicio, y quien practica en
   * Mi bemol oye sus acordes. Los intervalos, igual, con grados de la escala
   * (`EarNotes`).
   */
  readonly degrees: readonly EarStep[];
  /**
   * Pulsos que dura cada paso; en una escala, cada nota, y en un ritmo, cada negra.
   */
  readonly beats: number;
  /**
   * Cuántos acordes del principio son la referencia, no la pregunta.
   *
   * Un acorde suelto no tiene grado: lo tiene dentro de una tonalidad. Estos
   * suenan igual pero se enseñan en pantalla, porque la pregunta es sobre lo que
   * viene después.
   */
  readonly reference: number;
  readonly prompt: string;
  readonly choices: readonly Choice[];
  /** Por qué la buena es la buena. Se enseña después de contestar. */
  readonly why: string;
  /**
   * Semitonos que bajan las notas sueltas al sonar: el dictado en clave de fa
   * (adr/0262) suena donde se escribe. Los acordes de la referencia no bajan.
   */
  readonly baja?: 12 | 24;
  /**
   * La tonalidad en la que está escrito, si la pone el ejercicio y no quien
   * estudia: las melodías de las prácticas de curso (adr/0262). Quien lo hace
   * sonar la usa en vez de la suya (`tonalidadAlSonar`).
   */
  readonly en?: { readonly tonic: PitchClass; readonly mode: KeyMode };
}

/**
 * La tonalidad en la que suena un ejercicio: la suya si la trae, o la de quien
 * estudia. Sin esto un dictado escrito en Mi menor sonaba en la tonalidad de la
 * sesión, y con el otro modo ni sonaba: su casa no existe allí.
 */
export function tonalidadAlSonar(
  exercise: Pick<EarExercise, 'en'>,
  tonic: PitchClass,
  mode: KeyMode,
): { readonly tonic: PitchClass; readonly mode: KeyMode } {
  return exercise.en ?? { tonic, mode };
}

/**
 * La buena delante y las malas detrás, **solo para escribirlas**: quien las reparte
 * es `earExercises`, al salir.
 */
function opciones(buena: string, otras: readonly string[]): Choice[] {
  return [{ text: buena, correct: true }, ...otras.map((text) => ({ text, correct: false }))];
}

/**
 * La primera letra en minúscula, para seguir una frase con otra que empieza.
 *
 * No `toLowerCase` entero: las frases de `HARMONIC_ROLES` tienen dos oraciones, y
 * la segunda salía en minúscula detrás del punto —«tensión. contiene el
 * tritono»—.
 */
function enMinuscula(frase: string): string {
  return `${frase.charAt(0).toLowerCase()}${frase.slice(1)}`;
}

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;

/** Cuántas letras hay de la tónica a la fundamental de un grado: el bVII, seis; el V/V, una. */
function letrasDelGrado(degree: DegreeSymbol): number {
  const pasos = (grado: string) =>
    ROMANOS.indexOf(
      grado.replace(/^b/, '').replace('°', '').toUpperCase() as (typeof ROMANOS)[number],
    );
  const [grado, destino] = degree.split('/') as [string, string | undefined];
  // Una dominante secundaria está una quinta —cuatro letras— por encima de su destino.
  return destino === undefined ? pasos(grado) : (pasos(destino) + 4) % 7;
}

/**
 * El cifrado de un grado en esta tonalidad, que es lo que se enseña al contestar,
 * con la fundamental en la letra de su grado.
 *
 * `resolveDegree` escribe con doce nombres, y vale para tocar; para enseñar no:
 * en F# mayor el vii° salía «Fdim» mientras la lección de grados, en la unidad de
 * al lado, decía E#dim, y el bVII de Db mayor era «B» aquí y Cb en el intercambio
 * modal. Con la letra del grado las unidades de oído dicen lo mismo que las de
 * teoría, dobles alteraciones incluidas: el bVI de Db mayor es Bbb, como en la
 * lección de la sexta aumentada.
 */
function cifrado(tonic: PitchClass, mode: KeyMode, degree: DegreeSymbol): string {
  const { root, symbol } = resolveDegree(tonic, mode, degree);
  return `${grafiaEnLaTonalidad(tonic, mode, letrasDelGrado(degree), root)}${symbol.replace(/^[A-G][#b]?/, '')}`;
}

/**
 * Cómo se escribe una nota que está `letras` letras por encima de la tónica: la
 * letra la da la cuenta y la alteración, la distancia.
 *
 * Es lo que hace `cifrado` con la fundamental, y hace falta también para la nota
 * del bajo de una inversión —la tercera de D en Do mayor es F#, no Gb— y para la
 * nota de fuera de la que habla un porqué.
 */
function grafiaEnLaTonalidad(
  tonic: PitchClass,
  mode: KeyMode,
  letras: number,
  nota: PitchClass,
): string {
  return spelledName(spellAt(keyTonic(tonic, mode), letras % 7, normalizePitchClass(nota - tonic)));
}

/**
 * Cada número de intervalo simple, con los semitonos de su especie de referencia.
 *
 * La referencia es la justa en la cuarta, la quinta y la octava, y la mayor en los
 * demás: es la regla de clasificar intervalos del conservatorio, y lo que hace que
 * una cuarta pueda ser justa pero nunca mayor.
 */
const NUMEROS: Readonly<
  Record<number, { readonly nombre: string; readonly semitonos: number; readonly justo: boolean }>
> = {
  2: { nombre: 'Segunda', semitonos: 2, justo: false },
  3: { nombre: 'Tercera', semitonos: 4, justo: false },
  4: { nombre: 'Cuarta', semitonos: 5, justo: true },
  5: { nombre: 'Quinta', semitonos: 7, justo: true },
  6: { nombre: 'Sexta', semitonos: 9, justo: false },
  7: { nombre: 'Séptima', semitonos: 11, justo: false },
  8: { nombre: 'Octava', semitonos: 12, justo: true },
};

/** La especie según cuántos semitonos se aparta de la referencia. */
const ESPECIES_JUSTAS: Readonly<Record<number, string>> = {
  [-1]: 'disminuida',
  0: 'justa',
  1: 'aumentada',
};
const ESPECIES_MAYORES: Readonly<Record<number, string>> = {
  [-2]: 'disminuida',
  [-1]: 'menor',
  0: 'mayor',
  1: 'aumentada',
};

/**
 * El nombre de un intervalo simple, como se dice en clase: «Tercera mayor».
 *
 * Se mide en los dos pasos de siempre —cuántos nombres abarca y cuántos semitonos
 * hay— y no con una tabla de semitonos a nombres, porque esa tabla no existe: seis
 * semitonos son una cuarta aumentada o una quinta disminuida, y lo que decide es
 * el número.
 */
export function nombreDelIntervalo(numero: number, semitonos: number): string {
  const referencia = NUMEROS[numero];
  if (referencia === undefined) {
    throw new RangeError(`No es un intervalo simple de segunda a octava: ${numero}.`);
  }
  const especies = referencia.justo ? ESPECIES_JUSTAS : ESPECIES_MAYORES;
  const especie = especies[semitonos - referencia.semitonos];
  if (especie === undefined) {
    throw new RangeError(`Una ${referencia.nombre.toLowerCase()} no mide ${semitonos} semitonos.`);
  }
  return `${referencia.nombre} ${especie}`;
}

/**
 * Qué intervalo ha sonado: dos notas, una detrás de otra o a la vez.
 *
 * Es lo primero que se entrena de oído en el conservatorio, y lo que corresponde
 * a la teoría de 2.º de Elemental: segundas y terceras mayores y menores, cuarta,
 * quinta y octava justas, y la sexta mayor. Las séptimas, los aumentados y los
 * disminuidos se dejan para más adelante: de oído son otra liga.
 *
 * **Las notas salen de la escala de la tonalidad**, como todo lo demás de este
 * fichero: quien practica en Mi bemol oye notas de Mi bemol. Por eso no todo sale
 * de la tónica. En mayor no hay tercera menor sobre la tónica, y en menor no hay
 * tercera mayor, así que cada modo busca la suya donde la tiene —en mayor, del
 * sexto grado a la tónica de arriba; en menor, del tercero al quinto— y el
 * intervalo que se pregunta es el mismo en las veinticuatro.
 *
 * La respuesta buena **no se escribe: se mide** con `nombreDelIntervalo` a partir
 * de los dos grados. Así no puede pasar lo que pasó en otras clases, que el
 * enunciado dijera una cosa y sonara otra.
 *
 * Melódicos casi todos, que es como se empieza, uno bajando —el nombre no cambia
 * con la dirección, y hay que oírlo— y el último armónico: la tercera de la tónica
 * a la mediante, que es la que decide el modo.
 */
function interval(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const mayor = mode === 'major';

  const medir = (desde: number, hasta: number) => {
    const abajo = Math.min(desde, hasta);
    const arriba = Math.max(desde, hasta);
    const semitonos = semitonosDelGrado(arriba, mode) - semitonosDelGrado(abajo, mode);
    const paso = desde <= hasta ? 1 : -1;
    const nombres: string[] = [];
    for (let grado = desde; grado !== hasta + paso; grado += paso) {
      nombres.push(grafiaDelGrado(grado, tonic, mode));
    }
    return { nombre: nombreDelIntervalo(arriba - abajo + 1, semitonos), semitonos, nombres };
  };

  const pregunta = (
    pasos: readonly EarStep[],
    [desde, hasta]: readonly [number, number],
    prompt: string,
    malas: readonly string[],
    pista: string,
  ): EarExercise => {
    const { nombre, semitonos, nombres } = medir(desde, hasta);
    const mide = semitonos === 1 ? 'un semitono' : `${semitonos} semitonos`;
    return {
      degrees: pasos,
      // Una nota suelta necesita más tiempo que un acorde para quedarse en el
      // oído; las dos a la vez, más todavía, porque hay que separarlas.
      beats: pasos.length === 1 ? 4 : 2,
      reference: 0,
      prompt,
      choices: opciones(nombre, malas),
      why: `De ${nombres[0]} a ${nombres.at(-1)} hay ${nombres.length} nombres —${nombres.join(', ')}— y ${mide}: ${nombre.toLowerCase()}. ${pista}`,
    };
  };

  const melodico =
    (desde: number, hasta: number) => (prompt: string, malas: readonly string[], pista: string) =>
      pregunta([{ notes: [desde] }, { notes: [hasta] }], [desde, hasta], prompt, malas, pista);

  // Dónde tiene cada modo el intervalo que no sale de su tónica.
  const segundaMenor: [number, number] = mayor ? [7, 8] : [2, 3];
  const terceraMayor: [number, number] = mayor ? [1, 3] : [3, 5];
  const terceraMenor: [number, number] = mayor ? [6, 8] : [1, 3];
  const sextaMayor: [number, number] = mayor ? [1, 6] : [3, 8];

  return [
    melodico(1, 2)(
      'Suenan dos notas, una detrás de otra. ¿Qué intervalo forman?',
      ['Segunda menor', 'Tercera menor'],
      'Es el paso de la escala, un tono entero.',
    ),
    melodico(...segundaMenor)(
      '¿Y estas dos?',
      ['Segunda mayor', 'Tercera menor'],
      'Medio tono: la distancia más corta entre dos notas de nombre distinto, y por eso roza.',
    ),
    melodico(...terceraMayor)(
      'Otras dos. ¿Qué intervalo es?',
      ['Tercera menor', 'Cuarta justa'],
      'Es la tercera del acorde mayor, la que suena abierta.',
    ),
    melodico(...terceraMenor)(
      '¿Y este?',
      ['Tercera mayor', 'Segunda mayor'],
      'Es la tercera del acorde menor: medio tono más corta que la mayor, y se oye más recogida.',
    ),
    melodico(1, 4)(
      '¿Y ahora?',
      ['Quinta justa', 'Tercera mayor'],
      'Es la que hay entre casi todas las cuerdas al aire de la guitarra: de E a A, de A a D, de D a G y de B a E.',
    ),
    melodico(1, 5)(
      '¿Y este otro?',
      ['Cuarta justa', 'Sexta mayor'],
      'Suena hueca y estable: es la de la fundamental a la quinta de un acorde, y sin la tercera en medio no dice si es mayor o menor.',
    ),
    melodico(...sextaMayor)(
      'Otro más. ¿Qué intervalo forman?',
      ['Quinta justa', 'Sexta menor'],
      'Si cuesta, piensa en su inversión: un intervalo y su inversión suman nueve y cambian de especie, así que la sexta mayor vuelta del revés es una tercera menor.',
    ),
    melodico(1, 8)(
      '¿Y estas?',
      ['Quinta justa', 'Séptima mayor'],
      'Es la misma nota más arriba, y por eso se funden: se parecen tanto que cuesta oír que son dos.',
    ),
    melodico(5, 1)(
      'Ahora bajando. ¿Qué intervalo es?',
      ['Cuarta justa', 'Sexta mayor'],
      'Bajando se llama igual que subiendo: se cuentan los nombres desde la primera nota hasta la segunda, vaya hacia donde vaya.',
    ),
    pregunta(
      [{ notes: [1, 3] }],
      [1, 3],
      'Y ahora las dos a la vez. ¿Qué intervalo forman?',
      [mayor ? 'Tercera menor' : 'Tercera mayor', 'Quinta justa'],
      `Es la tercera de la tónica a la mediante, la que decide el modo: aquí es ${mayor ? 'mayor' : 'menor'}, como la tonalidad.`,
    ),
  ];
}

/**
 * Mayor, menor o disminuido: la especie del acorde.
 *
 * Es lo primero que oye cualquiera sin haber estudiado nada, y por eso abre. Se
 * usan los tres grados que más suenan de una tonalidad y su relativo, para que
 * la diferencia sea la especie y no el registro. Las dos primeras se preguntan
 * como alegre o triste, que es como lo oye quien empieza, y luego por su nombre.
 *
 * La disminuida va la última, y añadida después: la unidad prometía «mayor, menor
 * y disminuido» y solo hacía sonar las dos primeras. Es la tercera especie que da
 * la escala —el séptimo grado en mayor, el segundo en menor— y la que se reconoce
 * por la quinta, no por la tercera.
 */
function quality(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const mayores: DegreeSymbol[] = mode === 'major' ? ['I', 'IV', 'V'] : ['III', 'VI', 'VII'];
  const menores: DegreeSymbol[] = mode === 'major' ? ['vi', 'ii', 'iii'] : ['i', 'iv', 'v'];
  const disminuido: DegreeSymbol = mode === 'major' ? 'vii°' : 'ii°';

  return [
    {
      degrees: [mayores[0]!],
      beats: 4,
      reference: 0,
      prompt: '¿Suena alegre o triste?',
      choices: opciones('Alegre', ['Triste']),
      why: `Es ${cifrado(tonic, mode, mayores[0]!)}, un acorde mayor: la tercera está a dos tonos de la fundamental y eso es lo que se oye abierto.`,
    },
    {
      degrees: [menores[0]!],
      beats: 4,
      reference: 0,
      prompt: '¿Y este?',
      choices: opciones('Triste', ['Alegre']),
      // Antes decía «la misma fundamental» que el anterior, y no lo es: el
      // relativo tiene otra. Y luego «la quinta es la misma», que se leía como la
      // misma nota y tampoco lo es: lo que comparten es la especie, justa.
      why: `Es ${cifrado(tonic, mode, menores[0]!)}, un acorde menor: la tercera está a tono y medio de la fundamental, medio tono más cerca que en el mayor, y la quinta es justa en los dos. Ese medio tono es toda la diferencia.`,
    },
    {
      degrees: [menores[1]!],
      beats: 4,
      reference: 0,
      prompt: 'Uno más. ¿Mayor o menor?',
      choices: opciones('Menor', ['Mayor']),
      // «Cualquier acorde de tres notas» era falso: quedaban la disminuida y la
      // aumentada, y la disminuida es la pregunta siguiente.
      why: `${cifrado(tonic, mode, menores[1]!)} es menor. Con estos dos sonidos en la cabeza se distinguen los dos acordes que más suenan; la escala da uno más, y es el siguiente.`,
    },
    {
      degrees: [disminuido],
      beats: 4,
      reference: 0,
      // Era «El último», y dejó de serlo cuando se añadió otra detrás.
      prompt: 'Y este, ¿mayor, menor o disminuido?',
      choices: opciones('Disminuido', ['Menor', 'Mayor']),
      why: `${cifrado(tonic, mode, disminuido)} es una tríada disminuida: dos terceras menores apiladas, así que la quinta queda medio tono más corta que la justa. Esa quinta disminuida es lo que la hace sonar inestable, ni alegre ni triste.`,
    },
    // Añadida después y al final, porque el repaso guarda las preguntas por su
    // posición: con las tres especies ya oídas, otra vez las tres opciones y un
    // mayor, para que «el último es el disminuido» no sirva de regla.
    {
      degrees: [mayores[1]!],
      beats: 4,
      reference: 0,
      prompt: 'Otra vez las tres. ¿Mayor, menor o disminuido?',
      choices: opciones('Mayor', ['Menor', 'Disminuido']),
      why: `${cifrado(tonic, mode, mayores[1]!)} es mayor: tercera de dos tonos y quinta justa, como el primero que sonó.`,
    },
  ];
}

/**
 * Qué grado ha sonado, con la tónica delante.
 *
 * Los tres tonales primero —I, IV y V—, que son los que sostienen una canción
 * entera, y el de la relativa después. Es el mismo orden en el que los enseña
 * `teachingRank`, y por la misma razón.
 *
 * En menor, el de la relativa es el III y no el VI. Era el VI, y el porqué decía
 * «por eso es el relativo» de un acorde que no lo es: la relativa de La menor es
 * Do mayor, la de la misma armadura.
 */
function degree(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const casa: DegreeSymbol = mode === 'major' ? 'I' : 'i';
  const cuarto: DegreeSymbol = mode === 'major' ? 'IV' : 'iv';
  const quinto: DegreeSymbol = 'V';
  const relativo: DegreeSymbol = mode === 'major' ? 'vi' : 'III';

  const nombres = (...grados: DegreeSymbol[]) =>
    grados.map((grado) => `${cifrado(tonic, mode, grado)} (${grado})`);

  return [
    {
      degrees: [casa, quinto],
      beats: 3,
      reference: 1,
      prompt: 'Suena la casa y luego otro. ¿Cuál es el segundo?',
      choices: opciones(nombres(quinto)[0]!, nombres(cuarto, relativo)),
      why: 'El V es el que tira de vuelta a casa: se oye que no ha terminado, que pide seguir.',
    },
    {
      degrees: [casa, cuarto],
      beats: 3,
      reference: 1,
      prompt: '¿Y ahora?',
      choices: opciones(nombres(cuarto)[0]!, nombres(quinto, relativo)),
      why: `El ${cuarto} se aleja de casa sin tensión. No pide resolver como el V: solo se ha ido.`,
    },
    {
      degrees: [casa, relativo],
      beats: 3,
      reference: 1,
      prompt: 'Este cambia de ánimo. ¿Cuál es?',
      choices: opciones(nombres(relativo)[0]!, nombres(cuarto, quinto)),
      why: `${cifrado(tonic, mode, relativo)} comparte dos notas con la casa y suena al mismo sitio con otra luz: es el acorde de la tonalidad relativa, la de la misma armadura.`,
    },
    // Las dos últimas, añadidas después y al final porque el repaso guarda las
    // preguntas por su posición: dos grados seguidos, y el orden es la pregunta.
    // Con uno solo basta reconocer un color; con dos hay que seguirlos.
    {
      degrees: [casa, cuarto, quinto],
      beats: 3,
      reference: 1,
      prompt: 'Ahora suenan dos después de la casa. ¿Cuáles, y en qué orden?',
      choices: opciones(`${nombres(cuarto)[0]!} y luego ${nombres(quinto)[0]!}`, [
        `${nombres(quinto)[0]!} y luego ${nombres(cuarto)[0]!}`,
        `${nombres(cuarto)[0]!} y luego ${nombres(relativo)[0]!}`,
      ]),
      why: `Primero se aleja sin tensión, el ${cuarto}, y luego aprieta, el V: es el camino de siempre para volver a casa.`,
    },
    {
      degrees: [casa, quinto, cuarto],
      beats: 3,
      reference: 1,
      prompt: '¿Y estos dos?',
      choices: opciones(`${nombres(quinto)[0]!} y luego ${nombres(cuarto)[0]!}`, [
        `${nombres(cuarto)[0]!} y luego ${nombres(quinto)[0]!}`,
        `${nombres(quinto)[0]!} y luego ${nombres(relativo)[0]!}`,
      ]),
      why: `Primero el que tira hacia casa, el V, y en vez de volver se va al ${cuarto}: la tensión se deshace sin resolver. Es la vuelta del blues, del V al ${cuarto}.`,
    },
  ];
}

/**
 * Si la frase cierra o se queda colgada.
 *
 * Aquí no se oye un acorde sino **qué pasa entre dos**, que es lo que hace que
 * una frase suene terminada. Es lo último de los tres porque necesita las dos
 * cosas anteriores: saber qué grado suena y qué hace cada uno.
 *
 * Con los nombres del conservatorio: perfecta (V–I), semicadencia (acaba en el
 * V), plagal (IV–I) y rota (V–VI), que se añadió la última.
 */
function cadence(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const casa: DegreeSymbol = mode === 'major' ? 'I' : 'i';
  const cuarto: DegreeSymbol = mode === 'major' ? 'IV' : 'iv';
  const quinto: DegreeSymbol = 'V';
  const sexto: DegreeSymbol = mode === 'major' ? 'vi' : 'VI';

  return [
    {
      degrees: [casa, cuarto, quinto, casa],
      beats: 2,
      reference: 0,
      prompt: '¿Termina o se queda a medias?',
      choices: opciones('Termina', ['Se queda a medias']),
      why: `Acaba en ${cifrado(tonic, mode, casa)} viniendo del V: del V al ${casa} es la cadencia perfecta, y por eso suena a punto final.`,
    },
    {
      degrees: [casa, cuarto, casa, quinto],
      beats: 2,
      reference: 0,
      prompt: '¿Y esta?',
      choices: opciones('Se queda a medias', ['Termina']),
      why: `Acaba en ${cifrado(tonic, mode, quinto)}, que es tensión: es una semicadencia, la frase se para en el V. Queda colgada a propósito: es lo que se hace al final de una estrofa para que la siguiente entre.`,
    },
    {
      degrees: [casa, quinto, cuarto, casa],
      beats: 2,
      reference: 0,
      prompt: 'Esta también cierra, pero de otra manera. ¿Con cuál?',
      // El grado como se escribe en su modo: en menor el cuarto es `iv`, y decir
      // «el IV» de un acorde menor es decir otro acorde.
      choices: opciones(`Con el ${cuarto}, ${cifrado(tonic, mode, cuarto)}`, [
        `Con el V, ${cifrado(tonic, mode, quinto)}`,
      ]),
      why: `Es la cadencia plagal, del ${cuarto} al ${casa}: el «amén» del final de los himnos. Cierra sin la tensión del V: suena a descanso, no a resolución.`,
    },
    {
      degrees: [casa, cuarto, quinto, sexto],
      beats: 2,
      reference: 0,
      prompt: 'El V pide volver a casa. ¿Llega?',
      choices: opciones('No: cae en otro acorde', ['Sí, cierra en la casa', 'Se queda en el V']),
      why: `Del V va a ${cifrado(tonic, mode, sexto)} en vez de a ${cifrado(tonic, mode, casa)}: es la cadencia rota. El oído esperaba la tónica y le llega el ${sexto}, que comparte dos notas con ella: por eso sorprende sin sonar a error.`,
    },
    // Añadida después y al final, porque el repaso guarda las preguntas por su
    // posición: otra semicadencia por otro camino, para que «acaba a medias» no
    // se reconozca por haber oído antes la misma frase.
    {
      degrees: [casa, sexto, cuarto, quinto],
      beats: 2,
      reference: 0,
      prompt: 'Una más. ¿Termina o se queda a medias?',
      choices: opciones('Se queda a medias', ['Termina']),
      why: `Acaba en ${cifrado(tonic, mode, quinto)} viniendo del ${cuarto}: otra semicadencia. La frase se para en la tensión y deja la puerta abierta.`,
    },
  ];
}

/**
 * Qué añade la séptima, y qué cambia según la especie.
 *
 * La tríada suena antes en cada pregunta, y no es adorno: lo que hay que oír no
 * es el acorde entero sino **la nota que se le ha añadido**. Sin la tríada
 * delante habría que reconocer dos cosas a la vez, y esta unidad va de una.
 */
function sevenths(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const uno: DegreeSymbol = mode === 'major' ? 'I' : 'i';
  const cinco: DegreeSymbol = 'V';
  const cuatro: DegreeSymbol = mode === 'major' ? 'IV' : 'iv';
  // La séptima que le toca al primer grado en su modo: mayor sobre el I de una
  // tonalidad mayor, menor sobre el i de una menor. Es la que sale de la escala.
  const septimaDelUno: SeventhQuality = mode === 'major' ? 'major7' : 'minor7';

  // El acorde suena dos veces: la tríada, y la misma con la nota de más. Antes
  // los dos pasos eran el mismo grado a secas y sonaba dos veces lo mismo.
  const conSeptima = (degree: DegreeSymbol, especie: SeventhQuality): EarChord => ({
    degree,
    especie,
  });

  const cifradoDeUno = sonidoDe(conSeptima(uno, septimaDelUno), tonic, mode).symbol;
  const cifradoDeCinco = sonidoDe(conSeptima(cinco, 'dominant7'), tonic, mode).symbol;
  // A qué distancia queda la séptima de la octava. Decía «medio tono» también en
  // menor, y la séptima menor está a un tono entero.
  const roce =
    mode === 'major'
      ? 'Esa séptima mayor queda medio tono por debajo de la fundamental de arriba y roza sin empujar'
      : 'Esa séptima menor queda un tono por debajo de la fundamental de arriba y apenas roza';

  return [
    {
      degrees: [uno, conSeptima(uno, septimaDelUno)],
      beats: 3,
      reference: 1,
      prompt: 'El mismo acorde, y luego con una nota más. ¿Cómo suena la de más?',
      choices: opciones('Suave, casi dulce', ['Áspera, pide resolver']),
      why: `Es ${cifradoDeUno}. ${roce}: de ahí que suene a calma y no a tensión.`,
    },
    {
      degrees: [cinco, conSeptima(cinco, 'dominant7')],
      beats: 3,
      reference: 1,
      prompt: '¿Y esta otra?',
      choices: opciones('Áspera, pide resolver', ['Suave, casi dulce']),
      why: `Es ${cifradoDeCinco}. La nota añadida forma un tritono con la sensible, que ya estaba en la tríada, y ese tritono es lo que empuja hacia la tónica.`,
    },
    {
      // Las dos cuatríadas seguidas, sin tríadas de por medio: lo que se compara
      // ahora es una séptima contra otra, que es la pregunta de verdad.
      degrees: [conSeptima(uno, septimaDelUno), conSeptima(cinco, 'dominant7')],
      beats: 3,
      reference: 0,
      prompt: 'De estos dos, ¿cuál pide seguir?',
      choices: opciones('El segundo', ['El primero', 'Ninguno de los dos']),
      why: `La misma nota añadida cambia de papel según sobre qué grado caiga: en ${cifradoDeUno} descansa y en ${cifradoDeCinco} tensa. No es la séptima, es dónde está.`,
    },
    // Las de después, al final: el repaso guarda las preguntas por su posición.
    // Otra séptima que descansa sobre otro grado, para que «suave» no se aprenda
    // como «la del primer grado».
    {
      degrees: [cuatro, conSeptima(cuatro, septimaDelUno)],
      beats: 3,
      reference: 1,
      prompt: 'Otro acorde, y luego con su séptima. ¿Cómo suena la de más?',
      choices: opciones('Suave, casi dulce', ['Áspera, pide resolver']),
      why: `Es ${sonidoDe(conSeptima(cuatro, septimaDelUno), tonic, mode).symbol}. ${
        mode === 'major'
          ? 'Su séptima es mayor, medio tono por debajo de la fundamental de arriba'
          : 'Su séptima es menor, un tono por debajo de la fundamental de arriba'
      }, y no forma tritono con ninguna nota del acorde: como en la tónica, roza sin empujar.`,
    },
    {
      // Las dos de la tercera pregunta, al revés: la que pide seguir suena antes.
      // Si se contestaba «el segundo» por costumbre, aquí se nota.
      degrees: [conSeptima(cinco, 'dominant7'), conSeptima(uno, septimaDelUno)],
      beats: 3,
      reference: 0,
      prompt: 'Y ahora al revés. ¿Cuál pide seguir?',
      choices: opciones('El primero', ['El segundo', 'Ninguno de los dos']),
      why: `${cifradoDeCinco} pide seguir aunque suene antes: la tensión es del acorde, no del sitio en el que cae. Y ${cifradoDeUno} llega y descansa.`,
    },
  ];
}

/**
 * Reconocer un acorde que no es de la tonalidad.
 *
 * Con la casa delante, como los grados: un préstamo solo suena a préstamo si hay
 * un sitio del que salirse. La pregunta no es cuál es, sino **si pertenece**, que
 * es lo primero que hay que oír y lo que avisa de que la tonalidad detectada
 * puede estar mal.
 *
 * **En menor, lo de fuera es otra cosa.** Sonaban el VII y el VI, y los dos son
 * de la menor natural: en La menor, Sol y Fa mayor no traen ninguna nota de
 * fuera, y la unidad decía que sí. Ahora en menor se sale con el napolitano —el
 * segundo grado rebajado— y con el I mayor, el préstamo del modo mayor, que
 * **aclara** en vez de oscurecer: lo que se trae del paralelo va en la dirección
 * contraria según de dónde se salga.
 */
function borrowed(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const mayor = mode === 'major';
  const uno: DegreeSymbol = mayor ? 'I' : 'i';
  const cuatro: DegreeSymbol = mayor ? 'IV' : 'iv';
  const prestado: DegreeSymbol = mayor ? 'bVII' : 'bII';
  // En menor, el I mayor: en la tabla es `V/iv`, que es el mismo acorde.
  const delParalelo: DegreeSymbol = mayor ? 'bVI' : 'V/iv';

  return [
    {
      degrees: [uno, cuatro],
      beats: 3,
      reference: 1,
      prompt: '¿El segundo es de la tonalidad o viene de fuera?',
      choices: opciones('De la tonalidad', ['De fuera']),
      why: `${cifrado(tonic, mode, cuatro)} es el ${cuatro}, uno de los siete de casa. No hay ninguna nota que no estuviera ya.`,
    },
    {
      degrees: [uno, prestado],
      beats: 3,
      reference: 1,
      prompt: '¿Y este?',
      choices: opciones('De fuera', ['De la tonalidad']),
      why: mayor
        ? `${cifrado(tonic, mode, prestado)} trae una nota que no está en la escala: el séptimo grado rebajado, prestado del modo menor. Suena a riff justo por eso: se sale y vuelve.`
        : // La napolitana se estudia en el curso siguiente: aquí se anuncia, no se da por sabida.
          `${cifrado(tonic, mode, prestado)} trae una nota que no está en la escala: el segundo grado rebajado medio tono, el color frigio. En el curso que viene se estudia como napolitana; aquí basta con oír que se sale.`,
    },
    {
      degrees: [uno, delParalelo],
      beats: 3,
      reference: 1,
      prompt: 'Este también se sale. ¿Aclara u oscurece?',
      choices: mayor ? opciones('Oscurece', ['Aclara']) : opciones('Aclara', ['Oscurece']),
      // «Baja media escala de golpe» no quería decir nada: lo que baja son dos
      // notas concretas, y se dicen.
      why: mayor
        ? `${cifrado(tonic, mode, delParalelo)} viene del modo menor: trae la tercera y la sexta rebajadas medio tono, y por eso ensombrece sin cambiar de centro.`
        : `${cifrado(tonic, mode, delParalelo)} es la misma tónica con la tercera mayor, prestada del modo mayor: esa nota sube medio tono y la casa se ilumina sin cambiar de centro. Cerrando una obra en menor se llama tercera de picardía.`,
    },
    // Las de después, al final: el repaso guarda las preguntas por su posición.
    // Una más de cada pregunta, con otro acorde: en mayor, los otros dos préstamos
    // que más suenan del menor; en menor, el VI, que parece de fuera por ser mayor
    // y es de la armadura, y el napolitano otra vez, ahora por su color.
    mayor
      ? {
          degrees: [uno, 'iv'],
          beats: 3,
          reference: 1,
          prompt: 'Otro más. ¿De la tonalidad o de fuera?',
          choices: opciones('De fuera', ['De la tonalidad']),
          why: `${cifrado(tonic, mode, 'iv')} es el cuarto grado en menor, prestado del modo menor: trae ${grafiaEnLaTonalidad(tonic, mode, 5, normalizePitchClass(tonic + 8))}, la sexta rebajada medio tono. En la escala el cuarto grado es mayor; este no.`,
        }
      : {
          degrees: [uno, 'VI'],
          beats: 3,
          reference: 1,
          prompt: 'Otro más. ¿De la tonalidad o de fuera?',
          choices: opciones('De la tonalidad', ['De fuera']),
          why: `${cifrado(tonic, mode, 'VI')} es mayor y suena más claro que la casa, pero es de ella: el VI de la menor natural. Sus tres notas están en tu escala.`,
        },
    mayor
      ? {
          degrees: [uno, 'bIII'],
          beats: 3,
          reference: 1,
          prompt: 'Y este, ¿aclara u oscurece?',
          choices: opciones('Oscurece', ['Aclara']),
          why: `${cifrado(tonic, mode, 'bIII')} viene del modo menor: su fundamental es la tercera de la tónica rebajada medio tono, y su quinta, la séptima rebajada. Dos notas del menor de golpe.`,
        }
      : {
          degrees: [uno, 'bII'],
          beats: 3,
          reference: 1,
          prompt: 'Y este, ¿aclara u oscurece?',
          choices: opciones('Oscurece', ['Aclara']),
          why: `${cifrado(tonic, mode, 'bII')} trae el segundo grado rebajado medio tono, pegado a la tónica: es el color frigio, más oscuro todavía que el menor natural.`,
        },
  ];
}

/**
 * Distinguir dos modos por lo que los separa.
 *
 * Se comparan sobre la misma tónica y no en abstracto: dos modos se parecen
 * mucho, y lo que los distingue es **una nota**. Se oye el acorde que la lleva.
 *
 * En mayor, la sensible separa el jónico del mixolidio; en menor, el menor
 * armónico del eólico. Los porqués decían «jónico» y «mixolidio» también en menor,
 * donde no suena ninguno de los dos.
 */
function modes(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const mayor = mode === 'major';
  const uno: DegreeSymbol = mayor ? 'I' : 'i';
  const quinto: DegreeSymbol = 'V';
  const prestado: DegreeSymbol = mayor ? 'bVII' : 'VII';
  const cuatro: DegreeSymbol = mayor ? 'IV' : 'iv';

  return [
    {
      degrees: [uno, quinto, uno],
      beats: 2,
      reference: 0,
      prompt: '¿El de en medio tiene sensible, esa nota que empuja al final?',
      choices: opciones('Sí', ['No']),
      // No «lo que distingue el jónico de los demás»: el lidio también tiene
      // sensible.
      why: mayor
        ? 'Con el V mayor hay sensible, medio tono por debajo de la tónica, y eso es lo que hace que el cierre suene clásico. Es lo que separa el jónico, el modo mayor, del mixolidio.'
        : 'Con el V mayor hay sensible, medio tono por debajo de la tónica: es la séptima subida del menor armónico, y lo que hace que el cierre suene clásico. Sin ella, el menor es el eólico.',
    },
    {
      degrees: [uno, prestado, uno],
      beats: 2,
      reference: 0,
      prompt: 'Aquí en medio hay otro. ¿Empuja igual?',
      choices: opciones('No, llega más plano', ['Sí, igual de fuerte']),
      why: `${cifrado(tonic, mode, prestado)} está un tono entero por debajo de la tónica, no medio: no hay sensible. Es el sonido del ${mayor ? 'mixolidio' : 'eólico, el menor natural'}, y de medio repertorio de rock.`,
    },
    {
      degrees: [uno, cuatro, uno],
      beats: 2,
      reference: 0,
      // Preguntaba si sonaba «más apagado» que el anterior, y en mayor era al
      // revés: el bVII es el que oscurece, el IV es de casa. Lo que sí es verdad
      // en los dos modos es lo que dice el porqué, y eso es lo que se pregunta.
      prompt: 'Y este, ¿empuja hacia la casa como el V?',
      choices: opciones('No, vuelve por descanso', ['Sí, igual que el V']),
      why: 'El cuarto grado no tensa: aleja. Sin sensible y sin tritono, el cierre llega por descanso y no por resolución: es la cadencia plagal.',
    },
    // Las de después, al final: el repaso guarda las preguntas por su posición.
    // Ya no se pregunta por la sensible sino por **la nota característica**, la
    // que separa cada modo del mayor o del menor de siempre. Cada tonalidad oye
    // los dos modos que caben sobre su tónica: sobre una tónica mayor, el lidio y
    // el mixolidio; sobre una menor, el dórico y el frigio. Un dórico sobre una
    // tónica mayor no existe, y preguntarlo sería preguntar lo que no suena.
    ...(mayor ? modosMayores(tonic, mode) : modosMenores(tonic, mode)),
  ];
}

const LIDIO = 'Lidio: la cuarta aumentada';
const MIXOLIDIO = 'Mixolidio: la séptima menor';
const DORICO = 'Dórico: la sexta mayor';
const FRIGIO = 'Frigio: la segunda menor';
const NOTA_DE_FUERA =
  'En medio suena un acorde con una nota que la escala no tiene. ¿Qué modo pinta?';

/**
 * El lidio y el mixolidio, cada uno por el acorde que lleva su nota: el II mayor
 * trae la cuarta subida —en Do, el D con su F#— y el bVII, la séptima bajada —el
 * Bb—. Es como se usan de verdad: I–II–I y I–bVII–I son los dos vaivenes modales
 * más oídos sobre una tónica mayor.
 */
function modosMayores(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const cuarta = grafiaEnLaTonalidad(tonic, mode, 3, normalizePitchClass(tonic + 6));
  const septima = grafiaEnLaTonalidad(tonic, mode, 6, normalizePitchClass(tonic + 10));
  return [
    {
      degrees: ['I', 'V/V', 'I'],
      beats: 2,
      reference: 0,
      prompt: NOTA_DE_FUERA,
      choices: opciones(LIDIO, [MIXOLIDIO]),
      why: `El acorde de ${cifrado(tonic, mode, 'V/V')} trae ${cuarta}, la cuarta de la tónica subida medio tono. Esa cuarta aumentada es la nota del lidio, el más luminoso de los modos mayores.`,
    },
    {
      degrees: ['I', 'bVII', 'I'],
      beats: 2,
      reference: 0,
      prompt: '¿Y este otro?',
      choices: opciones(MIXOLIDIO, [LIDIO]),
      why: `El acorde de ${cifrado(tonic, mode, 'bVII')} trae ${septima}, la séptima de la tónica bajada medio tono. Esa séptima menor es la nota del mixolidio: un mayor sin sensible.`,
    },
  ];
}

/**
 * El dórico y el frigio, sobre una tónica menor. El dórico suena con el IV mayor
 * con séptima —en La menor, D7—, que es su vaivén de siempre y lleva la sexta
 * subida, el F#; el frigio, con el bII, que lleva la segunda bajada.
 *
 * El IV del dórico se escribe como el `iv` con especie de dominante: la tabla de
 * grados no tiene un IV mayor en menor, y la especie la escribe quien escribe la
 * pregunta (adr/0044). Suena D, F#, A y C, todas del dórico.
 */
function modosMenores(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const cuatroDorico: EarChord = { degree: 'iv', especie: 'dominant7' };
  const sexta = grafiaEnLaTonalidad(tonic, mode, 5, normalizePitchClass(tonic + 9));
  const segunda = grafiaEnLaTonalidad(tonic, mode, 1, normalizePitchClass(tonic + 1));
  return [
    {
      degrees: ['i', cuatroDorico, 'i'],
      beats: 2,
      reference: 0,
      prompt: NOTA_DE_FUERA,
      choices: opciones(DORICO, [FRIGIO]),
      why: `El acorde de ${sonidoDe(cuatroDorico, tonic, mode).symbol} trae ${sexta}, la sexta de la tónica medio tono más alta que la de la armadura. Esa sexta mayor es la nota del dórico, el menor menos triste.`,
    },
    {
      degrees: ['i', 'bII', 'i'],
      beats: 2,
      reference: 0,
      prompt: '¿Y este otro?',
      choices: opciones(FRIGIO, [DORICO]),
      why: `El acorde de ${cifrado(tonic, mode, 'bII')} trae ${segunda}, la segunda de la tónica bajada medio tono, pegada a ella. Esa segunda menor es la nota del frigio, el color del flamenco.`,
    },
  ];
}

/**
 * Qué papel hace un acorde: reposo, salida o tensión.
 *
 * Es la unidad que le faltaba a **Funciones armónicas**, que era el único curso
 * con dos lecciones de teoría y nada que oír. Y la función es lo que menos se
 * puede estudiar leyendo: un grado no «es» tenso, tensa *respecto a la tónica*,
 * así que sin la casa sonando antes la pregunta no tiene respuesta. Por eso los
 * tres llevan referencia.
 *
 * El tercero es el que enseña algo: el sexto grado tiene **la especie contraria a
 * la de la tónica y reposa igual** —en mayor el vi es menor; en menor el VI es
 * mayor—. Es el sitio donde alegre o triste deja de servir y hay que oír la
 * función. Si alguien falla uno de los tres, que sea ese.
 *
 * La dominante suena con su séptima, porque el porqué habla del tritono y la
 * tríada del V no lo tiene: el tritono es de la sensible a la séptima.
 */
function functions(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const uno: DegreeSymbol = mode === 'major' ? 'I' : 'i';
  const cuatro: DegreeSymbol = mode === 'major' ? 'IV' : 'iv';
  const cinco: EarChord = { degree: 'V', especie: 'dominant7' };
  const seis: DegreeSymbol = mode === 'major' ? 'vi' : 'VI';

  const REPOSA = 'Reposa';
  const SALE = 'Sale de casa, sin tensión';
  const TENSA = 'Tensa, pide volver';

  return [
    {
      degrees: [uno, cuatro],
      beats: 3,
      reference: 1,
      prompt: 'Primero la casa. El segundo, ¿qué hace?',
      choices: opciones(SALE, [REPOSA, TENSA]),
      why: `${cifrado(tonic, mode, cuatro)} es la subdominante: ${enMinuscula(HARMONIC_ROLES.subdominant.what)}`,
    },
    {
      degrees: [uno, cinco],
      beats: 3,
      reference: 1,
      prompt: '¿Y este otro?',
      choices: opciones(TENSA, [REPOSA, SALE]),
      why: `${sonidoDe(cinco, tonic, mode).symbol} es la dominante: ${enMinuscula(HARMONIC_ROLES.dominant.what)} Lo que se oye apretar es el tritono, de la sensible a la séptima.`,
    },
    {
      degrees: [uno, seis],
      beats: 3,
      reference: 1,
      // En menor el VI es mayor: decir «suena triste» era decir lo que no suena.
      prompt:
        mode === 'major'
          ? 'Este suena triste. Pero ¿reposa, sale o tensa?'
          : 'Este suena alegre. Pero ¿reposa, sale o tensa?',
      choices: opciones(REPOSA, [SALE, TENSA]),
      why: `${cifrado(tonic, mode, seis)} es ${mode === 'major' ? 'menor' : 'mayor'} y aun así hace de tónica: comparte dos notas con ${cifrado(tonic, mode, uno)} y descansa igual. **Alegre o triste no es lo mismo que el papel**, y este es el grado donde se ve.`,
    },
    // Las de después, al final: el repaso guarda las preguntas por su posición.
    // Ya no un acorde detrás de la casa sino una frase entera, que es donde se
    // oye la función de verdad: cada acorde hace su papel respecto a los demás.
    {
      degrees: [uno, cuatro, cinco, uno],
      beats: 2,
      reference: 0,
      prompt: 'Cuatro acordes. ¿Cuál es el que tensa?',
      choices: opciones('El tercero', ['El segundo', 'El cuarto']),
      why: `El tercero, ${sonidoDe(cinco, tonic, mode).symbol}: es la dominante, y lo que aprieta es el tritono de la sensible a la séptima. El segundo, ${cifrado(tonic, mode, cuatro)}, solo se aleja, y el cuarto es la casa.`,
    },
    {
      degrees: [uno, seis, cuatro, cinco],
      beats: 2,
      reference: 0,
      prompt: 'Empieza en casa. De los otros tres, ¿cuál reposa como ella?',
      choices: opciones('El segundo', ['El tercero', 'El cuarto']),
      why: `El segundo, ${cifrado(tonic, mode, seis)}: comparte dos notas con ${cifrado(tonic, mode, uno)} y hace de tónica aunque sea ${mode === 'major' ? 'menor' : 'mayor'}. El tercero se aleja y el cuarto tensa.`,
    },
  ];
}

/**
 * Oír que un acorde va donde iría otro.
 *
 * Es la unidad que le faltaba a **Sustituciones**, que era el curso más flojo del
 * temario: dos lecciones de teoría y nada más. Y la sustitución es de lo que menos
 * se puede estudiar leyendo, porque lo único que la justifica es que **suene igual
 * de bien en ese sitio**: en el papel, cambiar un acorde por otro con otra
 * fundamental no se distingue de una equivocación.
 *
 * Las dos maneras de sustituir se oyen distinto, y por eso van separadas:
 *
 * - Por **notas compartidas**: el relativo hace el mismo reposo con dos de las
 *   tres notas. Se oye como un final que llega pero no cierra del todo.
 * - Por **tritono**: dos dominantes a un tritono de distancia llevan el mismo par
 *   de notas apretando, así que aprietan igual aunque la fundamental esté en otro
 *   sitio. Esta **hay que oírla con la séptima puesta**: la tríada de `bII` no
 *   tiene tritono, y sin él la pregunta ni se puede contestar ni es verdad
 *   ([adr/0044](../../../docs/adr/0044-un-ejercicio-de-oido-se-contesta-de-oido.md)).
 */
function substitutions(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const uno: DegreeSymbol = mode === 'major' ? 'I' : 'i';
  const cuatro: DegreeSymbol = mode === 'major' ? 'IV' : 'iv';
  // El que hace el papel de la tónica sin serlo, y el que llega del V: el sexto
  // grado, que en los dos modos comparte dos notas con la tónica y es tónica en
  // `harmonic-function.ts`. En menor era el III, y del V al III no es una
  // cadencia que escriba nadie —en La menor, el Sol sostenido cae a Sol natural
  // en la voz de al lado—; del V al VI es la cadencia rota de manual.
  const relativo: DegreeSymbol = mode === 'major' ? 'vi' : 'VI';
  const tritonal: EarChord = { degree: 'bII', especie: 'dominant7' };
  const dominante: EarChord = { degree: 'V', especie: 'dominant7' };
  // El que hace de subdominante sin serlo: comparte dos notas con el cuarto grado
  // en los dos modos —en Do mayor, Dm con F; en La menor, Bdim con Dm—.
  const segundo: DegreeSymbol = mode === 'major' ? 'ii' : 'ii°';

  const LA_CASA = 'La casa';
  const UN_SUSTITUTO = 'Otro que hace su papel';

  return [
    {
      degrees: [uno, cuatro, 'V', uno],
      beats: 2,
      reference: 0,
      prompt: 'Cuatro acordes. El último, ¿es la casa o algo que hace su papel?',
      choices: opciones(LA_CASA, [UN_SUSTITUTO]),
      why: `Cierra en ${cifrado(tonic, mode, uno)}, la tónica. Es el final que no deja nada pendiente, y sirve de referencia para el siguiente.`,
    },
    {
      degrees: [uno, cuatro, 'V', relativo],
      beats: 2,
      reference: 0,
      prompt: 'Los tres primeros son los mismos. ¿Y el último?',
      choices: opciones(UN_SUSTITUTO, [LA_CASA]),
      why: `Es ${cifrado(tonic, mode, relativo)}: comparte dos de sus tres notas con ${cifrado(tonic, mode, uno)} y hace el mismo reposo. Del V a él es la cadencia rota: el final llega, pero no cierra del todo.`,
    },
    {
      // Las dos dominantes con su séptima, que es donde vive el tritono: con las
      // tríadas a secas esta pregunta ni se puede contestar ni sería cierta.
      degrees: [dominante, uno, tritonal, uno],
      beats: 2,
      reference: 0,
      prompt: 'Dos maneras de llegar a casa. ¿La segunda aprieta como la primera?',
      choices: opciones('Sí, las dos aprietan igual', [
        'Solo aprieta la primera',
        'Solo aprieta la segunda',
      ]),
      why: `${sonidoDe(tritonal, tonic, mode).symbol} lleva dentro el mismo tritono que ${sonidoDe(dominante, tonic, mode).symbol}, y el tritono es simétrico: el mismo par de notas sirve a dos dominantes separadas por un tritono. Cambia la fundamental, no la tensión.`,
    },
    // Las de después, al final: el repaso guarda las preguntas por su posición.
    // La otra sustitución por notas comunes, la de la subdominante —el II por el
    // IV, que la lección cuenta—, y luego la dominante y su sustituto sueltos, uno
    // en cada pregunta: en la tercera se oían juntos y se comparaban; aquí hay que
    // reconocerlos sin el otro al lado.
    {
      degrees: [uno, segundo, 'V', uno],
      beats: 2,
      reference: 0,
      prompt: `Antes del V suele ir el ${cuatro}. Aquí, ¿va él o otro que hace su papel?`,
      choices: opciones(UN_SUSTITUTO, [`El ${cuatro}`]),
      why: `Es ${cifrado(tonic, mode, segundo)}, el ${segundo}: comparte dos notas con ${cifrado(tonic, mode, cuatro)} y lleva igual hacia el V. Es la sustitución por notas comunes: cambia el color, no el camino.`,
    },
    {
      degrees: [uno, cuatro, tritonal, uno],
      beats: 2,
      reference: 0,
      prompt: 'Cuatro acordes. El penúltimo, ¿es la dominante o otro que hace su papel?',
      choices: opciones(UN_SUSTITUTO, ['La dominante']),
      why: `Es ${sonidoDe(tritonal, tonic, mode).symbol}, a un tritono de ${sonidoDe(dominante, tonic, mode).symbol}: lleva dentro el mismo tritono y su fundamental está a medio tono de la tónica. Aprieta como la dominante sin serlo.`,
    },
    {
      degrees: [uno, cuatro, dominante, uno],
      beats: 2,
      reference: 0,
      prompt: '¿Y en esta?',
      choices: opciones('La dominante', [UN_SUSTITUTO]),
      why: `Es ${sonidoDe(dominante, tonic, mode).symbol}, la dominante de verdad: su fundamental está una quinta por encima de la casa, y su tercera es la sensible, la que tira de vuelta.`,
    },
  ];
}

/**
 * La relativa y la vecina, oyéndolas.
 *
 * Es la unidad que le faltaba a **La rueda de quintas**. La rueda se estudia
 * mirándola y es un dibujo bonito que no se sostiene en el oído, y sin embargo lo
 * que dice se oye perfectamente: la relativa **son las mismas notas con otro
 * centro** —no suena a haber cambiado de sitio, suena a haberse sentado en otra
 * silla de la misma casa— y a la vecina **solo se llega trayendo una nota que
 * aquí no está**.
 *
 * Por eso la vecina se presenta con su dominante secundaria y no con el quinto
 * grado: el V de esta tonalidad es de casa y no trae nada nuevo. El `V/V` es
 * literalmente la puerta, porque lleva la nota que separa esta tonalidad de la de
 * al lado: en Do mayor es su tercera, el Fa sostenido; en La menor es su quinta,
 * también el Fa sostenido, y su tercera es la sensible de Mi menor.
 */
function circle(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const uno: DegreeSymbol = mode === 'major' ? 'I' : 'i';
  const relativo: DegreeSymbol = mode === 'major' ? 'vi' : 'III';
  const cinco: DegreeSymbol = 'V';

  const cuatro: DegreeSymbol = mode === 'major' ? 'IV' : 'iv';
  // La puerta hacia la vecina de abajo: en mayor, el bVII lleva la séptima
  // rebajada, que es la alteración que tiene de más la tonalidad del IV; en menor,
  // la casa con la tercera mayor lleva la sensible de la del iv. En mayor no hay
  // `V/IV` en la tabla, y el bVII trae la misma nota nueva.
  const puerta: DegreeSymbol = mode === 'major' ? 'bVII' : 'V/iv';

  const DE_CASA = 'Las mismas notas, otro centro';
  const DE_FUERA = 'Trae una nota que aquí no está';
  // El IV no cambia de centro, así que «las mismas notas, otro centro» no le vale.
  const SIGUE = 'Sigue en casa';

  return [
    {
      degrees: [uno, relativo],
      beats: 3,
      reference: 1,
      prompt: 'Primero la casa. El segundo, ¿se ha ido de la tonalidad?',
      choices: opciones(DE_CASA, [DE_FUERA]),
      why: `${cifrado(tonic, mode, relativo)} es la relativa: **la misma armadura**, las mismas siete notas, y solo cambia cuál manda. En la rueda están pegadas una dentro de la otra por eso.`,
    },
    {
      degrees: [uno, 'V/V'],
      beats: 3,
      reference: 1,
      prompt: '¿Y este otro?',
      choices: opciones(DE_FUERA, [DE_CASA]),
      // En menor decía lo mismo que en mayor, y su tercera no es la que separa:
      // en La menor el V/V es B, y lo que lleva a Mi menor es el F#, su quinta.
      why:
        mode === 'major'
          ? 'Es la dominante de la vecina, y su tercera no está en tu escala. Esa nota de más es exactamente lo que separa tu tonalidad de la de al lado en la rueda: una sola.'
          : 'Es la dominante de la vecina y trae dos notas que no están en tu escala: su quinta es la que separa tu tonalidad de la de al lado en la rueda, y su tercera es la sensible de esa vecina.',
    },
    {
      degrees: [uno, 'V/V', cinco, uno],
      beats: 2,
      reference: 0,
      prompt: 'Cuatro acordes. El segundo, ¿a dónde empujaba?',
      choices: opciones('Al tercero', ['A la casa', 'A ningún sitio']),
      // Esta unidad es de cuarto de Elemental y las dominantes secundarias son de
      // cuarto de Profesional: se explicaba con un nombre que todavía no se tiene.
      // Lo que sí se tiene es la sensible, y con eso basta.
      why: `Empuja al ${cifrado(tonic, mode, cinco)}, no a la casa: su tercera es la sensible de ${cifrado(tonic, mode, cinco)}, medio tono por debajo, y tira hacia él. Es el paseo por la rueda: se asoma a la vecina y vuelve, en cuatro acordes.`,
    },
    // Las de después, al final: el repaso guarda las preguntas por su posición.
    // La vecina del otro lado, la de abajo en la rueda. Primero su acorde, que es
    // de casa —y por eso no basta para irse—, y luego la nota que la separa.
    {
      degrees: [uno, cuatro],
      beats: 3,
      reference: 1,
      prompt: '¿Y este? ¿Sigue en casa o trae una nota de fuera?',
      choices: opciones(SIGUE, [DE_FUERA]),
      why: `${cifrado(tonic, mode, cuatro)} es la tónica de la vecina de abajo en la rueda, y aun así es de casa: sus tres notas están en tu escala. Con su acorde no basta para irse: hace falta la nota que la separa.`,
    },
    {
      degrees: [uno, puerta],
      beats: 3,
      reference: 1,
      prompt: 'Y este otro, ¿se ha ido?',
      choices: opciones(DE_FUERA, [SIGUE]),
      why:
        mode === 'major'
          ? `El acorde de ${cifrado(tonic, mode, puerta)} trae ${grafiaEnLaTonalidad(tonic, mode, 6, normalizePitchClass(tonic + 10))}, la séptima de tu escala rebajada medio tono: es la nota que tiene ${cifrado(tonic, mode, cuatro)} mayor, la vecina de abajo, y tu escala no. Es la puerta hacia ese lado de la rueda.`
          : `${cifrado(tonic, mode, puerta)} es la casa con la tercera subida: trae ${grafiaEnLaTonalidad(tonic, mode, 2, normalizePitchClass(tonic + 4))}, que no está en tu escala y es la sensible de ${cifrado(tonic, mode, cuatro)}, la vecina de abajo. Por eso empuja hacia ella.`,
    },
  ];
}

const EN_EL_BAJO_FUNDAMENTAL = 'La fundamental: estado fundamental';
const EN_EL_BAJO_TERCERA = 'La tercera: primera inversión (6)';
const EN_EL_BAJO_QUINTA = 'La quinta: segunda inversión (6/4)';

/**
 * Qué nota va en el bajo: la fundamental, la tercera o la quinta.
 *
 * Es el oído de **Inversiones y enlace de acordes**, que era un curso con dos
 * lecciones y nada que oír. Y una inversión es de lo que peor se estudia leyendo:
 * las tres notas son las mismas y el nombre del acorde también, así que lo único
 * que cambia es **cómo suena**, más asentado o más en el aire.
 *
 * Las dos primeras llevan delante el acorde en estado fundamental, para oír qué
 * cambia; las demás son los usos de manual, donde la inversión tiene una razón
 * que se oye: el 6/4 de floreo y el cadencial dejan el bajo quieto, y el V en
 * primera inversión pone la sensible abajo. La última, sin nada al lado.
 */
function inversions(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const casa: DegreeSymbol = mode === 'major' ? 'I' : 'i';
  const cuatro: DegreeSymbol = mode === 'major' ? 'IV' : 'iv';
  const cinco: DegreeSymbol = 'V';
  const en = (degree: DegreeSymbol, bajo: 3 | 5): EarInversion => ({ degree, bajo });
  const nombre = (step: EarStep) => sonidoDe(step, tonic, mode).symbol;
  /** La nota del bajo, tal y como la escribe el cifrado de barra. */
  const bajo = (step: EarInversion) => nombre(step).split('/')[1];
  const tonica = grafiaDelGrado(1, tonic, mode);

  return [
    {
      degrees: [casa, en(casa, 3)],
      beats: 3,
      reference: 1,
      prompt:
        'Primero el acorde en estado fundamental y luego el mismo con otro bajo. ¿Qué nota lleva ahora abajo?',
      choices: opciones(EN_EL_BAJO_TERCERA, [EN_EL_BAJO_FUNDAMENTAL, EN_EL_BAJO_QUINTA]),
      why: `Es ${nombre(en(casa, 3))}: las mismas tres notas de ${cifrado(tonic, mode, casa)}, con la tercera, ${bajo(en(casa, 3))}, abajo. Es la primera inversión, que se cifra 6: el acorde no cambia de nombre, pero suena menos asentado.`,
    },
    {
      degrees: [casa, en(casa, 5)],
      beats: 3,
      reference: 1,
      prompt: '¿Y ahora?',
      choices: opciones(EN_EL_BAJO_QUINTA, [EN_EL_BAJO_FUNDAMENTAL, EN_EL_BAJO_TERCERA]),
      why: `Es ${nombre(en(casa, 5))}: la quinta, ${bajo(en(casa, 5))}, en el bajo. Es la segunda inversión, que se cifra 6/4: encima del bajo queda la fundamental a una cuarta, y esa cuarta con el bajo es lo que la hace la menos estable de las tres.`,
    },
    {
      degrees: [casa, en(cuatro, 5), casa],
      beats: 2,
      reference: 0,
      prompt: 'Tres acordes. El de en medio, ¿qué nota lleva en el bajo?',
      choices: opciones(EN_EL_BAJO_QUINTA, [EN_EL_BAJO_FUNDAMENTAL, EN_EL_BAJO_TERCERA]),
      why: `Es ${nombre(en(cuatro, 5))}: la quinta de ${cifrado(tonic, mode, cuatro)} es ${tonica}, la misma tónica, así que el bajo no se mueve en los tres. Es el 6/4 de floreo: arriba cambia el acorde y abajo se queda la tónica.`,
    },
    {
      degrees: [casa, en(cinco, 3), casa],
      beats: 2,
      reference: 0,
      prompt: '¿Y en estos tres? El de en medio, ¿qué lleva abajo?',
      choices: opciones(EN_EL_BAJO_TERCERA, [EN_EL_BAJO_FUNDAMENTAL, EN_EL_BAJO_QUINTA]),
      why: `Es ${nombre(en(cinco, 3))}: en el bajo va la tercera del V, ${bajo(en(cinco, 3))}, que es la sensible, medio tono por debajo de la tónica. Por eso ese bajo pide la casa en cuanto suena.`,
    },
    {
      degrees: [en(casa, 5), cinco, casa],
      beats: 2,
      reference: 0,
      prompt: 'Ahora el primero. ¿Qué nota lleva en el bajo?',
      choices: opciones(EN_EL_BAJO_QUINTA, [EN_EL_BAJO_FUNDAMENTAL, EN_EL_BAJO_TERCERA]),
      why: `Es ${nombre(en(casa, 5))}: la quinta de la tónica, ${bajo(en(casa, 5))}, en el bajo. Es el 6/4 cadencial: esa nota es la fundamental del V que viene, así que el bajo se queda quieto y arriba el acorde resuelve en ${cifrado(tonic, mode, cinco)}.`,
    },
    {
      degrees: [cuatro],
      beats: 4,
      reference: 0,
      prompt: 'Uno solo, sin nada al lado. ¿Qué nota lleva en el bajo?',
      choices: opciones(EN_EL_BAJO_FUNDAMENTAL, [EN_EL_BAJO_TERCERA, EN_EL_BAJO_QUINTA]),
      why: `Es ${cifrado(tonic, mode, cuatro)} en estado fundamental: abajo va la nota que le da nombre, y encima, su tercera y su quinta. Es la más asentada de las tres posiciones.`,
    },
  ];
}

const SEPTIMA_MAYOR = 'Séptima mayor (maj7)';
const SEPTIMA_DE_DOMINANTE = 'Séptima de dominante (7)';
const MENOR_CON_SEPTIMA = 'Menor con séptima (m7)';
const SEMIDISMINUIDO = 'Semidisminuido (m7b5)';
const ESPECIES_DE_SEPTIMA = [
  SEPTIMA_MAYOR,
  SEPTIMA_DE_DOMINANTE,
  MENOR_CON_SEPTIMA,
  SEMIDISMINUIDO,
] as const;

/**
 * Las cuatro cuatríadas que más suenan: maj7, 7, m7 y m7b5.
 *
 * La unidad de séptimas de 3.º de Profesional pregunta otra cosa, más modesta: si
 * la séptima que se añade descansa o pide resolver. Esta va un paso más allá y
 * pide **la especie**, que es lo que hay que reconocer para leer un cifrado de oído.
 * Las cuatro salen de la escala de la tonalidad —en mayor, I, V, ii y vii; en menor,
 * III, V, iv y ii—, con la especie escrita en el ejercicio (adr/0044).
 *
 * Las dos últimas son parejas sobre la misma fundamental que se separan **en una
 * sola nota**: de maj7 a 7 baja la séptima, y de m7 a m7b5, la quinta. Es la manera
 * de oír qué distingue a cada una, en vez de aprenderse cuatro colores.
 */
function seventhKinds(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const mayor = mode === 'major';
  const cuatriada = (degree: DegreeSymbol, especie: SeventhQuality): EarChord => ({
    degree,
    especie,
  });
  const conSeptimaMayor = cuatriada(mayor ? 'I' : 'III', 'major7');
  const deDominante = cuatriada('V', 'dominant7');
  const menor = cuatriada(mayor ? 'ii' : 'iv', 'minor7');
  const semidisminuido = cuatriada(mayor ? 'vii°' : 'ii°', 'halfDiminished7');
  const nombre = (chord: EarChord) => sonidoDe(chord, tonic, mode).symbol;
  const otras = (buena: string) => ESPECIES_DE_SEPTIMA.filter((especie) => especie !== buena);
  const sola = (chord: EarChord, prompt: string, buena: string, why: string): EarExercise => ({
    degrees: [chord],
    beats: 4,
    reference: 0,
    prompt,
    choices: opciones(buena, otras(buena)),
    why,
  });

  // Las parejas: sobre la misma fundamental, y cambia una nota.
  const pareja = mayor ? 'I' : 'VI';
  const antesDeLaDominante = cuatriada(pareja, 'major7');
  const yaDeDominante = cuatriada(pareja, 'dominant7');
  const conQuintaJusta = cuatriada(mayor ? 'ii' : 'ii°', 'minor7');
  const conQuintaDisminuida = cuatriada(mayor ? 'ii' : 'ii°', 'halfDiminished7');

  return [
    sola(
      conSeptimaMayor,
      'Suena una cuatríada. ¿De qué especie es?',
      SEPTIMA_MAYOR,
      `Es ${nombre(conSeptimaMayor)}: tríada mayor con séptima mayor, medio tono por debajo de la octava. Roza sin empujar, y por eso suena quieta, casi dulce.`,
    ),
    sola(
      deDominante,
      '¿Y esta?',
      SEPTIMA_DE_DOMINANTE,
      `Es ${nombre(deDominante)}: tríada mayor con séptima menor. Su tercera y su séptima forman un tritono, y por eso pide resolver.`,
    ),
    sola(
      menor,
      '¿Y esta otra?',
      MENOR_CON_SEPTIMA,
      `Es ${nombre(menor)}: tríada menor con séptima menor. No tiene ningún tritono dentro, y suena blanda, sin prisa por ir a ningún sitio.`,
    ),
    sola(
      semidisminuido,
      'Una más, sola. ¿Cuál es?',
      SEMIDISMINUIDO,
      `Es ${nombre(semidisminuido)}: como la m7, pero con la quinta disminuida, medio tono más baja. Entre la fundamental y esa quinta hay un tritono, y por eso suena inestable.`,
    ),
    {
      degrees: [antesDeLaDominante, yaDeDominante],
      beats: 3,
      // Sin referencia en pantalla: el enunciado ya dice que la primera es la
      // misma cuatríada, y lo que se pregunta es la segunda.
      reference: 0,
      prompt: 'La misma cuatríada dos veces, y cambia una nota. ¿Qué es la segunda?',
      choices: opciones(SEPTIMA_DE_DOMINANTE, [SEPTIMA_MAYOR, MENOR_CON_SEPTIMA]),
      why: `De ${nombre(antesDeLaDominante)} a ${nombre(yaDeDominante)} solo baja la séptima, medio tono: de mayor a menor. Con eso aparece el tritono entre la tercera y la séptima, y lo que estaba quieto pide moverse.`,
    },
    {
      degrees: [conQuintaJusta, conQuintaDisminuida],
      beats: 3,
      reference: 0,
      prompt: 'Otra pareja sobre la misma fundamental. ¿Qué es la segunda?',
      choices: opciones(SEMIDISMINUIDO, [MENOR_CON_SEPTIMA, SEPTIMA_DE_DOMINANTE]),
      why: `De ${nombre(conQuintaJusta)} a ${nombre(conQuintaDisminuida)} solo baja la quinta, medio tono: deja de ser justa y queda disminuida, a un tritono de la fundamental. Es toda la diferencia entre la m7 y la m7b5.`,
    },
  ];
}

const DE_LA_TONALIDAD = 'Uno de la tonalidad';
const DOMINANTE_DEL_SIGUIENTE = 'La dominante del tercero';

/**
 * Si antes de un acorde suena su propia dominante o un acorde de casa.
 *
 * Es el oído de **Dominantes secundarias**. Cada secundaria se compara con el
 * acorde de casa que tiene **su misma fundamental** —el V/V con el ii, el V/vi con
 * el iii—, porque así lo único que cambia es la tercera, y esa tercera es
 * justamente la sensible del acorde al que va. Es la nota que hay que oír.
 *
 * En menor solo hay dos secundarias en la tabla, `V/V` y `V/iv` (las otras caerían
 * encima de acordes que ya existen, `progressions.ts`), así que la tercera pareja
 * es la del V/V llegando desde el VI. El V/iv se compara con el VI, que tampoco
 * trae nada de fuera: no hay grado de casa con la fundamental de la tónica que no
 * sea la tónica.
 */
function secondary(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const mayor = mode === 'major';
  const series: readonly (readonly DegreeSymbol[])[] = mayor
    ? [
        ['I', 'ii', 'V', 'I'],
        ['I', 'V/V', 'V', 'I'],
        ['I', 'V/vi', 'vi'],
        ['I', 'iii', 'vi'],
        ['I', 'V/ii', 'ii', 'V'],
        ['I', 'vi', 'ii', 'V'],
      ]
    : [
        ['i', 'ii°', 'V', 'i'],
        ['i', 'V/V', 'V', 'i'],
        ['i', 'V/iv', 'iv'],
        ['i', 'VI', 'iv'],
        ['VI', 'V/V', 'V', 'i'],
        ['VI', 'ii°', 'V', 'i'],
      ];
  const prompts = [
    'Cuatro acordes. El segundo, ¿es de la tonalidad o es la dominante del tercero?',
    '¿Y en estos?',
    'Ahora tres. El de en medio, ¿de la tonalidad o dominante del último?',
    '¿Y en estos tres?',
    'Otra vez cuatro. ¿Qué es el segundo?',
    '¿Y aquí?',
  ];

  return series.map((degrees, indice) => {
    const cual = degrees[1]!;
    const destino = degrees[2]!;
    const secundaria = cual.includes('/');
    const { root } = resolveDegree(tonic, mode, cual);
    const tercera = grafiaEnLaTonalidad(
      tonic,
      mode,
      letrasDelGrado(cual) + 2,
      normalizePitchClass(root + 4),
    );
    return {
      degrees,
      beats: 2,
      reference: 0,
      /* v8 ignore next -- hay un enunciado por serie, las dos listas van a la par */
      prompt: prompts[indice] ?? '',
      choices: secundaria
        ? opciones(DOMINANTE_DEL_SIGUIENTE, [DE_LA_TONALIDAD])
        : opciones(DE_LA_TONALIDAD, [DOMINANTE_DEL_SIGUIENTE]),
      why: secundaria
        ? `${cifrado(tonic, mode, cual)} es el ${cual}: un acorde mayor cuya tercera, ${tercera}, no está en tu escala. Es la sensible de ${cifrado(tonic, mode, destino)}, medio tono por debajo de su fundamental, y tira hacia él: por un momento, ${cifrado(tonic, mode, destino)} suena a casa.`
        : `${cifrado(tonic, mode, cual)} es el ${cual}, de casa: sus tres notas están en tu escala. Va al ${destino} sin traer ninguna nota de fuera, así que no lleva la sensible que lo empujaría hacia él.`,
    };
  });
}

/**
 * Los esquemas de acordes que sostienen medio repertorio, reconocidos de oído.
 *
 * Una canción se reconoce antes por su camino de acordes que por sus nombres, y
 * los caminos que se repiten son pocos. En mayor, los cuatro del pop: I–V–vi–IV,
 * I–IV–V–IV, vi–IV–I–V e I–vi–IV–V. El I–IV–V suena con la vuelta al IV, que es como
 * se toca —«La Bamba», «Twist and Shout»—, y para que los cuatro duren lo mismo:
 * si uno tuviera tres acordes, se contestaría contando.
 *
 * **En menor, los suyos**, no los de mayor trasladados a la fuerza: el bucle de
 * cuatro acordes en menor (i–VI–III–VII, los mismos acordes que el vi–IV–I–V de la
 * relativa), el I–IV–V–IV en menor, la cadencia andaluza y el i–VI–iv–V.
 *
 * Las dos últimas son la vuelta a casa desde la subdominante o desde la dominante,
 * que es la diferencia que hay que tener en el oído para reconocer las demás.
 */
function progressions(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const mayor = mode === 'major';
  const nombres = (degrees: readonly DegreeSymbol[]) =>
    degrees.map((degree) => cifrado(tonic, mode, degree)).join(', ');
  const esquema = (degrees: readonly DegreeSymbol[]) => degrees.join('–');

  const esquemas: readonly { readonly degrees: readonly DegreeSymbol[]; readonly why: string }[] =
    mayor
      ? [
          {
            degrees: ['I', 'V', 'vi', 'IV'],
            why: 'el de miles de canciones de pop. Pasa por el vi y acaba en el IV, sin cerrar: por eso da vueltas.',
          },
          {
            degrees: ['I', 'IV', 'V', 'IV'],
            why: 'los tres grados tonales y vuelta al IV, el de «La Bamba» y «Twist and Shout».',
          },
          {
            degrees: ['vi', 'IV', 'I', 'V'],
            why: 'los mismos cuatro del I–V–vi–IV empezando por el vi, que es menor: por eso arranca más sombrío aunque los acordes sean los mismos.',
          },
          {
            degrees: ['I', 'vi', 'IV', 'V'],
            why: 'el de los años cincuenta, el del doo-wop. Acaba en el V, que pide volver a empezar.',
          },
        ]
      : [
          {
            degrees: ['i', 'VI', 'III', 'VII'],
            why: `el bucle de cuatro acordes en menor: son los mismos que el vi–IV–I–V de ${cifrado(tonic, mode, 'III')}, la relativa mayor, con la casa en ${cifrado(tonic, mode, 'i')}.`,
          },
          {
            degrees: ['i', 'iv', 'V', 'iv'],
            why: 'el I–IV–V–IV en menor. La dominante es mayor, la del menor armónico, y es el único de sus cuatro acordes que trae una nota de fuera de la armadura: la sensible.',
          },
          {
            degrees: ['i', 'VII', 'VI', 'V'],
            why: 'la cadencia andaluza: sus fundamentales son cuatro grados seguidos de la escala, de la tónica a la dominante, y acaba en el V mayor, colgada.',
          },
          {
            degrees: ['i', 'VI', 'iv', 'V'],
            why: 'de la tónica al VI, que comparte dos notas con ella; luego el iv y la dominante, que se queda pidiendo volver.',
          },
        ];
  const todos = esquemas.map(({ degrees }) => esquema(degrees));
  const prompts = [
    'Cuatro acordes. ¿Qué esquema ha sonado?',
    '¿Y este?',
    '¿Y este otro?',
    'El último de los cuatro. ¿Cuál es?',
  ];

  const casa: DegreeSymbol = mayor ? 'I' : 'i';
  const cuatro: DegreeSymbol = mayor ? 'IV' : 'iv';
  const seis: DegreeSymbol = mayor ? 'vi' : 'VI';
  const DESDE_EL_CUATRO = `Desde el ${cuatro}: ${cuatro}–${casa}`;
  const DESDE_EL_CINCO = `Desde el V: V–${casa}`;

  return [
    ...esquemas.map(({ degrees, why }, indice) => ({
      degrees,
      beats: 2,
      reference: 0,
      /* v8 ignore next -- hay un enunciado por esquema, las dos listas van a la par */
      prompt: prompts[indice] ?? '',
      choices: opciones(
        esquema(degrees),
        todos.filter((otro) => otro !== esquema(degrees)),
      ),
      why: `Es el ${esquema(degrees)}, que aquí suena ${nombres(degrees)}: ${why}`,
    })),
    {
      degrees: [casa, seis, cuatro, casa],
      beats: 2,
      reference: 0,
      prompt: 'Al final vuelve a casa. ¿Desde dónde llega?',
      choices: opciones(DESDE_EL_CUATRO, [DESDE_EL_CINCO]),
      why: `Llega desde ${cifrado(tonic, mode, cuatro)}: sin sensible y sin tritono, cierra por descanso y no por resolución. Es el «amén», la cadencia plagal.`,
    },
    {
      degrees: [casa, seis, 'V', casa],
      beats: 2,
      reference: 0,
      prompt: '¿Y esta?',
      choices: opciones(DESDE_EL_CINCO, [DESDE_EL_CUATRO]),
      why: `Llega desde ${cifrado(tonic, mode, 'V')}: su tercera es la sensible, medio tono por debajo de la tónica, y tira hacia ella. Es la cadencia perfecta, la que suena a punto final.`,
    },
  ];
}

/**
 * Dictado melódico: suena la casa, luego unas pocas notas que salen de la tónica,
 * y hay que decir cuáles eran entre cuatro.
 *
 * Es el dictado del conservatorio, con las respuestas a la vista: de oído se
 * empieza reconociendo, y escribir vendrá después. Por grados de la escala de la
 * tonalidad, como los intervalos (`EarNotes`), y empezando siempre en la tónica,
 * que es el suelo desde el que se mide. El acorde de la casa suena antes por lo
 * mismo que en los grados: la primera nota no se puede llamar tónica si nada dice
 * cuál es la casa.
 *
 * Suben en dificultad: grados conjuntos, el arpegio de la tónica, cinco notas que
 * van y vuelven, un salto con bajada, una bordadura y el arpegio hasta la octava.
 * Las malas se parecen a la buena, porque reconocer «la que sube» no es dictado.
 * Ninguna opción pone a la vez la tónica y su octava en el mismo sitio: escritas
 * con su nombre serían iguales.
 */
function melody(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const casa: DegreeSymbol = mode === 'major' ? 'I' : 'i';
  const escrita = (grados: readonly number[]) =>
    grados.map((grado) => grafiaDelGrado(grado, tonic, mode)).join(' – ');
  const dictado = (
    buena: readonly number[],
    malas: readonly (readonly number[])[],
    prompt: string,
    pista: string,
  ): EarExercise => ({
    degrees: [casa, ...buena.map((grado) => ({ notes: [grado] }))],
    // Un pulso por nota: es una frase y tiene que oírse como una, no como notas
    // sueltas con silencios entre ellas.
    beats: 1,
    reference: 1,
    prompt,
    choices: opciones(escrita(buena), malas.map(escrita)),
    why: `Sonó ${escrita(buena)}. ${pista}`,
  });

  return [
    dictado(
      [1, 2, 3],
      [
        [1, 3, 2],
        [1, 2, 1],
        [1, 3, 5],
      ],
      'Primero la casa y luego tres notas que salen de la tónica. ¿Cuáles han sonado?',
      'Sube por grados conjuntos, sin saltarse ninguno: tónica, supertónica y mediante.',
    ),
    dictado(
      [1, 3, 5],
      [
        [1, 2, 3],
        [1, 3, 4],
        [1, 4, 5],
      ],
      '¿Y estas tres?',
      'Sube a saltos de tercera: son las tres notas del acorde de la tónica, una detrás de otra.',
    ),
    dictado(
      [1, 2, 3, 2, 1],
      [
        [1, 2, 1, 2, 1],
        [1, 3, 2, 3, 1],
        [1, 2, 3, 4, 3],
      ],
      'Ahora cinco. ¿Cuáles?',
      'Sube por grados hasta la mediante y vuelve por el mismo camino.',
    ),
    dictado(
      [1, 5, 4, 3],
      [
        [1, 5, 3, 4],
        [1, 4, 3, 2],
        [1, 5, 6, 5],
      ],
      '¿Y estas cuatro?',
      'Salta de la tónica a la dominante y baja por grados: el salto se compensa bajando.',
    ),
    dictado(
      [1, 5, 6, 5],
      [
        [1, 5, 4, 5],
        [1, 6, 5, 6],
        [1, 4, 5, 4],
      ],
      'Otras cuatro. ¿Cuáles?',
      'Salta a la dominante, sube un grado y vuelve a ella: la sexta es una nota de adorno, una bordadura.',
    ),
    dictado(
      [1, 3, 5, 8],
      [
        [1, 3, 5, 6],
        [1, 3, 6, 8],
        [1, 4, 6, 8],
      ],
      'La última. ¿Cuáles han sonado?',
      'Es el acorde de la tónica entero, subiendo hasta la octava.',
    ),
  ];
}

/**
 * Lo que dura una negra en un dictado rítmico, en pulsos del reproductor.
 *
 * Una y media y no uno, por el tresillo: cada corchea de tresillo dura un tercio
 * de negra, y `scheduleEvents` no hace sonar nada más corto que medio pulso. Con
 * la negra a un pulso, cada golpe del tresillo se alargaba por encima del
 * siguiente y los tres se emborronaban en uno; a pulso y medio, el tercio de negra
 * es justo ese medio pulso. Y a cien de metrónomo deja la negra a sesenta y seis,
 * que es la velocidad de un dictado.
 */
const NEGRA_DEL_DICTADO = 1.5;

/** Una pregunta de dictado rítmico: suena la buena y se elige entre las escritas. */
function dictadoRitmico(
  buena: readonly Celda[],
  malas: readonly (readonly Celda[])[],
  prompt: string,
  pista: string,
  compuesto = false,
): EarExercise {
  return {
    degrees: [compuesto ? { ritmo: buena, compuesto: true } : { ritmo: buena }],
    beats: NEGRA_DEL_DICTADO,
    reference: 0,
    prompt,
    choices: opciones(ritmoEscrito(buena), malas.map(ritmoEscrito)),
    why: `Sonó ${ritmoEscrito(buena)}. ${pista}`,
  };
}

/**
 * Dictado rítmico en compás simple: qué ritmo ha sonado, entre cuatro escritos.
 *
 * Es el oído de **Figuras, silencios y compás**, que se explicaba con palabras y no
 * hacía sonar nada. Solo lo de esa lección: negras, corcheas, blancas, el silencio
 * de negra y la negra con puntillo, en cuatro por cuatro y una vez en tres por
 * cuatro. La síncopa, el tresillo y el seis por ocho van en la siguiente.
 *
 * No depende de la tonalidad más que en la nota sobre la que suena: lo que se
 * pregunta es cuándo entra cada golpe. **Las malas se parecen a la buena** —las
 * mismas figuras en otro orden, o una parte cambiada—, porque distinguir un
 * compás de corcheas de uno de blancas no es dictado.
 *
 * Pero **se distinguen por dónde caen los golpes**, no solo por lo que dura cada
 * nota. Una negra con su silencio y una blanca entran en el mismo sitio, y en un
 * altavoz de móvil, o con una nota que se apaga sola, se oyen igual: con dos
 * opciones así la pregunta mide el altavoz y no el oído.
 */
function rhythm(): EarExercise[] {
  const CUATRO_NEGRAS: readonly Celda[] = ['negra', 'negra', 'negra', 'negra'];
  return [
    dictadoRitmico(
      ['negra', 'negra', 'dosCorcheas', 'negra'],
      [
        ['negra', 'dosCorcheas', 'negra', 'negra'],
        ['dosCorcheas', 'negra', 'negra', 'negra'],
        CUATRO_NEGRAS,
      ],
      'Primero cuatro golpes de pulso, y luego un compás de cuatro por cuatro. ¿Qué ritmo ha sonado?',
      'Las dos corcheas caen en la tercera parte: dos golpes en el tiempo de uno.',
    ),
    dictadoRitmico(
      ['blanca', 'negra', 'negra'],
      [['negra', 'negra', 'blanca'], ['negra', 'blanca', 'negra'], CUATRO_NEGRAS],
      '¿Y este?',
      'La blanca vale dos partes: suena una vez y se sostiene mientras el pulso sigue.',
    ),
    dictadoRitmico(
      ['negra', 'silencio', 'negra', 'silencio'],
      [
        ['negra', 'silencio', 'silencio', 'negra'],
        ['negra', 'negra', 'negra', 'silencio'],
        ['silencio', 'negra', 'silencio', 'negra'],
      ],
      '¿Y este otro?',
      'El silencio de negra calla una parte entera: el pulso sigue y la nota no. Suenan la primera y la tercera, y la segunda y la cuarta callan.',
    ),
    dictadoRitmico(
      ['puntillo', 'negra', 'negra'],
      [
        ['negra', 'dosCorcheas', 'negra', 'negra'],
        ['negra', 'negra', 'puntillo'],
        ['blanca', 'negra', 'negra'],
      ],
      'Otro. ¿Cuál es?',
      'El puntillo alarga la negra la mitad de lo que vale: dura parte y media, y la corchea entra en la segunda mitad de la segunda parte, sin golpe al empezar esa parte.',
    ),
    dictadoRitmico(
      ['dosCorcheas', 'dosCorcheas', 'negra', 'silencio'],
      [
        ['dosCorcheas', 'negra', 'dosCorcheas', 'silencio'],
        ['negra', 'dosCorcheas', 'dosCorcheas', 'silencio'],
        ['dosCorcheas', 'dosCorcheas', 'silencio', 'negra'],
      ],
      '¿Y este?',
      'Corcheas en las dos primeras partes, una negra en la tercera, y la cuarta calla.',
    ),
    dictadoRitmico(
      ['puntillo', 'negra'],
      [
        ['negra', 'negra', 'negra'],
        ['blanca', 'negra'],
        ['negra', 'blanca'],
      ],
      'Ahora en tres por cuatro: tres golpes de pulso y el compás. ¿Qué ritmo ha sonado?',
      'En tres por cuatro caben tres negras. La negra con puntillo y su corchea llenan las dos primeras partes, y la tercera es una negra.',
    ),
  ];
}

/**
 * Dictado rítmico de lo que no cae en el pulso: síncopa, contratiempo, tresillo y
 * el seis por ocho.
 *
 * Es el oído de **Síncopa, contratiempo y anacrusa** y de **Tresillo, swing y
 * compás compuesto**, que se enseñan en 1.º y en 2.º (adr/0176) y aquí se oyen, con
 * el compás simple ya en el oído: lo que se pregunta es justo **lo que se sale de
 * él**. Las malas son el mismo compás con las corcheas de siempre, que es con lo
 * que se confunde.
 */
function syncopation(): EarExercise[] {
  const CUATRO_NEGRAS: readonly Celda[] = ['negra', 'negra', 'negra', 'negra'];
  return [
    dictadoRitmico(
      ['negra', 'sincopa', 'negra'],
      [
        ['negra', 'dosCorcheas', 'dosCorcheas', 'negra'],
        ['negra', 'puntillo', 'negra'],
        CUATRO_NEGRAS,
      ],
      'Cuatro golpes de pulso y un compás de cuatro por cuatro. ¿Qué ritmo ha sonado?',
      'La negra de en medio entra a mitad de la segunda parte y se sostiene por encima de la tercera, que no tiene golpe: es la síncopa, la nota larga donde no cae el pulso.',
    ),
    dictadoRitmico(
      ['contratiempo', 'contratiempo', 'contratiempo', 'contratiempo'],
      [
        ['dosCorcheas', 'dosCorcheas', 'dosCorcheas', 'dosCorcheas'],
        CUATRO_NEGRAS,
        ['contratiempo', 'negra', 'contratiempo', 'negra'],
      ],
      '¿Y este?',
      'Cada parte empieza callada y la nota cae en su segunda mitad, entre golpe y golpe del pulso: es el contratiempo.',
    ),
    dictadoRitmico(
      ['tresillo', 'tresillo', 'negra', 'negra'],
      [
        ['dosCorcheas', 'dosCorcheas', 'negra', 'negra'],
        ['negra', 'negra', 'tresillo', 'tresillo'],
        ['tresillo', 'negra', 'tresillo', 'negra'],
      ],
      '¿Y este otro?',
      'Tres corcheas en el tiempo de dos en cada una de las dos primeras partes: el tresillo parte el pulso en tres en vez de en dos.',
    ),
    dictadoRitmico(
      ['negra', 'tresillo', 'dosCorcheas', 'negra'],
      [
        ['negra', 'dosCorcheas', 'tresillo', 'negra'],
        ['tresillo', 'negra', 'dosCorcheas', 'negra'],
        ['negra', 'dosCorcheas', 'dosCorcheas', 'negra'],
      ],
      'Otro. ¿Cuál es?',
      'En la segunda parte caben tres y en la tercera dos: el tresillo y las corcheas de siempre, una al lado de la otra.',
    ),
    dictadoRitmico(
      ['negraYCorchea', 'negraYCorchea'],
      [
        ['tresCorcheas', 'tresCorcheas'],
        ['negraConPuntillo', 'negraConPuntillo'],
        ['tresCorcheas', 'negraYCorchea'],
      ],
      'Ahora en seis por ocho: dos golpes de pulso, cada uno de tres corcheas. ¿Qué ritmo ha sonado?',
      'Cada pulso se parte en tres y la negra se come las dos primeras: largo y corto, el balanceo del seis por ocho.',
      true,
    ),
    dictadoRitmico(
      ['tresCorcheas', 'negraConPuntillo'],
      [
        ['negraConPuntillo', 'tresCorcheas'],
        ['negraYCorchea', 'negraConPuntillo'],
        ['tresCorcheas', 'negraYCorchea'],
      ],
      'Otra vez en seis por ocho. ¿Cuál es?',
      'El primer pulso, partido en sus tres corcheas; el segundo, una sola nota que dura el pulso entero.',
      true,
    ),
  ];
}

/**
 * Cómo se llama una escala en una opción. En la unidad de modos, el mayor y el
 * menor natural se llaman por su modo, que es la familia por la que se pregunta.
 */
function nombreDeLaEscala(escala: ScaleId, modal: boolean): string {
  if (modal && escala === 'major') return 'Jónico, el mayor';
  if (modal && escala === 'naturalMinor') return 'Eólico, el menor natural';
  return SCALES[escala].name;
}

/** Una pregunta de qué escala ha sonado, con el porqué escrito con sus notas. */
function preguntaDeEscala(
  tonic: PitchClass,
  mode: KeyMode,
  modal: boolean,
  paso: EarEscala,
  malas: readonly ScaleId[],
  prompt: string,
  pista: (notas: readonly string[]) => string,
): EarExercise {
  const notas = escalaEscrita(paso.escala, tonic, mode).map(spelledName);
  return {
    degrees: [paso],
    // Una nota por pulso, como el dictado melódico: es una frase y se oye como una.
    beats: 1,
    reference: 0,
    prompt,
    choices: opciones(
      nombreDeLaEscala(paso.escala, modal),
      malas.map((escala) => nombreDeLaEscala(escala, modal)),
    ),
    why: `Sonó ${sonidoDe(paso, tonic, mode).symbol}: ${pista(notas)}`,
  };
}

/**
 * Qué escala ha sonado, entera y desde tu tónica.
 *
 * Es el oído de **El modo menor y otras escalas**: las tres menores, las dos
 * pentatónicas y la de blues, que el curso explica y toca pero no hacía oír. Todas
 * sobre la misma tónica, la de quien estudia, para que lo que cambie sea la escala
 * y no el sitio: así se oye que la armónica es la natural con una nota subida.
 *
 * Las malas son las que se confunden con la buena: las menores entre ellas, y las
 * pentatónicas con la de blues. Suben todas, menos la última, que baja: **la
 * melódica no baja nunca**, porque la del catálogo es la de subir y bajando el
 * conservatorio la toca natural, así que preguntarla bajando sería ambiguo.
 */
function scales(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const pregunta = (
    paso: EarEscala,
    malas: readonly ScaleId[],
    prompt: string,
    pista: (notas: readonly string[]) => string,
  ) => preguntaDeEscala(tonic, mode, false, paso, malas, prompt, pista);
  return [
    pregunta(
      { escala: 'major' },
      ['naturalMinor', 'harmonicMinor', 'melodicMinor'],
      'Suena una escala entera, subiendo desde la tónica. ¿Cuál es?',
      (n) =>
        `tono, tono, semitono, tono, tono, tono, semitono. La tercera, ${n[2]}, está a dos tonos de la tónica, y la séptima, ${n[6]}, a medio tono de la de arriba: es la mayor.`,
    ),
    pregunta(
      { escala: 'naturalMinor' },
      ['major', 'harmonicMinor', 'melodicMinor'],
      '¿Y esta?',
      (n) =>
        `la tercera, ${n[2]}, a tono y medio de la tónica, y la séptima, ${n[6]}, a un tono de la de arriba: sin sensible, el final llega sin empujar. Es la menor natural${mode === 'minor' ? ', la de la armadura' : ''}.`,
    ),
    pregunta(
      { escala: 'harmonicMinor' },
      ['naturalMinor', 'melodicMinor', 'major'],
      '¿Y esta otra?',
      (n) =>
        `es la menor natural con la séptima subida, ${n[6]}. Entre ${n[5]} y ${n[6]} queda tono y medio, la segunda aumentada, y ese salto es lo que se oye: la menor armónica.`,
    ),
    pregunta(
      { escala: 'melodicMinor' },
      ['harmonicMinor', 'naturalMinor', 'major'],
      'Otra. ¿Cuál es?',
      (n) =>
        `empieza como una menor —la tercera, ${n[2]}, a tono y medio— y acaba como la mayor: la sexta, ${n[5]}, y la séptima, ${n[6]}, suben. Es la menor melódica, la que se canta sin el salto de la armónica.`,
    ),
    pregunta(
      { escala: 'majorPentatonic' },
      ['minorPentatonic', 'major', 'blues'],
      'Esta tiene menos notas. ¿Cuál es?',
      () =>
        'cinco notas sin un solo semitono, con la tercera mayor: la mayor sin su cuarto ni su séptimo grado. Es la pentatónica mayor.',
    ),
    pregunta(
      { escala: 'minorPentatonic' },
      ['majorPentatonic', 'blues', 'naturalMinor'],
      '¿Y esta?',
      () =>
        'cinco notas, con la tercera menor y la séptima menor: la menor natural sin su segundo ni su sexto grado. Es la pentatónica menor.',
    ),
    pregunta(
      { escala: 'blues' },
      ['minorPentatonic', 'majorPentatonic', 'naturalMinor'],
      'Una más. ¿Cuál es?',
      (n) =>
        `la pentatónica menor con una nota de paso, ${n[3]}, entre la cuarta y la quinta: tres semitonos seguidos en medio de la escala. Es la de blues.`,
    ),
    pregunta(
      { escala: 'harmonicMinor', bajando: true },
      ['naturalMinor', 'major'],
      'Y ahora bajando, de la octava a la tónica. ¿Cuál es?',
      (n) =>
        `bajando se oye primero la sensible, ${n[6]}, pegada a la tónica, y luego el salto de tono y medio hasta ${n[5]}. Es la menor armónica, y suena igual de suya en las dos direcciones.`,
    ),
  ];
}

/**
 * Qué modo ha sonado, entero y desde tu tónica.
 *
 * La unidad de modos de 6.º de Profesional los hace oír **por un acorde**: el que
 * lleva la nota característica, entre dos tónicas. Esta hace sonar la escala
 * entera, que es como se tocan en las cinco unidades de tocar de ese mismo curso,
 * y se reconoce cada uno **por la nota que lo separa** del mayor o del menor: la
 * sexta del dórico, la segunda del frigio, la cuarta del lidio, la séptima del
 * mixolidio y la segunda y la quinta del locrio.
 *
 * Las malas son los modos de su misma familia, **los que tienen la misma tercera**
 * que la buena —menores con menores, mayores con mayores—: con la tercera igual,
 * lo único que los separa es la nota característica, que es lo que se pregunta. Un
 * dórico y un lidio se distinguen por la tercera antes de llegar a ella. Los de
 * tercera mayor son tres —jónico, lidio y mixolidio—, así que sus preguntas llevan
 * tres opciones y no cuatro: una cuarta sería menor y se descartaría de oído en la
 * tercera nota.
 */
function modeScales(tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const pregunta = (
    paso: EarEscala,
    malas: readonly ScaleId[],
    prompt: string,
    pista: (notas: readonly string[]) => string,
  ) => preguntaDeEscala(tonic, mode, true, paso, malas, prompt, pista);
  return [
    pregunta(
      { escala: 'dorian' },
      ['naturalMinor', 'phrygian', 'locrian'],
      'Suena un modo entero, subiendo desde la tónica. ¿Cuál es?',
      (n) =>
        `un menor con la sexta mayor, ${n[5]}: es la nota que lo separa del eólico, y la que lo hace el menor menos triste. Es el dórico.`,
    ),
    pregunta(
      { escala: 'phrygian' },
      ['naturalMinor', 'dorian', 'locrian'],
      '¿Y este?',
      (n) =>
        `un menor con la segunda menor, ${n[1]}, a medio tono de la tónica. Ese primer paso tan corto es el frigio, el color del flamenco.`,
    ),
    pregunta(
      { escala: 'lydian' },
      ['major', 'mixolydian'],
      '¿Y este otro?',
      (n) =>
        `un mayor con la cuarta aumentada, ${n[3]}, a tres tonos de la tónica: es el lidio, el más luminoso de los modos.`,
    ),
    pregunta(
      { escala: 'mixolydian' },
      ['major', 'lydian'],
      'Otro. ¿Cuál es?',
      (n) =>
        `un mayor con la séptima menor, ${n[6]}, a un tono de la tónica de arriba: sin sensible, el final no empuja. Es el mixolidio.`,
    ),
    pregunta(
      { escala: 'locrian' },
      ['phrygian', 'naturalMinor', 'dorian'],
      'Uno más. ¿Cuál es?',
      (n) =>
        `como el frigio, con la segunda menor, ${n[1]}, pero además con la quinta disminuida, ${n[4]}: es el locrio, el único de los siete sin quinta justa.`,
    ),
    pregunta(
      { escala: 'naturalMinor', bajando: true },
      ['dorian', 'phrygian', 'locrian'],
      'Y ahora bajando, de la octava a la tónica. ¿Cuál es?',
      (n) =>
        `la sexta, ${n[5]}, y la séptima, ${n[6]}, menores, y la segunda, ${n[1]}, mayor, y la quinta, ${n[4]}, justa, como en el mayor: es el eólico, el menor natural, sin ninguna nota que lo aparte.`,
    ),
  ];
}

/**
 * Los ejercicios de oído de esa clase, en esa tonalidad, con las opciones ya
 * repartidas.
 *
 * Aquí y no en cada clase por lo mismo que `lessonNotes`: es la única puerta por la
 * que salen, la usan la unidad y el repaso, y quien escriba mañana otra clase no
 * tiene que acordarse de barajar. La tonalidad entra en la semilla porque aquí los
 * textos no cambian con ella —«Sí» y «No» son los mismos en Do que en Mi bemol—, y
 * sin ella cada pregunta caería en el mismo sitio en las veinticuatro.
 */
export function earExercises(kind: EarKind, tonic: PitchClass, mode: KeyMode): EarExercise[] {
  const catalogo: Readonly<Record<EarKind, (t: PitchClass, m: KeyMode) => EarExercise[]>> = {
    interval,
    quality,
    degree,
    circle,
    functions,
    cadence,
    substitutions,
    sevenths,
    borrowed,
    modes,
    inversions,
    seventhKinds,
    secondary,
    progressions,
    melody,
    rhythm,
    syncopation,
    scales,
    modeScales,
  };
  return repartidasEnLaUnidad(catalogo[kind](tonic, mode), `${kind}|${tonic}|${mode}`);
}

/**
 * El nombre de cada clase.
 *
 * Llevaba también una frase de qué suena y qué se pregunta, que la unidad ponía
 * debajo de su presentación. **La presentación ya lo dice**, con las palabras de
 * esa unidad y no las de su clase: en el dictado rítmico eran dos párrafos
 * seguidos contando el pulso y el compás de ritmo (adr/0146).
 */
export const EAR_KINDS: Readonly<Record<EarKind, { name: string }>> = {
  interval: {
    name: 'Reconocer intervalos',
  },
  quality: {
    name: 'Mayor, menor o disminuido',
  },
  degree: {
    name: 'Qué grado ha sonado',
  },
  circle: {
    name: 'La relativa y la vecina',
  },
  functions: {
    name: 'Reposo, salida o tensión',
  },
  cadence: {
    name: 'Cadencias: si cierra o se queda colgada',
  },
  sevenths: {
    name: 'Qué añade la séptima',
  },
  substitutions: {
    name: 'Si es el acorde o el que hace su papel',
  },
  borrowed: {
    name: 'Si el acorde es de casa o viene de fuera',
  },
  modes: {
    name: 'Con sensible y sin ella',
  },
  inversions: {
    name: 'Qué nota va en el bajo',
  },
  seventhKinds: {
    name: 'Las cuatro especies de séptima',
  },
  secondary: {
    name: 'Si llega con su propia dominante',
  },
  progressions: {
    name: 'Los esquemas de siempre',
  },
  melody: {
    name: 'Dictado melódico',
  },
  rhythm: {
    name: 'Dictado rítmico',
  },
  syncopation: {
    name: 'Síncopa, tresillo y seis por ocho',
  },
  scales: {
    name: 'Qué escala ha sonado',
  },
  modeScales: {
    name: 'Los modos enteros',
  },
};
