/**
 * Una unidad partida en sus tres lecciones: **Aprende**, **Practica** y **Úsalo**.
 *
 * - **Aprende** intercala idea y pregunta: una tarjeta, dos preguntas sobre ella,
 *   otra tarjeta… Nunca un muro de teoría antes de preguntar.
 * - **Practica** son solo pasos, en formatos mezclados: lo que quedaba por
 *   preguntar, y lo de Aprende con otra cara (verdadero o falso, emparejar).
 * - **Úsalo** lleva el mismo concepto al oído o a la guitarra: tras la teoría de
 *   los intervalos, oírlos; tras la escala, tocarla entera.
 *
 * Todo sale de lo que ya existe —los `points` y las preguntas de cada lección, los
 * ejercicios de oído, el ejercicio de tocar, la presentación de cada unidad—, en
 * la tonalidad de quien estudia. **Ninguna pregunta cambia de posición**: un paso
 * que sale de la pregunta `i` de su unidad lleva `{ unitId, index: i }`, y es la
 * misma llave que la cola de repaso ya tenía guardada (adr/0161).
 */

import type { Unit, UnitKind } from '../curriculum';
import { UNIT_ORDER, findUnit } from '../curriculum';
import { earExercises } from '../ear';
import type { KeyMode } from '../keys';
import type { LessonId, LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { presentacionDe } from '../presentaciones';

import {
  cantarElIntervalo,
  deLaPregunta,
  dictadoConstruido,
  emparejarDeLaLeccion,
  escuchar,
  marcarEnElMastil,
  NOTAS_POR_TRAMO,
  notasDelEjercicio,
  ordenarLaEscala,
  queDeLaUnidad,
  tocarUnTramo,
  verdaderoOFalso,
} from './derivar';
import { NIVELES_PRACTICOS, pasosDeLaPractica } from './practica-del-curso';
import { practicosDeLaUnidad } from './practicos';
import { MOMENTOS, type Leccion, type Paso, type PasoDeEjercicio, type Tarjeta } from './tipos';

/** Lo que se oye o se toca en Úsalo como mucho: tres pasos, que es un minuto. */
const PASOS_DE_USALO = 3;

/** Las tarjetas de una lista de ideas, con su id en la lección. */
function tarjetas(ideas: readonly string[], momento: string): Tarjeta[] {
  return ideas.map((texto, indice) => ({
    clase: 'tarjeta',
    id: `${momento}-idea-${indice}`,
    texto,
  }));
}

/**
 * Intercala tarjetas y pasos: cada tarjeta, seguida de su parte de los pasos.
 *
 * Los pasos se reparten a partes iguales entre las tarjetas, los que sobran
 * primero; así, con más tarjetas que pasos, las últimas ideas van juntas al final
 * en vez de dejar preguntas sin idea delante.
 */
export function intercalar(ideas: readonly Tarjeta[], pasos: readonly Paso[]): Paso[] {
  if (ideas.length === 0) {
    return [...pasos];
  }
  const out: Paso[] = [];
  const porIdea = Math.ceil(pasos.length / ideas.length);
  ideas.forEach((idea, indice) => {
    out.push(idea, ...pasos.slice(indice * porIdea, (indice + 1) * porIdea));
  });
  return out;
}

/**
 * Las unidades que practican lo que explica una: las de oído y de tocar que van
 * justo detrás en el camino, hasta la siguiente de teoría. Es como está escrito
 * el temario: cada oído y cada escala van detrás de la teoría que los explica
 * (adr/0128).
 */
export function companeras(unit: Unit): readonly Unit[] {
  const out: Unit[] = [];
  for (const id of UNIT_ORDER.slice(UNIT_ORDER.indexOf(unit.id) + 1)) {
    const siguiente = findUnit(id)!.unit;
    if (siguiente.kind === 'theory') {
      break;
    }
    out.push(siguiente);
  }
  return out;
}

/** La primera compañera de un tipo, si la hay. */
function laDe(unit: Unit, kind: UnitKind): Unit | undefined {
  return companeras(unit).find((otra) => otra.kind === kind);
}

/** Pasos de oído de una unidad de oído: escuchar, o el dictado construido. */
function deOido(
  unit: Unit & { readonly kind: 'ear' },
  tonic: PitchClass,
  mode: KeyMode,
  producir: boolean,
): PasoDeEjercicio[] {
  return earExercises(unit.ear, tonic, mode).map((oido, index) => {
    const origen = { unitId: unit.id, index };
    return (producir ? dictadoConstruido(origen, oido) : null) ?? escuchar(origen, oido);
  });
}

/**
 * Lo que se hace en Úsalo con la unidad de oído o de tocar que practica la de
 * teoría: oírla —con el dictado ya construido— o tocar sus primeros tramos.
 */
function usarCon(otra: Unit, tonic: PitchClass, mode: KeyMode): PasoDeEjercicio[] {
  if (otra.kind === 'ear') {
    return deOido(otra, tonic, mode, true).slice(0, PASOS_DE_USALO);
  }
  /* v8 ignore next 3 -- `laDe` solo devuelve oído o tocar, y quien llama ya lo ha pedido así */
  if (otra.kind !== 'play') {
    return [];
  }
  return tramos(otra, tonic, mode).slice(0, 2);
}

/** Lo que se toca en una unidad de tocar, partido en tramos de `NOTAS_POR_TRAMO`. */
function tramos(unit: Unit & { readonly kind: 'play' }, tonic: PitchClass, mode: KeyMode) {
  const que = queDeLaUnidad(unit);
  const total = notasDelEjercicio(que, tonic, mode);
  const out: PasoDeEjercicio[] = [];
  for (let desde = 0; desde < total; desde += NOTAS_POR_TRAMO) {
    out.push(tocarUnTramo(unit.id, que, desde, Math.min(total, desde + NOTAS_POR_TRAMO), false));
  }
  return out;
}

/**
 * Quien escribe la lección de teoría de una unidad en una tonalidad.
 *
 * Llega de fuera y no se importa aquí: el repaso y los tests pasan `lessonNotes`,
 * que tiene todo el temario a mano, y la pantalla de la unidad pasa solo la suya,
 * que ha pedido aparte (`lecciones/a-pedir.ts`, adr/0199). Importarla aquí era
 * llevarse el temario entero a la unidad.
 */
export type EscribirLeccion = (id: LessonId, tonic: PitchClass, mode: KeyMode) => LessonNotes;

/** Una unidad de teoría: la lección escrita, partida en dos, y su práctica. */
function deTeoria(
  unit: Unit & { readonly kind: 'theory' },
  tonic: PitchClass,
  mode: KeyMode,
  escribir: EscribirLeccion | null,
): readonly Paso[][] {
  if (escribir === null) {
    throw new Error(`La unidad «${unit.id}» es de teoría y su lección no ha llegado`);
  }
  const { points, exercises } = escribir(unit.lesson, tonic, mode);
  const preguntas = exercises.map((pregunta, index) =>
    deLaPregunta({ unitId: unit.id, index }, pregunta),
  );
  const mitad = Math.ceil(preguntas.length / 2);

  const aprende = intercalar(tarjetas(points, 'aprende'), preguntas.slice(0, mitad));

  // Lo que quedaba por preguntar, y lo de Aprende con la otra cara.
  const otraCara = exercises
    .slice(0, mitad)
    .map((pregunta, index) => verdaderoOFalso({ unitId: unit.id, index }, pregunta));
  const parejas = emparejarDeLaLeccion(unit.lesson, tonic, mode);
  const practica: Paso[] = [
    ...(parejas === null ? [] : [parejas]),
    ...mezclar(preguntas.slice(mitad), otraCara),
  ];

  // Con su oído o con la guitarra; si la unidad no tiene ninguno detrás, lo de
  // Practica con la otra cara, que también es usarlo.
  const conOido = laDe(unit, 'ear');
  const conGuitarra = laDe(unit, 'play');
  const usalo = [
    ...(conOido === undefined ? [] : usarCon(conOido, tonic, mode)),
    ...(conGuitarra === undefined ? [] : usarCon(conGuitarra, tonic, mode)),
  ];
  const sinCompaneras = exercises
    .slice(mitad)
    .map((pregunta, index) => verdaderoOFalso({ unitId: unit.id, index: mitad + index }, pregunta));

  return [aprende, practica, usalo.length > 0 ? usalo : sinCompaneras];
}

/** Dos listas, una de cada a la vez, para que los formatos no vayan en bloque. */
function mezclar<T>(una: readonly T[], otra: readonly T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(una.length, otra.length); i += 1) {
    out.push(...una.slice(i, i + 1), ...otra.slice(i, i + 1));
  }
  return out;
}

