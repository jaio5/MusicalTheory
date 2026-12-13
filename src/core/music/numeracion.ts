/**
 * Cómo se numeran las octavas en pantalla: la de conservatorio o la científica,
 * a elegir ([adr/0177](../../../docs/adr/0177-la-octava-se-escribe-como-elija-quien-toca.md)).
 *
 * Las dos cuentan lo mismo y se llevan una octava:
 *
 * - **conservatorio**: el Do central es Do3 y el La de 440 Hz, La3. Es la de los
 *   conservatorios españoles y la de Ableton, Logic, Cubase y Pro Tools.
 * - **científica**: el Do central es Do4 y el La de 440 Hz, La4. Es la de los
 *   libros en inglés y la de MuseScore.
 *
 * **Por dentro todo sigue en MIDI y en la científica** —`describePitch`,
 * `midiToOctave`, `NotaEscrita.octave`, lo que se guarda—, y la numeración se
 * aplica al escribir, igual que la notación (`notacion.ts`, adr/0163). Así no
 * cambia ninguna cuenta, ninguna semilla ni nada guardado: solo lo que se lee.
 *
 * Dos piezas, como allí: `conOctava`, para quien tiene la nota y su octava y la
 * pinta (el afinador, la partitura, una respuesta), y `octavasEn`, para un texto
 * del dominio que ya trae octavas escritas (una lección).
 */

/** `conservatorio` es Do central = Do3; `cientifica`, Do central = Do4. */
export type Numeracion = 'conservatorio' | 'cientifica';

/**
 * La de partida: la de conservatorio, que es la que se estudia en España y la
 * de los secuenciadores con los que se graba aquí. Saltarse la pregunta deja
 * esta.
 */
export const NUMERACION_DE_PARTIDA: Numeracion = 'conservatorio';

export interface OpcionDeNumeracion {
  readonly id: Numeracion;
  readonly nombre: string;
  /** Para quién es, en una línea. */
  readonly paraQuien: string;
}

export const NUMERACIONES: readonly OpcionDeNumeracion[] = [
  {
    id: 'conservatorio',
    nombre: 'De conservatorio',
    paraQuien: 'La de los conservatorios españoles, y la de Ableton, Logic, Cubase y Pro Tools.',
  },
  {
    id: 'cientifica',
    nombre: 'Científica',
    paraQuien: 'La de los libros en inglés y la de MuseScore.',
  },
];

/** Si algo es una de las dos numeraciones. Para leer lo guardado. */
export function esNumeracion(valor: unknown): valor is Numeracion {
  return valor === 'conservatorio' || valor === 'cientifica';
}

/**
 * La octava como se escribe en la numeración pedida, a partir de la científica,
 * que es la de dentro: en la de conservatorio, una menos.
 */
export function octavaEn(octavaCientifica: number, numeracion: Numeracion): number {
  return numeracion === 'cientifica' ? octavaCientifica : octavaCientifica - 1;
}

/**
 * Una nota con su octava, en la numeración pedida: `conOctava('A', 4,
 * 'conservatorio')` es `A3`. El nombre va como llegue —`F#`, `Bb`, `Sol`—; esta
 * pieza solo pone el número.
 */
export function conOctava(
  nombre: string,
  octavaCientifica: number,
  numeracion: Numeracion,
): string {
  return `${nombre}${octavaEn(octavaCientifica, numeracion)}`;
}

/*
  **Cómo escribe el dominio una octava dentro de un texto**: con la científica en
  subíndice, `C₄`. Un número normal detrás de una letra ya significa otra cosa en
  un cifrado —`C5` es un acorde de quinta, `D6` uno de sexta, `G7` uno de
  séptima—, así que convertir «C5» a ciegas cambiaría acordes por notas. El
  subíndice no lo usa ningún cifrado, y si alguna pantalla se olvidara de pasar
  el texto por aquí se leería `C₄`, que es la científica escrita como en los
  libros, y no un número equivocado.
*/
const SUBINDICES = '₀₁₂₃₄₅₆₇₈₉';
const MENOS_SUBINDICE = '₋';

/** Una nota con su octava científica marcada para un texto del dominio: `C₄`. */
export function octavaMarcada(nombre: string, octavaCientifica: number): string {
  const cifras = [...String(Math.abs(octavaCientifica))]
    .map((cifra) => SUBINDICES[Number(cifra)]!)
    .join('');
  return `${nombre}${octavaCientifica < 0 ? MENOS_SUBINDICE : ''}${cifras}`;
}

const OCTAVA_MARCADA = new RegExp(`(${MENOS_SUBINDICE}?)([${SUBINDICES}]+)`, 'gu');

/**
 * Un texto del dominio con sus octavas escritas en la numeración pedida: `el Do
 * central (C₄)` es `el Do central (C3)` en la de conservatorio y `(C4)` en la
 * científica. Lo demás no se toca, así que se puede pasar después por
 * `enNotacion`.
 */
export function octavasEn(texto: string, numeracion: Numeracion): string {
  return texto.replace(OCTAVA_MARCADA, (_, menos: string, cifras: string) => {
    const valor = Number([...cifras].map((cifra) => SUBINDICES.indexOf(cifra)).join(''));
    return String(octavaEn(menos === '' ? valor : -valor, numeracion));
  });
}
