/**
 * Cómo se nombran las notas en pantalla: Do-Re-Mi o C-D-E, a elegir.
 *
 * **El dominio sigue escribiendo con letras** —`spelling.ts`, las lecciones, el
 * glosario—, y la conversión se hace al pintar. Es la decisión que sostiene el
 * fichero
 * ([adr/0163](../../../docs/adr/0163-las-notas-se-nombran-como-elija-cada-uno.md)):
 * con letras dentro, un cifrado se lee, se transporta y se compara con una
 * expresión regular, y los cientos de pruebas que comprueban grafías por letra
 * —E# en Fa# mayor, F## en Sol# menor— siguen valiendo. Reescribir cada lección
 * para que reciba la notación habría tocado las 48 y todas sus pruebas por un
 * cambio que es de pintura.
 *
 * Dos piezas: `nombreDeNota`, para quien tiene la nota y la pinta suelta (el
 * mástil, una ficha), y `enNotacion`, para el texto ya escrito (un enunciado, una
 * opción, un porqué).
 */

import type { SpelledNote } from './spelling';
import { spelledName } from './spelling';

/** `latina` es Do-Re-Mi; `anglosajona`, C-D-E. */
export type Notacion = 'latina' | 'anglosajona';

/**
 * La de partida: la que la aplicación ha escrito siempre, para no cambiarle a
 * nadie la pantalla sin haberlo pedido. Elegir la latina es un clic.
 */
export const NOTACION_DE_PARTIDA: Notacion = 'anglosajona';

export const NOTACIONES: readonly { readonly id: Notacion; readonly nombre: string }[] = [
  { id: 'latina', nombre: 'Do-Re-Mi' },
  { id: 'anglosajona', nombre: 'C-D-E' },
];

const SOLFEO: Readonly<Record<string, string>> = {
  C: 'Do',
  D: 'Re',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si',
};

/** Si algo es una de las dos notaciones. Para leer lo guardado. */
export function esNotacion(valor: unknown): valor is Notacion {
  return valor === 'latina' || valor === 'anglosajona';
}

/**
 * El nombre de una nota en la notación pedida: `F#` o `Fa#`, `Bb` o `Sib`.
 *
 * Acepta la nota escrita (`SpelledNote`) o su nombre ya escrito con letra
 * (`'F#'`, `'Bbb'`). Las alteraciones se quedan como están —`#` y `b`—, que es
 * como se escriben también en Do-Re-Mi en una hoja de acordes.
 */
export function nombreDeNota(nota: SpelledNote | string, notacion: Notacion): string {
  const nombre = typeof nota === 'string' ? nota : spelledName(nota);
  if (notacion === 'anglosajona') {
    return nombre;
  }
  const solfeo = SOLFEO[nombre.charAt(0)];
  return solfeo === undefined ? nombre : `${solfeo}${nombre.slice(1)}`;
}

/*
  Qué es una nota dentro de un texto.

  Una letra de la A a la G en mayúscula, que no siga a otra letra, con sus
  alteraciones (`#`, `b`), y detrás nada que la haga palabra: lo que sigue o no es
  una letra, o es el principio de un cifrado (`m`, `maj`, `dim`, `aug`, `sus`,
  `add`) seguido de algo que tampoco es letra. Así «Am7», «Bbmaj7», «F#m», «C/E»,
  «G7b9» y «Esus4» son notas, y «Do», «En», «Abajo», «Bien» o «Cada» no.

  El caso difícil es la «A» sola: en español es también una preposición, y
  empieza frases («A la dominante…»). Se toma por nota solo si detrás no viene una
  palabra en minúscula, salvo las que acompañan a una nota en las lecciones
  —«A mayor», «A y B», «A es…»—.
*/
const NOTA = /(?<![\p{L}\p{N}])([A-G])([#b]*)(?=(?:maj|min|dim|aug|sus|add|m)?(?![\p{L}]))/gu;

/** Las palabras que pueden seguir a una «A» que es nota, y no preposición. */
const TRAS_UNA_A_QUE_ES_NOTA = new Set([
  'mayor',
  'menor',
  'y',
  'e',
  'o',
  'u',
  'es',
  'era',
  'son',
  'sostenido',
  'bemol',
  'natural',
  'suena',
  'sube',
  'baja',
  'queda',
  'va',
]);

/**
 * Un texto con las notas pasadas a la notación pedida.
 *
 * En C-D-E lo deja como está, que es como lo escribe el dominio. En Do-Re-Mi
 * cambia cada nota —también dentro de un cifrado: `Am7` es `Lam7`, `C/E` es
 * `Do/Mi`— y quita lo que se queda repetido: las lecciones dicen a veces «Do (C)»
 * para enseñar las dos, y en Do-Re-Mi eso sería «Do (Do)».
 */
export function enNotacion(texto: string, notacion: Notacion): string {
  if (notacion === 'anglosajona') {
    return texto;
  }
  const cambiado = texto.replace(
    NOTA,
    (encontrado, letra: string, alteraciones: string, sitio: number) => {
      if (letra === 'A' && alteraciones === '' && esPreposicion(texto.slice(sitio + 1))) {
        return encontrado;
      }
      return `${SOLFEO[letra]!}${alteraciones}`;
    },
  );
  return cambiado.replace(/\b(Do|Re|Mi|Fa|Sol|La|Si)([#b]*) \(\1\2\)/g, '$1$2');
}

/** Si lo que sigue a una «A» la hace preposición: una palabra en minúscula que no acompaña a notas. */
function esPreposicion(despues: string): boolean {
  const palabra = /^ ([a-záéíóúñü]+)/u.exec(despues)?.[1];
  return palabra !== undefined && !TRAS_UNA_A_QUE_ES_NOTA.has(palabra);
}
