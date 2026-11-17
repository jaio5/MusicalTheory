/**
 * La mano derecha: los patrones de rasgueo y de punteo de cada estilo.
 *
 * Es una **lista cerrada**. Lo elige la etiqueta del estilo, no el modelo, y cada
 * patrón es de los que se enseñan en la primera clase de ese estilo: ninguno se
 * ha inventado para que suene distinto. Están escritos en pulsos de un compás de
 * cuatro, con la rejilla de la casa —el cuarto de pulso, la semicorchea—, que es
 * la misma de la partitura: así todo golpe tiene figura.
 *
 * Un golpe dice **qué mano** —abajo, arriba, apagado o arpegio— y **qué cuerdas**:
 * no las cuerdas de la guitarra a secas, sino las de la forma que se toca. «El
 * bajo» es la cuerda más grave que suena en esa forma, que en un C x32010 es la
 * quinta y en un G 320003 la sexta. Así el mismo patrón vale con cualquier
 * acorde, que es como lo aprende quien toca.
 */

import type { PitchClass } from '../music/notes';
import type { StyleId } from '../music/styles';
import { compasDe, type Tablatura } from './tablatura';

/** Hacia dónde va la mano, o si pulsa. */
export type Mano =
  /** Rasgueo hacia el suelo: de las graves a las agudas. */
  | 'abajo'
  /** Rasgueo hacia arriba: de las agudas a las graves, casi siempre solo las de arriba. */
  | 'arriba'
  /** Rasgueo con la izquierda aflojada: suena el golpe y no las notas. */
  | 'apagado'
  /** Cuerdas pulsadas con los dedos o el pulgar, sin rasguear. */
  | 'arpegio';

/**
 * Qué cuerdas toca un golpe, contadas sobre las que suenan en la forma.
 *
 * - `todas`: todas las que suenan.
 * - `graves` y `agudas`: las tres de abajo o las tres de arriba de las que suenan.
 *   Es lo que hace el rock (las graves) y el «arriba» de casi cualquier rasgueo,
 *   que no llega a las gordas (las agudas). **Las graves llegan hasta la tercera**
 *   si el acorde la tiene y no está en las tres de abajo: en un F 133211 son F C F
 *   y A, no F C F, porque tres cuerdas sin tercera son una quinta, y un IV y un iv
 *   escritos iguales no enseñan el cambio que anuncia la idea.
 * - `bajo`: la más grave que suena, que es la fundamental (`chordVoicings` pone
 *   siempre la fundamental abajo).
 * - `alterno`: la siguiente que suena, la del bajo alterno del country y del folk.
 * - Un número: esa cuerda, en numeración de guitarrista (la 1 es la más aguda),
 *   para los arpegios. Si en esa forma va muda, el golpe no la toca.
 */
export type CuerdasDelGolpe = 'todas' | 'graves' | 'agudas' | 'bajo' | 'alterno' | 1 | 2 | 3;

export interface GolpeDelPatron {
  /** En pulsos desde el principio del ciclo. */
  readonly en: number;
  readonly mano: Mano;
  /** Lo que se toca a la vez: el pellizco de la bossa es bajo y agudas juntos. */
  readonly cuerdas: readonly CuerdasDelGolpe[];
  /** Se corta enseguida (el «chop» del reggae, las negras del jazz): dura media corchea. */
  readonly corto?: boolean;
  /** El golpe que se marca más fuerte. */
  readonly acento?: boolean;
}

export type PatronId =
  | 'redonda'
  | 'negras'
  | 'pop'
  | 'rock'
  | 'galope'
  | 'shuffle'
  | 'jazz'
  | 'funk'
  | 'skank'
  | 'bolero'
  | 'rumba'
  | 'boom-chuck'
  | 'travis'
  | 'arpegio'
  | 'bossa';

