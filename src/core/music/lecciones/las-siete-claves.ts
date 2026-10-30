/**
 * Las siete claves: sol en 2.ª, fa en 3.ª y 4.ª, y do en 1.ª, 2.ª, 3.ª y 4.ª.
 *
 * Curso: Elemental 3.º–4.º (do en 3.ª y do en 4.ª) y 1.º–2.º de Profesional (do en
 * 1.ª y 2.ª, fa en 3.ª).
 * Asignatura: lenguaje. Destreza: teoria.
 * Fuente: Decreto 159/2007 de la Comunitat Valenciana (Elementales: «iniciación a
 * do en 3.ª y do en 4.ª»), su concreción en el CPM de Elda (2024-25, Elementales
 * y Profesionales) y la prueba de acceso a 1.º de Profesional del CPM de Elche,
 * que lee en sol, fa en 4.ª, do en 3.ª y do en 4.ª.
 *
 * `clavesLesson` (lenguaje.ts) ya enseña la de sol y la de fa en 4.ª; aquí van
 * las siete y para qué sirve cada una. Lo dibujado son las dos de do que sabe
 * pintar `ui/Pentagrama`, con una nota de la tonalidad de quien estudia.
 */

import type { KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { lugarDelPaso, notaEnElTramo, pasoEnElPentagrama, type Clave } from '../pentagrama';
import {
  keyScale,
  keyTonic,
  letterAt,
  spelledName,
  spelledNote,
  type Letter,
  type SpelledNote,
} from '../spelling';
import { choices } from './comun';

interface DeLasSiete {
  readonly nombre: string;
  /** La letra de la primera línea: de ella sale todo lo demás, una letra por paso. */
  readonly primeraLinea: Letter;
  /** Quién la lee hoy, o la leía en la escritura antigua. */
  readonly quien: string;
  readonly antigua?: true;
}

const CLAVES: readonly DeLasSiete[] = [
  { nombre: 'sol en 2.ª', primeraLinea: 'E', quien: 'el violín' },
  { nombre: 'do en 3.ª', primeraLinea: 'F', quien: 'la viola' },
  { nombre: 'fa en 4.ª', primeraLinea: 'G', quien: 'el contrabajo' },
  { nombre: 'do en 4.ª', primeraLinea: 'D', quien: 'el tenor', antigua: true },
  { nombre: 'do en 1.ª', primeraLinea: 'C', quien: 'la soprano', antigua: true },
  { nombre: 'do en 2.ª', primeraLinea: 'A', quien: 'la mezzosoprano', antigua: true },
  { nombre: 'fa en 3.ª', primeraLinea: 'B', quien: 'el barítono', antigua: true },
];

/** El primer sitio del pentagrama, desde la primera línea, donde cae esa letra. */
function pasoDeLaLetra(clave: DeLasSiete, letra: Letter): number {
  return Array.from({ length: 7 }, (_, paso) => paso).find(
    (paso) => letterAt(clave.primeraLinea, paso) === letra,
  )!;
}

/** Las malas de leer: las letras de al lado, con la alteración que se ve dibujada. */
function vecinas(nota: SpelledNote): string[] {
  return [-1, 1, 2].map((salto) =>
    spelledName(spelledNote(letterAt(nota.letter, salto), nota.alter)),
  );
}

function dibujada(nota: SpelledNote, clave: Extract<Clave, 'do3' | 'do4'>, nombre: string) {
  const escrita = notaEnElTramo(nota, clave, 0);
  const lugar = lugarDelPaso(pasoEnElPentagrama(escrita, clave));
  return {
    prompt: '¿Qué nota es esta?',
    pentagrama: { clave, notas: [escrita] },
    choices: choices(spelledName(nota), vecinas(nota)),
    why: `En clave de ${nombre} la línea de la clave es el Do central. La nota va ${lugar}: contando desde ahí, es ${spelledName(nota)}${nota.alter === 0 ? '' : ', con la alteración que lleva delante'}.`,
  };
}

export function lasSieteClavesLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const tonica = keyTonic(tonic, mode);
  const dominante = keyScale(tonic, mode)[4]!;
  const giro = tonic + (mode === 'minor' ? 4 : 0);

  const preguntada = CLAVES[giro % CLAVES.length]!;
  const otras = CLAVES.filter((otra) => otra !== preguntada);

  const leida = CLAVES[(giro + 3) % CLAVES.length]!;
  const paso = pasoDeLaLetra(leida, tonica.letter);
  const letra = spelledNote(tonica.letter);

  return {
    points: [
      'Hay siete claves: sol en 2.ª; fa en 3.ª y en 4.ª; y do en 1.ª, 2.ª, 3.ª y 4.ª. Cada una da nombre a la línea en la que se escribe, y de ella se cuentan las demás.',
      'La de sol pone el Sol de encima del Do central (G4) en su línea; las de fa, el Fa de debajo (F3); las cuatro de do, el Do central (C4). Por eso una misma nota se escribe en otro sitio en cada clave.',
      'Sirven para que cada voz o instrumento escriba su registro dentro del pentagrama, sin líneas adicionales. Sol: violín, flauta, guitarra y voces agudas. Fa en 4.ª: violonchelo, contrabajo, fagot y la mano izquierda del piano. Do en 3.ª: la viola. Do en 4.ª: el agudo del violonchelo, del fagot y del trombón.',
      'En la escritura antigua cada voz tenía la suya: do en 1.ª la soprano, do en 2.ª la mezzosoprano, do en 3.ª la contralto, do en 4.ª el tenor y fa en 3.ª el barítono. Hoy se leen en las ediciones de entonces y para transportar: leer en otra clave cambia los nombres sin mover las notas.',
      'Para leer en una clave nueva se busca su línea y se cuenta una letra por paso. En do en 3.ª, la tercera línea es Do; el tercer espacio, Re, y la cuarta línea, Mi. En do en 4.ª, el Do sube a la cuarta línea y todo baja dos pasos.',
    ],
    exercises: [
      {
        // «de el violín» se contrae.
        prompt:
          `¿En qué clave se escribe la parte de ${preguntada.quien}${preguntada.antigua ? ' en la escritura antigua' : ''}?`.replace(
            ' de el ',
            ' del ',
          ),
        choices: choices(
          mayuscula(preguntada.nombre),
          [0, 1, 2].map((salto) => mayuscula(otras[(giro + salto * 2) % otras.length]!.nombre)),
        ),
        why: `${mayuscula(preguntada.quien)} ${preguntada.antigua ? 'leía' : 'lee'} en clave de ${preguntada.nombre}: con ella, su registro cabe en las cinco líneas.`,
      },
      {
        prompt: `En clave de ${leida.nombre}, ¿qué nota natural se escribe ${lugarDelPaso(paso)}?`,
        choices: choices(spelledName(letra), vecinas(letra)),
        why: `La primera línea de la clave de ${leida.nombre} es ${leida.primeraLinea}, y cada línea o espacio sube una letra: ${Array.from({ length: paso + 1 }, (_, i) => letterAt(leida.primeraLinea, i)).join(' · ')}.`,
      },
      {
        prompt: '¿Qué nota hay en la línea de cualquier clave de do?',
        choices: choices('El Do central (C4)', [
          'El Do de una octava más arriba (C5)',
          'El Do de una octava más abajo (C3)',
          'Depende de la línea en que vaya la clave',
        ]),
        why: 'Las cuatro claves de do ponen el Do central en su línea. Lo que cambia de una a otra es la línea, y con ella dónde caen las demás notas.',
      },
      {
        prompt: '¿Para qué sirve que haya tantas claves?',
        choices: choices(
          'Para que cada voz o instrumento escriba su registro sin líneas adicionales',
          [
            'Para cambiar de tonalidad sin cambiar la armadura',
            'Para indicar a qué velocidad se toca',
            'Porque cada clave hace sonar las notas en otra afinación',
          ],
        ),
        why: 'La clave no cambia cómo suena nada: solo dice qué nota es cada línea. Con la adecuada, un registro grave o agudo entra en las cinco líneas y se lee sin contar adicionales.',
      },
      // Al final, porque el repaso guarda posiciones.
      dibujada(tonica, 'do3', 'do en 3.ª'),
      dibujada(dominante, 'do4', 'do en 4.ª'),
    ],
  };
}

function mayuscula(texto: string): string {
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;
}
