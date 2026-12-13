/**
 * Los alias de los alumnos: lo que escribe el profesor en lugar del nombre.
 *
 * **Un alias y no el nombre completo**: el nombre real lo guarda el profesor en
 * su cuaderno, y aquí basta con algo que el niño reconozca en la lista de
 * «¿Quién eres?». El alumno no lo escribe, lo elige de esa lista, que es donde un
 * niño de ocho años se equivocaría.
 */

import { MAX_ALIAS } from './topes';

/** Lo que no se ve y no debe estar: controles y formatos invisibles (`\p{Cc}`, `\p{Cf}`). */
const INVISIBLE = /[\p{Cc}\p{Cf}]/gu;

/**
 * El alias limpio, o nulo si no vale: sin invisibles, con los espacios juntos y
 * recortados, y de 1 a `MAX_ALIAS` caracteres contados como se ven (puntos de
 * código, no unidades de UTF-16: una tilde compuesta no cuenta doble).
 */
export function limpiarAlias(texto: string): string | null {
  const limpio = texto.normalize('NFC').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  const largo = [...limpio].length;
  return largo >= 1 && largo <= MAX_ALIAS ? limpio : null;
}

/**
 * Con qué se compara si dos alias son el mismo: en minúsculas, como el índice
 * único de la base (`lower(alias)`). «Ana» y «ANA» en la misma clase serían dos
 * botones iguales en la lista.
 */
export function claveDelAlias(alias: string): string {
  return alias.toLowerCase();
}

/** Lo que sale de leer la caja de «un alumno por línea». */
export interface AliasLeidos {
  /** Los que valen, limpios y en el orden en que se escribieron. */
  readonly validos: readonly string[];
  /** Las líneas que pasan de `MAX_ALIAS`, tal cual, para enseñarlas. */
  readonly largos: readonly string[];
  /** Los que se repiten, una vez cada uno, como se escribieron la segunda vez. */
  readonly repetidos: readonly string[];
}

/**
 * Lee la caja de crear alumnos: una línea por alumno. Las líneas vacías no
 * cuentan; las demás se limpian, y una repetida —también con otras mayúsculas, o
 * con uno que ya está en la clase (`yaEstan`)— no entra dos veces.
 */
export function leerAliasDeLineas(texto: string, yaEstan: readonly string[] = []): AliasLeidos {
  const vistos = new Set(yaEstan.map(claveDelAlias));
  const validos: string[] = [];
  const largos: string[] = [];
  const repetidos: string[] = [];
  for (const linea of texto.split(/\r?\n/)) {
    if (linea.trim() === '') {
      continue;
    }
    const alias = limpiarAlias(linea);
    if (alias === null) {
      largos.push(linea.trim());
      continue;
    }
    const clave = claveDelAlias(alias);
    if (vistos.has(clave)) {
      if (!repetidos.some((uno) => claveDelAlias(uno) === clave)) {
        repetidos.push(alias);
      }
      continue;
    }
    vistos.add(clave);
    validos.push(alias);
  }
  return { validos, largos, repetidos };
}

/**
 * «Generar 12 plazas»: Alumno 01, Alumno 02… con dos cifras, para que se ordenen
 * bien en cualquier hoja de cálculo. `desde` sigue la numeración cuando ya hay
 * plazas.
 */
export function aliasDePlazas(cuantas: number, desde = 1): readonly string[] {
  return Array.from(
    { length: cuantas },
    (_, indice) => `Alumno ${String(desde + indice).padStart(2, '0')}`,
  );
}

const ORDEN = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

/**
 * La lista de alias para elegir, **por orden alfabético** y en español: la Ñ
 * después de la N, las tildes sin apartar a nadie y «Alumno 2» antes que «Alumno 10».
 * El orden alfabético es el único que no dice nada de nadie.
 */
export function aliasParaElegir(alumnos: readonly { readonly alias: string }[]): readonly string[] {
  return alumnos.map((alumno) => alumno.alias).sort(ORDEN.compare);
}

/** Ordena cualquier lista con alias por su alias, con el mismo orden que la de elegir. */
export function porAlias<T extends { readonly alias: string }>(lista: readonly T[]): readonly T[] {
  return [...lista].sort((a, b) => ORDEN.compare(a.alias, b.alias));
}
