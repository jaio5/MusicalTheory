/**
 * 6.º de Profesional, asignatura: analisis. Barroco, Clasicismo y Romanticismo:
 * los rasgos de forma, de textura y de armonía que permiten reconocer cada
 * estilo en una partitura.
 *
 * Fuente: Decreto 158/2007 de la Comunitat Valenciana (Análisis en 5.º y 6.º) y
 * la programación de Análisis de 6.º del Conservatorio de Elda, que recorre el
 * Barroco, el Clasicismo y lo que viene después.
 *
 * Solo lo que dice cualquier manual: no hay fechas, que cambian según quién las
 * cuente, y los compositores que se nombran son los que nadie discute de su
 * estilo. No depende de la tonalidad.
 */

import type { LessonNotes } from '../lessons';
import { choices } from './comun';

export function estilos(): LessonNotes {
  return {
    points: [
      'Barroco (Bach, Händel, Vivaldi). Textura: el bajo continuo, un bajo cifrado que un instrumento de teclado o de cuerda pulsada completa con acordes, sostiene casi todo; mucho contrapunto imitativo. Forma: fuga, invención, preludio, suite de danzas y concierto. Un movimiento suele mantener un mismo carácter y un ritmo que no se detiene, y la dinámica cambia por bloques, fuerte o suave, más que poco a poco.',
      'Clasicismo (Haydn, Mozart). Textura: la melodía acompañada, con acompañamientos como el bajo de Alberti, y el continuo desaparece. Forma: frases regulares de cuatro y ocho compases, cadencias claras, y la forma sonata en la sonata, la sinfonía y el cuarteto de cuerda. Armonía diatónica y funcional, con modulaciones a los tonos vecinos; contrastes de tema y carácter dentro de un mismo movimiento, y crescendos y diminuendos graduales.',
      'Romanticismo (Schubert, Schumann, Chopin). Armonía: más cromatismo, acordes alterados y modulaciones a tonalidades lejanas. Forma: las clásicas se amplían o se relajan, y crecen las piezas breves de carácter —nocturno, impromptu, lied para voz y piano— y la música programática, que cuenta algo fuera de la música. La orquesta se amplía y la expresión manda: rubato, dinámicas extremas.',
      'Para reconocer el estilo de una obra se miran los tres rasgos a la vez: cómo se reparten las voces, cómo se ordenan las frases y qué acordes usa. Un rasgo solo engaña; los tres juntos, rara vez.',
    ],
    exercises: [
      {
        prompt:
          'Una obra tiene un bajo cifrado que un clave completa con acordes. ¿De qué estilo es lo más probable?',
        choices: choices('Barroco', ['Clasicismo', 'Romanticismo', 'Canto gregoriano']),
        why: 'El bajo continuo es la marca del Barroco: un bajo con cifras que el clavecinista, el organista o el laudista realiza con acordes. El Clasicismo lo abandona.',
      },
      {
        prompt: '¿Qué textura domina en el Clasicismo?',
        choices: choices('La melodía acompañada', [
          'El contrapunto imitativo continuo',
          'La monodia sin acompañamiento',
          'El bajo continuo cifrado',
        ]),
        why: 'El Clasicismo pone la melodía delante y el acompañamiento detrás, a menudo con un bajo de Alberti. El contrapunto no desaparece, pero deja de ser lo normal.',
      },
      {
        prompt: '¿Qué forma es característica del primer movimiento de una sinfonía clásica?',
        choices: choices('La forma sonata', [
          'La fuga',
          'La suite de danzas',
          'El poema sinfónico',
        ]),
        why: 'Exposición, desarrollo y reexposición: es la forma del primer movimiento en la sonata, la sinfonía y el cuarteto clásicos. La fuga y la suite son barrocas, y el poema sinfónico, romántico.',
      },
      {
        prompt:
          'Cromatismo, acordes alterados y modulaciones a tonalidades lejanas. ¿Qué estilo apuntan?',
        choices: choices('Romanticismo', ['Barroco', 'Clasicismo', 'Canto gregoriano']),
        why: 'El Romanticismo ensancha la armonía del Clasicismo: más notas cromáticas, más acordes alterados y viajes más lejos de la tónica.',
      },
      {
        prompt: 'En un movimiento barroco, ¿cómo suele cambiar la dinámica?',
        choices: choices('Por bloques: fuerte o suave, sin pasos graduales', [
          'Con largos crescendos y diminuendos',
          'Con dinámicas extremas, de pppp a ffff',
          'No cambia nunca: todo suena igual',
        ]),
        why: 'Es la dinámica en terrazas: se pasa de un plano a otro, a menudo cambiando de registro o de grupo de instrumentos. Los reguladores graduales se generalizan en el Clasicismo.',
      },
      {
        prompt:
          'Nocturnos, impromptus y lieder para voz y piano. ¿Qué estilo los cultiva sobre todo?',
        choices: choices('Romanticismo', ['Barroco', 'Clasicismo', 'Renacimiento']),
        why: 'La pieza breve de carácter, que dice un solo estado de ánimo en pocos minutos, es uno de los géneros que el Romanticismo hace suyos.',
      },
    ],
  };
}