/** Una unidad de oído: la presentación en tarjetas, y oír, y luego producir. */
function deOidoEntera(
  unit: Unit & { readonly kind: 'ear' },
  tonic: PitchClass,
  mode: KeyMode,
): readonly Paso[][] {
  const oir = deOido(unit, tonic, mode, false);
  const mitad = Math.ceil(oir.length / 2);
  const { resumen, contenidos } = presentacionDe(unit.id);
  const aprende = intercalar(tarjetas([resumen, ...contenidos], 'aprende'), oir.slice(0, mitad));
  const practica = oir.slice(mitad);

  // Úsalo: producir lo que se reconocía —escribir el dictado, cantar el
  // intervalo— o, si no se puede, tocarlo con su unidad de tocar.
  const ejercicios = earExercises(unit.ear, tonic, mode);
  const producido = ejercicios.flatMap((oido, index) => {
    const dictado = dictadoConstruido({ unitId: unit.id, index }, oido);
    const cantado = cantarElIntervalo(oido, tonic, mode, `${unit.id}-${index}`);
    return [dictado ?? cantado].filter((paso): paso is PasoDeEjercicio => paso !== null);
  });
  const conGuitarra = laDe(unit, 'play');
  const usalo =
    producido.length > 0
      ? producido.slice(0, PASOS_DE_USALO + 1)
      : conGuitarra !== undefined
        ? usarCon(conGuitarra, tonic, mode)
        : ejercicios
            .slice(0, PASOS_DE_USALO)
            .map((oido, index) => verdaderoOFalso({ unitId: unit.id, index }, oido, oido));
  return [aprende, practica, usalo];
}

