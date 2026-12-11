/**
 * **Lo que has hecho, y por qué suena así**, dicho de lo que acabas de tocar
 * (adr/0192).
 *
 * Quien no sabe música toca cuatro acordes y se escriben solos. Lo que le falta es
 * saber qué ha hecho: que acabar en el acorde de casa es lo que hace que suene
 * terminado, o que acabar en el de la tensión lo deja abierto. Eso es teoría de la
 * de verdad —tónica, dominante, cadencia—, pero dicha de su canción y con los
 * nombres de sus acordes, no de una tabla.
 *
 * **Una lista cerrada, y la escribe el dominio.** Cada observación es un hecho que
 * se comprueba mirando los grados, con una frase fija; no hay modelo ni cupo. El
 * test recorre todas las canciones cortas y mira que ninguna frase diga algo que
 * no está (`lo-que-hiciste.test.ts`), como `loQueNoEsVerdad` hace con las salidas.
 *
 * **Las palabras son las del resto de la aplicación**: reposo, se aleja y tensión
 * son las de `HARMONIC_ROLES`, y la casa es la tónica, como en `MAJOR_DEGREES`.
 *
 * **Cada una lleva la unidad que lo explica**, para quien quiera saber más. El
 * título va escrito aquí y no se busca en el temario: el temario entero viajaría
 * con la toma, que es lo primero que se descarga al entrar a componer (adr/0058).
 * El test comprueba que cada título es el de su unidad.
 */

import { blockChord, type Block } from './arrangement';
import { HARMONIC_ROLES, roleOfDegreeSymbol } from './harmonic-function';
import { keyName, type KeyMode } from './keys';
import type { PitchClass } from './notes';
import { resolveDegree, type DegreeSymbol } from './progressions';

export type IdDeLoQueHiciste =
  | 'acaba-en-casa'
  | 'queda-abierto'
  | 'en-el-aire'
  | 'casi-en-casa'
  | 'sigue-fuera'
  | 'resuelve'
  | 'tres-papeles'
  | 'vaiven'
  | 'de-la-tonalidad';

export interface LoQueHiciste {
  readonly id: IdDeLoQueHiciste;
  readonly texto: string;
  readonly unidad: { readonly id: string; readonly title: string };
}

const CADENCIAS = { id: 'p6-cadencias', title: 'Las cadencias' };
const FUNCIONES = { id: 'p1-funciones', title: 'Tónica, subdominante y dominante' };
/**
 * El bVII se enseña como plagal, «el IV del IV», y no como dominante: la lección
 * de cadencias lo quitó a propósito, y la que lo explica es la del rock.
 */
export const LA_DEL_BVII = { id: 'p1-plagal-rock', title: 'IV–I y el rock: la plagal y el bVII' };

/** La unidad que explica cada observación. Su título lo vigila el test. */
export const UNIDAD_DE_LO_QUE_HICISTE: Readonly<
  Record<IdDeLoQueHiciste, { readonly id: string; readonly title: string }>
> = {
  'acaba-en-casa': CADENCIAS,
  'queda-abierto': CADENCIAS,
  'en-el-aire': CADENCIAS,
  'casi-en-casa': CADENCIAS,
  'sigue-fuera': CADENCIAS,
  resuelve: CADENCIAS,
  'tres-papeles': FUNCIONES,
  vaiven: { id: 'e4-esquemas-pop', title: 'Los esquemas del pop' },
  'de-la-tonalidad': { id: 'e1-grados', title: 'Los grados y su cifrado' },
};

/**
 * Los grados que son de la tonalidad. En menor entra también el V con sensible:
 * es el que se usa en el menor armónico, y en el conservatorio es de la tonalidad.
 */
