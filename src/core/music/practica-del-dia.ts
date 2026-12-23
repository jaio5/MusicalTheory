/**
 * La práctica del día y el repaso del curso: cinco minutos que se construyen
 * solos con lo que ya has hecho, para el día que no toca avanzar.
 *
 * **Gratis, con lo hecho** (adr/0162): sale de las unidades terminadas y no de la
 * cola guardada, que es de pago. Con plan, quien llama pasa además lo que toca de
 * la cola (`repasoDeHoy`) y va delante; sin plan pasa una lista vacía. Este
 * fichero no sabe de planes —`core/music` no sabe que el dinero existe—: solo
 * construye con lo que le dan.
 *
 * Dominio puro, con el día por parámetro y una semilla de ese día: hoy y mañana
 * no salen iguales, y hoy sale igual cada vez que se abre.
 */

import { barajada, semillaDe } from './baraja';
import { COURSES, findUnit, type PracticaUnit, type Unit } from './curriculum';
import { earExercises, type EarExercise, type EarKind } from './ear';
import {
  deLaPregunta,
  dictadoConstruido,
  escuchar,
  NOTAS_POR_TRAMO,
  queDeLaUnidad,
  tocarUnTramo,
} from './ejercicios/derivar';
import {
  NIVELES_PRACTICOS,
  POSICION_DE_LA_PRACTICA,
  pasosDeLaPractica,
} from './ejercicios/practica-del-curso';
import { dictadoEscrito } from './ejercicios/practicos';
import { MOMENTOS, type PasoDeEjercicio } from './ejercicios/tipos';
import type { KeyMode } from './keys';
import { lessonNotes } from './lessons';
import type { PitchClass } from './notes';
import { posicionesDeLaUnidad } from './posiciones';
import type { Progress } from './progress';
import type { ReviewItem } from './review';

/** Una práctica hecha de pasos sueltos de varias unidades, con su día. */
export interface Practica {
  readonly dia: string;
  readonly pasos: readonly PasoDeEjercicio[];
}

/** Cuánto de cada cosa lleva una práctica: unos ocho pasos, cinco minutos. */
const DE_LA_COLA = 3;
const DE_OIDO = 3;
/** De lo práctico —leer un ritmo, cantar, un dictado, leer notas—, uno, en el sitio de uno de oído. */
const DE_PRACTICA = 1;
const DE_TOCAR = 1;
const DE_LEER = 2;
const COMO_MUCHO = 8;

/**
 * Un ejercicio de una unidad práctica, en el nivel de su curso: el que toca al
 * número que se le da, que elige la lección y el ejercicio dentro de ella.
 */
function unoDeLaPractica(unit: PracticaUnit, numero: number): PasoDeEjercicio {
  const nivel = NIVELES_PRACTICOS[findUnit(unit.id)!.course.id]!;
  const pasos = pasosDeLaPractica(unit, nivel, MOMENTOS[numero % MOMENTOS.length]!);
  return pasos[numero % pasos.length]!;
}

/** Una pregunta guardada, vuelta a generar en la tonalidad de hoy, o nula. */
function pasoDe(
  unit: Unit,
  item: ReviewItem,
  tonic: PitchClass,
  mode: KeyMode,
): PasoDeEjercicio | null {
  const { index } = item;
  const origen = { unitId: unit.id, index };
  if (unit.kind === 'theory') {
    const pregunta = lessonNotes(unit.lesson, tonic, mode).exercises[index];
    return pregunta === undefined ? null : deLaPregunta(origen, pregunta);
  }
  if (unit.kind === 'ear') {
    const oido = earExercises(unit.ear, tonic, mode)[index];
    return oido === undefined ? null : escuchar(origen, oido);
  }
  // De lo práctico vuelve la destreza, con otro ejercicio de la unidad cada vez
  // que se ve (adr/0282): el día en que se vio y los aciertos que lleva lo
  // eligen, así que no es el que se falló ni el mismo dos veces seguidas.
  if (unit.kind === 'practica') {
    return index === POSICION_DE_LA_PRACTICA
      ? unoDeLaPractica(unit, semillaDe(`${unit.id}|${item.seenOn}|${item.hits}`))
      : null;
  }
  // De lo que se toca vuelve la nota que costó, sola: es lo que guarda la cola.
  return index < posicionesDeLaUnidad(unit)
    ? tocarUnTramo(unit.id, queDeLaUnidad(unit), index, index + 1, false)
    : null;
}

