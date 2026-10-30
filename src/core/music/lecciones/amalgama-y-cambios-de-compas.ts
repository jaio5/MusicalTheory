/**
 * Compases de amalgama, cambios de compás y equivalencias.
 *
 * Curso: Elemental 4.º (los cambios de compás pulso = pulso empiezan en 3.º).
 * Asignatura: lenguaje. Destreza: teoria.
 * Fuente: Decreto 159/2007 de la Comunitat Valenciana (Elementales), en su
 * concreción del CPM de Elda (2024-25), y los contenidos de la prueba de acceso a
 * 1.º de Profesional del CPM de Elche: compases de amalgama y cambios de compás
 * UT = UT y UP = UP.
 *
 * No depende de la tonalidad: es ritmo. Cambia de ejemplo con ella, para que
 * repetir la unidad en otro tono no sea repetir la misma pantalla.
 */

import type { KeyMode } from '../keys';
import type { Exercise, LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { choices } from './comun';

interface Amalgama {
  readonly compas: string;
  /** Cuántas corcheas lleva cada pulso, en orden. */
  readonly grupos: readonly number[];
}

const AMALGAMAS: readonly Amalgama[] = [
  { compas: '5/8', grupos: [2, 3] },
  { compas: '7/8', grupos: [2, 2, 3] },
  { compas: '5/8', grupos: [3, 2] },
  { compas: '7/8', grupos: [3, 2, 2] },
  { compas: '7/8', grupos: [2, 3, 2] },
];

const EN_PALABRA = ['Ninguno', 'Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete'] as const;

const ORDINAL = ['1.ª', '2.ª', '3.ª', '4.ª', '5.ª', '6.ª', '7.ª'] as const;

function agrupacion(amalgama: Amalgama): string {
  return amalgama.grupos.join('+');
}

/** Las corcheas que llevan acento: la primera de cada grupo. */
function acentos(amalgama: Amalgama): string {
  const primeras = amalgama.grupos.map((_, indice) =>
    amalgama.grupos.slice(0, indice).reduce((suma, grupo) => suma + grupo, 0),
  );
  const dichas = primeras.map((corchea) => ORDINAL[corchea]!);
  return `${dichas.slice(0, -1).join(', ')} y ${dichas[dichas.length - 1]!}`;
}

function corcheas(amalgama: Amalgama): number {
  return amalgama.grupos.reduce((suma, grupo) => suma + grupo, 0);
}

/*
  Las equivalencias, que se escriben encima de la barra donde cambia el compás.
  Se preguntan dos de las cuatro, distintas según la tonalidad.
*/
const EQUIVALENCIAS: readonly Exercise[] = [
  {
    prompt:
      'Se pasa de 2/4 a 6/8 con «negra = negra con puntillo» encima de la barra. ¿Qué se mantiene?',
    choices: choices('El pulso: dura lo mismo, pero ahora se divide en tres', [
      'La corchea: dura lo mismo en los dos compases',
      'Nada: el tempo se acelera al cambiar',
      'El número de corcheas que caben en el compás',
    ]),
    why: 'La equivalencia dice qué figura de antes dura lo mismo que cuál de después. La negra del 2/4 y la negra con puntillo del 6/8 son el pulso de cada compás: el pulso no se mueve, y cambia cómo se divide, en dos o en tres.',
  },
  {
    prompt: 'Se pasa de 2/4 a 6/8 con «corchea = corchea». ¿Qué le pasa al pulso?',
    choices: choices('Se alarga: pasa de dos corcheas a tres', [
      'Se queda igual',
      'Se acorta: pasa de tres corcheas a dos',
      'Dura el doble',
    ]),
    why: 'Si la corchea no cambia, el pulso del 2/4 —una negra, dos corcheas— pasa a ser el del 6/8, una negra con puntillo, tres corcheas. Dura una vez y media lo que duraba: se siente más lento.',
  },
  {
    prompt: 'De 4/4 se pasa a 3/4 con «negra = negra». ¿Qué cambia?',
    choices: choices('Solo cuántos pulsos tiene el compás: de cuatro a tres', [
      'La velocidad de la negra',
      'El pulso, que se divide en tres',
      'Nada: es el mismo compás escrito de otra manera',
    ]),
    why: 'Con negra = negra el pulso sigue igual y la negra dura lo mismo. Lo único que cambia es dónde cae el acento fuerte: cada tres negras en vez de cada cuatro.',
  },
  {
    prompt: 'De 6/8 se pasa a 3/4 con «corchea = corchea». ¿Qué se oye?',
    choices: choices('Las mismas seis corcheas, agrupadas en tres de dos', [
      'Las corcheas van el doble de rápido',
      'Dos pulsos de tres corcheas, como antes',
      'Un compás de amalgama',
    ]),
    why: 'Los dos compases tienen seis corcheas y la corchea no cambia. El 6/8 las agrupa en dos pulsos de tres y el 3/4, en tres pulsos de dos: es la hemiolia, el mismo tiempo con los acentos en otro sitio.',
  },
];

export function amalgamaLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const giro = tonic + (mode === 'minor' ? 1 : 0);
  const contar = AMALGAMAS[giro % AMALGAMAS.length]!;
  const acentuar = AMALGAMAS[(giro + 2) % AMALGAMAS.length]!;
  const pulsos = contar.grupos.length;
  const total = corcheas(contar);

  const otrasDelMismoTotal = AMALGAMAS.filter(
    (otra) => corcheas(otra) === corcheas(acentuar) && agrupacion(otra) !== agrupacion(acentuar),
  ).map(acentos);
  const malosAcentos = [
    ...otrasDelMismoTotal,
    'En todas: cada corchea es un pulso',
    'Solo en la 1.ª: el resto no se acentúa',
  ].slice(0, 3);

  const amalgamaPreguntada = (['5/8', '7/8', '5/4'] as const)[giro % 3]!;
  const [primera, segunda] = [EQUIVALENCIAS[giro % 4]!, EQUIVALENCIAS[(giro + 1) % 4]!];

  return {
    points: [
      'Un compás de amalgama junta en uno dos o más compases distintos. Sus pulsos no duran lo mismo: en 5/8 hay uno de dos corcheas y otro de tres —2+3 o 3+2—, y en 7/8, tres pulsos, dos cortos y uno largo, en el orden que diga la música.',
      'El número de abajo es la figura que se cuenta y el de arriba, cuántas caben; la agrupación se lee en las barras de las corcheas o se escribe encima, 2+2+3. El acento cae en la primera corchea de cada grupo. El 5/4 de «Take Five» es un 3/4 y un 2/4 seguidos.',
      'Un cambio de compás se escribe al empezar el compás nuevo, y vale hasta que aparezca otro. Al final de un sistema se avisa con el compás nuevo detrás de la última barra.',
      'Encima de la barra se escribe la equivalencia: qué figura de antes dura lo mismo que cuál de después. «Negra = negra» mantiene la figura; «negra = negra con puntillo» mantiene el pulso y cambia cómo se divide, de dos a tres.',
    ],
    exercises: [
      {
        prompt: `En un ${contar.compas} que se agrupa ${agrupacion(contar)}, ¿cuántos pulsos se marcan?`,
        choices: choices(
          EN_PALABRA[pulsos]!,
          [total, pulsos + 1, pulsos - 1].map((cuantos) => EN_PALABRA[cuantos]!),
        ),
        why: `Cada grupo de corcheas es un pulso: ${agrupacion(contar)} son ${pulsos} grupos, ${pulsos} pulsos de distinta duración. Las ${total} corcheas son la subdivisión, no el pulso.`,
      },
      {
        prompt: `En un ${acentuar.compas} agrupado ${agrupacion(acentuar)}, ¿en qué corcheas cae el acento?`,
        choices: choices(acentos(acentuar), malosAcentos),
        why: `El acento va en la primera corchea de cada grupo. Con ${agrupacion(acentuar)}, en la ${acentos(acentuar)}.`,
      },
      {
        prompt: '¿Cuál de estos compases es de amalgama?',
        choices: choices(amalgamaPreguntada, ['6/8', '3/4', '12/8']),
        why: `${amalgamaPreguntada} no se reparte en pulsos iguales: es la suma de dos compases distintos. 6/8 y 12/8 son compuestos, con pulsos iguales de tres corcheas, y 3/4 es simple.`,
      },
      {
        prompt: 'En una pieza en 4/4 aparece un 3/4 al empezar un compás. ¿Hasta cuándo vale?',
        choices: choices('Hasta que se escriba otro compás', [
          'Solo ese compás',
          'Hasta el final del sistema',
          'Hasta la siguiente repetición',
        ]),
        why: 'El compás nuevo rige desde donde se escribe hasta el siguiente cambio. Si solo durara un compás, habría que volver a escribir el 4/4 después.',
      },
      primera,
      segunda,
    ],
  };
}