export interface PatronDeRasgueo {
  readonly id: PatronId;
  /** Como se llama en la interfaz, en minúscula: «rasgueo pop». */
  readonly nombre: string;
  /** Cada cuántos pulsos se repite. Cabe entero en un compás de cuatro. */
  readonly ciclo: number;
  readonly golpes: readonly GolpeDelPatron[];
  /**
   * Las corcheas van desiguales, larga y corta. Se escriben rectas, que es como
   * se escribe el blues en cualquier cancionero, con la indicación encima.
   */
  readonly swing: boolean;
  /** De dónde sale, para quien lo revise: la fuente o el oficio. */
  readonly porque: string;
}

const T = ['todas'] as const;
const GRAVES = ['graves'] as const;
const AGUDAS = ['agudas'] as const;
const BAJO = ['bajo'] as const;
const ALTERNO = ['alterno'] as const;

export const PATRONES: Readonly<Record<PatronId, PatronDeRasgueo>> = {
  redonda: {
    id: 'redonda',
    nombre: 'un golpe por acorde',
    ciclo: 4,
    golpes: [{ en: 0, mano: 'abajo', cuerdas: T }],
    swing: false,
    porque:
      'Un golpe y dejarlo sonar: es el colchón de la música de cine y de cualquier intro lenta, y lo primero que se toca al aprender un acorde.',
  },
  negras: {
    id: 'negras',
    nombre: 'en negras',
    ciclo: 1,
    golpes: [{ en: 0, mano: 'abajo', cuerdas: T }],
    swing: false,
    porque: 'Un golpe hacia abajo en cada pulso: el primer rasgueo de cualquier método.',
  },
  pop: {
    id: 'pop',
    nombre: 'pop',
    ciclo: 4,
    golpes: [
      { en: 0, mano: 'abajo', cuerdas: T, acento: true },
      { en: 1, mano: 'abajo', cuerdas: T },
      { en: 1.5, mano: 'arriba', cuerdas: AGUDAS },
      { en: 2.5, mano: 'arriba', cuerdas: AGUDAS },
      { en: 3, mano: 'abajo', cuerdas: T },
      { en: 3.5, mano: 'arriba', cuerdas: AGUDAS },
    ],
    swing: false,
    porque:
      '«Abajo, abajo-arriba, arriba-abajo-arriba»: el rasgueo de fogata de medio pop acústico, el que JustinGuitar enseña como «Old Faithful». La mano no para en corcheas y el tres no se toca.',
  },
  rock: {
    id: 'rock',
    nombre: 'rock en corcheas',
    ciclo: 1,
    golpes: [
      { en: 0, mano: 'abajo', cuerdas: GRAVES, acento: true },
      { en: 0.5, mano: 'abajo', cuerdas: GRAVES },
    ],
    swing: false,
    porque:
      'Corcheas todas hacia abajo sobre las graves: el «downpicking» del rock, de los Ramones a AC/DC. Hacia abajo todas para que suenen iguales, y con la tercera dentro, que sin ella un IV y un iv sonarían igual.',
  },
  galope: {
    id: 'galope',
    nombre: 'galope',
    ciclo: 1,
    golpes: [
      { en: 0, mano: 'abajo', cuerdas: GRAVES, acento: true },
      { en: 0.5, mano: 'abajo', cuerdas: GRAVES },
      { en: 0.75, mano: 'arriba', cuerdas: GRAVES },
    ],
    swing: false,
    porque:
      'Corchea y dos semicorcheas en las graves: el galope del heavy (Iron Maiden). Púa alterna en semicorcheas, así que la tercera va hacia arriba.',
  },
  shuffle: {
    id: 'shuffle',
    nombre: 'shuffle',
    ciclo: 1,
    golpes: [
      { en: 0, mano: 'abajo', cuerdas: T },
      { en: 0.5, mano: 'arriba', cuerdas: AGUDAS },
    ],
    swing: true,
    porque:
      'Abajo y arriba en corcheas con swing, larga y corta: el shuffle del blues. Se escribe en corcheas rectas con la indicación, como en cualquier cancionero de blues.',
  },
  jazz: {
    id: 'jazz',
    nombre: 'cuatro por compás',
    ciclo: 1,
    golpes: [{ en: 0, mano: 'abajo', cuerdas: GRAVES, corto: true }],
    swing: false,
    porque:
      'Cuatro negras cortas por compás sobre tres cuerdas: el acompañamiento de Freddie Green en la orquesta de Basie, la forma de empezar a acompañar jazz.',
  },
  funk: {
    id: 'funk',
    nombre: 'funk en semicorcheas',
    ciclo: 2,
    golpes: [
      { en: 0, mano: 'abajo', cuerdas: AGUDAS, acento: true },
      { en: 0.25, mano: 'arriba', cuerdas: AGUDAS, corto: true },
      { en: 0.5, mano: 'apagado', cuerdas: AGUDAS },
      { en: 0.75, mano: 'arriba', cuerdas: AGUDAS },
      { en: 1, mano: 'apagado', cuerdas: AGUDAS },
      { en: 1.25, mano: 'arriba', cuerdas: AGUDAS, corto: true },
      { en: 1.5, mano: 'abajo', cuerdas: AGUDAS, acento: true },
      { en: 1.75, mano: 'apagado', cuerdas: AGUDAS },
    ],
    swing: false,
    porque:
      'La mano va siempre en semicorcheas, abajo y arriba, y la izquierda decide qué suena y qué es golpe apagado: el «chicken scratch» de Nile Rodgers y James Brown, sobre las tres de arriba.',
  },
  skank: {
    id: 'skank',
    nombre: 'reggae',
    ciclo: 2,
    golpes: [{ en: 1, mano: 'abajo', cuerdas: AGUDAS, corto: true }],
    swing: false,
    porque:
      'Un golpe corto en las agudas en el 2 y el 4, y nada en el 1: el «skank» del reggae. La guitarra calla donde pega el bajo.',
  },
  bolero: {
    id: 'bolero',
    nombre: 'bolero',
    ciclo: 4,
    golpes: [
      { en: 0, mano: 'arpegio', cuerdas: BAJO },
      { en: 1, mano: 'abajo', cuerdas: AGUDAS },
      { en: 1.5, mano: 'arriba', cuerdas: AGUDAS },
      { en: 2, mano: 'arpegio', cuerdas: ALTERNO },
      { en: 3, mano: 'abajo', cuerdas: AGUDAS },
      { en: 3.5, mano: 'arriba', cuerdas: AGUDAS },
    ],
    swing: false,
    porque:
      'El pulgar en el bajo en el 1 y el bajo alterno en el 3, y el acorde abajo-arriba en el 2 y el 4: el acompañamiento de trío de bolero.',
  },
  rumba: {
    id: 'rumba',
    nombre: 'rumba',
    ciclo: 2,
    golpes: [
      { en: 0, mano: 'abajo', cuerdas: T, acento: true },
      { en: 0.5, mano: 'arriba', cuerdas: AGUDAS },
      { en: 1, mano: 'apagado', cuerdas: T },
      { en: 1.5, mano: 'arriba', cuerdas: AGUDAS },
    ],
    swing: false,
    porque:
      'Abajo, arriba, golpe apagado y arriba: el rasgueo de rumba flamenca que se enseña antes que los rasgueos de cuatro dedos. El golpe del 2 y el 4 es la palma.',
  },
  'boom-chuck': {
    id: 'boom-chuck',
    nombre: 'bajo y acorde',
    ciclo: 4,
    golpes: [
      { en: 0, mano: 'arpegio', cuerdas: BAJO },
      { en: 1, mano: 'abajo', cuerdas: AGUDAS },
      { en: 2, mano: 'arpegio', cuerdas: ALTERNO },
      { en: 3, mano: 'abajo', cuerdas: AGUDAS },
    ],
    swing: false,
    porque:
      'Bajo, acorde, bajo alterno, acorde: el «boom-chuck» del country, el de Johnny Cash y la familia Carter.',
  },
  travis: {
    id: 'travis',
    nombre: 'punteo de folk',
    ciclo: 4,
    golpes: [
      { en: 0, mano: 'arpegio', cuerdas: BAJO },
      { en: 0.5, mano: 'arpegio', cuerdas: [2] },
      { en: 1, mano: 'arpegio', cuerdas: ALTERNO },
      { en: 1.5, mano: 'arpegio', cuerdas: [1] },
      { en: 2, mano: 'arpegio', cuerdas: BAJO },
      { en: 2.5, mano: 'arpegio', cuerdas: [2] },
      { en: 3, mano: 'arpegio', cuerdas: ALTERNO },
      { en: 3.5, mano: 'arpegio', cuerdas: [3] },
    ],
    swing: false,
    porque:
      'El pulgar alterna el bajo en negras y los dedos tocan las agudas en las corcheas de en medio: el punteo de Merle Travis, el del folk de fogata.',
  },
  arpegio: {
    id: 'arpegio',
    nombre: 'arpegio',
    ciclo: 2,
    golpes: [
      { en: 0, mano: 'arpegio', cuerdas: BAJO },
      { en: 0.5, mano: 'arpegio', cuerdas: [3] },
      { en: 1, mano: 'arpegio', cuerdas: [2] },
      { en: 1.5, mano: 'arpegio', cuerdas: [1] },
    ],
    swing: false,
    porque:
      'Pulgar, índice, medio y anular (p-i-m-a) en corcheas: el arpegio de la balada, lo primero que se aprende con los dedos.',
  },
  bossa: {
    id: 'bossa',
    nombre: 'bossa nova',
    ciclo: 4,
    golpes: [
      { en: 0, mano: 'arpegio', cuerdas: ['bajo', 'agudas'] },
      { en: 1.5, mano: 'arpegio', cuerdas: AGUDAS },
      { en: 2, mano: 'arpegio', cuerdas: ALTERNO },
      { en: 3, mano: 'arpegio', cuerdas: AGUDAS },
    ],
    swing: false,
    porque:
      'El pulgar en el 1 y el 3, con el bajo y su alterno, y los dedos pellizcan las tres de arriba en el 1, el 2 y medio y el 4: la versión de un compás que se enseña antes del patrón de dos de João Gilberto.',
  },
};

