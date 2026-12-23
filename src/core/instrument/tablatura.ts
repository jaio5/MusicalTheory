/**
 * La tablatura de una lista de acordes: qué digitación se coge en cada uno.
 *
 * Es lo que necesita quien no lee partitura y tiene la guitarra en las manos:
 * los acordes que propone una idea, escritos como se tocan. El ritmo de la mano
 * derecha va aparte, en `rasgueo.ts`; aquí solo se decide **la mano izquierda**.
 *
 * ## La mano quieta
 *
 * No se coge la primera digitación de cada acorde por separado. Cada una es la
 * mejor **sola**, y en fila pueden obligar a saltar: un acorde que solo sale bien
 * con cejilla en el 7 entre dos al aire es un viaje de ida y vuelta por el mástil
 * en medio compás. Se toman las mejores de `chordVoicings` y una búsqueda por
 * programación dinámica elige la fila entera que menos cuesta, sumando:
 *
 * - lo que cada forma pierde frente a la mejor de su acorde (su `score`),
 * - la cejilla, que cansa aunque el `score` ya la descuente un poco,
 * - y el salto de la mano de un acorde al siguiente, traste a traste.
 *
 * Con un acorde solo, o con todos al aire, sale lo mismo que la primera forma de
 * cada uno: la búsqueda solo cambia algo cuando la mano saltaría.
 *
 * ## El capo
 *
 * Con capo, **los trastes se cuentan desde él** y cada acorde dice con qué forma
 * se coge: la D con el capo en el 2 es la forma de C, `x32010`. El cifrado sigue
 * siendo el que suena, el que se canta con los demás; la forma va aparte
 * (`cifradoDeLaForma`).
 */

import { blockChord } from '../music/arrangement';
import { parseChordSymbol } from '../music/chord-symbols';
import type { BajoDelBloque } from '../music/bajo';
import type { EspecieDeBloque } from '../music/chords';
import type { KeyMode } from '../music/keys';
import type { Accidental, PitchClass } from '../music/notes';
import type { DegreeSymbol } from '../music/progressions';
import { capoEnSuSitio, type FormaFijada } from '../music/song';
import { STANDARD_TUNING, type GuitarString } from './guitar';
import {
  cejillaDe,
  chordVoicings,
  cifradoDesdeElCapo,
  relativeIntervals,
  voicingToText,
  type Cejilla,
  type Voicing,
} from './voicings';

/** Un acorde con lo que dura: lo que entra en la tablatura. */
export interface AcordeATocar {
  /** El cifrado tal como se enseña, sin recalcularlo: el de la salida o el del bloque. */
  readonly cifrado: string;
  readonly root: PitchClass;
  readonly notes: readonly PitchClass[];
  /** En pulsos; más de cero. */
  readonly pulsos: number;
  /**
   * La forma que eligió quien toca, si eligió alguna (adr/0222). Vale mientras
   * sea una de las candidatas de este acorde; si no, se elige como siempre.
   */
  readonly forma?: FormaFijada | null;
  /** La nota que va abajo, si el acorde está invertido (adr/0281). */
  readonly bajo?: PitchClass;
}

/**
 * Un acorde escrito con letras —«F#m7», «Bb»—, o nulo si no se reconoce.
 *
 * Nulo y no una excepción: quien lo llama decide si lo salta o lo dice, como con
 * `parseChordSymbol`.
 */
export function acordeDeCifrado(cifrado: string, pulsos: number): AcordeATocar | null {
  const leido = parseChordSymbol(cifrado);
  if (leido === null) {
    return null;
  }
  return { cifrado: leido.symbol, root: leido.root, notes: leido.notes, pulsos };
}

/**
 * Un acorde escrito como grado de una tonalidad, con su especie si la lleva.
 *
 * Pasa por `blockChord`, el mismo que cifra los bloques de la canción, para que el
 * acorde de la tablatura no pueda llamarse distinto del de la tira.
 */
