/**
 * El candado del repaso: lo que dice cada sitio de la cola, para que no se mueva.
 *
 * La cola guarda cada pregunta como su sitio —la unidad y su posición— y no como
 * su texto (`review.ts`), y el repaso la vuelve a generar en la tonalidad de hoy
 * (`practica-del-dia.ts`). Eso tiene un precio: **el sitio solo vale mientras la
 * lista no se mueva**. Si alguien reordena las preguntas de una lección, borra
 * una del medio o cambia lo que pregunta, la posición 3 de quien la falló ayer
 * pasa a ser otra pregunta, y el repaso pregunta otra cosa sin que falle nada.
 *
 * Aquí se saca, de cada unidad con preguntas guardables, una **huella** de cada
 * posición en orden: algo corto que diga qué pregunta hay en ese sitio. La
 * referencia de hoy está guardada al lado (`huellas-del-repaso.json`) y un test
 * exige que la lista guardada de cada unidad sea **el principio** de la de ahora:
 * añadir al final pasa, y mover, borrar o cambiar falla (adr/0173). Los
 * identificadores escritos a mano, que lo harían innecesario, van con el temario
 * como datos.
 *
 * **En Do mayor y nada más.** Las preguntas cambian de texto con la tonalidad,
 * pero no de sitio: el número de preguntas no depende de la tónica, que es lo que
 * deja repasar en Mi bemol lo fallado en Do (`posiciones.ts`), y hoy ninguna
 * lección tiene en menor una lista de otra longitud que en mayor. Y sin azar: las
 * opciones se reparten con la baraja con semilla (`baraja.ts`), que solo mueve
 * opciones —nunca preguntas— y sale igual cada vez.
 */

import { arpegioEnLaTonalidad } from './arpegios';
import { COURSES, type Unit } from './curriculum';
import { earExercises } from './ear';
import { lessonNotes, type Choice } from './lessons';
import { octavasEn } from './numeracion';
import { scaleTonic, spellScaleOf, spelledName } from './spelling';

/** La huella de cada posición, por unidad y en el orden del temario. */
export type HuellasDelRepaso = Readonly<Record<string, readonly string[]>>;

/** Do mayor: la tonalidad en la que se sacan las huellas. */
const DO = 0;
const MAYOR = 'major';

/**
 * Un texto de pregunta con sus octavas en la científica de siempre: `C₄` es
 * `C4`. El dominio marca las octavas en subíndice para que cada pantalla las
 * escriba en la numeración elegida (adr/0177), y eso cambia cómo se escribe la
 * pregunta, no lo que pregunta. La huella se saca sobre el texto ya convertido
 * para que pasar de `C4` a `C₄` no mueva nada; cambiar la octava, sí.
 */
function enCientifica(texto: string): string {
  return octavasEn(texto, 'cientifica');
}

/** La respuesta buena. Toda pregunta tiene una: lo exigen los tests de las lecciones y del oído. */
function laBuena(choices: readonly Choice[]): string {
  return choices.find((choice) => choice.correct)!.text;
}

/**
 * Un paso de oído en pocas letras: el grado a secas, y de lo demás sus campos en
 * orden alfabético —`degree=V,especie=dom7`, `notes=1.3`—. Ordenados para que
 * reescribir el objeto con los campos en otro orden no cambie la huella.
 */
function pasoCorto(valor: unknown): string {
  if (Array.isArray(valor)) {
    return valor.map(pasoCorto).join('.');
  }
  if (typeof valor === 'object' && valor !== null) {
    return Object.entries(valor)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([clave, dentro]) => `${clave}=${pasoCorto(dentro)}`)
      .join(',');
  }
  return String(valor);
}

