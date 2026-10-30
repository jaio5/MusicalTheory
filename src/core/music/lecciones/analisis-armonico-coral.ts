/**
 * 6.º de Profesional, asignatura: analisis. El análisis armónico de un coral:
 * cómo se cifra, dónde están las cadencias, qué se hace con las notas extrañas y
 * cómo se reconoce una modulación a un tono vecino.
 *
 * Fuente: Decreto 158/2007 de la Comunitat Valenciana (Análisis en 5.º y 6.º,
 * sobre la Armonía de 3.º y 4.º) y la programación de Análisis del Conservatorio
 * de Elda, que pide el análisis armónico sobre partitura.
 *
 * Las piezas sueltas —inversiones, cadencias, notas extrañas, tonos vecinos— ya
 * se estudian en Armonía; aquí se juntan sobre un coral. Todo sale en la
 * tonalidad de quien estudia y por letra (`spelling.ts`). La modulación que se
 * pregunta es a la dominante porque vale igual en los dos modos: la nueva
 * sensible es el cuarto grado subido —Fa# en Do mayor, Re# en La menor—, y la
 * tonalidad de llegada es la del v natural, mayor en mayor y menor en menor.
 */

import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { keyTonic, spellAt, spelledName } from '../spelling';
import { choices, homonima } from './comun';

export function analisisArmonicoCoral(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const menor = mode === 'minor';
  const m = menor ? 'm' : '';
  const nombre = keyName(tonic, mode);
  const tonica = keyTonic(tonic, mode);
  const nota = (letras: number, semitonos: number) =>
    spelledName(spellAt(tonica, letras, semitonos));
  const modo = (cual: KeyMode) => (cual === 'major' ? 'mayor' : 'menor');

  const I = `${nota(0, 0)}${m}`;
  const IV = `${nota(3, 5)}${m}`;
  const V = nota(4, 7);
  const VI = menor ? nota(5, 8) : `${nota(5, 9)}m`;
  const sensible = nota(6, 11);
  const cuartaSubida = nota(3, 6);
  // La tonalidad de la dominante: la del v natural, mayor en mayor y menor en menor.
  const deLaDominante = `${nota(4, 7)} ${modo(mode)}`;
  const suV = nota(1, 2);
  const suI = `${nota(4, 7)}${m}`;
  const relativa = menor ? `${nota(2, 3)} mayor` : `${nota(5, 9)} menor`;
  const subdominante = `${nota(3, 5)} ${modo(mode)}`;

  return {
    points: [
      `Se empieza por la tonalidad, con la armadura y el último acorde, y por los calderones: cada uno cierra una frase, y ahí están las cadencias. Después se cifra acorde a acorde, de abajo arriba, leyendo el bajo.`,
      `Cada acorde se cifra con su grado y su inversión. En ${nombre}, ${V} con su fundamental en el bajo es V; con la tercera, ${sensible}, en el bajo es V6, primera inversión; con la quinta, V6/4. Si lleva séptima, V7, y sus inversiones V6/5, V4/3 y V2.`,
      `En el calderón se nombra la cadencia: ${V}–${I} es perfecta si los dos acordes van en estado fundamental y la tónica está arriba, e imperfecta si no; ${IV}–${I}, plagal; ${V}–${VI}, rota; y pararse en ${V}, semicadencia.`,
      `Las notas extrañas —de paso, bordaduras, apoyaturas, retardos— se señalan en la partitura, pero no cambian el cifrado: se cifra el acorde que queda debajo. En las cadencias del coral es corriente el retardo 4–3 sobre ${V}: ${nota(0, 0)} se queda del acorde anterior y baja a ${sensible}.`,
      `Una modulación se reconoce por una alteración que no es de la tonalidad y que hace de sensible nueva, confirmada por una cadencia. Si en ${nombre} aparece ${cuartaSubida} y la frase cierra ${suV}–${suI}, se ha ido a ${deLaDominante}, la tonalidad de la dominante, uno de sus tonos vecinos.`,
    ],
    exercises: [
      {
        prompt: '¿Dónde se buscan primero las cadencias de un coral?',
        choices: choices('En los calderones, que cierran cada frase', [
          'En el primer acorde de cada compás',
          'Donde el bajo da un salto',
          'Solo en el último acorde de la obra',
        ]),
        why: 'El calderón marca el final de cada frase del texto, y una frase acaba con una cadencia. Por eso el análisis de un coral empieza por ellos.',
      },
      {
        prompt: `En ${nombre}, un acorde de ${V} tiene ${sensible}, su tercera, en el bajo. ¿Cómo se cifra?`,
        choices: choices('V6: primera inversión', [
          'V: estado fundamental',
          'V6/4: segunda inversión',
          'V7: con séptima',
        ]),
        why: `Lo que decide la inversión es la nota del bajo. ${sensible} es la tercera de ${V}, y la tercera en el bajo es la primera inversión: V6.`,
      },
      {
        prompt: `En un calderón, ${V}–${I}, los dos en estado fundamental y la tónica arriba. ¿Qué cadencia es?`,
        choices: choices('Perfecta', ['Semicadencia', 'Plagal', 'Rota']),
        why: `Del V al ${menor ? 'i' : 'I'} con los dos acordes en estado fundamental y la tónica en la voz de arriba: es la cadencia que cierra del todo.`,
      },
      {
        prompt: `Una frase acaba ${V}–${VI}. ¿Qué cadencia es?`,
        choices: choices('Rota: el V no va a la tónica, sino al VI', [
          'Perfecta',
          'Plagal',
          'Semicadencia',
        ]),
        why: `${V} pide ${I} y llega ${VI}, que comparte dos notas con él: el oído esperaba cerrar y la frase sigue abierta.`,
      },
      {
        prompt: 'Una nota de paso en la contralto, sobre un acorde, ¿cómo cuenta en el cifrado?',
        choices: choices('No cuenta: se señala y se cifra el acorde que hay debajo', [
          'Cambia el acorde por otro',
          'Convierte el acorde en una cuatríada',
          'Obliga a cifrar una inversión',
        ]),
        why: 'Las notas extrañas adornan las voces sin cambiar la armonía. Se marcan para saber qué son, pero el cifrado es el del acorde.',
      },
      {
        prompt: `En un coral en ${nombre} aparece ${cuartaSubida} y la frase cierra ${suV}–${suI}. ¿Adónde ha modulado?`,
        choices: choices(`A ${deLaDominante}, la tonalidad de la dominante`, [
          `A ${relativa}, la relativa`,
          `A ${subdominante}, la de la subdominante`,
          `A ${homonima(tonic, mode).nombre}, la homónima`,
        ]),
        why: `${cuartaSubida} es la sensible de ${deLaDominante}, y ${suV}–${suI} es su cadencia perfecta. Una alteración nueva y una cadencia que la confirma: eso es modular.`,
      },
    ],
  };
}