export function acordeDeGrado(
  tonic: PitchClass,
  mode: KeyMode,
  paso: {
    readonly degree: DegreeSymbol;
    readonly especie?: EspecieDeBloque | null;
    readonly beats: number;
    readonly forma?: FormaFijada | null;
    readonly bajo?: BajoDelBloque | null;
  },
): AcordeATocar {
  const acorde = blockChord(tonic, mode, {
    degree: paso.degree,
    ...(paso.especie ? { especie: paso.especie } : {}),
    ...(paso.bajo ? { bajo: paso.bajo } : {}),
  });
  return {
    cifrado: acorde.symbol,
    root: acorde.root,
    notes: acorde.notes,
    pulsos: paso.beats,
    ...(paso.forma ? { forma: paso.forma } : {}),
    ...(acorde.bass === undefined ? {} : { bajo: acorde.bass }),
  };
}

/** Un acorde ya colocado en el tiempo y en el mástil. */
export interface AcordeDigitado {
  /** En pulsos desde el principio. */
  readonly inicio: number;
  readonly pulsos: number;
  readonly cifrado: string;
  /** La fundamental y las notas, para escribirlo en partitura sin volver a leer el cifrado. */
  readonly root: PitchClass;
  readonly notes: readonly PitchClass[];
  /**
   * Traste por cuerda, de la sexta a la primera, con `null` en las mudas. Nulo
   * entero si el acorde no cabe en una mano con esta afinación y este capo: con
   * la estándar y sin capo no pasa con ningún cifrado de los que se leen, y con
   * el capo en el 9 pasa con muchos (no queda mástil).
   */
  readonly trastes: readonly (number | null)[] | null;
  /** Dónde está la mano: cero en la primera posición, si no el traste del índice. */
  readonly posicion: number;
  readonly cejilla: Cejilla | null;
  /** El nombre de la forma, «Al aire» o «5.ª posición con cejilla». */
  readonly forma: string | null;
  /**
   * Con capo, el acorde que dibuja la mano contado desde él: la D con el capo en
   * el 2 se coge con la forma de C. Nulo sin capo, que la forma y lo que suena
   * se llaman igual.
   */
  readonly cifradoDeLaForma: string | null;
}

export interface Tablatura {
  /** La afinación sin capo: lo que suena es cada cuerda más `capo`, más su traste. */
  readonly afinacion: readonly GuitarString[];
  /** El traste del capo, o cero. Los `trastes` de los acordes se cuentan desde él. */
  readonly capo: number;
  readonly pulsosPorCompas: number;
  /** Cuántos compases ocupan los acordes, contando el último aunque vaya a medias. */
  readonly compases: number;
  readonly acordes: readonly AcordeDigitado[];
}

export interface OpcionesDeTablatura {
  readonly pulsosPorCompas?: number;
  readonly afinacion?: readonly GuitarString[];
  /** Cuántas formas de cada acorde entran en la búsqueda. */
  readonly candidatas?: number;
  /** El traste del capo. Sin él, cero. */
  readonly capo?: number;
  /**
   * Cómo se nombran las formas con capo: la alteración de la tonalidad que queda
   * debajo del capo (`cifradoDesdeElCapo`).
   */
  readonly alteracionDeLasFormas?: Accidental;
}

/**
 * Lo que cuesta un traste de salto de la mano, en las mismas unidades que el
 * `score` de una forma.
 *
 * El `score` ya resta algo por cada traste que la mano sube, lo justo para que
 * una cejilla prefiera el traste más bajo; esto suma lo que cuesta **moverse**,
 * que es otra cosa: dos acordes en el 5 seguidos no cansan, uno en el 5 entre dos
 * al aire sí.
 */
const SALTO = 1.5;

/**
 * Los trastes que la mano se mueve sin que cueste: abarca cuatro, así que ir del
 * aire a una cejilla en el 2 (de E a F#m 244222) no es un viaje. Contándolos, la
 * búsqueda cambiaba la F#m de cejilla, la de cualquier libro, por 20422x.
 */
