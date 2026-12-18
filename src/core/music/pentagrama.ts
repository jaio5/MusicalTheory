/**
 * Lo que una pregunta dibuja en un pentagrama: la clave, las notas y la armadura.
 *
 * Son **datos, no un dibujo**. La lección dice qué nota va —con su letra, sus
 * alteraciones y su octava— y en qué clave, y `ui/Pentagrama` la pinta. Así la
 * lección sigue siendo una función pura de la tonalidad que se prueba sin un
 * navegador, y la cuenta que decide en qué línea cae cada nota vive aquí, donde
 * la prueba un test de `core/` y no un test de píxeles.
 *
 * La nota se escribe **por su letra**, como en `spelling.ts`: en un pentagrama
 * la altura no la da lo que suena sino la letra. Mi# y Fa suenan igual y van en
 * sitios distintos, y Dob4 se escribe en la línea del Do central aunque suene
 * como un Si3.
 */

import type { KeySignature } from './circle-of-fifths';
import { conOctava, type Numeracion } from './numeracion';
import { LETTERS, type Letter, type SpelledNote } from './spelling';

/**
 * Las claves que se leen: sol en segunda, fa en cuarta y las dos de do que pide
 * el Elemental de 3.º y 4.º y la prueba de acceso al Profesional, en tercera
 * (`do3`, la de la viola) y en cuarta (`do4`, la del violonchelo agudo y el
 * fagot). Y las tres que completan las siete, que se leen en 2.º del Profesional:
 * do en primera (`do1`), do en segunda (`do2`) y fa en tercera (`fa3`). Las de do
 * ponen el Do central, C4, en su línea; las de fa, el Fa de debajo, F3.
 */
export type Clave = 'sol' | 'fa' | 'do3' | 'do4' | 'do1' | 'do2' | 'fa3';

/** Cómo se dice cada clave, para el lector de pantalla y los enunciados. */
export const NOMBRE_DE_LA_CLAVE: Readonly<Record<Clave, string>> = {
  sol: 'clave de sol',
  fa: 'clave de fa',
  do3: 'clave de do en tercera',
  do4: 'clave de do en cuarta',
  do1: 'clave de do en primera',
  do2: 'clave de do en segunda',
  fa3: 'clave de fa en tercera',
};

/** La línea en la que se planta cada clave, contando como `pasoEnElPentagrama`. */
export const LINEA_DE_LA_CLAVE: Readonly<Record<Clave, number>> = {
  sol: 2,
  fa: 6,
  do3: 4,
  do4: 6,
  do1: 0,
  do2: 2,
  fa3: 4,
};

/**
 * Una nota escrita con su octava, **en la científica**: el Do central es C4. Es la
 * de dentro; la que se lee la pone `conOctava` (adr/0177).
 */
export interface NotaEscrita {
  readonly letter: Letter;
  /** Semitonos que la mueven sus alteraciones, como en `SpelledNote`. */
  readonly alter: number;
  readonly octave: number;
}

/** Lo que se dibuja junto a una pregunta. */
export interface PentagramaDibujado {
  readonly clave: Clave;
  /** De izquierda a derecha, una detrás de otra. Puede no haber ninguna. */
  readonly notas: readonly NotaEscrita[];
  /** Si va, se dibuja justo después de la clave. */
  readonly armadura?: KeySignature;
}

/*
  La primera línea de cada clave, contada en letras desde C0. La de sol es E4
  —la clave pone el Sol en la segunda— y la de fa, G2 —pone el Fa en la cuarta—.
  Las de do ponen C4 en su línea: en tercera la primera es F3, y en cuarta, D3.
  De ahí sale todo lo demás: un paso es una letra, y los pares son líneas.
*/
const PRIMERA_LINEA: Readonly<Record<Clave, number>> = {
  sol: 4 * 7 + LETTERS.indexOf('E'),
  fa: 2 * 7 + LETTERS.indexOf('G'),
  do3: 3 * 7 + LETTERS.indexOf('F'),
  do4: 3 * 7 + LETTERS.indexOf('D'),
  // Do en primera: la primera línea es el propio C4. En segunda, A3. Y la de fa
  // en tercera pone F3 en la tercera línea: la primera es B2.
  do1: 4 * 7 + LETTERS.indexOf('C'),
  do2: 3 * 7 + LETTERS.indexOf('A'),
  fa3: 2 * 7 + LETTERS.indexOf('B'),
};

/**
 * Dónde cae una nota: `0` es la primera línea, `1` el primer espacio y `8` la
 * quinta línea. Los pares son líneas y los impares, espacios; por debajo de cero
 * y por encima de ocho hacen falta líneas adicionales.
 */
