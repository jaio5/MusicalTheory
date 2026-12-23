/**
 * El bajo de un acorde cuando no es su fundamental: una inversión, `C/E`.
 *
 * **Se guarda qué nota del acorde va abajo —la tercera, la quinta o la séptima—
 * y no qué altura es** ([adr/0281](../../../docs/adr/0281-un-bloque-guarda-su-bajo.md)).
 * Un bloque es un grado y no un acorde con nombre, así que al cambiar de
 * tonalidad, de modo o al subir la parte medio tono su bajo tiene que irse con
 * él: la tercera de un `IV` es La en Do y Si en Re. Guardando la altura, `C/E`
 * transportado a Re sería un `D/E`, que es otro acorde.
 *
 * Y por eso solo caben notas **del acorde**. Un `C/D` —un bajo que no es del
 * acorde— es otra cosa, con otro nombre en un libro de armonía, y no se escribe
 * aquí.
 */

import { notasDelAcorde } from './acorde-escrito';
import { normalizePitchClass, type PitchClass } from './notes';
import { spelledName } from './spelling';

/** Qué nota del acorde va en el bajo. Sin decirlo, la fundamental. */
export type BajoDelBloque = 'tercera' | 'quinta' | 'septima';

/** En el orden en que se ofrecen: el de las inversiones, primera, segunda y tercera. */
export const BAJOS: readonly BajoDelBloque[] = ['tercera', 'quinta', 'septima'];

export function esBajoDelBloque(value: unknown): value is BajoDelBloque {
  return typeof value === 'string' && (BAJOS as readonly string[]).includes(value);
}

/**
 * A cuántos semitonos de la fundamental puede estar cada una, la más corriente
 * primero. La tercera mayor va antes que la menor porque un `7#9` lleva las dos
 * alturas y su tercera es la mayor: la otra es la novena aumentada.
 */
const SEMITONOS: Readonly<Record<BajoDelBloque, readonly number[]>> = {
  tercera: [4, 3],
  quinta: [7, 6, 8],
  septima: [10, 11],
};

/** Los intervalos del acorde, contados desde su fundamental. */
function intervalosDe(root: PitchClass, notes: readonly PitchClass[]): number[] {
  return notes.map((nota) => normalizePitchClass(nota - root));
}

/**
 * La nota que va abajo, o nula si el acorde no lleva esa: una quinta sola o un
 * suspendido no tienen tercera, y una tríada no tiene séptima.
 *
 * Nula y no la fundamental a escondidas: quien pregunta decide, y lo que hace
 * todo el mundo es dejar el acorde en estado fundamental, como con una forma
 * fijada que ya no da su acorde (adr/0222).
 */
export function notaDelBajo(
  root: PitchClass,
  notes: readonly PitchClass[],
  bajo: BajoDelBloque,
): PitchClass | null {
  const suyos = intervalosDe(root, notes);
  const encontrado =
    SEMITONOS[bajo].find((semitonos) => suyos.includes(semitonos)) ??
    // La séptima disminuida está a nueve semitonos, donde otros acordes tienen
    // la sexta: solo es séptima con la quinta disminuida y sin la séptima menor.
    (bajo === 'septima' && suyos.includes(9) && suyos.includes(6) ? 9 : undefined);
  return encontrado === undefined ? null : normalizePitchClass(root + encontrado);
}

/** Los bajos que este acorde puede llevar, además de su fundamental. */
export function bajosPosibles(
  root: PitchClass,
  notes: readonly PitchClass[],
): readonly BajoDelBloque[] {
  return BAJOS.filter((bajo) => notaDelBajo(root, notes, bajo) !== null);
}

/** Qué nota del acorde es esta altura, o nula si es la fundamental o no es suya. */
export function bajoQueEs(
  root: PitchClass,
  notes: readonly PitchClass[],
  nota: PitchClass,
): BajoDelBloque | null {
  return BAJOS.find((bajo) => notaDelBajo(root, notes, bajo) === nota) ?? null;
}

/**
 * El nombre del bajo, con la letra que le toca en su acorde: la tercera de un
 * `E` es Sol sostenido y la de un `Cm` Mi bemol, que es lo que se escribe
 * detrás de la barra.
 */
export function nombreDelBajo(
  cifrado: string,
  root: PitchClass,
  notes: readonly PitchClass[],
  nota: PitchClass,
): string {
  const escrita = notasDelAcorde({ cifrado, root, notes }).find((una) => una.pitch === nota);
  /* v8 ignore next 3 -- quien llama ya sacó la nota de este acorde con `notaDelBajo` */
  if (escrita === undefined) {
    return cifrado;
  }
  return spelledName(escrita);
}

/** El cifrado con su bajo detrás de la barra: `C/E`. */
export function cifradoConBajo(
  cifrado: string,
  root: PitchClass,
  notes: readonly PitchClass[],
  nota: PitchClass,
): string {
  return `${cifrado}/${nombreDelBajo(cifrado, root, notes, nota)}`;
}

/** Cómo se dice cada bajo en pantalla. */
export const NOMBRE_DEL_BAJO: Readonly<Record<BajoDelBloque, string>> = {
  tercera: 'la tercera',
  quinta: 'la quinta',
  septima: 'la séptima',
};

/**
 * Lo que alguien teclea con una barra, partido en el acorde y su bajo.
 *
 * «C/E» es el acorde `C` con Mi abajo; «C/» sigue siendo `C` mientras se
 * termina de escribir. El bajo se devuelve como altura y sin comprobar: si es
 * del acorde lo dice `bajoQueEs` con el acorde ya leído.
 *
 * **La barra de «C6/9» no es la del bajo**: es la sexta con novena como viene en
 * los cancioneros, y se lee como `C69` antes de partir (adr/0294). «C6/9/E»
 * sigue siendo ese acorde con Mi abajo.
 */
export function partirElBajoEscrito(texto: string): {
  readonly acorde: string;
  /** La altura escrita detrás de la barra, o nula si no hay ninguna que se lea. */
  readonly bajo: PitchClass | null;
} {
  return partirPorLaBarra(texto.replace('6/9', '69'));
}

function partirPorLaBarra(texto: string): { acorde: string; bajo: PitchClass | null } {
  const barra = texto.indexOf('/');
  if (barra < 0) {
    return { acorde: texto, bajo: null };
  }
  const leida = /^([A-Ga-g])([#b]?)$/.exec(texto.slice(barra + 1).trim());
  if (leida === null) {
    return { acorde: texto.slice(0, barra), bajo: null };
  }
  const natural = NATURALES[leida[1]!.toUpperCase() as keyof typeof NATURALES];
  const alteracion = leida[2] === '#' ? 1 : leida[2] === 'b' ? -1 : 0;
  return {
    acorde: texto.slice(0, barra),
    bajo: normalizePitchClass(natural + alteracion),
  };
}

const NATURALES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const;