const SALTO_LIBRE = 2;

/**
 * Lo que cansa una cejilla, encima de lo poco que ya la descuenta el `score`.
 * Poco: lo justo para desempatar con una forma igual de buena sin ella.
 */
const CEJILLA = 0.5;

/** Las formas que se miran de cada acorde: las mismas seis que enseña el panel del acorde. */
const CANDIDATAS = 6;

/**
 * Dónde está la mano para una forma.
 *
 * Una forma al aire —con cuerdas sueltas y nada por encima del cuarto traste—
 * se coge en la primera posición aunque su traste más bajo sea el 2 (G 320003):
 * la mano no se mueve entre G, C y Em, y contarlas en el 2, el 1 y el 2 se
 * inventaría saltos que no hay.
 */
export function posicionDeLaMano(voicing: Pick<Voicing, 'frets' | 'position'>): number {
  const pisados = voicing.frets.filter((traste): traste is number => traste !== null && traste > 0);
  const alAire = voicing.frets.some((traste) => traste === 0);
  if (pisados.length === 0 || (alAire && Math.max(...pisados) <= 4)) {
    return 0;
  }
  return voicing.position;
}

/** Las formas candidatas de un acorde, y si con todas sus notas no cabe, sin la quinta. */
function formasDe(
  acorde: AcordeATocar,
  busqueda: {
    readonly tuning: readonly GuitarString[];
    readonly capo: number;
    readonly limit: number;
  },
): Voicing[] {
  const intervalos = relativeIntervals(acorde);
  if (acorde.bajo !== undefined) {
    // Con el bajo que pide la inversión en la cuerda más grave. Si ninguna forma
    // lo deja ahí, las de siempre: mejor el acorde en estado fundamental que una
    // columna vacía en la tablatura (adr/0281).
    const invertidas = chordVoicings(acorde.root, intervalos, { ...busqueda, bajo: acorde.bajo });
    if (invertidas.length > 0) {
      return invertidas;
    }
  }
  const formas = chordVoicings(acorde.root, intervalos, busqueda);
  if (formas.length > 0) {
    return formas;
  }
  // La quinta es la nota que se quita primero en cualquier libro de acordes:
  // no dice si es mayor o menor, ni qué séptima lleva. Solo si quedan tres.
  const sinQuinta = intervalos.filter((intervalo) => intervalo !== 7);
  if (sinQuinta.length === intervalos.length || sinQuinta.length < 3) {
    return [];
  }
  return chordVoicings(acorde.root, sinQuinta, busqueda);
}

function costeDeLaForma(forma: Voicing, mejor: number): number {
  return mejor - forma.score + (forma.barre ? CEJILLA : 0);
}

/**
 * Elige una forma por acorde para que la fila entera se toque con la mano
 * quieta. Devuelve el índice de la elegida en cada lista; un acorde sin formas
 * no corta la cadena, se salta y el salto se mide entre sus vecinos.
 */
