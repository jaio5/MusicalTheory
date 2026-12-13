/**
 * 5.º de Profesional, asignatura: analisis. Tema con variaciones, rondó y forma
 * lied (ABA): cómo se construye cada una y qué las distingue al analizarlas.
 *
 * Fuente: Decreto 158/2007 de la Comunitat Valenciana (Análisis en 5.º y 6.º) y
 * la programación de Análisis de 5.º del Conservatorio de Elda, que pone entre
 * las formas simples la binaria, la ternaria, el minuetto, el rondó y el lied.
 *
 * `formasClasicas` (Elemental) ya da los esquemas —A B A C A, A B A, A A' A''—;
 * esta lección no los repite, sino que mira dentro: qué se varía, dónde vuelve el
 * estribillo y cómo se reconoce cada forma en una partitura. La tonalidad entra
 * en un sitio, la variación en el otro modo, que es la homónima y se escribe con
 * la letra de la tónica (`homonima`), no como la rueda.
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

export function formasDeVariacionYRondo(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const nombre = keyName(tonic, mode);
  const menor = mode === 'minor';
  const otroModo = homonima(tonic, mode);
  const relativa = menor ? desde(tonic, mode, 2, 3, 'major') : desde(tonic, mode, 5, 9, 'minor');
  const dominante = desde(tonic, mode, 4, 7, mode);

  return {
    points: [
      `En el tema con variaciones, el tema suele ser una forma pequeña y cerrada —una binaria o una ternaria— y cada variación conserva su plan: los mismos compases, las mismas cadencias y, casi siempre, la misma armonía. Lo que cambia es la superficie: adornos y figuración, el ritmo, el registro, el carácter o el modo. En unas variaciones en ${nombre} es corriente una en ${otroModo.nombre}, la homónima: la misma tónica en el otro modo.`,
      'Hay variaciones que no cambian una melodía, sino que se apoyan en un bajo o en una serie de acordes que se repite sin parar, el ostinato: así son la passacaglia y la chacona barrocas.',
      `En el rondó el estribillo, la A, vuelve siempre en la tónica —en ${nombre}—, y los episodios entre medias cambian de material y suelen irse a otras tonalidades. Por eso suena a volver a casa cada vez. En el Clasicismo es el final más corriente de sonatas y conciertos, rápido y ligero.`,
      'La forma lied es la ternaria A B A de una pieza breve: una sección, otra que contrasta y la primera de vuelta, a veces adornada o acortada. Cuando cada sección es a su vez una pequeña binaria o ternaria, como en el minueto con trío, se llama lied compuesto.',
      'Para distinguirlas basta contar las vueltas: en el lied la A vuelve una vez; en el rondó, al menos dos, con un episodio distinto antes de cada una; y en las variaciones no hay episodios, todo es el tema cambiado.',
    ],
    exercises: [
      {
        prompt: '¿Qué conserva casi siempre una variación respecto al tema?',
        choices: choices('Su plan: los compases, las cadencias y casi siempre la armonía', [
          'El ritmo exacto de la melodía',
          'Nada: cada variación empieza de cero',
          'Solo el título',
        ]),
        why: 'Variar es cambiar la superficie —adornos, ritmo, carácter— sin perder el esqueleto. Si cambiara también el plan, ya no se reconocería el tema.',
      },
      {
        prompt: `En unas variaciones en ${nombre}, una variación cambia de modo. ¿En qué tonalidad suele estar?`,
        choices: choices(`En ${otroModo.nombre}, la homónima`, [
          `En ${relativa}, la relativa`,
          `En ${dominante}, la de la dominante`,
          `En ${keyName(up(tonic, 1), mode)}, medio tono más arriba`,
        ]),
        why: `Cambiar de modo sin cambiar de tónica lleva a la homónima: de ${nombre} a ${otroModo.nombre}.${otroModo.aclaracion} La relativa comparte armadura, pero tiene otra tónica.`,
      },
      {
        prompt: 'Una passacaglia o una chacona barroca, ¿sobre qué se construyen sus variaciones?',
        choices: choices('Sobre un bajo o una serie de acordes que se repite sin parar', [
          'Sobre un estribillo que vuelve entre episodios',
          'Sobre dos temas en tonalidades distintas',
          'Sobre una melodía que no vuelve nunca',
        ]),
        why: 'Ese bajo que se repite es el ostinato. Encima, las voces cambian en cada vuelta: son variaciones sobre un bajo y no sobre una melodía.',
      },
      {
        prompt: `En un rondó en ${nombre}, ¿en qué tonalidad vuelve el estribillo?`,
        choices: choices(`Siempre en ${nombre}, la tónica`, [
          `Cada vez en una tonalidad nueva`,
          `En ${dominante}, la de la dominante`,
          `En ${relativa}, la relativa`,
        ]),
        why: 'El estribillo vuelve a casa: siempre en la tónica. Los que viajan a otras tonalidades son los episodios.',
      },
      {
        prompt:
          'En una obra la A vuelve una sola vez, después de una B que contrasta. ¿Qué forma es?',
        choices: choices('Lied, o ternaria: A B A', [
          'Rondó: A B A C A',
          'Tema con variaciones',
          'Passacaglia',
        ]),
        why: 'Una vuelta de la A es la ternaria, la forma lied. El rondó necesita al menos dos vueltas con episodios distintos entre ellas.',
      },
      {
        prompt:
          'Minueto, trío y minueto, cada uno con su propia forma binaria. ¿Cómo se llama el conjunto?',
        choices: choices('Lied compuesto', ['Rondó', 'Tema con variaciones', 'Lied simple']),
        why: 'El conjunto es A B A, y cada sección es a su vez una forma pequeña completa: eso es el lied compuesto. En el simple, cada sección es solo una frase o un periodo.',
      },
    ],
  };
}