/**
 * Lo guardado en la cola, vuelto a generar en la tonalidad de hoy como pasos de
 * lección, en el mismo orden. Es lo que repasa `/aprender/repaso` y lo que va
 * delante en la práctica del día con plan.
 *
 * Lo que ya no se puede generar —la unidad se retiró o su lista tiene menos
 * preguntas— se salta: preguntar otra cosa no es repasar lo que se falló.
 */
export function pasosDeLaCola(
  cola: readonly ReviewItem[],
  tonic: PitchClass,
  mode: KeyMode,
): readonly PasoDeEjercicio[] {
  return cola
    .map((item) => {
      const unit = findUnit(item.unitId)?.unit;
      return unit === undefined ? null : pasoDe(unit, item, tonic, mode);
    })
    .filter((paso): paso is PasoDeEjercicio => paso !== null);
}

/**
 * Construye una práctica con las unidades dadas, ya hechas, y lo que toque de la
 * cola. Nula si no hay nada con qué construirla: sin nada hecho no se ofrece.
 */
export function practicaCon(
  hechas: readonly string[],
  dia: string,
  tonic: PitchClass,
  mode: KeyMode,
  cola: readonly ReviewItem[] = [],
  sal = '',
): Practica | null {
  const semilla = semillaDe(`practica|${sal}|${dia}|${hechas.join(',')}`);
  /** Un número del día para cada unidad: así dos unidades no eligen el mismo sitio. */
  const deLaUnidad = (unit: Unit) => semillaDe(`${dia}|${sal}|${unit.id}`);
  const unidades = barajada(
    hechas.map((id) => findUnit(id)?.unit).filter((unit): unit is Unit => unit !== undefined),
    semilla,
  );

  const deLaCola = pasosDeLaCola(cola.slice(0, DE_LA_COLA), tonic, mode);

  // **Lo práctico también vuelve**: un ejercicio de una unidad práctica hecha, en
  // el nivel de su curso. Otro cada día —la lección y el ejercicio salen del
  // día—. Fallarlo apunta su unidad en la cola del repaso (adr/0282).
  // Ocupa el sitio de uno de oído, para que la práctica siga en ocho pasos.
  const dePractica = unidades
    .filter((unit): unit is PracticaUnit => unit.kind === 'practica')
    .slice(0, DE_PRACTICA)
    .map((unit) => unoDeLaPractica(unit, deLaUnidad(unit)));

  const deOido = unidades
    .filter((unit) => unit.kind === 'ear')
    .slice(0, DE_OIDO - dePractica.length)
    .map((unit) => {
      const ejercicios = earExercises(unit.ear, tonic, mode);
      const index = deLaUnidad(unit) % ejercicios.length;
      return escuchar({ unitId: unit.id, index }, ejercicios[index]!);
    });

  const deTocar = unidades
    .filter((unit) => unit.kind === 'play')
    .slice(0, DE_TOCAR)
    .map((unit) => {
      const total = posicionesDeLaUnidad(unit);
      const desde = (deLaUnidad(unit) % Math.ceil(total / NOTAS_POR_TRAMO)) * NOTAS_POR_TRAMO;
      return tocarUnTramo(
        unit.id,
        queDeLaUnidad(unit),
        desde,
        Math.min(total, desde + NOTAS_POR_TRAMO),
        false,
      );
    });

  // Leer: las preguntas con pentagrama de la teoría hecha, y si no hay, otra
  // pregunta de teoría cualquiera, que también es recordar.
  const deTeoria = unidades
    .filter((unit) => unit.kind === 'theory')
    .map((unit) => {
      const preguntas = lessonNotes(unit.lesson, tonic, mode).exercises;
      const dibujada = preguntas.findIndex((pregunta) => pregunta.pentagrama !== undefined);
      const index = dibujada >= 0 ? dibujada : deLaUnidad(unit) % preguntas.length;
      return {
        dibujada: dibujada >= 0,
        paso: deLaPregunta({ unitId: unit.id, index }, preguntas[index]!),
      };
    });
  const deLeer = [
    ...deTeoria.filter((una) => una.dibujada),
    ...deTeoria.filter((una) => !una.dibujada),
  ]
    .slice(0, DE_LEER)
    .map((una) => una.paso);

  // Sin repetir un paso: lo que viene de la cola puede ser lo mismo que se eligió.
  const vistos = new Set<string>();
  const pasos = [...deLaCola, ...deOido, ...dePractica, ...deTocar, ...deLeer].filter((paso) => {
    const repetido = vistos.has(paso.id);
    vistos.add(paso.id);
    return !repetido;
  });
  return pasos.length === 0 ? null : { dia, pasos: pasos.slice(0, COMO_MUCHO) };
}

