/**
 * Los grados de una prosa, con su acorde al lado: «el V es mayor» pasa a «el V
 * (G#) es mayor».
 *
 * **Lo añade la aplicación, no el modelo**, y por eso es verdad por construcción:
 * el acorde sale de `resolveProgression` en la tonalidad puesta. El modelo de casa
 * contestaba bien en grados y se quedaba ahí —«los acordes que van bien son i, ii°,
 * III…», «el V es mayor porque…»— y quien toca de oído no sabe qué es un ii°: sabe
 * qué es un Bdim. El prompt no tiene sitio para pedirlo (`docs/AI.md`), y pedirlo
 * tampoco lo garantiza; escribirlo aquí sí.
 *
 * Una fórmula —«ii–V–I»— lleva su cadena entera detrás: «ii–V–I (Dm–G–C)». Y no se
 * repite lo que la frase ya dice: si los acordes ya están escritos en ella, se deja.
 */

import type { KeyMode } from './keys';
import type { PitchClass } from './notes';
import { degreesFor, resolveProgression, type DegreeSymbol } from './progressions';

/** Un grado escrito: alteración, número, especie de disminuido y una séptima. */
const GRADO =
  /(?<![\p{L}\p{N}#/])(b?(?:VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)°?(?:\/(?:VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i))?)(7)?(?![\p{L}\p{N}#°/])/gu;

/** Lo que une los grados de una fórmula: «ii–V–I», «IV → V». */
const UNION = /^\s*(?:[-–—→]|->)\s*$/u;

/**
 * «Lo vi claro»: el verbo, no el sexto grado. Un pronombre o un adverbio delante
 * de una «vi» minúscula dice que es el verbo.
 */
const ANTES_DEL_VERBO = /(?:^|[^\p{L}])(?:lo|la|los|las|le|les|me|te|se|ya|no|yo|que)\s+$/iu;

interface Leido {
  readonly inicio: number;
  readonly fin: number;
  readonly simbolo: string;
}

/** El acorde de un grado escrito en esta tonalidad, o nulo si no es uno de los suyos. */
function acordeDe(grado: string, septima: boolean, tonic: PitchClass, mode: KeyMode) {
  if (!(degreesFor(mode) as readonly string[]).includes(grado)) {
    return null;
  }
  const [acorde] = resolveProgression(tonic, mode, [grado as DegreeSymbol]);
  const simbolo = acorde!.symbol;
  if (!septima) {
    return simbolo;
  }
  // Solo la séptima que no admite duda: la de la dominante, que es la que se
  // escribe «V7». Un «ii7» o un «I7» se quedan sin cifrar antes que cifrarlos mal.
  return grado === 'V' || grado.startsWith('V/') ? `${simbolo}7` : null;
}

/** La frase en la que cae una posición, para ver si ya nombra los acordes. */
function fraseDe(texto: string, inicio: number, fin: number): string {
  const antes = texto.slice(0, inicio).search(/[.!?\n][^.!?\n]*$/u);
  const despues = texto.slice(fin).search(/[.!?\n]/u);
  return texto.slice(antes === -1 ? 0 : antes, despues === -1 ? texto.length : fin + despues);
}

/** Una tonalidad escrita: «C menor», «Do menor», «Si bemol mayor». */
const TONALIDAD_ESCRITA =
  /(?<![\p{L}#])([A-G]|do|re|mi|fa|sol|la|si)(?:\s*(#|b(?![\p{L}])|sostenido|bemol))?\s+(mayor|menor)(?![\p{L}])/giu;

const ALTURA_DE: Readonly<Record<string, number>> = {
  c: 0,
  do: 0,
  d: 2,
  re: 2,
  e: 4,
  mi: 4,
  f: 5,
  fa: 5,
  g: 7,
  sol: 7,
  a: 9,
  la: 9,
  b: 11,
  si: 11,
};

/**
 * Si la frase habla de otra tonalidad que la puesta: entonces sus grados son de
 * aquella, y cifrarlos en esta sería falso. «En C menor, un ii–V–i» en Do mayor
 * salía con «(Dm–G)», y el ii de Do menor es Ddim.
 */
function hablaDeOtra(frase: string, key: { tonic: PitchClass; mode: KeyMode }): boolean {
  return [...frase.matchAll(TONALIDAD_ESCRITA)].some(([, nota, alteracion, modo]) => {
    const subida = alteracion === '#' || alteracion?.toLowerCase() === 'sostenido' ? 1 : 0;
    const bajada = alteracion === 'b' || alteracion?.toLowerCase() === 'bemol' ? 1 : 0;
    const altura =
      (((ALTURA_DE[(nota as string).toLowerCase()]! + subida - bajada) % 12) + 12) % 12;
    return altura !== key.tonic || (modo!.toLowerCase() === 'mayor') !== (key.mode === 'major');
  });
}

/** Si el acorde ya está escrito en la frase, como cifrado entero. */
function yaLoDice(frase: string, simbolo: string): boolean {
  const escapado = simbolo.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}#])${escapado}(?![\\p{L}\\p{N}#])`, 'u').test(frase);
}

export function cifrarGrados(texto: string, key: { tonic: PitchClass; mode: KeyMode }): string {
  const leidos: Leido[] = [];
  for (const encontrado of texto.matchAll(GRADO)) {
    const [entero, grado, septima] = encontrado;
    const inicio = encontrado.index;
    // «(V)»: el grado ya va de aclaración de otra cosa, y otro paréntesis dentro
    // no se lee.
    if (
      (grado === 'vi' && ANTES_DEL_VERBO.test(texto.slice(0, inicio))) ||
      texto[inicio - 1] === '('
    ) {
      continue;
    }
    const simbolo = acordeDe(grado as string, septima !== undefined, key.tonic, key.mode);
    if (simbolo !== null) {
      leidos.push({ inicio, fin: inicio + entero.length, simbolo });
    }
  }

  // Las fórmulas, juntas: los grados seguidos que solo separa un guion o una flecha.
  const cadenas: Leido[][] = [];
  for (const leido of leidos) {
    const ultima = cadenas[cadenas.length - 1];
    const anterior = ultima?.[ultima.length - 1];
    if (anterior !== undefined && UNION.test(texto.slice(anterior.fin, leido.inicio))) {
      ultima!.push(leido);
    } else {
      cadenas.push([leido]);
    }
  }

  let resultado = texto;
  // De atrás adelante, para que las posiciones de lo que falta sigan valiendo.
  for (const cadena of cadenas.reverse()) {
    const primero = cadena[0]!;
    const fin = cadena[cadena.length - 1]!.fin;
    const frase = fraseDe(texto, primero.inicio, fin);
    if (hablaDeOtra(frase, key) || cadena.every((leido) => yaLoDice(frase, leido.simbolo))) {
      continue;
    }
    // Ni detrás de un paréntesis que ya abre: «el V (la dominante)» lo explica el
    // modelo, y meter otro delante lo partiría.
    if (/^\s*\(/u.test(resultado.slice(fin))) {
      continue;
    }
    const acordes = cadena.map((leido) => leido.simbolo).join('–');
    resultado = `${resultado.slice(0, fin)} (${acordes})${resultado.slice(fin)}`;
  }
  return resultado;
}