/** Las notas de lo que se toca, en el orden en que las pide el ejercicio de tocar. */
function notasDeTocar(unit: Extract<Unit, { kind: 'play' }>): readonly string[] {
  if (unit.arpegio !== undefined) {
    // Cada acorde de abajo arriba, sin vuelta: `createArpeggioExercise`.
    return arpegioEnLaTonalidad(unit.arpegio, DO, MAYOR).flatMap(({ cifrado, notas }) =>
      notas.map(({ nota }) => `${cifrado}: ${spelledName(nota)}`),
    );
  }
  // Sube hasta la octava y baja sin repetir el pico: `createExercise`. No se
  // importa de allí porque el dominio no mira hacia arriba; su prueba compara.
  const nombres = spellScaleOf(scaleTonic(DO, unit.scaleId, MAYOR), unit.scaleId).map(spelledName);
  const subiendo = nombres.map((nombre) => `${nombre} subiendo`);
  const bajando = [...nombres].reverse().map((nombre) => `${nombre} bajando`);
  return [...subiendo, `${nombres[0]!} en la octava`, ...bajando];
}

/**
 * Las huellas de una unidad, una por posición guardable.
 *
 * - **Teoría**: el enunciado y la respuesta buena, con las octavas en la
 *   científica (`enCientifica`).
 * - **Oído**: su clase, los grados que suenan y la respuesta buena. La buena va
 *   porque los grados solos no bastan: en los modos suena dos veces I–bVII–I, y
 *   se pregunta una cosa distinta cada vez.
 * - **Tocar**: la nota de cada posición, con su acorde o su sentido.
 * - **Práctica**: una sola, lo que se practica: la cola guarda la destreza de la
 *   unidad y no un ejercicio (adr/0282).
 */
export function huellasDeLaUnidad(unit: Unit): readonly string[] {
  if (unit.kind === 'theory') {
    return lessonNotes(unit.lesson, DO, MAYOR).exercises.map((pregunta) =>
      enCientifica(`${pregunta.prompt} → ${laBuena(pregunta.choices)}`),
    );
  }
  if (unit.kind === 'ear') {
    return earExercises(unit.ear, DO, MAYOR).map((oido) =>
      enCientifica(
        `${unit.ear}: ${oido.degrees.map(pasoCorto).join(' ')} → ${laBuena(oido.choices)}`,
      ),
    );
  }
  if (unit.kind === 'practica') {
    return [`practica: ${unit.practica}`];
  }
  return notasDeTocar(unit);
}

/**
 * Las huellas de todo el temario. Todas las unidades tienen alguna: desde que lo
 * práctico guarda su posición (adr/0282) no queda ninguna fuera de la cola.
 */
export function huellasDelRepaso(): HuellasDelRepaso {
  const huellas: Record<string, readonly string[]> = {};
  for (const unit of COURSES.flatMap((course) => course.units)) {
    huellas[unit.id] = huellasDeLaUnidad(unit);
  }
  return huellas;
}

/** Algo que se ha movido desde la referencia y rompería la cola de alguien. */
export type Movida =
  | { readonly tipo: 'unidad'; readonly unitId: string }
  | {
      readonly tipo: 'pregunta';
      readonly unitId: string;
      readonly index: number;
      readonly habia: string;
      /** Lo que hay ahora en ese sitio, o nulo si la lista se ha acortado. */
      readonly hay: string | null;
    };

/**
 * Lo que ya no está donde estaba: por cada unidad de la referencia, la primera
 * posición que no coincide, o la unidad entera si ha desaparecido.
 *
 * Solo la primera de cada unidad: si se borra la segunda pregunta, todas las de
 * detrás se mueven, y decir veinte veces lo mismo esconde la causa.
 */
export function huellasMovidas(
  referencia: HuellasDelRepaso,
  actual: HuellasDelRepaso,
): readonly Movida[] {
  const movidas: Movida[] = [];
  for (const [unitId, guardadas] of Object.entries(referencia)) {
    const ahora = actual[unitId];
    if (ahora === undefined) {
      movidas.push({ tipo: 'unidad', unitId });
      continue;
    }
    const index = guardadas.findIndex((huella, i) => ahora[i] !== huella);
    if (index >= 0) {
      movidas.push({
        tipo: 'pregunta',
        unitId,
        index,
        habia: guardadas[index]!,
        hay: ahora[index] ?? null,
      });
    }
  }
  return movidas;
}