/** Todos, en el orden de la lista. */
export const PATRON_IDS: readonly PatronId[] = Object.keys(PATRONES) as PatronId[];

/**
 * El patrón de cada estilo de la aplicación. Bossa y arpegio no son estilos de
 * `STYLES`, pero están en la lista para quien los pida por su nombre.
 */
export const PATRON_DEL_ESTILO: Readonly<Record<StyleId, PatronId>> = {
  rock: 'rock',
  blues: 'shuffle',
  metal: 'galope',
  pop: 'pop',
  folk: 'travis',
  jazz: 'jazz',
  funk: 'funk',
  country: 'boom-chuck',
  reggae: 'skank',
  bolero: 'bolero',
  flamenco: 'rumba',
  cine: 'redonda',
};

export function patronDelEstilo(estilo: StyleId): PatronDeRasgueo {
  return PATRONES[PATRON_DEL_ESTILO[estilo]];
}

/** Un golpe ya puesto en la tablatura, sobre una forma concreta. */
export interface GolpeEnLaTab {
  /** En pulsos desde el principio. */
  readonly inicio: number;
  /** Hasta el golpe siguiente, sin pasar de la barra; media corchea si es corto. */
  readonly duracion: number;
  readonly mano: Mano;
  /** Las cuerdas que toca, por su índice de la sexta (0) a la primera (5), de grave a aguda. */
  readonly cuerdas: readonly number[];
  /** Traste por cuerda, de la sexta a la primera, solo en las que toca; `null` en el resto. */
  readonly trastes: readonly (number | null)[];
  /** El acorde de la tablatura que suena. */
  readonly acorde: number;
  readonly acento: boolean;
  readonly corto: boolean;
}