export function pasoEnElPentagrama(nota: NotaEscrita, clave: Clave): number {
  return nota.octave * 7 + LETTERS.indexOf(nota.letter) - PRIMERA_LINEA[clave];
}

/**
 * La nota natural que cae en un paso: lo contrario de `pasoEnElPentagrama`. Es lo
 * que escribe quien pulsa una línea o un espacio, antes de ponerle alteración.
 */
export function notaDelPaso(paso: number, clave: Clave, alter = 0): NotaEscrita {
  const letras = PRIMERA_LINEA[clave] + paso;
  return { letter: LETTERS[((letras % 7) + 7) % 7]!, alter, octave: Math.floor(letras / 7) };
}

/**
 * Cómo se escribe una nota con su octava, en cifrado y en la numeración pedida:
 * `C4`, `F#3`, `Bb5` en la científica, una menos en la de conservatorio (adr/0177).
 */
export function nombreConOctava(nota: NotaEscrita, numeracion: Numeracion): string {
  return conOctava(
    `${nota.letter}${(nota.alter > 0 ? '#' : 'b').repeat(Math.abs(nota.alter))}`,
    nota.octave,
    numeracion,
  );
}

/** Si dos notas escritas son la misma: letra, alteración y octava. */
export function mismaNotaEscrita(una: NotaEscrita, otra: NotaEscrita): boolean {
  return una.letter === otra.letter && una.alter === otra.alter && una.octave === otra.octave;
}

/**
 * La nota escrita en el primer sitio, desde `desde` hacia arriba, donde cae su
 * letra: siete pasos seguidos tienen las siete letras, así que siempre hay uno.
 *
 * Es lo que deja a una lección decir «esta nota, encima del pentagrama» sin
 * echar la cuenta de octavas, que cambia de una letra a otra: el Sol encima de
 * la quinta línea es G5 y el La de la primera adicional ya es A5, pero el Do de
 * la segunda adicional es C6.
 */
export function notaEnElTramo(nota: SpelledNote, clave: Clave, desde: number): NotaEscrita {
  const absoluto = PRIMERA_LINEA[clave] + desde;
  const hueco = (LETTERS.indexOf(nota.letter) - (absoluto % 7) + 7) % 7;
  const letras = absoluto + hueco;
  return { letter: nota.letter, alter: nota.alter, octave: Math.floor(letras / 7) };
}

/** La nota que está `pasos` letras por encima, con la octava que le toque. */
export function notaEscritaArriba(
  abajo: NotaEscrita,
  arriba: SpelledNote,
  pasos: number,
): NotaEscrita {
  const letras = abajo.octave * 7 + LETTERS.indexOf(abajo.letter) + pasos;
  return { letter: arriba.letter, alter: arriba.alter, octave: Math.floor(letras / 7) };
}

/*
  Dónde va cada alteración de la armadura en clave de sol, por letra. No sale de
  una regla de octavas: es la costumbre de imprenta, que dibuja los sostenidos en
  zigzag sin bajar del pentagrama —el Fa arriba, en la quinta línea, y no en el
  primer espacio— y los bemoles igual desde el Si. En clave de fa va todo dos
  pasos más abajo: el mismo dibujo, una tercera más grave. En do en tercera, un
  paso más abajo que en sol para todo.

  **La de do en cuarta es la única que no copia el dibujo.** Los bemoles sí, un
  paso más arriba que en sol; pero el Fa sostenido de arriba caería encima del
  pentagrama, así que la imprenta empieza abajo, en la segunda línea, y sube en
  zigzag desde ahí (Fa3, Do4, Sol3, Re4, La3, Mi4, Si3).
*/
const SOSTENIDOS_EN_SOL: Readonly<Record<string, number>> = {
  F: 8,
  C: 5,
  G: 9,
  D: 6,
  A: 3,
  E: 7,
  B: 4,
};
const SOSTENIDOS_EN_DO4: Readonly<Record<string, number>> = {
  F: 2,
  C: 6,
  G: 3,
  D: 7,
  A: 4,
  E: 8,
  B: 5,
};
const BEMOLES_EN_SOL: Readonly<Record<string, number>> = {
  B: 4,
  E: 7,
  A: 3,
  D: 6,
  G: 2,
  C: 5,
  F: 1,
};

