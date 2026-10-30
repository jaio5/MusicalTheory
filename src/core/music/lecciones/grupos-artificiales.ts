/**
 * Los grupos artificiales: dosillo, tresillo, cuatrillo, quintillo y seisillo.
 *
 * Curso: Elemental 3.º–4.º (el seisillo en 3.º; el dosillo, el cuatrillo y el
 * quintillo en 4.º; el tresillo viene de 2.º).
 * Asignatura: lenguaje. Destreza: teoria.
 * Fuente: Decreto 159/2007 de la Comunitat Valenciana (Elementales), «grupos de
 * valoración especial», en su concreción del CPM de Elda (2024-25), y la prueba
 * de acceso a 1.º de Profesional del CPM de Elche, que pide leer los cinco.
 *
 * El tresillo de corcheas ya lo pregunta `compuestoLesson` (lenguaje moderno):
 * aquí se cuenta como el modelo de los demás y no se vuelve a preguntar igual.
 * No depende de la tonalidad; cambia de ejemplo con ella.
 */

import type { KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { choices } from './comun';

const NUMEROS = ['Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis'] as const;

const NOMBRES = ['Dosillo', 'Tresillo', 'Cuatrillo', 'Quintillo', 'Seisillo'] as const;

/** Cuántas figuras pone cada grupo y en el sitio de cuántas de las normales. */
const SUSTITUYE: Readonly<Record<(typeof NOMBRES)[number], { pone: number; enLugarDe: number }>> = {
  Dosillo: { pone: 2, enLugarDe: 3 },
  Tresillo: { pone: 3, enLugarDe: 2 },
  Cuatrillo: { pone: 4, enLugarDe: 3 },
  Quintillo: { pone: 5, enLugarDe: 4 },
  Seisillo: { pone: 6, enLugarDe: 4 },
};

const DURACIONES = [
  'Una negra',
  'Una negra con puntillo',
  'Una blanca',
  'Una corchea',
  'Una corchea con puntillo',
] as const;

/** Lo que ocupa cada grupo escrito con su figura, que es lo que se lee en la partitura. */
const OCUPA: readonly { grupo: string; ocupa: (typeof DURACIONES)[number]; porque: string }[] = [
  {
    grupo: 'un quintillo de semicorcheas',
    ocupa: 'Una negra',
    porque: 'cinco semicorcheas en el sitio de cuatro, y cuatro semicorcheas son una negra',
  },
  {
    grupo: 'un dosillo de corcheas',
    ocupa: 'Una negra con puntillo',
    porque: 'dos corcheas en el sitio de tres, y tres corcheas son una negra con puntillo',
  },
  {
    grupo: 'un seisillo de semicorcheas',
    ocupa: 'Una negra',
    porque: 'seis semicorcheas en el sitio de cuatro, y cuatro semicorcheas son una negra',
  },
  {
    grupo: 'un cuatrillo de corcheas',
    ocupa: 'Una negra con puntillo',
    porque: 'cuatro corcheas en el sitio de tres, y tres corcheas son una negra con puntillo',
  },
  {
    grupo: 'un tresillo de negras',
    ocupa: 'Una blanca',
    porque: 'tres negras en el sitio de dos, y dos negras son una blanca',
  },
  {
    grupo: 'un cuatrillo de semicorcheas',
    ocupa: 'Una corchea con puntillo',
    porque:
      'cuatro semicorcheas en el sitio de tres, y tres semicorcheas son una corchea con puntillo',
  },
];

export function gruposArtificialesLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const giro = tonic + (mode === 'minor' ? 3 : 0);
  const medido = OCUPA[giro % OCUPA.length]!;
  const malasDuraciones = DURACIONES.filter((duracion) => duracion !== medido.ocupa);
  const duracionesMalas = [0, 1, 2].map(
    (salto) => malasDuraciones[(giro + salto) % malasDuraciones.length]!,
  );

  const contado = NOMBRES[(giro + 2) % NOMBRES.length]!;
  const { enLugarDe } = SUSTITUYE[contado];
  const numeroBueno = NUMEROS[enLugarDe - 2]!;

  const nombrado = NOMBRES[(giro + 3) % NOMBRES.length]!;
  const { pone, enLugarDe: deCuantas } = SUSTITUYE[nombrado];
  const otrosNombres = NOMBRES.filter((nombre) => nombre !== nombrado);

  const deCompuesto = giro % 2 === 0 ? 'dosillo' : 'cuatrillo';

  return {
    points: [
      'Un grupo artificial mete en una parte más o menos figuras de las que le tocan por su división natural. Se escribe con su número encima o debajo, a menudo con un corchete, y ocupa lo que ocuparían las figuras normales.',
      'En los compases simples la parte se divide en dos o en cuatro. El tresillo pone tres en el sitio de dos; el quintillo, cinco en el sitio de cuatro, y el seisillo, seis en el sitio de cuatro.',
      'En los compuestos la parte se divide en tres. El dosillo pone dos en el sitio de tres y el cuatrillo, cuatro en el sitio de tres: por eso se usan en 6/8, 9/8 y 12/8, donde la parte es una figura con puntillo.',
      'Para saber cuánto ocupa un grupo, se mira la figura con que se escribe y en el sitio de cuántas va: un quintillo de semicorcheas va en el sitio de cuatro semicorcheas, una negra.',
    ],
    exercises: [
      {
        prompt: `¿Cuánto ocupa ${medido.grupo}?`,
        choices: choices(medido.ocupa, duracionesMalas),
        why: `Son ${medido.porque}.`,
      },
      {
        prompt: `Un ${contado.toLowerCase()}, ¿en el sitio de cuántas figuras de su clase va?`,
        choices: choices(
          numeroBueno,
          NUMEROS.filter((numero) => numero !== numeroBueno).slice(0, 3),
        ),
        why: `El ${contado.toLowerCase()} pone ${NUMEROS[SUSTITUYE[contado].pone - 2]!.toLowerCase()} figuras en el sitio de ${numeroBueno.toLowerCase()}: las que da la división natural de la parte.`,
      },
      {
        prompt: `Un grupo de ${NUMEROS[pone - 2]!.toLowerCase()} figuras iguales en el sitio de ${NUMEROS[deCuantas - 2]!.toLowerCase()} se llama...`,
        choices: choices(nombrado, [
          otrosNombres[giro % 4]!,
          otrosNombres[(giro + 1) % 4]!,
          otrosNombres[(giro + 2) % 4]!,
        ]),
        why: `El nombre lo da el número de figuras que se escriben, ${NUMEROS[pone - 2]!.toLowerCase()}: ${nombrado.toLowerCase()}.`,
      },
      {
        prompt: `¿En qué compases se usa el ${deCompuesto}?`,
        choices: choices('En los compuestos, donde la parte se divide en tres', [
          'En los simples, donde la parte se divide en dos',
          'Solo en los de amalgama',
          'En cualquiera, en lugar del tresillo',
        ]),
        why: `El ${deCompuesto} pone ${deCompuesto === 'dosillo' ? 'dos' : 'cuatro'} figuras en el sitio de tres, y tres es la división natural de la parte de un compás compuesto.`,
      },
      {
        prompt: '¿Cómo se indica en la partitura que un grupo es artificial?',
        choices: choices('Con su número encima o debajo, a menudo con un corchete', [
          'Con un puntillo detrás de cada figura',
          'Con una ligadura de prolongación',
          'Cambiando el compás',
        ]),
        why: 'El número dice cuántas figuras hay; el corchete, cuáles forman el grupo, cuando no van unidas por una barra.',
      },
      {
        prompt: 'En 6/8, ¿qué grupo cabe justo en una parte, la negra con puntillo?',
        choices: choices('Un dosillo de corcheas', [
          'Un tresillo de corcheas',
          'Un quintillo de semicorcheas',
          'Un seisillo de corcheas',
        ]),
        why: 'El dosillo de corcheas va en el sitio de tres corcheas, la negra con puntillo. El tresillo de corcheas y el quintillo de semicorcheas ocupan una negra, y el seisillo de corcheas, una blanca.',
      },
    ],
  };
}