/** Lo que dura un golpe corto: media corchea, lo que se oye un «chop». */
const CORTO = 0.25;

/**
 * Las cuerdas que toca un golpe en una forma, de grave a aguda y sin repetir.
 *
 * `daLaTercera` dice si una cuerda, por su índice, toca la tercera del acorde: las
 * graves se alargan hasta la primera que la da. Sin decirlo, ninguna se alarga.
 */
export function cuerdasDelGolpe(
  trastes: readonly (number | null)[],
  cuerdas: readonly CuerdasDelGolpe[],
  daLaTercera: (cuerda: number) => boolean = () => false,
): number[] {
  const suenan = trastes.flatMap((traste, indice) => (traste === null ? [] : [indice]));
  const tercera = suenan.findIndex(daLaTercera);
  const graves = suenan.slice(0, Math.max(3, tercera + 1));
  const elegidas = new Set<number>();
  for (const cuales of cuerdas) {
    const estas =
      cuales === 'todas'
        ? suenan
        : cuales === 'graves'
          ? graves
          : cuales === 'agudas'
            ? suenan.slice(-3)
            : cuales === 'bajo'
              ? suenan.slice(0, 1)
              : cuales === 'alterno'
                ? suenan.slice(1, 2)
                : suenan.filter((indice) => indice === trastes.length - cuales);
    estas.forEach((indice) => elegidas.add(indice));
  }
  return [...elegidas].sort((a, b) => a - b);
}