/** Dónde se escribe en la armadura la alteración de esa letra. */
export function pasoDeLaArmadura(
  letra: string,
  accidental: KeySignature['accidental'],
  clave: Clave,
): number {
  const sostenidosDo4 = clave === 'do4' && accidental === 'sharp';
  const tabla = sostenidosDo4
    ? SOSTENIDOS_EN_DO4
    : accidental === 'sharp'
      ? SOSTENIDOS_EN_SOL
      : BEMOLES_EN_SOL;
  const paso = tabla[letra];
  if (paso === undefined) {
    throw new RangeError(`No es una letra de nota: ${letra}.`);
  }
  if (sostenidosDo4) {
    return paso;
  }
  // Las tres del Profesional se leen sin armadura: dónde cae cada alteración en
  // ellas no está escrito aquí, y antes que inventarlo, no se dibuja.
  const desplazamiento: Readonly<Partial<Record<Clave, number>>> = {
    sol: 0,
    fa: -2,
    do3: -1,
    do4: 1,
  };
  const mueve = desplazamiento[clave];
  if (mueve === undefined) {
    throw new RangeError(`La ${NOMBRE_DE_LA_CLAVE[clave]} no lleva armadura aquí.`);
  }
  return paso + mueve;
}

const LUGARES = [
  'la primera línea',
  'el primer espacio',
  'la segunda línea',
  'el segundo espacio',
  'la tercera línea',
  'el tercer espacio',
  'la cuarta línea',
  'el cuarto espacio',
  'la quinta línea',
] as const;

const ORDINALES = [
  'primera',
  'segunda',
  'tercera',
  'cuarta',
  'quinta',
  'sexta',
  'séptima',
  'octava',
] as const;

/** La primera, la segunda… y de la novena en adelante, con su número: «la 9.ª». */
function ordinal(indice: number): string {
  return ORDINALES[indice] ?? `${indice + 1}.ª`;
}

/**
 * El sitio de un paso dicho con palabras: «en el tercer espacio», «debajo de la
 * segunda línea adicional por debajo».
 *
 * Es lo que lee quien no ve el dibujo, y por eso dice **el sitio y no la nota**:
 * la pregunta es justamente qué nota hay ahí. Con el sitio se contesta lo mismo
 * que mirando, contando líneas, y sin él no se podría contestar.
 */
export function lugarDelPaso(paso: number): string {
  if (paso >= 0 && paso <= 8) {
    return `en ${LUGARES[paso]}`;
  }
  if (paso === -1) {
    return 'debajo de la primera línea';
  }
  if (paso === 9) {
    return 'encima de la quinta línea';
  }
  const abajo = paso < 0;
  const lejos = abajo ? -paso : paso - 8;
  const linea = ORDINALES[Math.floor(lejos / 2) - 1]!;
  const adicional = `la ${linea} línea adicional ${abajo ? 'por debajo' : 'por encima'}`;
  if (lejos % 2 === 0) {
    return `en ${adicional}`;
  }
  return `${abajo ? 'debajo' : 'encima'} de ${adicional}`;
}

function alteracionDicha(alter: number): string {
  const cuantas = Math.abs(alter);
  if (cuantas === 0) {
    return '';
  }
  const signo = alter > 0 ? 'sostenido' : 'bemol';
  return cuantas === 1 ? `, con ${signo}` : `, con doble ${signo}`;
}

const CUANTAS = [
  'ninguna',
  'una',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
] as const;

/**
 * Todo el dibujo con palabras, para el `aria-label`: la clave, la armadura
 * contada y el sitio de cada nota. Nunca el nombre de una nota ni el de una
 * tonalidad, que es lo que se pregunta.
 */
export function describirPentagrama(pentagrama: PentagramaDibujado): string {
  const partes = [`Pentagrama en ${NOMBRE_DE_LA_CLAVE[pentagrama.clave]}`];
  const armadura = pentagrama.armadura;
  if (armadura !== undefined) {
    const n = armadura.letters.length;
    const signo = armadura.accidental === 'sharp' ? 'sostenido' : 'bemol';
    partes.push(
      n === 0
        ? 'sin alteraciones en la armadura'
        : `con ${n === 1 ? 'un' : CUANTAS[n]} ${n === 1 ? signo : signo === 'bemol' ? 'bemoles' : 'sostenidos'} en la armadura`,
    );
  }
  const { notas, clave } = pentagrama;
  const dichas = notas.map(
    (nota) => `${lugarDelPaso(pasoEnElPentagrama(nota, clave))}${alteracionDicha(nota.alter)}`,
  );
  const cabecera = partes.join(', ');
  if (dichas.length === 0) {
    return `${cabecera}.`;
  }
  if (dichas.length === 1) {
    return `${cabecera}. Una nota ${dichas[0]}.`;
  }
  // Leer deprisa enseña al final las ocho a la vez, y un dictado puede llevar más.
  const cuantas: string = CUANTAS[dichas.length] ?? String(dichas.length);
  const lista = dichas.map((dicha, i) => `la ${ordinal(i)} ${dicha}`).join('; ');
  return `${cabecera}. ${cuantas.charAt(0).toUpperCase()}${cuantas.slice(1)} notas: ${lista}.`;
}
