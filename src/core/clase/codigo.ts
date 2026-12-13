/**
 * El código de una clase: ocho caracteres que se dictan en voz alta.
 *
 * **No es el secreto**: lo saben veinticinco niños y sus familias. El secreto de
 * cada alumno es su PIN; el código solo abre la lista de alias de su clase. Por
 * eso se guarda en claro y el profesor lo puede ver siempre.
 *
 * El alfabeto es el de Crockford, sin I, L, O ni U: 32 símbolos y ninguno que se
 * confunda con otro al leerlo en la pizarra. Son 32⁸ ≈ 1,1·10¹² códigos, y
 * recorrerlos a diez fallos por minuto no acaba nunca. Al leer lo que escribe
 * alguien se perdona lo que se confunde: la O es un cero y la I y la L son un uno.
 */

/** Los 32 símbolos, en el orden del alfabeto de Crockford. */
export const ALFABETO_DEL_CODIGO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Cuántos caracteres tiene un código, sin el guion. */
export const LARGO_DEL_CODIGO = 8;

const CODIGO_NORMALIZADO = new RegExp(`^[${ALFABETO_DEL_CODIGO}]{${LARGO_DEL_CODIGO}}$`);

/** Mayúsculas, sin espacios ni guiones, y lo que se confunde llevado a su cifra. */
function aSimbolos(texto: string): string {
  return texto.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

/**
 * El código tal y como se guarda, o nulo si lo escrito no puede ser un código.
 *
 * «k7qm-4xrt», «K7QM 4XRT» y «K7QM4XRT» son el mismo. Una U, que no está en el
 * alfabeto, lo deja en nulo: no se adivina qué quiso escribir.
 */
export function normalizarCodigo(texto: string): string | null {
  const simbolos = aSimbolos(texto);
  return CODIGO_NORMALIZADO.test(simbolos) ? simbolos : null;
}

/** Si un texto ya es un código guardado: ocho símbolos del alfabeto, sin guion. */
export function esCodigoNormalizado(texto: string): boolean {
  return CODIGO_NORMALIZADO.test(texto);
}

/** Cómo se enseña: `K7QM-4XRT`, en dos mitades que se dictan de una vez. */
export function formatearCodigo(codigo: string): string {
  return `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
}

/**
 * Lo que va escribiendo un niño, formateado según escribe: se quita lo que no es
 * del alfabeto, se corta en ocho y el guion aparece solo tras el cuarto.
 */
export function formatearAlEscribir(texto: string): string {
  const simbolos = [...aSimbolos(texto)]
    .filter((simbolo) => ALFABETO_DEL_CODIGO.includes(simbolo))
    .slice(0, LARGO_DEL_CODIGO)
    .join('');
  return simbolos.length > 4 ? formatearCodigo(simbolos) : simbolos;
}

/**
 * Un código nuevo. **El azar entra por parámetro**: el servidor pasa
 * `crypto.randomInt`, y aquí no se sabe de dónde sale, como el día en el resto
 * del dominio. `azar(tope)` devuelve un entero de `0` a `tope - 1`.
 */
export function generarCodigo(azar: (tope: number) => number): string {
  return Array.from(
    { length: LARGO_DEL_CODIGO },
    () => ALFABETO_DEL_CODIGO[azar(ALFABETO_DEL_CODIGO.length)],
  ).join('');
}
