/**
 * 5.º de Profesional, asignatura: analisis. Las texturas: cómo se reparten las
 * voces de una obra.
 *
 * Fuente: Decreto 158/2007 de la Comunitat Valenciana (Análisis en 5.º y 6.º) y
 * la programación de Análisis de 5.º del Conservatorio de Elda, que pone las
 * texturas entre los elementos del análisis.
 *
 * No depende de la tonalidad: una melodía acompañada lo es en cualquiera. Las
 * formas, los periodos y las cadencias ya tienen su lección; esta solo mira
 * cuántas líneas suenan y qué relación hay entre ellas.
 */

import type { LessonNotes } from '../lessons';
import { choices } from './comun';

export function texturas(): LessonNotes {
  return {
    points: [
      'La textura dice cuántas líneas suenan a la vez y cómo se relacionan. Es lo primero que se oye de una obra, antes que su armonía: si canta uno solo, si todos van juntos o si cada voz va a lo suyo.',
      'Monodia: una sola línea melódica, sin acompañamiento. El canto gregoriano es monodia, y también lo es una melodía cantada por muchos a la vez, al unísono o a la octava: siguen siendo una sola línea.',
      'Homofonía: varias voces que se mueven con el mismo ritmo, acorde a acorde, como un coral. La melodía acompañada es su pariente: una voz canta y las demás la acompañan con acordes o con un dibujo que no compite con ella, como una canción con guitarra.',
      'Polifonía: varias líneas independientes a la vez, cada una con su ritmo y su dibujo, y ninguna por debajo de las otras. El contrapunto es la técnica de escribirlas para que suenen bien juntas.',
      'Contrapunto imitativo: una voz expone un motivo y las demás entran después repitiéndolo, a otra altura, mientras la primera sigue con otra cosa. El canon imita la línea entera; la fuga y la invención imitan un sujeto o un motivo y luego lo trabajan.',
    ],
    exercises: [
      {
        prompt:
          'Un coro entero canta la misma melodía al unísono, sin acompañamiento. ¿Qué textura es?',
        choices: choices('Monodia: sigue siendo una sola línea', [
          'Homofonía: canta mucha gente a la vez',
          'Polifonía: hay muchas voces',
          'Contrapunto imitativo',
        ]),
        why: 'La textura cuenta líneas, no personas. Si todos cantan lo mismo, al unísono o a la octava, hay una sola línea, y eso es monodia.',
      },
      {
        prompt:
          'Cuatro voces cantan con el mismo ritmo y cambian de acorde a la vez. ¿Qué textura es?',
        choices: choices('Homofonía: se mueven acorde a acorde', [
          'Polifonía: cada voz va a lo suyo',
          'Monodia: hay una sola línea',
          'Contrapunto imitativo: unas imitan a otras',
        ]),
        why: 'En la homofonía las voces comparten el ritmo y forman acordes: se oyen como un bloque. Es la textura del coral.',
      },
      {
        prompt: 'Una voz canta y una guitarra la acompaña rasgueando acordes. ¿Qué textura es?',
        choices: choices('Melodía acompañada', ['Polifonía', 'Monodia', 'Contrapunto imitativo']),
        why: 'Hay una línea principal y un acompañamiento que la sostiene sin competir con ella. Es la textura de casi toda la canción y del Clasicismo.',
      },
      {
        prompt: '¿Qué distingue la polifonía de la homofonía?',
        choices: choices('En la polifonía cada voz lleva su propio ritmo y su dibujo', [
          'En la polifonía hay más voces',
          'La polifonía no tiene armonía',
          'La homofonía solo se canta y la polifonía solo se toca',
        ]),
        why: 'Puede haber cuatro voces en las dos. En la homofonía se mueven juntas; en la polifonía son independientes, y se oyen como líneas que se cruzan.',
      },
      {
        prompt:
          'Una voz expone un motivo y otra entra después repitiéndolo a otra altura. ¿Qué es?',
        choices: choices('Contrapunto imitativo', ['Melodía acompañada', 'Homofonía', 'Monodia']),
        why: 'Imitar es repetir lo que acaba de decir otra voz mientras esa sigue con otra cosa. Es la base del canon, de la invención y de la fuga.',
      },
      {
        prompt: '¿Qué textura tiene el canto gregoriano?',
        choices: choices('Monodia', ['Homofonía', 'Melodía acompañada', 'Contrapunto imitativo']),
        why: 'El gregoriano es una sola línea, cantada sin acompañamiento: monodia. La polifonía llegó después, al añadirle voces.',
      },
    ],
  };
}