/** La práctica del día: con todo lo hecho, y con la cola si quien llama la pasa. */
export function practicaDelDia(
  progress: Progress,
  dia: string,
  tonic: PitchClass,
  mode: KeyMode,
  cola: readonly ReviewItem[] = [],
): Practica | null {
  return practicaCon(progress.done, dia, tonic, mode, cola);
}

/**
 * De qué va una unidad de oído, para poder practicar solo eso (adr/0223).
 *
 * Cuatro y no las diecinueve clases de ejercicio: quien elige piensa «hoy,
 * ritmo», no «hoy, dominantes secundarias». El orden es el de la lista que se ve.
 */
export type FamiliaDeOido = 'notas' | 'ritmo' | 'escalas' | 'acordes';

export const FAMILIAS_DE_OIDO: readonly { readonly id: FamiliaDeOido; readonly nombre: string }[] =
  [
    { id: 'notas', nombre: 'Intervalos y melodías' },
    { id: 'ritmo', nombre: 'Ritmo' },
    { id: 'escalas', nombre: 'Escalas' },
    { id: 'acordes', nombre: 'Acordes' },
  ];

/**
 * A qué familia va cada clase de ejercicio. Un `Record` entero a propósito: una
 * clase nueva no compila hasta que se dice dónde se practica.
 *
 * «Con sensible y sin ella» (`modes`) va con las escalas: lo que se compara son
 * dos menores, aunque suene con acordes.
 */
const FAMILIA_DE: Readonly<Record<EarKind, FamiliaDeOido>> = {
  interval: 'notas',
  melody: 'notas',
  rhythm: 'ritmo',
  syncopation: 'ritmo',
  scales: 'escalas',
  modeScales: 'escalas',
  modes: 'escalas',
  quality: 'acordes',
  degree: 'acordes',
  circle: 'acordes',
  functions: 'acordes',
  cadence: 'acordes',
  sevenths: 'acordes',
  substitutions: 'acordes',
  borrowed: 'acordes',
  inversions: 'acordes',
  seventhKinds: 'acordes',
  secondary: 'acordes',
  progressions: 'acordes',
};

/** Las unidades de oído terminadas, en el orden en que se hicieron. */
function oidoHecho(progress: Progress): Extract<Unit, { kind: 'ear' }>[] {
  return progress.done
    .map((id) => findUnit(id)?.unit)
    .filter((unit): unit is Extract<Unit, { kind: 'ear' }> => unit?.kind === 'ear');
}

/** Las familias de las que ya hay alguna unidad hecha, en el orden de la lista. */
export function familiasDeOidoHechas(progress: Progress): readonly FamiliaDeOido[] {
  const hechas = new Set(oidoHecho(progress).map((unit) => FAMILIA_DE[unit.ear]));
  return FAMILIAS_DE_OIDO.map((familia) => familia.id).filter((id) => hechas.has(id));
}