/**
 * Una unidad de tocar: saber qué notas son, encontrarlas, tocarlas a tramos y,
 * en Úsalo, la escala o el arpegio enteros, como siempre.
 */
function deTocar(
  unit: Unit & { readonly kind: 'play' },
  tonic: PitchClass,
  mode: KeyMode,
): readonly Paso[][] {
  const que = queDeLaUnidad(unit);
  const { resumen, contenidos } = presentacionDe(unit.id);
  const aTramos = tramos(unit, tonic, mode);
  const reconocer: Paso[] = [
    ...(que.escala === undefined ? [] : [ordenarLaEscala(que.escala, tonic, mode)]),
    marcarEnElMastil(que, tonic, mode),
    aTramos[0]!,
  ];
  const aprende = intercalar(tarjetas([resumen, ...contenidos], 'aprende'), reconocer);
  const practica = aTramos.slice(1);
  const entera = tocarUnTramo(unit.id, que, 0, notasDelEjercicio(que, tonic, mode), true);
  return [aprende, practica, [entera]];
}

/**
 * Una unidad práctica: la presentación en tarjetas con lo más corto, y después
 * lo del curso y lo más largo (adr/0169). La dificultad la pone su curso
 * (`NIVELES_PRACTICOS`), y la tonalidad también: no se lee la de quien estudia.
 */
function dePractica(unit: Unit & { readonly kind: 'practica' }): readonly Paso[][] {
  const nivel = NIVELES_PRACTICOS[findUnit(unit.id)!.course.id];
  if (nivel === undefined) {
    throw new Error(`La unidad práctica «${unit.id}» está en un curso sin nivel práctico`);
  }
  const { resumen, contenidos } = presentacionDe(unit.id);
  return MOMENTOS.map((momento) => {
    const pasos = pasosDeLaPractica(unit, nivel, momento);
    return momento === 'aprende'
      ? intercalar(tarjetas([resumen, ...contenidos], 'aprende'), pasos)
      : [...pasos];
  });
}

/**
 * Las tres lecciones de una unidad, en la tonalidad de quien estudia.
 *
 * Ninguna sale vacía con el temario de hoy, y lo vigila su prueba: una unidad
 * nueva que no diera para tres lecciones se ve allí, no en la pantalla.
 *
 * `escribir` solo se llama con una unidad de teoría, y solo con su lección: las
 * demás pueden recibir `null`, y una de teoría sin ella es un error.
 */
export function leccionesDeLaUnidad(
  unit: Unit,
  tonic: PitchClass,
  mode: KeyMode,
  escribir: EscribirLeccion | null,
): readonly [Leccion, Leccion, Leccion] {
  const partes =
    unit.kind === 'theory'
      ? deTeoria(unit, tonic, mode, escribir)
      : unit.kind === 'ear'
        ? deOidoEntera(unit, tonic, mode)
        : unit.kind === 'practica'
          ? dePractica(unit)
          : deTocar(unit, tonic, mode);
  // Lo práctico de ejemplo va al final de Úsalo: así no mueve ninguna posición.
  const practicos = practicosDeLaUnidad(unit.id, tonic, mode);
  const [aprende, practica, usalo] = MOMENTOS.map((momento, numero) => ({
    unitId: unit.id,
    momento,
    numero,
    pasos: numero === 2 ? [...partes[numero]!, ...practicos] : partes[numero]!,
  }));
  return [aprende!, practica!, usalo!];
}

/**
 * El reto de una unidad: **los ejercicios de sus tres lecciones, seguidos y sin
 * las tarjetas** ([adr/0258](../../../../docs/adr/0258-el-reto-de-la-unidad-es-del-tiron.md)).
 *
 * Son los mismos pasos, en su orden y con su origen. Cambia el id, que lleva
 * delante su sitio en el reto: Practica repite preguntas de Aprende con el mismo
 * id, y dos seguidas iguales no se distinguirían al pintarlas.
 */
export function retoDeLaUnidad(lecciones: readonly Leccion[]): readonly PasoDeEjercicio[] {
  return lecciones
    .flatMap((leccion) => leccion.pasos)
    .filter((paso): paso is PasoDeEjercicio => paso.clase === 'ejercicio')
    .map((paso, sitio) => ({ ...paso, id: `reto-${sitio}|${paso.id}` }));
}