const DE_LA_TONALIDAD: Readonly<Record<KeyMode, ReadonlySet<DegreeSymbol>>> = {
  major: new Set<DegreeSymbol>(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']),
  minor: new Set<DegreeSymbol>(['i', 'ii°', 'III', 'iv', 'v', 'V', 'VI', 'VII']),
};

/**
 * Las dominantes que empujan de verdad a casa: con sensible. El v y el VII de la
 * menor natural no la tienen, y el bVII tampoco; de esos no se dice que «piden
 * volver» ni se cuentan como la tensión de los tres papeles.
 */
const CON_SENSIBLE: ReadonlySet<DegreeSymbol> = new Set<DegreeSymbol>(['V', 'vii°']);

/**
 * El reposo que se nombra en los tres papeles: la casa o su relativa. El iii hace
 * de tónica o de dominante según dónde caiga, y llamarlo reposo engaña.
 */
const REPOSO: ReadonlySet<DegreeSymbol> = new Set<DegreeSymbol>(['I', 'i', 'vi', 'VI']);

/** Cuántas se dicen, como mucho: más ya no se lee de un vistazo. */
export const CUANTAS_SE_DICEN = 3;

function esLaCasa(grado: DegreeSymbol): boolean {
  return grado === 'I' || grado === 'i';
}

/**
 * Lo que has hecho con estos acordes, de 0 a 3 frases, de lo que más dice a lo
 * que menos.
 *
 * Los acordes seguidos iguales cuentan como uno: tocar C dos compases sigue siendo
 * estar en C. Con menos de dos acordes distintos no se dice nada: no hay camino
 * del que hablar.
 */
export function loQueHiciste(
  tonic: PitchClass,
  mode: KeyMode,
  acordes: readonly Pick<Block, 'degree' | 'especie'>[],
): LoQueHiciste[] {
  const seguidos = acordes.filter(
    (acorde, i) => i === 0 || acorde.degree !== acordes[i - 1]!.degree,
  );
  const distintos = new Set(seguidos.map((acorde) => acorde.degree));
  if (distintos.size < 2) {
    return [];
  }

  const nombre = (acorde: Pick<Block, 'degree' | 'especie'>) =>
    blockChord(tonic, mode, acorde).symbol;
  const casa = resolveDegree(tonic, mode, mode === 'major' ? 'I' : 'i').symbol;
  const tonalidad = keyName(tonic, mode);
  const primero = seguidos[0]!;
  const ultimo = seguidos.at(-1)!;
  const dominante = resolveDegree(tonic, mode, 'V').symbol;
  const dichas: LoQueHiciste[] = [];
  const decir = (id: IdDeLoQueHiciste, texto: string, unidad = UNIDAD_DE_LO_QUE_HICISTE[id]) =>
    dichas.push({ id, texto, unidad });

  // **Cómo acaba**, que es lo que más se oye y lo primero que se dice.
  if (esLaCasa(ultimo.degree)) {
    decir(
      'acaba-en-casa',
      esLaCasa(primero.degree)
        ? `Empiezas y acabas en ${nombre(ultimo)}, la casa de ${tonalidad}: por eso suena terminado.`
        : `Acabas en ${nombre(ultimo)}, la casa de ${tonalidad}: por eso suena terminado.`,
    );
  } else if (CON_SENSIBLE.has(ultimo.degree)) {
    decir(
      'queda-abierto',
      `Acabas en ${nombre(ultimo)}, que pide volver a ${casa}: queda abierto, como una pregunta.`,
    );
  } else if (roleOfDegreeSymbol(ultimo.degree) === 'dominant') {
    // Sin sensible no empuja: ni terminado ni pidiendo nada.
    decir(
      'en-el-aire',
      `Acabas en ${nombre(ultimo)}: no suena terminado, pero tampoco empuja hacia ${casa} como lo haría ${dominante}. Queda en el aire.`,
      ultimo.degree === 'bVII' ? LA_DEL_BVII : undefined,
    );
  } else if (roleOfDegreeSymbol(ultimo.degree) === 'tonic') {
    // vi, iii, VI, III, bIII: se parecen a la casa, y decir «fuera» chocaría con
    // llamarlos reposo.
    decir(
      'casi-en-casa',
      `Acabas en ${nombre(ultimo)}, que se parece a la casa (${casa}) pero no lo es: suena a que la canción sigue.`,
    );
  } else {
    decir(
      'sigue-fuera',
      `Acabas en ${nombre(ultimo)}, fuera de casa (${casa}): suena a que la canción sigue.`,
    );
  }

  // **La tensión que vuelve a casa**, el paso que más cierra.
  const resolucion = seguidos.findIndex(
    (acorde, i) => i > 0 && esLaCasa(acorde.degree) && CON_SENSIBLE.has(seguidos[i - 1]!.degree),
  );
  if (resolucion > 0) {
    decir(
      'resuelve',
      // El superlativo es del V–I, la perfecta; el vii°–I cierra menos.
      seguidos[resolucion - 1]!.degree === 'V'
        ? `De ${nombre(seguidos[resolucion - 1]!)} a ${nombre(seguidos[resolucion]!)}: la tensión vuelve a casa, y es el paso que más cierra.`
        : `De ${nombre(seguidos[resolucion - 1]!)} a ${nombre(seguidos[resolucion]!)}: la tensión vuelve a casa.`,
    );
  }

  // **Los tres papeles**: con reposo, alejarse y tensión se sostiene casi todo.
  const reposo = seguidos.find((acorde) => REPOSO.has(acorde.degree));
  const aleja = seguidos.find((acorde) => roleOfDegreeSymbol(acorde.degree) === 'subdominant');
  const tension = seguidos.find((acorde) => CON_SENSIBLE.has(acorde.degree));
  if (reposo !== undefined && aleja !== undefined && tension !== undefined) {
    decir(
      'tres-papeles',
      `Tienes ${HARMONIC_ROLES.tonic.word} (${nombre(reposo)}), algo que ${HARMONIC_ROLES.subdominant.word} (${nombre(aleja)}) y ${HARMONIC_ROLES.dominant.word} (${nombre(tension)}): los tres papeles que sostienen casi cualquier canción.`,
    );
  }

  // **Dos acordes que van y vienen**: el bucle más corto que hay.
  if (distintos.size === 2 && seguidos.length >= 3) {
    decir(
      'vaiven',
      `Vas y vienes entre ${nombre(primero)} y ${nombre(seguidos[1]!)}: con dos acordes ya hay canción.`,
    );
  }

  // **Todos de la familia**, lo último: es verdad muy a menudo y dice menos.
  if (seguidos.every((acorde) => DE_LA_TONALIDAD[mode].has(acorde.degree))) {
    decir('de-la-tonalidad', `Todos tus acordes son de ${tonalidad}: por eso encajan entre sí.`);
  }

  return dichas.slice(0, CUANTAS_SE_DICEN);
}