export function elegirFormas(listas: readonly (readonly Voicing[])[]): number[] {
  const conFormas = listas.flatMap((formas, indice) => (formas.length > 0 ? [indice] : []));
  const elegidas = listas.map(() => -1);
  if (conFormas.length === 0) {
    return elegidas;
  }

  // coste[i][k]: lo menos que cuesta llegar al acorde i cogiéndolo con la forma k.
  const coste: number[][] = [];
  const desde: number[][] = [];
  conFormas.forEach((indice, paso) => {
    const formas = listas[indice]!;
    const mejor = formas[0]!.score;
    coste.push([]);
    desde.push([]);
    formas.forEach((forma) => {
      const propio = costeDeLaForma(forma, mejor);
      if (paso === 0) {
        coste[paso]!.push(propio);
        desde[paso]!.push(-1);
        return;
      }
      const anteriores = listas[conFormas[paso - 1]!]!;
      let mejorCoste = Infinity;
      let mejorDesde = 0;
      anteriores.forEach((anterior, j) => {
        const total =
          coste[paso - 1]![j]! +
          SALTO *
            Math.max(
              0,
              Math.abs(posicionDeLaMano(anterior) - posicionDeLaMano(forma)) - SALTO_LIBRE,
            );
        if (total < mejorCoste) {
          mejorCoste = total;
          mejorDesde = j;
        }
      });
      coste[paso]!.push(mejorCoste + propio);
      desde[paso]!.push(mejorDesde);
    });
  });

  const ultimo = coste.length - 1;
  let k = coste[ultimo]!.indexOf(Math.min(...coste[ultimo]!));
  for (let paso = ultimo; paso >= 0; paso -= 1) {
    elegidas[conFormas[paso]!] = k;
    k = desde[paso]![k]!;
  }
  return elegidas;
}

function mismosTrastes(
  trastes: readonly (number | null)[],
  forma: FormaFijada | null | undefined,
): boolean {
  return (
    forma != null &&
    forma.length === trastes.length &&
    trastes.every((traste, cuerda) => traste === forma[cuerda])
  );
}

/**
 * Coloca los acordes en el tiempo y en el mástil.
 *
 * Los acordes van seguidos, como en una parte de la canción: cada uno empieza
 * donde acaba el anterior.
 */
export function digitarAcordes(
  acordes: readonly AcordeATocar[],
  opciones: OpcionesDeTablatura = {},
): Tablatura {
  const { pulsosPorCompas = 4, afinacion = STANDARD_TUNING, candidatas = CANDIDATAS } = opciones;
  const capo = capoEnSuSitio(opciones.capo);
  const busqueda = { tuning: afinacion, capo, limit: candidatas };
  // Un acorde con la forma elegida a mano entra con esa sola, y los de al lado
  // se colocan alrededor de ella. Solo si sigue siendo una forma suya: con otro
  // capo u otra tonalidad los mismos trastes son otro acorde.
  const listas = acordes.map((acorde) => {
    const formas = formasDe(acorde, busqueda);
    const fijada = formas.find((forma) => mismosTrastes(forma.frets, acorde.forma));
    return fijada === undefined ? formas : [fijada];
  });
  const elegidas = elegirFormas(listas);

  let inicio = 0;
  const digitados = acordes.map((acorde, indice): AcordeDigitado => {
    const forma = listas[indice]![elegidas[indice]!];
    const colocado: AcordeDigitado = {
      inicio,
      pulsos: acorde.pulsos,
      cifrado: acorde.cifrado,
      root: acorde.root,
      notes: acorde.notes,
      trastes: forma?.frets ?? null,
      posicion: forma ? posicionDeLaMano(forma) : 0,
      cejilla: forma ? cejillaDe(forma) : null,
      forma: forma?.name ?? null,
      cifradoDeLaForma:
        capo === 0
          ? null
          : cifradoDesdeElCapo(acorde.cifrado, capo, opciones.alteracionDeLasFormas),
    };
    inicio += acorde.pulsos;
    return colocado;
  });

  return {
    afinacion,
    capo,
    pulsosPorCompas,
    compases: Math.max(1, Math.ceil(inicio / pulsosPorCompas)),
    acordes: digitados,
  };
}

/** Un bloque de la canción, con lo único que hace falta para digitarlo. */
export interface BloqueADigitar {
  readonly id: string;
  readonly degree: DegreeSymbol;
  readonly especie?: EspecieDeBloque | null;
  readonly beats: number;
  readonly forma?: FormaFijada | null;
  readonly bajo?: BajoDelBloque | null;
}

/** Un bloque digitado: el acorde colocado, con el bloque del que sale. */
export interface BloqueDigitado extends AcordeDigitado {
  readonly blockId: string;
}