/** Qué hacer cuando algo se ha movido: lo que se dice una vez, al final del informe. */
export const QUE_HACER =
  'Las preguntas nuevas van al final de su lista. Si de verdad hay que corregir una ' +
  'pregunta sin cambiar lo que pregunta, actualiza la referencia a propósito con ' +
  '`pnpm repaso:huellas --rehacer` y dilo en el commit (adr/0173).';

/** Qué se ha movido, qué había y qué hay, en una frase para quien lo rompe. */
export function mensajeDeLaMovida(movida: Movida): string {
  if (movida.tipo === 'unidad') {
    return (
      `La unidad «${movida.unitId}» ya no tiene preguntas guardables y la cola de repaso ` +
      `puede tener alguna suya. Si se ha renombrado, recupera su id: el avance se guarda ` +
      `por él.`
    );
  }
  const hay = movida.hay === null ? 'nada: la lista se ha acortado' : `«${movida.hay}»`;
  return (
    `En la unidad «${movida.unitId}», la pregunta de la posición ${movida.index} ` +
    `(la ${movida.index + 1}.ª) ha cambiado. ` +
    `Había «${movida.habia}» y ahora hay ${hay}. Quien la falló repasaría otra cosa.`
  );
}

/** Todo lo movido, una frase por cosa, y qué hacer una sola vez al final. */
export function informeDeLasMovidas(movidas: readonly Movida[]): string {
  return [...movidas.map(mensajeDeLaMovida), QUE_HACER].join('\n\n');
}

/**
 * La referencia de antes con lo nuevo añadido al final: preguntas nuevas detrás
 * de las de cada unidad, y unidades nuevas, en el orden del temario.
 *
 * Si algo se ha movido no añade nada y lo dice, salvo con `rehacer`: entonces la
 * referencia pasa a ser lo que hay hoy, que es la decisión que se toma a
 * propósito y se cuenta en el commit.
 */
export function referenciaAmpliada(
  referencia: HuellasDelRepaso,
  actual: HuellasDelRepaso,
  rehacer = false,
): HuellasDelRepaso {
  if (rehacer) {
    return actual;
  }
  const movidas = huellasMovidas(referencia, actual);
  if (movidas.length > 0) {
    throw new Error(informeDeLasMovidas(movidas));
  }
  // Sin movidas, cada lista guardada es el principio de la de hoy, y lo de hoy
  // ya es la de antes con lo nuevo detrás.
  return actual;
}

/** El fichero de referencia tal como se guarda: su explicación y las huellas. */
export interface ReferenciaDelRepaso {
  readonly léeme: readonly string[];
  readonly unidades: HuellasDelRepaso;
}

/**
 * Lo que dice el fichero de sí mismo. JSON no admite comentarios, así que la
 * explicación va dentro, como un campo que nadie lee salvo quien lo abre.
 */
export const LEEME_DE_LA_REFERENCIA: readonly string[] = [
  'El candado del repaso (adr/0173). Cada unidad lista, en orden y en Do mayor, lo que pregunta cada posición que la cola de repaso puede guardar.',
  'No se edita a mano. `pnpm repaso:huellas` añade al final lo nuevo; `pnpm repaso:huellas --rehacer` la reescribe entera, y eso se cuenta en el commit.',
  'El test exige que cada lista de aquí sea el principio de la de hoy: añadir preguntas al final pasa; moverlas, borrarlas o cambiarlas falla.',
];

/** La referencia lista para escribir en el fichero. */
export function referenciaEscrita(unidades: HuellasDelRepaso): ReferenciaDelRepaso {
  return { léeme: LEEME_DE_LA_REFERENCIA, unidades };
}