/**
 * Un dictado de oído, por escrito: el ritmo con fichas y la melodía en el
 * pentagrama. Suena lo mismo y guarda el mismo origen, así que acertarlo o
 * fallarlo se apunta en la misma pregunta. Nulo si el ejercicio no es un dictado.
 */
function dictadoPorEscrito(
  clase: EarKind,
  origen: { readonly unitId: string; readonly index: number },
  oido: EarExercise,
  tonic: PitchClass,
  mode: KeyMode,
): PasoDeEjercicio | null {
  if (clase !== 'melody') {
    return dictadoConstruido(origen, oido);
  }
  const ejercicio = dictadoEscrito(oido, tonic, mode);
  return {
    clase: 'ejercicio',
    id: `${ejercicio.tipo}:${origen.unitId}-${origen.index}`,
    origen,
    ejercicio,
  };
}

/**
 * La práctica de oído (adr/0217): lo mismo que la del día, pero **solo
 * escuchar**, con las unidades de oído hechas. Hasta ocho pasos; con pocas
 * unidades, cada una da más de un ejercicio, sin repetir ninguno.
 *
 * `ronda` saca otra distinta el mismo día: el oído se practica a demanda, y la
 * del día sale igual cada vez que se abre. Con `familia`, solo las unidades de
 * esa (adr/0223); sin ella, mezclado, que es lo que sale sin elegir.
 */
export function practicaDeOido(
  progress: Progress,
  dia: string,
  tonic: PitchClass,
  mode: KeyMode,
  ronda = 0,
  familia: FamiliaDeOido | null = null,
): Practica | null {
  const hechas = oidoHecho(progress).filter(
    (unit) => familia === null || FAMILIA_DE[unit.ear] === familia,
  );
  const unidades = barajada(
    hechas,
    semillaDe(`oido|${ronda}|${dia}|${hechas.map((unit) => unit.id).join(',')}`),
  );
  const pasos: PasoDeEjercicio[] = [];
  // Por vueltas: primero uno de cada unidad, luego otro de cada una, hasta ocho.
  for (let vuelta = 0; pasos.length < COMO_MUCHO; vuelta += 1) {
    const antes = pasos.length;
    for (const unit of unidades) {
      const ejercicios = earExercises(unit.ear, tonic, mode);
      if (vuelta < ejercicios.length && pasos.length < COMO_MUCHO) {
        const index = (semillaDe(`${dia}|oido|${ronda}|${unit.id}`) + vuelta) % ejercicios.length;
        // Uno de cada dos dictados se escribe (adr/0224): la vuelta alterna, y el
        // día decide por cuál se empieza.
        const escrito = (semillaDe(`${dia}|escrito|${ronda}|${unit.id}`) + vuelta) % 2 === 0;
        const origen = { unitId: unit.id, index };
        pasos.push(
          (escrito ? dictadoPorEscrito(unit.ear, origen, ejercicios[index]!, tonic, mode) : null) ??
            escuchar(origen, ejercicios[index]!),
        );
      }
    }
    if (pasos.length === antes) {
      break;
    }
  }
  return pasos.length === 0 ? null : { dia, pasos };
}

/**
 * El repaso de un curso, el hito que lo cierra: lo mismo, pero solo con lo hecho
 * de ese curso. No examina ni coloca: no suspende ni bloquea nada.
 */
export function repasoDelCurso(
  progress: Progress,
  courseId: string,
  dia: string,
  tonic: PitchClass,
  mode: KeyMode,
): Practica | null {
  const course = COURSES.find((candidate) => candidate.id === courseId);
  if (course === undefined) {
    return null;
  }
  const delCurso = course.units.map((unit) => unit.id).filter((id) => progress.done.includes(id));
  return practicaCon(delCurso, dia, tonic, mode, [], courseId);
}
