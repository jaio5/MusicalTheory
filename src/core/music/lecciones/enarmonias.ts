/**
 * Las tonalidades enarmónicas y las notas con doble alteración.
 *
 * Curso: Elemental 4.º (armadura de todas las tonalidades; la enarmonía de notas
 * viene de 2.º).
 * Asignatura: lenguaje. Destreza: teoria.
 * Fuente: Decreto 159/2007 de la Comunitat Valenciana (Elementales), en su
 * concreción del CPM de Elda (2024-25), y el test de teoría de la prueba de
 * acceso a 1.º de Profesional del CPM de Elche, que pregunta la enarmonía.
 *
 * La enarmonía de **una nota** ya la enseñan `notasLesson` (lenguaje.ts) y
 * `cromaticaLesson` (lenguaje moderno), y la de los intervalos,
 * `intervalos-alterados.ts`. Aquí va la de las tonalidades: qué armadura tendría
 * la de quien estudia escrita con las otras letras, y por qué se elige una.
 */

import { keySignature, relativeMajor, relativeMinor } from '../circle-of-fifths';
import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { keyTonic, spellAt, spelledName } from '../spelling';
import { choices } from './comun';

function modo(mode: KeyMode): string {
  return mode === 'major' ? 'mayor' : 'menor';
}

function alteraciones(cuantas: number, sostenidos: boolean): string {
  const signo = sostenidos ? 'sostenido' : 'bemol';
  return cuantas === 1
    ? `un ${signo}`
    : `${cuantas} ${signo === 'bemol' ? 'bemoles' : 'sostenidos'}`;
}

/** «lleva cinco sostenidos», «no lleva alteraciones». */
function lleva(cuantas: number, sostenidos: boolean): string {
  return cuantas === 0 ? 'no lleva alteraciones' : `lleva ${alteraciones(cuantas, sostenidos)}`;
}

/** Las seis parejas que se usan de verdad: ninguna de las dos pasa de siete alteraciones. */
const PARES: readonly { menos: string; mas: string; n: number }[] = [
  { menos: 'B mayor', mas: 'Cb mayor', n: 5 },
  { menos: 'Db mayor', mas: 'C# mayor', n: 5 },
  { menos: 'G# menor', mas: 'Ab menor', n: 5 },
  { menos: 'Bb menor', mas: 'A# menor', n: 5 },
  { menos: 'F# mayor', mas: 'Gb mayor', n: 6 },
  { menos: 'D# menor', mas: 'Eb menor', n: 6 },
];

const DOBLES: readonly { nota: string; igual: string; malas: readonly [string, string, string] }[] =
  [
    { nota: 'F##', igual: 'G', malas: ['F#', 'A', 'E'] },
    { nota: 'Bbb', igual: 'A', malas: ['Bb', 'G', 'B'] },
    { nota: 'C##', igual: 'D', malas: ['C#', 'E', 'C'] },
    { nota: 'Ebb', igual: 'D', malas: ['Eb', 'C', 'E'] },
    { nota: 'G##', igual: 'A', malas: ['G#', 'B', 'G'] },
    { nota: 'Abb', igual: 'G', malas: ['Ab', 'F', 'A'] },
  ];

