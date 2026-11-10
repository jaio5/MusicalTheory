import type { Unit } from './curriculum';
import type { EarKind } from './ear';
import type { LessonId } from './lessons';

/**
 * Las lecciones de teoría en las que la tonalidad no cambia lo que se pregunta.
 *
 * El ritmo, la síncopa, el compás compuesto, la expresión, la amalgama, los
 * grupos artificiales, las texturas y los estilos reciben la tonalidad
 * como todas —es la firma de `lessonNotes`— pero solo para variar las preguntas:
 * una negra dura lo mismo en Sol mayor. Ninguna nombra la tonalidad, ni una nota
 * ni un acorde de ella, y su test lo comprueba en las veinticuatro.
 */
const TEORIA_SIN_TONALIDAD: ReadonlySet<LessonId> = new Set<LessonId>([
  'ritmo',
  'sincopa',
  'compuesto',
  'expresion',
  'amalgama',
  'gruposArtificiales',
  'texturas',
  'estilos',
]);

/**
 * Las de oído en las que lo que se contesta nombra notas o acordes de la
 * tonalidad: el grado («G (V)»), la cadencia y la melodía («C – D – E»).
 *
 * En las demás la tonalidad solo transporta lo que suena, y lo que se contesta
 * —un intervalo, una especie, un ritmo, una función— es el mismo en todas. Que
 * sean estas tres y no otras lo comprueba su test contra los ejercicios.
 */
const OIDO_EN_TONALIDAD: ReadonlySet<EarKind> = new Set<EarKind>(['degree', 'cadence', 'melody']);

/**
 * Si lo que la unidad pregunta o pide tocar se escribe en una tonalidad.
 *
 * Es lo que decide si la unidad enseña la barra de la tonalidad: en el dictado
 * rítmico o en el de intervalos la barra decía «Tonalidad: C mayor» sobre algo
 * que no cambia con ella, y a quien todavía no sabe qué es una tonalidad le
 * hacía pensar que tenía que elegir una
 * ([adr/0109](../../../docs/adr/0109-lo-que-se-da-por-hecho-al-empezar.md),
 * [adr/0146](../../../docs/adr/0146-la-unidad-sin-chapa.md)).
 *
 * Las de tocar, siempre: la escala empieza en la tónica, y el arpegio toca los
 * acordes de la tonalidad. Las prácticas, nunca: la tonalidad en la que se canta
 * o se escribe la pone su curso (adr/0169), y la barra diría una que no es.
 */
export function escribeEnTonalidad(unit: Unit): boolean {
  if (unit.kind === 'theory') {
    return !TEORIA_SIN_TONALIDAD.has(unit.lesson);
  }
  if (unit.kind === 'ear') {
    return OIDO_EN_TONALIDAD.has(unit.ear);
  }
  return unit.kind === 'play';
}