/**
 * **Los acordes de una parte en la tablatura** (adr/0193): cada bloque con la
 * forma que lo coge, elegida con la parte entera para que la mano se mueva lo
 * menos posible, como hace `digitarAcordes` con una salida.
 *
 * Es lo que hace un editor de tablaturas con una pista de rítmica: el acorde se
 * escribe como su columna de trastes. **No es lo que tocaste**: el motor reconoce
 * el acorde, no la forma con que lo cogiste, así que la forma es la más probable,
 * y se puede cambiar.
 */
export function digitarLosBloques(
  bloques: readonly BloqueADigitar[],
  tonic: PitchClass,
  mode: KeyMode,
  opciones: OpcionesDeTablatura = {},
): BloqueDigitado[] {
  const tablatura = digitarAcordes(
    bloques.map((bloque) => acordeDeGrado(tonic, mode, bloque)),
    opciones,
  );
  return tablatura.acordes.map((acorde, indice) => ({ ...acorde, blockId: bloques[indice]!.id }));
}

/**
 * Las formas entre las que se puede elegir la de un bloque: las mismas que
 * entran en la búsqueda de `digitarLosBloques`, la mejor primero (adr/0222).
 */
export function formasParaElegir(
  bloque: BloqueADigitar,
  tonic: PitchClass,
  mode: KeyMode,
  opciones: Pick<OpcionesDeTablatura, 'afinacion' | 'candidatas' | 'capo'> = {},
): Voicing[] {
  return formasDe(acordeDeGrado(tonic, mode, bloque), {
    tuning: opciones.afinacion ?? STANDARD_TUNING,
    capo: capoEnSuSitio(opciones.capo),
    limit: opciones.candidatas ?? CANDIDATAS,
  });
}

/** La digitación en texto, x32010, o «sin forma» si no cabe en una mano. */
export function trastesEnTexto(trastes: readonly (number | null)[] | null): string {
  if (trastes === null) {
    return 'sin forma';
  }
  return voicingToText({ frets: trastes });
}

/** En qué compás empieza un acorde, contando desde cero. */
export function compasDe(tablatura: Pick<Tablatura, 'pulsosPorCompas'>, pulso: number): number {
  return Math.floor(pulso / tablatura.pulsosPorCompas);
}

/**
 * La tablatura con palabras, para el `aria-label`: compás a compás, el cifrado,
 * la digitación y la cejilla. Con el nombre del rasgueo si lo hay.
 *
 * Aquí sí se dice el acorde, al revés que en `describirPentagrama`: la tablatura
 * no pregunta nada, enseña cómo se toca, y quien no la ve necesita lo mismo que
 * quien la ve.
 */
export function describirTablatura(tablatura: Tablatura, rasgueo?: string): string {
  // El capo va primero: sin él, todos los números que vienen detrás se leen mal.
  const cabecera = `Tablatura de ${tablatura.compases} ${tablatura.compases === 1 ? 'compás' : 'compases'}${
    tablatura.capo > 0 ? `, con el capo en el ${tablatura.capo}` : ''
  }${rasgueo ? `, rasgueo ${rasgueo}` : ''}.`;
  const porCompas = new Map<number, string[]>();
  for (const acorde of tablatura.acordes) {
    const compas = compasDe(tablatura, acorde.inicio);
    const cejilla = acorde.cejilla ? `, cejilla en el ${acorde.cejilla.traste}` : '';
    const forma = acorde.cifradoDeLaForma ? `, forma de ${acorde.cifradoDeLaForma}` : '';
    const dicho = `${acorde.cifrado}${forma}, ${trastesEnTexto(acorde.trastes)}${cejilla}`;
    porCompas.set(compas, [...(porCompas.get(compas) ?? []), dicho]);
  }
  const compases = [...porCompas.entries()].map(
    ([compas, dichos]) => `Compás ${compas + 1}: ${dichos.join('; ')}.`,
  );
  return [cabecera, ...compases].join(' ');
}
