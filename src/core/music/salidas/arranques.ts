/**
 * Empezar una canción **de una idea y nada más**: tres arranques por cada etiqueta
 * de `INSPIRACIONES`, para escuchar y elegir (adr/0231).
 *
 * Las salidas parten de lo tuyo —continúan o retocan compases que ya existen—, así
 * que con la canción en blanco no había a quién pedirle nada. Y construir desde un
 * solo compás de tónica no sirve: medido, el motor devuelve casi lo mismo para
 * catorce de las diecisiete etiquetas, porque sus movimientos son maneras de seguir
 * y no maneras de empezar.
 *
 * **Una lista escrita a mano y comprobada**, como `PROGRESSIONS`: cada arranque de
 * un estilo pasa el mismo `cumple` que juzga las salidas, y los de una sensación
 * —que al retocar se miden contra lo tuyo, y aquí no hay nada tuyo— pasan una
 * comprobación propia en `arranques.test.ts`. Sin artistas ni canciones: son giros
 * de uso común, que no son de nadie.
 *
 * Cada uno trae **su tonalidad y su tempo**: una idea no los dice, y preguntarlos
 * antes de sonar nada es justo lo que se quita. Las tonalidades son de guitarra,
 * con acordes abiertos; después se cambian como en cualquier canción.
 */
import type { EspecieDeBloque } from '../chords';
import type { KeyMode } from '../keys';
import type { PitchClass } from '../notes';
import type { DegreeSymbol } from '../progressions';
import type { InspiracionId } from './inspiracion';

export interface PasoDeArranque {
  readonly degree: DegreeSymbol;
  readonly beats: number;
  readonly especie?: EspecieDeBloque;
}

export interface Arranque {
  /** Único en toda la lista: `rock-1`. */
  readonly id: string;
  /** Cómo se llama en pantalla, sin jerga: «La bajada andaluza». */
  readonly nombre: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly bpm: number;
  /** Los pulsos de su compás: cuatro casi siempre, tres en un vals (adr/0295). */
  readonly pulsosPorCompas: number;
  readonly pasos: readonly PasoDeArranque[];
}

/** Cuántos arranques se enseñan de cada idea: tres se comparan de oído, nueve no. */
export const ARRANQUES_POR_IDEA = 3;

type Paso = DegreeSymbol | readonly [DegreeSymbol, EspecieDeBloque] | PasoDeArranque;

const DO = 0;
const RE = 2;
const MI = 4;
const SOL = 7;
const LA = 9;

/** Un compás por acorde, salvo el que diga otra cosa. */
function pasos(lista: readonly Paso[], compas: number): readonly PasoDeArranque[] {
  return lista.map((paso) => {
    if (typeof paso === 'string') {
      return { degree: paso, beats: compas };
    }
    if ('degree' in paso) {
      return paso;
    }
    return { degree: paso[0], beats: compas, especie: paso[1] };
  });
}

const con = (especie: EspecieDeBloque, grados: readonly DegreeSymbol[]): readonly Paso[] =>
  grados.map((grado) => [grado, especie] as const);

type Receta = readonly [
  nombre: string,
  tonic: PitchClass,
  mode: KeyMode,
  bpm: number,
  pasos: readonly Paso[],
  /** Los pulsos del compás, si no son cuatro. */
  pulsosPorCompas?: number,
];

