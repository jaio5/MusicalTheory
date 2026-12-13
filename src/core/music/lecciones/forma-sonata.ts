/**
 * 5.º de Profesional, asignatura: analisis. La forma sonata: exposición,
 * desarrollo y reexposición, y la sonatina.
 *
 * Fuente: Decreto 158/2007 de la Comunitat Valenciana (Análisis en 5.º y 6.º) y
 * la programación de Análisis de 5.º del Conservatorio de Elda, que acaba las
 * formas simples con la sonatina y la iniciación a la forma sonata.
 *
 * La tonalidad entra donde la forma la decide: el segundo tema de la exposición
 * va a la dominante en mayor y a la relativa mayor en menor, y en la
 * reexposición vuelve a la tónica. Se escriben desde la tónica de quien estudia,
 * con la letra que les toca: la dominante de Fa# mayor es Do# mayor, no Reb.
 * Se dice «suele» porque hay obras que van a otra parte; en menor no se pone la
 * dominante menor entre las malas, porque también se usa.
 */

import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { keyTonic, spellAt, spelledName } from '../spelling';
import { choices, homonima, up } from './comun';

/** Una tonalidad escrita desde la tónica, `letras` letras y `semitonos` más arriba. */
function desde(tonic: PitchClass, mode: KeyMode, letras: number, semitonos: number, otro: KeyMode) {
  const raiz = spellAt(keyTonic(tonic, mode), letras, semitonos);
  return `${spelledName(raiz)} ${otro === 'major' ? 'mayor' : 'menor'}`;
}

export function formaSonata(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const menor = mode === 'minor';
  const nombre = keyName(tonic, mode);
  const segundo = menor
    ? `${desde(tonic, mode, 2, 3, 'major')}, la relativa mayor`
    : `${desde(tonic, mode, 4, 7, 'major')}, la tonalidad de la dominante`;
  const subdominante = `${desde(tonic, mode, 3, 5, mode)}, la de la subdominante`;
  const medioTono = `${keyName(up(tonic, 1), mode)}, medio tono más arriba`;
  const otrasDelSegundo = menor
    ? [`${homonima(tonic, mode).nombre}, la homónima`, subdominante, medioTono]
    : [
        `${homonima(tonic, mode).nombre}, la homónima`,
        subdominante,
        `${desde(tonic, mode, 5, 9, 'minor')}, la relativa menor`,
      ];

  return {
    points: [
      `La forma sonata tiene tres partes: exposición, desarrollo y reexposición, a veces con una introducción lenta delante y una coda detrás. Es la forma del primer movimiento de la sonata, la sinfonía y el cuarteto del Clasicismo.`,
      `La exposición presenta dos temas en dos tonalidades. El primero, en la tónica; después, un puente, o transición, que modula; y el segundo tema, que en ${nombre} suele estar en ${segundo}. Una codetta cierra en esa tonalidad, y en el Clasicismo la exposición entera se repite.`,
      'El desarrollo trabaja lo expuesto: parte los temas en motivos, los combina, los lleva en progresión y pasa por varias tonalidades sin quedarse en ninguna. Acaba preparando la vuelta, a menudo sobre la dominante de la tónica: es la retransición.',
      `La reexposición devuelve los dos temas, y ahora el segundo también en la tónica, ${nombre}. Para eso el puente se reescribe y ya no modula: la obra acaba en casa.`,
      'La sonatina es una forma sonata pequeña: temas breves y un desarrollo muy corto o ninguno, a veces solo unos compases que llevan a la reexposición.',
    ],
    exercises: [
      {
        prompt: `En una forma sonata en ${nombre}, ¿en qué tonalidad suele estar el segundo tema de la exposición?`,
        choices: choices(
          `En ${segundo}`,
          otrasDelSegundo.map((otra) => `En ${otra}`),
        ),
        why: menor
          ? `En menor la exposición suele ir a la relativa mayor: la misma armadura, con otro centro. Ese contraste de modo es el que pide el segundo tema.`
          : `En mayor la exposición suele ir a la dominante, el vecino más cercano por encima. El segundo tema se oye así en una tonalidad nueva y con más tensión.`,
      },
      {
        prompt: `¿Y en la reexposición, en qué tonalidad vuelve el segundo tema?`,
        choices: choices(`En la tónica, ${nombre}`, [
          `En ${segundo}, como en la exposición`,
          `En ${subdominante}`,
          `En ${medioTono}`,
        ]),
        why: 'La reexposición resuelve el conflicto de tonalidades de la exposición: los dos temas suenan en la tónica y la obra acaba en casa.',
      },
      {
        prompt: '¿Qué hace el puente, o transición, en la exposición?',
        choices: choices('Lleva de la tonalidad del primer tema a la del segundo', [
          'Repite el primer tema tal cual',
          'Presenta el tema principal de la obra',
          'Cierra la obra en la tónica',
        ]),
        why: 'El puente es el trayecto entre las dos tonalidades: modula para que el segundo tema llegue en su sitio. En la reexposición se reescribe para no modular.',
      },
      {
        prompt: '¿Qué caracteriza al desarrollo?',
        choices: choices('Trabaja los temas en motivos y pasa por varias tonalidades', [
          'Presenta los dos temas por primera vez',
          'Repite la exposición sin cambios',
          'Se queda en la tónica de principio a fin',
        ]),
        why: 'El desarrollo es la parte inestable: fragmenta, combina y lleva los motivos de un tono a otro, y al final prepara la vuelta a la tónica.',
      },
      {
        prompt: '¿En qué orden van las partes de la forma sonata?',
        choices: choices('Exposición, desarrollo y reexposición', [
          'Desarrollo, exposición y reexposición',
          'Exposición, reexposición y desarrollo',
          'Introducción, estribillo y episodios',
        ]),
        why: 'Primero se presentan los temas, luego se trabajan y al final vuelven. La introducción lenta y la coda, cuando las hay, van fuera de esas tres.',
      },
      {
        prompt: '¿Qué distingue una sonatina de una forma sonata grande?',
        choices: choices('Es más breve, con un desarrollo muy corto o sin él', [
          'No tiene segundo tema',
          'No vuelve nunca a la tónica',
          'Siempre está en tonalidad menor',
        ]),
        why: 'La sonatina conserva la exposición con sus dos temas y la reexposición, pero reduce o suprime el desarrollo.',
      },
    ],
  };
}