/**
 * Qué cuerdas dan la tercera de un acorde de la tablatura: la menor o la mayor,
 * la que tenga. Un acorde sin tercera —una quinta, una suspendida— no la busca.
 */
function laTercera(
  tablatura: Tablatura,
  indice: number,
  trastes: readonly (number | null)[],
): (cuerda: number) => boolean {
  const { root, notes } = tablatura.acordes[indice]!;
  const tercera = [3, 4]
    .map((intervalo) => ((root + intervalo) % 12) as PitchClass)
    .find((nota) => notes.includes(nota));
  // Solo se pregunta por cuerdas que suenan: su traste es un número, contado
  // desde el capo, así que lo que suena lleva el capo encima.
  return (cuerda) =>
    (tablatura.afinacion[cuerda]!.midi + tablatura.capo + (trastes[cuerda] as number)) % 12 ===
    tercera;
}

/** El acorde que suena en un pulso, o -1 si ya se acabaron. */
function acordeEn(tablatura: Tablatura, pulso: number): number {
  return tablatura.acordes.findIndex(
    (acorde) => pulso >= acorde.inicio && pulso < acorde.inicio + acorde.pulsos,
  );
}

/**
 * Los golpes de la tablatura con un patrón, o uno por acorde si no hay patrón.
 *
 * El patrón va **pegado al compás**, no al acorde: se reinicia en cada barra y un
 * acorde que entra a mitad de compás toma los golpes que le tocan desde ahí, que
 * es como se toca. Si un acorde es tan corto que no le cae ningún golpe del
 * patrón, se le da uno hacia abajo al entrar: un acorde escrito que no suena es
 * un acorde que no se aprende. Con un compás de tres, el ciclo de cuatro se corta
 * en el tercer pulso.
 *
 * Un acorde sin forma no se puede tocar, así que no lleva golpes.
 */
