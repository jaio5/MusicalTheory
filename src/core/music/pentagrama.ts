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
import { LETTERS, type Letter, type SpelledNote } from './spelling';

export type Clave = 'sol' | 'fa';

/** Una nota escrita con su octava, en la numeración de siempre: el Do central es C4. */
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
  De ahí sale todo lo demás: un paso es una letra, y los pares son líneas.
*/
const PRIMERA_LINEA: Readonly<Record<Clave, number>> = {
  sol: 4 * 7 + LETTERS.indexOf('E'),
  fa: 2 * 7 + LETTERS.indexOf('G'),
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
  pasos más abajo: el mismo dibujo, una tercera más grave.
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
  const tabla = accidental === 'sharp' ? SOSTENIDOS_EN_SOL : BEMOLES_EN_SOL;
  const paso = tabla[letra];
  if (paso === undefined) {
    throw new RangeError(`No es una letra de nota: ${letra}.`);
  }
  return clave === 'sol' ? paso : paso - 2;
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

const ORDINALES = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta'] as const;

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

const CUANTAS = ['ninguna', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete'] as const;

/**
 * Todo el dibujo con palabras, para el `aria-label`: la clave, la armadura
 * contada y el sitio de cada nota. Nunca el nombre de una nota ni el de una
 * tonalidad, que es lo que se pregunta.
 */
export function describirPentagrama(pentagrama: PentagramaDibujado): string {
  const partes = [`Pentagrama en clave de ${pentagrama.clave}`];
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
  const cuantas = CUANTAS[dichas.length]!;
  const lista = dichas.map((dicha, i) => `la ${ORDINALES[i]!} ${dicha}`).join('; ');
  return `${cabecera}. ${cuantas.charAt(0).toUpperCase()}${cuantas.slice(1)} notas: ${lista}.`;
}