export function enarmoniasLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const clave = keyName(tonic, mode);
  const tonica = keyTonic(tonic, mode);
  const firma = keySignature(tonic, mode);
  const n = firma.letters.length;
  // Do mayor y La menor, sin alteraciones, se cuentan del lado de los sostenidos.
  const conSostenidos = firma.accidental === 'sharp';
  const otraTonica = spellAt(tonica, conSostenidos ? 1 : -1, 0);
  const otra = `${spelledName(otraTonica)} ${modo(mode)}`;
  const m = 12 - n;
  const teorica = m > 7;

  const giro = tonic + (mode === 'minor' ? 2 : 0);
  const relativa =
    mode === 'major'
      ? keyName(relativeMinor(tonic), 'minor')
      : keyName(relativeMajor(tonic), 'major');
  const unTonoArriba = `${spelledName(spellAt(tonica, 1, 2))} ${modo(mode)}`;
  const homonima = `${spelledName(tonica)} ${modo(mode === 'major' ? 'minor' : 'major')}`;

  const cuentas = [n, m + 1, m - 1, 7, 5, 4]
    .filter((cuantas, indice, todas) => cuantas !== m && todas.indexOf(cuantas) === indice)
    .slice(0, 3)
    .map(String);

  const par = PARES[giro % PARES.length]!;
  const conMenos = PARES.filter((pareja) => pareja.n === 5)[giro % 4]!;
  const doble = DOBLES[giro % DOBLES.length]!;

  return {
    points: [
      'Dos tonalidades son enarmónicas cuando suenan igual y se escriben con otras letras: B mayor y Cb mayor, F# mayor y Gb mayor, C# mayor y Db mayor. En menor, G# y Ab, D# y Eb, A# y Bb.',
      'Sus armaduras suman doce alteraciones, una por cada semitono de la octava: B mayor lleva cinco sostenidos y Cb mayor, siete bemoles. De dos enarmónicas se suele escribir la que lleva menos; con seis y seis, F# y Gb mayor se usan las dos.',
      `${clave} ${lleva(n, conSostenidos)}. Escrita con las otras letras sería ${otra}, con ${alteraciones(m, !conSostenidos)}${teorica ? ': una tonalidad teórica, que pide dobles alteraciones y no se usa' : ''}.`,
      'Las dobles alteraciones mueven la nota dos semitonos: F## suena como G y Bbb, como A. Por eso una nota natural tiene dos enarmónicas: G es también F## y Abb.',
    ],
    exercises: [
      {
        prompt: `¿Qué tonalidad suena igual que ${clave} y se escribe con otras letras?`,
        choices: choices(otra, [homonima, relativa, unTonoArriba]),
        why: `La tónica ${spelledName(tonica)} suena igual que ${spelledName(otraTonica)}, y el modo no cambia: ${otra}. ${relativa} es su relativa: comparte armadura, pero no suena igual.`,
      },
      {
        prompt: `${clave} ${lleva(n, conSostenidos)}. ¿Cuántos ${conSostenidos ? 'bemoles' : 'sostenidos'} llevaría ${otra}?`,
        choices: choices(String(m), cuentas),
        why: `Las armaduras de dos enarmónicas suman doce: ${n} más ${m}.${teorica ? ` Pasa de siete, así que ${otra} necesitaría dobles alteraciones: es teórica.` : ''}`,
      },
      {
        prompt: '¿Cuántas alteraciones suman las armaduras de dos tonalidades enarmónicas?',
        choices: choices('Doce', ['Siete', 'Catorce', 'Ocho']),
        why: 'Doce, una por cada semitono de la octava: cinco sostenidos y siete bemoles, o seis y seis.',
      },
      {
        prompt: '¿Cuál de estas parejas son tonalidades enarmónicas?',
        choices: choices(`${par.menos} y ${par.mas}`, [
          'C mayor y A menor',
          'D mayor y D menor',
          'G mayor y D mayor',
        ]),
        why: `${par.menos} y ${par.mas} suenan igual con otras letras: ${par.n} y ${12 - par.n} alteraciones. C mayor y A menor son relativas; D mayor y D menor, homónimas, y G y D mayor, vecinas.`,
      },
      {
        prompt: `¿Por qué se escribe más ${conMenos.menos} que ${conMenos.mas}?`,
        choices: choices('Porque lleva menos alteraciones: cinco frente a siete', [
          'Porque suena distinto',
          'Porque las tonalidades de siete alteraciones no existen',
          'Porque los sostenidos se leen siempre mejor que los bemoles',
        ]),
        why: `Las dos suenan igual. ${conMenos.menos} lleva cinco alteraciones y ${conMenos.mas}, siete: se lee mejor la de menos, aunque las dos existen.`,
      },
      {
        prompt: `¿Qué nota natural suena igual que ${doble.nota}?`,
        choices: choices(doble.igual, doble.malas),
        why: `La doble alteración mueve ${doble.nota.charAt(0)} dos semitonos: ${doble.nota} suena como ${doble.igual}.`,
      },
    ],
  };
}