const RECETAS: Readonly<Record<InspiracionId, readonly [Receta, Receta, Receta]>> = {
  'pop-luminoso': [
    ['El giro de cuatro acordes', SOL, 'major', 100, ['I', 'V', 'vi', 'IV']],
    ['El mismo giro, empezando por el menor', DO, 'major', 92, ['vi', 'IV', 'I', 'V']],
    [
      'Ocho compases que vuelven a casa',
      RE,
      'major',
      108,
      ['I', 'vi', 'IV', 'V', 'I', 'vi', { degree: 'IV', beats: 2 }, { degree: 'V', beats: 2 }, 'I'],
    ],
  ],
  rock: [
    ['El giro del séptimo rebajado', LA, 'major', 120, ['I', 'bVII', 'IV', 'I']],
    ['Un riff de quintas', MI, 'minor', 132, con('quinta', ['i', 'VII', 'VI', 'VII'])],
    ['Tres acordes sin sensible', RE, 'major', 112, ['I', 'IV', 'bVII', 'IV']],
  ],
  blues: [
    [
      'Doce compases',
      LA,
      'major',
      96,
      con('dominant7', ['I', 'I', 'I', 'I', 'IV', 'IV', 'I', 'I', 'V', 'IV', 'I', 'V']),
    ],
    [
      'Doce compases con el cambio rápido',
      MI,
      'major',
      112,
      con('dominant7', ['I', 'IV', 'I', 'I', 'IV', 'IV', 'I', 'I', 'V', 'IV', 'I', 'V']),
    ],
    [
      'Blues menor',
      LA,
      'minor',
      80,
      [
        ...con('minor7', ['i', 'i', 'i', 'i', 'iv', 'iv', 'i', 'i']),
        ['VI', 'dominant7'],
        ['V', 'dominant7'],
        ['i', 'minor7'],
        ['V', 'dominant7'],
      ],
    ],
  ],
  jazz: [
    [
      'Dos, cinco, uno',
      DO,
      'major',
      120,
      [
        ['ii', 'minor7'],
        ['V', 'dominant7'],
        ['I', 'major7'],
        ['I', 'major7'],
      ],
    ],
    [
      'La rueda que no para',
      SOL,
      'major',
      132,
      [
        ['I', 'major7'],
        ['vi', 'minor7'],
        ['ii', 'minor7'],
        ['V', 'dominant7'],
      ],
    ],
    [
      'Dos, cinco, uno en menor',
      LA,
      'minor',
      108,
      [
        ['ii°', 'halfDiminished7'],
        ['V', 'dominant7'],
        ['i', 'minor7'],
        ['i', 'minor7'],
      ],
    ],
  ],
  // La tónica de una bossa descansa en su sexta (adr/0238): la séptima mayor que
  // baja a la sexta sin moverse de casa, el menor que acaba en `im6` y la rueda que
  // sale de un `I69`, la sexta con su novena encima (adr/0294).
  bossa: [
    [
      'Casa con séptima mayor, luego con sexta, y un dos-cinco',
      RE,
      'major',
      124,
      [
        ['I', 'major7'],
        ['I', 'sexta'],
        ['ii', 'minor7'],
        ['V', 'dominant7'],
      ],
    ],
    [
      'En menor, y descansa en la sexta',
      LA,
      'minor',
      116,
      [
        ['i', 'minor7'],
        ['ii°', 'halfDiminished7'],
        ['V', 'dominant7'],
        ['i', 'sextaMenor'],
      ],
    ],
    [
      // Con la novena encima, que es como suena en una guitarra de bossa (adr/0294).
      'Casa con sexta y novena, y una dominante de paso',
      SOL,
      'major',
      128,
      [
        ['I', 'seisNueve'],
        ['V/ii', 'dominant7'],
        ['ii', 'minor7'],
        ['V', 'dominant7'],
      ],
    ],
  ],
  flamenco: [
    ['La bajada andaluza', LA, 'minor', 100, ['i', 'VII', 'VI', 'V']],
    [
      'La bajada, despacio y con dos compases por acorde',
      MI,
      'minor',
      84,
      (['i', 'VII', 'VI', 'V'] as const).map((degree) => ({ degree, beats: 8 })),
    ],
    [
      'Desde el quinto grado, subir y volver a caer',
      LA,
      'minor',
      112,
      ['V', 'VI', { degree: 'VII', beats: 2 }, { degree: 'VI', beats: 2 }, 'V'],
    ],
  ],
  'mas-triste': [
    ['Cuatro acordes en menor', LA, 'minor', 76, ['i', 'VI', 'III', 'VII']],
    ['Menor, con su dominante al final', MI, 'minor', 70, ['i', 'iv', 'VI', 'V']],
    ['Mayor que se nubla', DO, 'major', 72, ['I', 'iii', 'IV', 'iv']],
  ],
  'mas-alegre': [
    ['Tres acordes mayores', SOL, 'major', 126, ['I', 'IV', 'V', 'IV']],
    ['De casa a la dominante y vuelta', RE, 'major', 132, ['I', 'V', 'IV', 'V']],
    ['Subiendo por la escala', DO, 'major', 120, ['I', 'ii', 'IV', 'V']],
  ],
  epico: [
    ['La subida hasta casa', RE, 'minor', 76, ['i', 'VI', 'VII', 'i']],
    ['Empezar ya subiendo', MI, 'minor', 90, ['VI', 'VII', 'i', 'i']],
    ['La subida, en mayor', DO, 'major', 84, ['I', 'bVI', 'bVII', 'I']],
  ],
  'que-suba': [
    ['Apretar antes de la dominante', DO, 'major', 108, ['I', 'vi', 'V/V', 'V']],
    ['Desde el menor, cada vez más arriba', SOL, 'major', 116, ['vi', 'IV', 'V/V', 'V']],
    ['Lo mismo en menor', LA, 'minor', 100, ['i', 'iv', 'V/V', 'V']],
  ],
  'que-respire': [
    [
      'Dos acordes largos',
      DO,
      'major',
      66,
      [
        { degree: 'I', beats: 8, especie: 'major7' },
        { degree: 'IV', beats: 8, especie: 'major7' },
      ],
    ],
    [
      'Dos acordes largos, en menor',
      LA,
      'minor',
      60,
      [
        { degree: 'i', beats: 8 },
        { degree: 'VI', beats: 8 },
      ],
    ],
    [
      'Cuatro acordes sin prisa',
      SOL,
      'major',
      72,
      [
        { degree: 'I', beats: 8 },
        { degree: 'vi', beats: 8 },
        { degree: 'IV', beats: 8 },
        { degree: 'I', beats: 8 },
      ],
    ],
  ],
  sencillo: [
    ['Los tres acordes principales', DO, 'major', 100, ['I', 'IV', 'V', 'I']],
    ['Los tres principales, en menor', LA, 'minor', 90, ['i', 'iv', 'v', 'i']],
    ['Cuatro acordes de la escala', SOL, 'major', 96, ['I', 'vi', 'ii', 'V']],
  ],
  funk: [
    [
      'Un vaivén de dos acordes con séptima',
      MI,
      'major',
      104,
      con('dominant7', ['I', 'IV', 'I', 'IV']),
    ],
    ['El vaivén, en menor', LA, 'minor', 96, con('minor7', ['i', 'iv', 'i', 'iv'])],
    [
      'El vaivén, a medio compás',
      RE,
      'minor',
      108,
      ['i', 'VII', 'i', 'VII', 'i', 'VII', 'i', 'VII'].map((grado) => ({
        degree: grado as DegreeSymbol,
        beats: 2,
        ...(grado === 'i' ? { especie: 'minor7' as const } : {}),
      })),
    ],
  ],
  metal: [
    ['Quintas y el semitono de arriba', MI, 'minor', 140, con('quinta', ['i', 'i', 'bII', 'i'])],
    ['Quintas al galope', MI, 'minor', 160, con('quinta', ['i', 'iv', 'VI', 'VII'])],
    ['Quintas que caen sobre la tónica', RE, 'minor', 124, con('quinta', ['i', 'VII', 'bII', 'i'])],
  ],
  bolero: [
    [
      'Cada acorde con su dominante delante',
      DO,
      'major',
      92,
      ['I', ['V/ii', 'dominant7'], 'ii', ['V', 'dominant7']],
    ],
    ['Lo mismo en menor', LA, 'minor', 84, ['i', ['V/iv', 'dominant7'], 'iv', ['V', 'dominant7']]],
    [
      'Pasando por la relativa menor',
      SOL,
      'major',
      96,
      ['I', ['V/vi', 'dominant7'], 'vi', { degree: 'V/V', beats: 2 }, { degree: 'V', beats: 2 }],
    ],
  ],
  country: [
    ['Tres acordes, ocho compases', SOL, 'major', 110, ['I', 'IV', 'I', 'V', 'I', 'IV', 'V', 'I']],
    ['Con la dominante de la dominante', RE, 'major', 100, ['I', 'IV', 'V/V', 'V']],
    ['Dos acordes y a andar', DO, 'major', 116, ['I', 'I', 'V', 'V', 'V', 'V', 'I', 'I']],
  ],
  folk: [
    ['Tres acordes abiertos', SOL, 'major', 96, ['I', 'IV', 'I', 'V']],
    ['Menor, con sus dos vecinos mayores', LA, 'minor', 88, ['i', 'III', 'VII', 'i']],
    // A tres por cuatro, que es como va media música de raíz: un vals lento, con
    // el acorde que vuelve a casa al final (adr/0295).
    ['A tres, como un vals', RE, 'major', 120, ['I', 'I', 'iii', 'iii', 'IV', 'V', 'I', 'I'], 3],
  ],
};

/** Los tres arranques de una idea, en el orden en que se enseñan. */
export function arranquesDeUnaIdea(idea: InspiracionId): readonly Arranque[] {
  return RECETAS[idea].map(([nombre, tonic, mode, bpm, lista, compas = 4], indice) => ({
    id: `${idea}-${indice + 1}`,
    nombre,
    tonic,
    mode,
    bpm,
    pulsosPorCompas: compas,
    pasos: pasos(lista, compas),
  }));
}