export function golpesDeLaTablatura(
  tablatura: Tablatura,
  patron: PatronDeRasgueo | null,
): GolpeEnLaTab[] {
  const { pulsosPorCompas } = tablatura;
  const ultimo = tablatura.acordes.at(-1);
  const fin = ultimo ? ultimo.inicio + ultimo.pulsos : 0;

  interface Previsto {
    readonly inicio: number;
    readonly acorde: number;
    readonly golpe: GolpeDelPatron;
  }
  const previstos: Previsto[] = [];
  if (patron !== null) {
    for (let compas = 0; compas < tablatura.compases; compas += 1) {
      for (let vuelta = 0; vuelta * patron.ciclo < pulsosPorCompas; vuelta += 1) {
        for (const golpe of patron.golpes) {
          const enElCompas = vuelta * patron.ciclo + golpe.en;
          const inicio = compas * pulsosPorCompas + enElCompas;
          if (enElCompas >= pulsosPorCompas || inicio >= fin) {
            continue;
          }
          previstos.push({ inicio, acorde: acordeEn(tablatura, inicio), golpe });
        }
      }
    }
  }
  tablatura.acordes.forEach((acorde, indice) => {
    if (!previstos.some((previsto) => previsto.acorde === indice)) {
      previstos.push({
        inicio: acorde.inicio,
        acorde: indice,
        golpe: { en: 0, mano: 'abajo', cuerdas: ['todas'] },
      });
    }
  });
  previstos.sort((a, b) => a.inicio - b.inicio);

  return previstos.flatMap((previsto, i): GolpeEnLaTab[] => {
    const trastes = tablatura.acordes[previsto.acorde]!.trastes;
    if (trastes === null) {
      return [];
    }
    const cuerdas = cuerdasDelGolpe(
      trastes,
      previsto.golpe.cuerdas,
      laTercera(tablatura, previsto.acorde, trastes),
    );
    if (cuerdas.length === 0) {
      return [];
    }
    const barra = (compasDe(tablatura, previsto.inicio) + 1) * pulsosPorCompas;
    const siguiente = previstos[i + 1]?.inicio ?? fin;
    const hasta = Math.min(siguiente, barra, fin);
    const corto = previsto.golpe.corto === true;
    return [
      {
        inicio: previsto.inicio,
        duracion: corto ? Math.min(CORTO, hasta - previsto.inicio) : hasta - previsto.inicio,
        mano: previsto.golpe.mano,
        cuerdas,
        trastes: trastes.map((traste, cuerda) => (cuerdas.includes(cuerda) ? traste : null)),
        acorde: previsto.acorde,
        acento: previsto.golpe.acento === true,
        corto,
      },
    ];
  });
}

const MANO_DICHA: Readonly<Record<Mano, string>> = {
  abajo: 'abajo',
  arriba: 'arriba',
  apagado: 'apagado',
  arpegio: 'pulsada',
};

/** Un pulso dicho como se cuenta en voz alta: «1», «1 e», «1 y», «1 a». */
function pulsoContado(enElCompas: number): string {
  const pulso = Math.floor(enElCompas);
  const resto = enElCompas - pulso;
  const sufijo = resto === 0 ? '' : resto === 0.5 ? ' y' : resto === 0.25 ? ' e' : ' a';
  return `${pulso + 1}${sufijo}`;
}

/**
 * El patrón con palabras, para quien no ve las flechas: «abajo en el 1, abajo en
 * el 2, arriba en el 2 y…». Cuenta como se cuenta en voz alta en una clase: el
 * pulso, «y» en la corchea y «e» y «a» en las semicorcheas.
 */
export function describirPatron(patron: PatronDeRasgueo): string {
  const golpes = patron.golpes.map(
    (golpe) => `${MANO_DICHA[golpe.mano]} en el ${pulsoContado(golpe.en)}`,
  );
  const repite =
    patron.ciclo < 4
      ? `, y se repite cada ${patron.ciclo === 1 ? 'pulso' : `${patron.ciclo} pulsos`}`
      : '';
  return `Rasgueo ${patron.nombre}${patron.swing ? ' con swing' : ''}: ${golpes.join(', ')}${repite}.`;
}
