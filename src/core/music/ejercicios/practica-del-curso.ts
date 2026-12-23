/**
 * Las unidades prácticas de Lenguaje Musical, curso a curso: leer un ritmo
 * pulsándolo, cantar una melodía, escribir un dictado y leer notas deprisa
 * (adr/0169).
 *
 * **La dificultad la pone el curso**, como en la programación de Lenguaje Musical
 * del CPM de Elda (2024-25), que concreta los decretos valencianos 159/2007 y
 * 158/2007:
 *
 * - **Ritmo.** 1.º lee negras, corcheas, blancas, el silencio y el puntillo en
 *   2/4, 3/4 y 4/4; 2.º suma la síncopa, el contratiempo, el tresillo y el 6/8;
 *   3.º, el 9/8 y el 12/8, y las semicorcheas (cuatro, corchea y dos, dos y
 *   corchea, corchea con puntillo y semicorchea), que se leen como mucho a 72. Cada curso, un poco más deprisa y más
 *   compases.
 * - **Melodía** (cantar y dictar). 1.º en Do mayor, por grados y con la tríada;
 *   2.º en Do, Sol y Fa mayor y con saltos hasta la quinta; 3.º hasta dos
 *   alteraciones, ya en mayor y en menor; 4.º hasta cuatro, que es lo que pide la
 *   prueba de acceso; 1.º del Profesional hasta cinco y más allá de la octava; 2.º,
 *   en todas. En menor, desde 3.º, el VII que sube a la tónica es la sensible
 *   (adr/0248), y desde 4.º puede subir por la menor melódica (adr/0249). En
 *   mayor, en el Profesional, la mitad llevan una nota cromática (adr/0251).
 * - **Leer notas.** Sol y fa en 4.ª en 1.º y 2.º; do en 3.ª desde 3.º; do en 4.ª
 *   desde 4.º; más notas, más líneas adicionales y menos tiempo por nota cada
 *   curso. Do en 1.ª y 2.ª y fa en 3.ª, que Elda lee en el Profesional, se
 *   explican en 2.º (`p2-claves-y-transporte`) y se leen en ese curso, sin
 *   armadura (adr/0226).
 *
 * Lo que se dibuja y se juzga sale de `practicos.ts`; aquí solo se decide **qué**
 * se lee, se canta o se escribe en cada curso. Todo con una semilla, que es la
 * unidad y la lección: la misma unidad da los mismos ejercicios, y dos cursos no.
 *
 * **La tonalidad la pone el curso, no quien estudia**: en 1.º se canta en Do
 * mayor aunque la barra diga Mi bemol, porque es lo que se ha visto. Por eso una
 * unidad práctica no enseña la barra de la tonalidad
 * (`la-tonalidad-de-la-unidad.ts`).
 */

import { barajada, semillaDe } from '../baraja';
import type { PracticaUnit } from '../curriculum';
import { CELDAS, ritmoEscrito, type Celda, type EarExercise } from '../ear';
import { keyName, type KeyMode } from '../keys';
import type { PitchClass } from '../notes';
import { notaDelPaso, type Clave } from '../pentagrama';
import { SCALES } from '../scales';
import { keyDegree, spelledName, spelledNote } from '../spelling';

import {
  cantarLaMelodia,
  dictadoEscrito,
  leerDeprisa,
  leerEnLaClave,
  melodiaEscrita,
} from './practicos';
import type { Ejercicio, LeerRitmo, Momento, PasoDeEjercicio } from './tipos';

/** Una tonalidad en la que se canta o se escribe. */
interface Tonalidad {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}

/** Lo que cabe en un curso: figuras, tempo, tonalidades, ámbito y claves. */
export interface NivelPractico {
  readonly ritmo: {
    /** Las celdas de los compases simples. Repetir una la hace salir más. */
    readonly simples: readonly Celda[];
    /** Las del compuesto; vacío si el curso todavía no lee el 6/8. */
    readonly compuestas: readonly Celda[];
    /** Pulsos por compás en los compuestos: 2 es el 6/8, 3 el 9/8 y 4 el 12/8. */
    readonly pulsosCompuestos: readonly number[];
    /**
     * Los compases de amalgama que el curso lee (adr/0263), cada uno por sus
     * grupos de corcheas: `[3, 2]` es un 5/8. Sin esto no lee ninguno.
     */
    readonly amalgamas?: readonly (readonly number[])[];
    /**
     * Los cambios de compás que el curso lee (adr/0266): de cuál a cuál, en negras
     * por compás. `[2, 3]` alterna 2/4 y 3/4. Sin esto no lee ninguno.
     */
    readonly cambios?: readonly (readonly [number, number])[];
    /**
     * Si el curso lee cambios de compás con equivalencia (adr/0267): de simple a
     * compuesto con el pulso igual. Lo que vale son los pulsos por compás.
     */
    readonly equivalencias?: readonly number[];
    /** Compases de una lectura de Practica; Aprende lee uno menos, Úsalo uno más. */
    readonly compases: number;
    /** La negra por minuto, y la negra con puntillo en los compuestos. */
    readonly bpm: number;
    readonly bpmCompuesto: number;
    /** Los grupos de más de cuatro en un pulso, que se leen en una lectura suya (adr/0277). */
    readonly grupos?: readonly Celda[];
  };
  readonly melodia: {
    readonly tonalidades: readonly Tonalidad[];
    /** Notas de una melodía de Practica; Aprende canta dos menos, Úsalo una más. */
    readonly notas: number;
    /** El grado más alto: 8 es la octava de la tónica. */
    readonly ambito: number;
    /** El salto más grande, en grados: 2 es una tercera y 7 una octava. */
    readonly salto: number;
    /**
     * La sensible en menor (adr/0248): cuántas lleva una melodía como mucho, y si el
     * enunciado avisa de ella. Sin esto el menor es el natural, como en el curso
     * que todavía no ha visto la armónica.
     */
    readonly sensible?: {
      readonly cuantas: number;
      readonly avisa: boolean;
      /** Si además sube por la menor melódica, con el VI alzado (adr/0249). */
      readonly melodica?: true;
    };
    /**
     * Si la melodía evita el salto de tritono —IV–VII en mayor, II–VI en menor—,
     * que en el Elemental no se entona (adr/0250).
     */
    readonly sinTritono?: true;
    /**
     * Si el segundo dictado de cada lección va en clave de fa (adr/0262): desde
     * 3.º del Elemental, con la clave ya leída dos cursos.
     */
    readonly dictadoEnFa?: true;
    /**
     * El cromatismo (adr/0251, y en menor adr/0255): una nota fuera de la escala por
     * melodía, como floreo o como nota de paso que sube; con `baja`, también de paso
     * bajando.
     */
    readonly cromatismo?: { readonly baja: boolean };
  };
  readonly lectura: {
    /** Las claves que se leen; la última es la nueva del curso. */
    readonly claves: readonly Clave[];
    /** Cuántas del final son nuevas, si es más de una. */
    readonly nuevas?: number;
    readonly notas: number;
    readonly adicionales: number;
    readonly segundosPorNota: number;
  };
}

const mayor = (tonic: PitchClass): Tonalidad => ({ tonic, mode: 'major' });
const menor = (tonic: PitchClass): Tonalidad => ({ tonic, mode: 'minor' });

/** Do, Sol y Fa mayor: hasta una alteración. El menor se explica en 3.º. */
const CON_UNA = [mayor(0), mayor(7), mayor(5)];
/** Hasta dos alteraciones, en los dos modos: Re y Sib mayor; La, Mi, Re, Si y Sol menor. */
const CON_DOS = [
  ...CON_UNA,
  mayor(2),
  mayor(10),
  menor(9),
  menor(4),
  menor(2),
  menor(11),
  menor(7),
];
/** Hasta cuatro, lo que pide la lectura entonada de la prueba de acceso. */
const CON_CUATRO = [
  ...CON_DOS,
  mayor(9),
  mayor(3),
  mayor(4),
  mayor(8),
  menor(6),
  menor(0),
  menor(1),
  menor(5),
];
/** Hasta cinco: Si y Reb mayor, Sol# y Sib menor. */
const CON_CINCO = [...CON_CUATRO, mayor(11), mayor(1), menor(8), menor(10)];
/** Las doce tónicas en los dos modos. */
const TODAS = [...CON_CINCO, mayor(6), menor(3)];

const DE_PRIMERO: readonly Celda[] = [
  'negra',
  'negra',
  'dosCorcheas',
  'blanca',
  'silencio',
  'puntillo',
];
/** Lo de 2.º, con lo que se sale del pulso más a menudo cuanto más arriba. */
const DE_SEGUNDO: readonly Celda[] = [...DE_PRIMERO, 'sincopa', 'contratiempo', 'tresillo'];
/**
 * Las cuatro celdas de semicorcheas que llenan una parte. Entran en 3.º: la teoría
 * las explica desde 1.º, y que se lean en 3.º y no antes es una elección de aquí,
 * sin contrastar con la programación (adr/0225).
 */
const SEMICORCHEAS: readonly Celda[] = [
  'cuatroSemicorcheas',
  'corcheaYDosSemicorcheas',
  'dosSemicorcheasYCorchea',
  'corcheaConPuntilloYSemicorchea',
];
const DE_LOS_ALTOS: readonly Celda[] = [
  ...DE_SEGUNDO,
  'sincopa',
  'contratiempo',
  'tresillo',
  ...SEMICORCHEAS,
];
/**
 * Los grupos de más de cuatro en un pulso simple (adr/0277). No van con las demás
 * celdas: frenan la toma (`topeDelDedo`), y repartidos al azar frenarían casi
 * todas las lecturas del curso. Sale uno, en una lectura suya (`ritmoConGrupo`).
 */
const GRUPOS_DE_MAS: readonly Celda[] = ['quintillo', 'seisillo'];
const COMPUESTAS: readonly Celda[] = ['tresCorcheas', 'negraYCorchea', 'negraConPuntillo'];
/** El 5/8 y el 7/8, con el grupo de tres delante o detrás (adr/0263). */
const AMALGAMAS: readonly (readonly number[])[] = [
  [3, 2],
  [2, 3],
  [2, 2, 3],
  [3, 2, 2],
];
/** De qué compás a cuál se cambia, con la negra igual (adr/0266). */
const CAMBIOS: readonly (readonly [number, number])[] = [
  [2, 3],
  [3, 2],
  [3, 4],
  [4, 3],
];
/** Lo que llena un grupo de dos corcheas y uno de tres en un compás de amalgama. */
const GRUPO_DE_DOS: readonly Celda[] = ['negra', 'dosCorcheas'];
const GRUPO_DE_TRES: readonly Celda[] = COMPUESTAS;
/**
 * Desde 4.º, que es donde se explican los grupos artificiales, el compuesto lee
 * también el dosillo (adr/0265) y el cuatrillo (adr/0274). En la amalgama no: su
 * pulso es la corchea.
 */
const COMPUESTAS_CON_GRUPOS: readonly Celda[] = [...COMPUESTAS, 'dosillo', 'cuatrillo'];
/** La corchea de una amalgama no pasa de aquí: la negra a 72, como con semicorcheas. */
export const BPM_DE_LA_CORCHEA_EN_AMALGAMA = 144;

/** Las claves de cada curso. */
const SOL_Y_FA: readonly Clave[] = ['sol', 'fa'];
const CUATRO_CLAVES: readonly Clave[] = ['sol', 'fa', 'do3', 'do4'];
/** Las siete: do en 1.ª y 2.ª y fa en 3.ª se leen en 2.º del Profesional (adr/0226). */
const SIETE_CLAVES: readonly Clave[] = [...CUATRO_CLAVES, 'do1', 'do2', 'fa3'];
/** Cuántas lecturas lleva Practica como mucho: con las siete serían siete seguidas. */
const LECTURAS_DE_PRACTICA = 4;

/**
 * Lo que se lee, se canta y se escribe en cada curso de Lenguaje Musical, por el
 * id del curso. Un curso que no esté aquí no puede llevar unidades prácticas, y
 * lo vigila su prueba.
 */
export const NIVELES_PRACTICOS: Readonly<Record<string, NivelPractico>> = {
  'elemental-1': {
    ritmo: {
      simples: DE_PRIMERO,
      compuestas: [],
      pulsosCompuestos: [],
      compases: 2,
      bpm: 60,
      bpmCompuesto: 40,
    },
    melodia: { tonalidades: [mayor(0)], notas: 5, ambito: 8, salto: 2, sinTritono: true },
    lectura: { claves: SOL_Y_FA, notas: 8, adicionales: 1, segundosPorNota: 3 },
  },
  'elemental-2': {
    ritmo: {
      simples: DE_SEGUNDO,
      compuestas: COMPUESTAS,
      pulsosCompuestos: [2],
      compases: 2,
      bpm: 66,
      bpmCompuesto: 50,
    },
    melodia: { tonalidades: CON_UNA, notas: 6, ambito: 8, salto: 4, sinTritono: true },
    lectura: { claves: SOL_Y_FA, notas: 10, adicionales: 2, segundosPorNota: 2.5 },
  },
  'elemental-3': {
    ritmo: {
      simples: DE_LOS_ALTOS,
      compuestas: COMPUESTAS,
      pulsosCompuestos: [2, 3, 4],
      compases: 2,
      bpm: 76,
      bpmCompuesto: 56,
    },
    melodia: {
      tonalidades: CON_DOS,
      notas: 7,
      ambito: 8,
      salto: 5,
      sensible: { cuantas: 2, avisa: true },
      sinTritono: true,
      dictadoEnFa: true,
    },
    lectura: { claves: ['sol', 'fa', 'do3'], notas: 10, adicionales: 2, segundosPorNota: 2.5 },
  },
  'elemental-4': {
    ritmo: {
      simples: DE_LOS_ALTOS,
      grupos: GRUPOS_DE_MAS,
      compuestas: COMPUESTAS_CON_GRUPOS,
      pulsosCompuestos: [2, 3, 4],
      amalgamas: AMALGAMAS,
      cambios: CAMBIOS,
      compases: 3,
      bpm: 84,
      bpmCompuesto: 60,
    },
    melodia: {
      tonalidades: CON_CUATRO,
      notas: 7,
      ambito: 8,
      salto: 7,
      sensible: { cuantas: 3, avisa: true, melodica: true },
      sinTritono: true,
      dictadoEnFa: true,
    },
    lectura: { claves: CUATRO_CLAVES, notas: 12, adicionales: 2, segundosPorNota: 2 },
  },
  'profesional-1': {
    ritmo: {
      simples: DE_LOS_ALTOS,
      grupos: GRUPOS_DE_MAS,
      compuestas: COMPUESTAS_CON_GRUPOS,
      pulsosCompuestos: [2, 3, 4],
      amalgamas: AMALGAMAS,
      cambios: CAMBIOS,
      equivalencias: [2, 3],
      compases: 3,
      bpm: 92,
      bpmCompuesto: 66,
    },
    melodia: {
      tonalidades: CON_CINCO,
      notas: 7,
      ambito: 10,
      salto: 7,
      sensible: { cuantas: 3, avisa: false, melodica: true },
      cromatismo: { baja: false },
      dictadoEnFa: true,
    },
    lectura: { claves: CUATRO_CLAVES, notas: 14, adicionales: 3, segundosPorNota: 2 },
  },
  'profesional-2': {
    ritmo: {
      simples: DE_LOS_ALTOS,
      grupos: GRUPOS_DE_MAS,
      compuestas: COMPUESTAS_CON_GRUPOS,
      pulsosCompuestos: [2, 3, 4],
      amalgamas: AMALGAMAS,
      cambios: CAMBIOS,
      equivalencias: [2, 3],
      compases: 4,
      bpm: 100,
      bpmCompuesto: 72,
    },
    melodia: {
      tonalidades: TODAS,
      notas: 7,
      ambito: 10,
      salto: 7,
      sensible: { cuantas: 3, avisa: false, melodica: true },
      cromatismo: { baja: true },
      dictadoEnFa: true,
    },
    lectura: {
      claves: SIETE_CLAVES,
      nuevas: 3,
      notas: 16,
      adicionales: 3,
      segundosPorNota: 1.5,
    },
  },
};

/**
 * Lo más deprisa que se lee un ritmo con semicorcheas, en negras por minuto.
 *
 * A 72 una semicorchea dura 208 ms, algo menos de cinco toques por segundo: lo que
 * un dedo da sin entrenar. Al tempo de los cursos altos (hasta 100) serían casi
 * siete, y se suspendería el dedo y no la lectura. No está medido con dedos ajenos.
 */
export const BPM_CON_SEMICORCHEAS = 72;

/**
 * El tempo más rápido al que se leen unas celdas, o infinito si ninguna pide
 * frenar: que la nota más corta no baje de lo que dura una semicorchea a 72
 * (adr/0225). Con semicorcheas son 72; con un quintillo, 57; con un seisillo, 48
 * (adr/0277).
 */
function topeDelDedo(celdas: readonly Celda[]): number {
  const cortas = celdas
    .flatMap((celda) => CELDAS[celda].golpes)
    .map((golpe) => golpe.negras)
    // Lo que dura menos que una corchea de tresillo.
    .filter((negras) => negras < 0.3);
  return Math.min(
    Infinity,
    ...cortas.map((negras) => Math.floor(negras * 4 * BPM_CON_SEMICORCHEAS + 1e-9)),
  );
}

/** Cuántas negras dura una celda. */
function negrasDe(celda: Celda): number {
  return CELDAS[celda].golpes.reduce((suma, golpe) => suma + golpe.negras, 0);
}

/** Lo primero de un ritmo suena: empezar callando se lee como otro ritmo corrido. */
const EMPIEZA_CALLANDO: ReadonlySet<Celda> = new Set(['silencio', 'contratiempo']);

/**
 * Un compás lleno con las celdas que caben, elegidas con la sal. Cada celda ocupa
 * partes enteras, así que el compás se llena sin partir ninguna por la barra.
 */
function compas(celdas: readonly Celda[], negras: number, sal: string, primero: boolean): Celda[] {
  const out: Celda[] = [];
  let quedan = negras;
  // Con margen: seis sextos de negra no suman uno justo.
  while (quedan > 1e-9) {
    const caben = barajada(celdas, semillaDe(`${sal}|${out.length}`)).filter(
      (celda) =>
        negrasDe(celda) <= quedan + 1e-9 &&
        !(primero && out.length === 0 && EMPIEZA_CALLANDO.has(celda)),
    );
    const celda = caben[0]!;
    out.push(celda);
    quedan -= negrasDe(celda);
  }
  return out;
}

/** Un ritmo de `compases` compases, simple o compuesto según la sal. */
export function ritmoDelNivel(nivel: NivelPractico, compases: number, sal: string): LeerRitmo {
  const { ritmo } = nivel;
  const semilla = semillaDe(sal);
  // Uno de cada tres, compuesto, si el curso ya lo lee; el compás, con lo demás.
  const compuesto = ritmo.compuestas.length > 0 && semilla % 3 === 0;
  const otro = Math.floor(semilla / 3);
  const pulsos = compuesto
    ? ritmo.pulsosCompuestos[otro % ritmo.pulsosCompuestos.length]!
    : [2, 3, 4][otro % 3]!;
  const negras = compuesto ? pulsos * 1.5 : pulsos;
  const celdas = compuesto ? ritmo.compuestas : ritmo.simples;
  const porCompas = Array.from({ length: compases }, (_, indice) =>
    compas(celdas, negras, `${sal}|${indice}`, indice === 0),
  );
  const bpm = compuesto ? ritmo.bpmCompuesto : Math.min(ritmo.bpm, topeDelDedo(porCompas.flat()));
  const cifra = compuesto ? `${pulsos * 3}/8` : `${pulsos}/4`;
  return {
    tipo: 'leer-ritmo',
    enunciado: `Lee el ritmo en ${cifra} y púlsalo a su tiempo, después del compás de entrada.`,
    ritmo: porCompas.flat(),
    compuesto,
    pulsosPorCompas: pulsos,
    bpm,
    porque: `Se lee ${porCompas.map(ritmoEscrito).join(' | ')}, a ${bpm} ${compuesto ? 'la negra con puntillo' : 'la negra'}: un toque por cada nota y ninguno en los silencios.`,
  };
}

/** Cuántas notas pone cada grupo en un pulso, dicho con letra. */
const NOTAS_DEL_GRUPO: Partial<Record<Celda, string>> = { quintillo: 'cinco', seisillo: 'seis' };

/**
 * Un ritmo en compás simple con **un** quintillo o un seisillo (adr/0277), o nulo
 * si el curso no los lee. El grupo llena un pulso de un compás, y lo demás se
 * llena con las celdas del curso; la toma va al tempo que deja el grupo.
 */
export function ritmoConGrupo(
  nivel: NivelPractico,
  compases: number,
  sal: string,
): LeerRitmo | null {
  const { grupos, simples } = nivel.ritmo;
  if (grupos === undefined) {
    return null;
  }
  const semilla = semillaDe(`${sal}|grupo`);
  const grupo = grupos[semilla % grupos.length]!;
  const pulsos = [2, 3, 4][Math.floor(semilla / grupos.length) % 3]!;
  const suyo = semillaDe(`${sal}|donde`) % compases;
  const porCompas = Array.from({ length: compases }, (_, indice) => {
    if (indice !== suyo) {
      return compas(simples, pulsos, `${sal}|${indice}`, indice === 0);
    }
    // El grupo abre su compás: suena, así que también vale para empezar.
    return [grupo, ...compas(simples, pulsos - 1, `${sal}|${indice}`, false)];
  });
  const bpm = Math.min(nivel.ritmo.bpm, topeDelDedo(porCompas.flat()));
  return {
    tipo: 'leer-ritmo',
    enunciado: `Lee el ritmo en ${pulsos}/4, que lleva un ${grupo}: ${NOTAS_DEL_GRUPO[grupo]} notas iguales en un pulso. Púlsalo a su tiempo, después del compás de entrada.`,
    ritmo: porCompas.flat(),
    compuesto: false,
    pulsosPorCompas: pulsos,
    bpm,
    porque: `Se lee ${porCompas.map(ritmoEscrito).join(' | ')}, a ${bpm} la negra: el ${grupo} reparte ${NOTAS_DEL_GRUPO[grupo]} notas iguales en un pulso, y por eso va más despacio.`,
  };
}

/**
 * Un ritmo en compás de amalgama (adr/0263), o nulo si el curso no los lee. Cada
 * grupo lo llena una celda —de dos corcheas o de tres—, así que ninguna figura
 * cruza de un grupo a otro, y el pulso es la corchea.
 */
export function ritmoEnAmalgama(
  nivel: NivelPractico,
  compases: number,
  sal: string,
): LeerRitmo | null {
  const { amalgamas, bpm: negra } = nivel.ritmo;
  if (amalgamas === undefined) {
    return null;
  }
  const grupos = amalgamas[semillaDe(`${sal}|amalgama`) % amalgamas.length]!;
  const porCompas = Array.from({ length: compases }, (_, indice) =>
    grupos.map(
      (corcheas, grupo) =>
        barajada(
          corcheas === 3 ? GRUPO_DE_TRES : GRUPO_DE_DOS,
          semillaDe(`${sal}|${indice}|${grupo}`),
        )[0]!,
    ),
  );
  const pulsos = grupos.reduce((suma, corcheas) => suma + corcheas, 0);
  const bpm = Math.min(2 * negra, BPM_DE_LA_CORCHEA_EN_AMALGAMA);
  const cifra = `${pulsos}/8 (${grupos.join('+')})`;
  return {
    tipo: 'leer-ritmo',
    enunciado: `Lee el ritmo en ${cifra} y púlsalo a su tiempo, después del compás de entrada. El metrónomo marca cada corchea.`,
    ritmo: porCompas.flat(),
    compuesto: false,
    pulsosPorCompas: pulsos,
    bpm,
    amalgama: grupos,
    porque: `Se lee ${porCompas.map(ritmoEscrito).join(' | ')}, a ${bpm} la corchea: los grupos de un ${pulsos}/8 no duran lo mismo, y lo que no cambia es la corchea.`,
  };
}

/**
 * Un ritmo que cambia de compás (adr/0266), o nulo si el curso no los lee. Los
 * dos compases se alternan, la negra vale lo mismo en los dos y la entrada se
 * cuenta en el primero.
 */
export function ritmoConCambios(
  nivel: NivelPractico,
  compases: number,
  sal: string,
): LeerRitmo | null {
  const { cambios, simples } = nivel.ritmo;
  if (cambios === undefined) {
    return null;
  }
  const [uno, otro] = cambios[semillaDe(`${sal}|cambios`) % cambios.length]!;
  // Con un compás solo no hay cambio que leer.
  const medidas = Array.from({ length: Math.max(2, compases) }, (_, indice) =>
    indice % 2 === 0 ? uno : otro,
  );
  const porCompas = medidas.map((negras, indice) =>
    compas(simples, negras, `${sal}|${indice}`, indice === 0),
  );
  const bpm = Math.min(nivel.ritmo.bpm, topeDelDedo(porCompas.flat()));
  return {
    tipo: 'leer-ritmo',
    enunciado: `Lee el ritmo, que cambia de compás: ${enLista(medidas.map((negras) => `${negras}/4`))}. La negra no cambia. Púlsalo a su tiempo, después de un compás de entrada de ${uno}/4.`,
    ritmo: porCompas.flat(),
    compuesto: false,
    pulsosPorCompas: uno,
    bpm,
    cambios: medidas,
    porque: `Se lee ${porCompas.map(ritmoEscrito).join(' | ')}, a ${bpm} la negra: al cambiar de compás cambia cuántas negras caben y dónde cae el acento, no lo que dura cada una.`,
  };
}

/**
 * Un ritmo que cambia de simple a compuesto con el pulso igual (adr/0267), o nulo
 * si el curso no lo lee: «negra = negra con puntillo». Los dos compases se
 * alternan y los dos tienen los mismos pulsos.
 */
export function ritmoConEquivalencia(
  nivel: NivelPractico,
  compases: number,
  sal: string,
): LeerRitmo | null {
  const { equivalencias, simples, compuestas } = nivel.ritmo;
  if (equivalencias === undefined) {
    return null;
  }
  const semilla = semillaDe(`${sal}|equivalencia`);
  const pulsos = equivalencias[semilla % equivalencias.length]!;
  const empiezaCompuesto = semillaDe(`${sal}|empieza`) % 2 === 1;
  const equivalencia = Array.from(
    { length: Math.max(2, compases) },
    (_, indice) => (indice % 2 === 1) !== empiezaCompuesto,
  );
  const porCompas = equivalencia.map((compuesto, indice) =>
    compas(
      compuesto ? compuestas : simples,
      compuesto ? pulsos * 1.5 : pulsos,
      `${sal}|${indice}`,
      indice === 0,
    ),
  );
  // El pulso es uno solo: el más lento de los dos, y el de las semicorcheas si las hay.
  const bpm = Math.min(nivel.ritmo.bpm, nivel.ritmo.bpmCompuesto, topeDelDedo(porCompas.flat()));
  const cifra = (compuesto: boolean) => (compuesto ? `${pulsos * 3}/8` : `${pulsos}/4`);
  return {
    tipo: 'leer-ritmo',
    enunciado: `Lee el ritmo, que cambia de compás: ${enLista(equivalencia.map(cifra))}. Negra igual a negra con puntillo: el pulso no cambia. Púlsalo a su tiempo, después de un compás de entrada de ${cifra(equivalencia[0]!)}.`,
    ritmo: porCompas.flat(),
    compuesto: equivalencia[0]!,
    pulsosPorCompas: pulsos,
    bpm,
    equivalencia,
    porque: `Se lee ${porCompas.map(ritmoEscrito).join(' | ')}, a ${bpm} el pulso: la negra del ${pulsos}/4 dura lo mismo que la negra con puntillo del ${pulsos * 3}/8, así que el pulso no se mueve y cambia en cuántas partes se divide, en dos o en tres.`,
  };
}

/** «2/4, 3/4 y 2/4». */
function enLista(cosas: readonly string[]): string {
  return `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}`;
}

/** Los semitonos de un grado sobre la tónica, en mayor o en menor natural. */
function semitonosDe(grado: number, mode: KeyMode): number {
  const { intervals } = SCALES[mode === 'major' ? 'major' : 'naturalMinor'];
  return intervals[(grado - 1) % 7]! + 12 * Math.floor((grado - 1) / 7);
}

/** Si entre esos dos grados hay un tritono: cuarta aumentada o quinta disminuida. */
export function esTritono(uno: number, otro: number, mode: KeyMode): boolean {
  return Math.abs(semitonosDe(uno, mode) - semitonosDe(otro, mode)) % 12 === 6;
}

/**
 * Los grados de una melodía: empieza y acaba en la tónica (o su octava), no
 * repite nota y no salta más de lo que el curso ha visto. Los pasos por grado
 * conjunto salen más que los saltos, como en una lectura de verdad. Donde el
 * curso lo pide, tampoco salta un tritono (adr/0250), y para eso hace falta el
 * modo.
 */
export function gradosDelNivel(
  nivel: NivelPractico,
  cuantas: number,
  sal: string,
  mode: KeyMode = 'major',
): number[] {
  const { ambito, salto, sinTritono } = nivel.melodia;
  const finales = [1, 8].filter((final) => final <= ambito);
  /** Si desde ese grado se llega a una tónica que no sea él mismo. */
  const llega = (grado: number) =>
    finales.some((final) => final !== grado && Math.abs(final - grado) <= salto);
  const grados = [1];
  while (grados.length < cuantas - 1) {
    const ahora = grados.at(-1)!;
    const saltos = Array.from({ length: 2 * salto + 1 }, (_, i) => i - salto).filter(
      (distancia) => distancia !== 0,
    );
    // Los grados conjuntos, tres veces; las terceras, dos; lo demás, una.
    const pesados = saltos.flatMap((distancia) =>
      Array.from({ length: Math.max(1, 4 - Math.abs(distancia)) }, () => distancia),
    );
    const penultima = grados.length === cuantas - 2;
    const siguiente = barajada(pesados, semillaDe(`${sal}|${grados.length}`))
      .map((distancia) => ahora + distancia)
      .find(
        (grado) =>
          grado >= 1 &&
          grado <= ambito &&
          (!penultima || llega(grado)) &&
          !(sinTritono && esTritono(ahora, grado, mode)),
      )!;
    grados.push(siguiente);
  }
  // La penúltima se eligió para que llegue: la tónica más cercana que no sea ella.
  const ultima = grados.at(-1)!;
  const final = finales
    .filter((uno) => uno !== ultima && Math.abs(uno - ultima) <= salto)
    .sort((a, b) => Math.abs(a - ultima) - Math.abs(b - ultima))[0]!;
  return [...grados, final];
}

/** Si ese grado es el séptimo de la escala, en cualquier octava. */
function esElSeptimo(grado: number): boolean {
  return (grado - 1) % 7 === 6;
}

/** Si ese grado es el sexto de la escala, en cualquier octava. */
export function esElSexto(grado: number): boolean {
  return (grado - 1) % 7 === 5;
}

/**
 * Qué notas de una melodía en menor son la sensible, o nulo si la melodía no se
 * puede escribir bien (adr/0248). Las reglas son de oficio de Lenguaje Musical,
 * cerradas para que las compruebe un test:
 *
 * - **Un séptimo que sube a la tónica es la sensible**, alzado medio tono, y se
 *   llega a él desde esa tónica (8–7–8) o desde el quinto (5–7–8, una tercera
 *   mayor). Desde otro sitio no: desde el sexto es una segunda aumentada y desde
 *   el cuarto, una cuarta aumentada.
 * - **Un séptimo que no sube a la tónica va natural, y solo bajando**: 8–7–6.
 * - **No conviven los dos** en una melodía: sin barras de compás no se sabría
 *   hasta dónde vale la alteración.
 * - La primera sensible no va antes de la tercera nota, y no pasan de `cuantas`.
 *
 * Con `melodica` (adr/0249) se suma un giro: **5–6–7–8, con el sexto y el séptimo
 * alzados**, que es la menor melódica subiendo. El sexto solo se alza ahí, tampoco
 * antes de la tercera nota, y **no convive con un sexto natural**, por lo mismo que
 * el séptimo. Lo que se devuelve son todas las notas alzadas, sextos incluidos.
 */
export function sensiblesDe(
  grados: readonly number[],
  cuantas: number,
  melodica = false,
): number[] | null {
  const sensibles: number[] = [];
  const sextosAlzados = new Set<number>();
  let naturales = 0;
  for (let i = 0; i < grados.length; i += 1) {
    const grado = grados[i]!;
    if (!esElSeptimo(grado)) {
      continue;
    }
    const antes = grados[i - 1];
    const despues = grados[i + 1];
    if (despues === grado + 1) {
      if (melodica && i >= 3 && antes === grado - 1 && grados[i - 2] === grado - 2) {
        sextosAlzados.add(i - 1);
        sensibles.push(i - 1);
      } else if (i < 2 || (antes !== grado + 1 && antes !== grado - 2)) {
        return null;
      }
      sensibles.push(i);
    } else if (antes === grado + 1 && despues === grado - 1) {
      naturales += 1;
    } else {
      return null;
    }
  }
  const haySextoNatural = grados.some((grado, i) => esElSexto(grado) && !sextosAlzados.has(i));
  if (
    sensibles.length > cuantas ||
    (sensibles.length > 0 && naturales > 0) ||
    (sextosAlzados.size > 0 && haySextoNatural)
  ) {
    return null;
  }
  return sensibles;
}

/** Cuántas melodías se prueban hasta dar con una que cumpla las reglas de la sensible. */
const INTENTOS = 200;

/**
 * Una melodía por grados conjuntos entre el primero y el tercero, que empieza y
 * acaba en la tónica: lo que se canta si ninguna de las probadas sirve.
 */
export function melodiaDeRespaldo(cuantas: number): number[] {
  const vaiven = [1, 2, 3, 2];
  const grados = Array.from({ length: cuantas - 1 }, (_, i) => vaiven[i % vaiven.length]!);
  if (grados.at(-1) === 1 && grados.length > 1) {
    // No se repite nota: la penúltima sube al tercero y baja a la tónica.
    grados[grados.length - 1] = 3;
  }
  return [...grados, 1];
}

/**
 * La misma melodía acabando en la subida de la menor melódica, 5–6–7–8
 * (adr/0249): por azar sale en pocas, y es lo que el curso estrena.
 * Si la nota de antes no llega al quinto con el salto del curso, o la melodía es
 * corta, se devuelve como estaba.
 */
export function conLaSubidaMelodica(grados: readonly number[], salto: number): number[] {
  const antes = grados.at(-5);
  if (antes === undefined || antes === 5 || Math.abs(antes - 5) > salto) {
    return [...grados];
  }
  return [...grados.slice(0, -4), 5, 6, 7, 8];
}

/**
 * Los grados de una melodía en menor con su sensible (adr/0248). Se generan
 * melodías del nivel hasta dar con una que cumpla `sensiblesDe`; dos de cada
 * tres veces se busca además que la lleve, que es lo que el curso estrena, y
 * donde el curso canta la melódica, una de esas dos se busca con ella (adr/0249).
 */
export function melodiaConSensible(
  nivel: NivelPractico,
  cuantas: number,
  sal: string,
  intentos: number = INTENTOS,
  pideLaMelodica = false,
): { readonly grados: number[]; readonly sensibles: number[] } {
  const maximo = nivel.melodia.sensible?.cuantas ?? 0;
  const melodica = nivel.melodia.sensible?.melodica === true;
  // 0, cualquiera que valga; 1, con sensible; 2, con la melódica si el curso la canta.
  const quiere = pideLaMelodica ? 2 : semillaDe(`${sal}|sensible`) % 3;
  let primera: { grados: number[]; sensibles: number[] } | null = null;
  let conSensible: { grados: number[]; sensibles: number[] } | null = null;
  for (let intento = 0; intento < intentos; intento += 1) {
    const azar = gradosDelNivel(
      nivel,
      cuantas,
      intento === 0 ? sal : `${sal}|otra ${intento}`,
      'minor',
    );
    const grados = quiere === 2 && melodica ? conLaSubidaMelodica(azar, nivel.melodia.salto) : azar;
    const sensibles = sensiblesDe(grados, maximo, melodica);
    if (sensibles === null) {
      continue;
    }
    const laLleva =
      quiere === 2 && melodica
        ? sensibles.some((i) => esElSexto(grados[i]!))
        : sensibles.length > 0;
    if (quiere === 0 || laLleva) {
      return { grados, sensibles };
    }
    // Si no sale con la melódica, mejor una con la sensible sola que una sin nada.
    if (sensibles.length > 0) {
      conSensible ??= { grados, sensibles };
    }
    primera ??= { grados, sensibles };
  }
  return conSensible ?? primera ?? { grados: melodiaDeRespaldo(cuantas), sensibles: [] };
}

/** Las tres maneras de llevar una nota cromática (adr/0251). */
export type Cromatismo = 'floreo' | 'paso-que-sube' | 'paso-que-baja';
const CROMATISMOS: readonly Cromatismo[] = ['floreo', 'paso-que-sube', 'paso-que-baja'];

/** Una melodía con su nota cromática: cuánto se altera cada nota, y cuál es. */
export interface MelodiaCromatica {
  readonly grados: number[];
  readonly alter: number[];
  readonly donde: number;
}

/**
 * Un número de 0 a `entre` sacado de un texto, con los bits altos de la semilla:
 * los bajos salen casi siempre pares —la multiplicación de `semillaDe` pierde
 * precisión— y partir por la mitad con ellos daba cuatro de cada cinco.
 */
function repartoDe(texto: string, entre: number): number {
  return Math.floor(semillaDe(texto) / 65536) % entre;
}

/** Si esos dos grados vecinos están a un tono, que es lo que un cromatismo parte en dos. */
function aUnTono(uno: number, otro: number, mode: KeyMode): boolean {
  return Math.abs(semitonosDe(uno, mode) - semitonosDe(otro, mode)) === 2;
}

/** El grado dentro de la octava, de 1 a 7. */
function gradoSimple(grado: number): number {
  return ((grado - 1) % 7) + 1;
}

/**
 * La melodía con una nota cromática, o nulo si no tiene dónde (adr/0251).
 *
 * - **Floreo**: en un giro que baja un tono y vuelve (5–4–5), la de en medio se
 *   alza y queda a medio tono. La melodía no cambia de largo.
 * - **Nota de paso**: entre dos grados seguidos a un tono se mete la misma nota
 *   alzada (subiendo) o bajada (bajando). La melodía gana una nota.
 *
 * Nunca antes de la tercera nota, nunca donde haría falta una doble alteración
 * (`seEscribe`), y **el grado alterado no vuelve natural después**: no hay
 * becuadro de precaución.
 *
 * **En menor solo se altera lo que rodea a la dominante** (adr/0255): el cuarto
 * alzado, que va al quinto, o el quinto bajado, que baja al cuarto. Y la melodía no
 * lleva sensible: sus séptimos, si los hay, bajan naturales.
 */
export function conCromatismo(
  grados: readonly number[],
  clase: Cromatismo,
  seEscribe: (grado: number, alter: number) => boolean,
  mode: KeyMode = 'major',
): MelodiaCromatica | null {
  const alter = clase === 'paso-que-baja' ? -1 : 1;
  for (let i = 1; i < grados.length - 1; i += 1) {
    const ahora = grados[i]!;
    const despues = grados[i + 1]!;
    let salida: MelodiaCromatica;
    if (clase === 'floreo') {
      if (i < 2 || grados[i - 1] !== despues || ahora !== despues - 1) {
        continue;
      }
      salida = { grados: [...grados], alter: grados.map((_, j) => (j === i ? 1 : 0)), donde: i };
    } else {
      if (despues !== ahora + alter) {
        continue;
      }
      const conLaDePaso = [...grados.slice(0, i + 1), ahora, ...grados.slice(i + 1)];
      salida = {
        grados: conLaDePaso,
        alter: conLaDePaso.map((_, j) => (j === i + 1 ? alter : 0)),
        donde: i + 1,
      };
    }
    const alterado = salida.grados[salida.donde]!;
    const vuelveNatural = salida.grados
      .slice(salida.donde + 1)
      .some((grado) => (grado - alterado) % 7 === 0);
    const enSuSitio =
      mode === 'major' ||
      (gradoSimple(alterado) === (alter === 1 ? 4 : 5) && sensiblesDe(salida.grados, 0) !== null);
    if (
      aUnTono(ahora, despues, mode) &&
      seEscribe(alterado, alter) &&
      !vuelveNatural &&
      enSuSitio
    ) {
      return salida;
    }
  }
  return null;
}

/**
 * Los grados de una melodía del curso que no lleva sensible; donde el curso lo
 * canta, con su nota cromática la mitad de las veces en mayor (adr/0251) y una de
 * cada tres en menor (adr/0255). Como con la sensible, se sacan melodías hasta dar
 * con una que tenga dónde llevarla; si no sale, va la del curso sin tocar.
 */
export function melodiaConCromatismo(
  nivel: NivelPractico,
  cuantas: number,
  sal: string,
  mode: KeyMode,
  seEscribe: (grado: number, alter: number) => boolean,
  intentos: number = INTENTOS,
  laPide = false,
): { readonly grados: number[]; readonly alter: number[]; readonly clase: Cromatismo | null } {
  const sinNada = () => {
    const grados = gradosDelNivel(nivel, cuantas, sal, mode);
    return { grados, alter: grados.map(() => 0), clase: null };
  };
  const { cromatismo } = nivel.melodia;
  // Cada modo reparte con su sal: las melodías en mayor ya publicadas no se mueven.
  const laLleva =
    laPide ||
    (mode === 'major'
      ? repartoDe(`${sal}|cromatismo`, 2) === 0
      : repartoDe(`${sal}|cromatismo en menor`, 3) === 0);
  if (cromatismo === undefined || !laLleva) {
    return sinNada();
  }
  const cuantasClases = cromatismo.baja ? 3 : 2;
  const primera = repartoDe(`${sal}|clase`, cuantasClases);
  // En menor hay menos sitio —solo junto a la dominante y sin sensible—: si la clase
  // que toca no cabe, se prueba con las otras. En mayor no, que ya está publicado.
  const vueltas = mode === 'major' ? 1 : cuantasClases;
  for (let vuelta = 0; vuelta < vueltas; vuelta += 1) {
    const clase = CROMATISMOS[(primera + vuelta) % cuantasClases]!;
    // La nota de paso se añade: la melodía de la que sale lleva una menos.
    const largo = clase === 'floreo' ? cuantas : cuantas - 1;
    for (let intento = 0; intento < intentos; intento += 1) {
      const azar = gradosDelNivel(nivel, largo, `${sal}|cromatica ${intento}`, mode);
      const salida = conCromatismo(azar, clase, seEscribe, mode);
      if (salida !== null) {
        return { grados: salida.grados, alter: salida.alter, clase };
      }
    }
  }
  return sinNada();
}

/** Lo que devuelve `melodiaConSensible`, con lo que se alza cada nota. */
function conSusAlzadas(melodia: { readonly grados: number[]; readonly sensibles: number[] }): {
  readonly grados: number[];
  readonly alter: number[];
  readonly clase: null;
} {
  return {
    grados: melodia.grados,
    alter: melodia.grados.map((_, i) => (melodia.sensibles.includes(i) ? 1 : 0)),
    clase: null,
  };
}

/** Lo que se le puede pedir a una melodía, si el curso lo canta. */
export type LoQueSePide = 'melodica' | 'cromatismo' | 'cromatismo-en-menor' | null;

/** La tonalidad de una melodía del curso, elegida con la sal entre las que valen. */
function tonalidadDe(
  nivel: NivelPractico,
  sal: string,
  vale: (una: Tonalidad) => boolean,
): Tonalidad {
  const tonalidades = nivel.melodia.tonalidades.filter(vale);
  return tonalidades[semillaDe(sal) % tonalidades.length]!;
}

/**
 * La melodía como un ejercicio de oído —la casa y las notas, una por pulso—, que
 * es de lo que salen el dictado escrito y el canto (`practicos.ts`).
 */
export function melodiaDelNivel(
  nivel: NivelPractico,
  cuantas: number,
  sal: string,
  /**
   * Que vaya en menor y suba por la melódica (adr/0249), o con su nota cromática,
   * en mayor (adr/0251) o en menor (adr/0255). Si el curso no lo canta, no cambia
   * nada.
   */
  pide: LoQueSePide = null,
): { readonly oido: EarExercise; readonly tonalidad: Tonalidad } {
  const pideLaMelodica = pide === 'melodica' && nivel.melodia.sensible?.melodica === true;
  const pideCromatismo =
    (pide === 'cromatismo' || pide === 'cromatismo-en-menor') &&
    nivel.melodia.cromatismo !== undefined;
  const enMenor = pideCromatismo && pide === 'cromatismo-en-menor';
  const tonalidad = tonalidadDe(nivel, `${sal}|tonalidad`, (una) => {
    if (pideLaMelodica) {
      return una.mode === 'minor';
    }
    if (enMenor) {
      // Pedida en menor, va donde el cuarto alzado cabe en un signo: en Do♯ menor
      // sería un Fa doble sostenido.
      return una.mode === 'minor' && keyDegree(una.tonic, 'minor', 4).alter < 1;
    }
    return !pideCromatismo || una.mode === 'major';
  });
  // En menor, desde que el curso ha visto la armónica, el séptimo que sube a la
  // tónica es la sensible. En mayor ya lo es sin tocar nada.
  const conSensible = tonalidad.mode === 'minor' && nivel.melodia.sensible !== undefined;
  // Donde el curso lo canta, una nota cromática que quepa en un solo signo.
  const conCromatica = pideLaMelodica
    ? null
    : melodiaConCromatismo(
        nivel,
        cuantas,
        sal,
        tonalidad.mode,
        (grado, cuanto) =>
          Math.abs(keyDegree(tonalidad.tonic, tonalidad.mode, gradoSimple(grado)).alter + cuanto) <=
          1,
        INTENTOS,
        pideCromatismo,
      );
  // En menor, la que no lleva nota cromática lleva su sensible, como antes.
  const { grados, alter, clase } =
    conCromatica !== null && (conCromatica.clase !== null || !conSensible)
      ? conCromatica
      : conSusAlzadas(melodiaConSensible(nivel, cuantas, sal, INTENTOS, pideLaMelodica));
  const base: EarExercise = {
    degrees: [
      tonalidad.mode === 'major' ? 'I' : 'i',
      ...grados.map((grado, i) =>
        alter[i] === 0 ? { notes: [grado] } : { notes: [grado], alter: [alter[i]!] },
      ),
    ],
    beats: 1,
    reference: 1,
    prompt: 'Primero la casa y luego la melodía.',
    choices: [],
    why: '',
  };
  const { notas } = melodiaEscrita(base, tonalidad.tonic, tonalidad.mode);
  const nombres = notas.map((nota) => spelledName(spelledNote(nota.letter, nota.alter)));
  const alterada = alter.findIndex((cuanto) => cuanto !== 0);
  const sexto = alter.findIndex((cuanto, i) => cuanto !== 0 && esElSexto(grados[i]!));
  // Alterada sobre un bemol o un sostenido de la armadura queda natural: se dice.
  const cromatica = `${nombres[alterada]}${notas[alterada]?.alter === 0 ? ' becuadro' : ''}`;
  let porque = '';
  if (clase === 'floreo') {
    porque = ` ${cromatica} es un floreo cromático: baja medio tono desde ${nombres[alterada + 1]} y vuelve. No es de la escala, y por eso lleva su alteración.`;
  } else if (clase !== null) {
    porque = ` ${cromatica} es una nota de paso cromática entre ${nombres[alterada - 1]} y ${nombres[alterada + 1]}: parte el tono en dos semitonos. No es de la escala, y por eso lleva su alteración.`;
  } else if (sexto !== -1) {
    // Con la melódica se dicen las dos de una vez: cabe en un teléfono y no repite.
    porque = ` Sube por la menor melódica: el VI y el VII se alzan, a ${nombres[sexto]} y ${nombres[sexto + 1]}, para llegar a la tónica por grados y sin segunda aumentada. Solo al subir.`;
  } else if (alterada !== -1) {
    porque = ` El VII sube a ${nombres[alterada]} para quedar a medio tono de ${nombres[0]}: es la sensible, y pide ir a la tónica. Por eso no la pone la armadura y se escribe en la nota.`;
  }
  return {
    tonalidad,
    oido: {
      ...base,
      why: `En ${keyName(tonalidad.tonic, tonalidad.mode)}: ${nombres.join(' – ')}. Empieza y acaba en la tónica.${porque}`,
    },
  };
}

/** Cuántos ejercicios lleva cada lección, y cómo de largos respecto al curso. */
const POR_LECCION: Readonly<Record<Momento, { readonly cuantos: number; readonly mas: number }>> = {
  aprende: { cuantos: 2, mas: -1 },
  practica: { cuantos: 3, mas: 0 },
  usalo: { cuantos: 2, mas: 1 },
};

/** Lo que se lee deprisa en cada lección: la clave nueva primero, y todas en Practica. */
function lecturas(nivel: NivelPractico, momento: Momento, sal: string): Ejercicio[] {
  const { claves, notas, adicionales, segundosPorNota } = nivel.lectura;
  const nueva = claves.at(-1)!;
  const como = { adicionales, segundosPorNota };
  if (momento === 'aprende') {
    // Una nota suelta en cada una de las dos últimas claves —o en todas las nuevas,
    // si son más—, y una lectura corta y sin prisa en la última.
    const sueltas = claves.slice(-Math.max(2, nivel.lectura.nuevas ?? 1)).map((clave, indice) => {
      const paso = barajada(
        Array.from({ length: 9 }, (_, i) => i),
        semillaDe(`${sal}|${clave}|${indice}`),
      )[0]!;
      return leerEnLaClave(notaDelPaso(paso, clave), clave);
    });
    return [
      ...sueltas,
      leerDeprisa(nueva, sal, Math.ceil(notas / 2), { adicionales, segundosPorNota: 3 }),
    ];
  }
  if (momento === 'practica') {
    return claves.slice(-LECTURAS_DE_PRACTICA).map((clave) => leerDeprisa(clave, sal, notas, como));
  }
  // Úsalo: la nueva otra vez y otra de antes, con más notas.
  const otra = claves[semillaDe(sal) % Math.max(1, claves.length - 1)]!;
  return [nueva, otra].map((clave, indice) =>
    leerDeprisa(clave, `${sal}|${indice}`, notas + 4, como),
  );
}

/**
 * Los ejercicios de una lección de una unidad práctica, en el nivel de su curso.
 * **Todos tienen el mismo origen: la unidad, en su única posición**
 * (`POSICION_DE_LA_PRACTICA`, adr/0282). Lo que se falla no es una pregunta —un
 * ritmo concreto— sino la destreza a ese nivel, así que fallar cualquiera apunta
 * la unidad en la cola del repaso, y de allí vuelve con otro ejercicio suyo.
 */
export function pasosDeLaPractica(
  unit: PracticaUnit,
  nivel: NivelPractico,
  momento: Momento,
): readonly PasoDeEjercicio[] {
  const { cuantos, mas } = POR_LECCION[momento];
  const sal = `${unit.id}|${momento}`;
  const salDe = (indice: number) => `${sal}|${indice}`;
  const largo = (base: number) => Math.min(8, Math.max(3, base + 2 * mas));
  // Por azar la subida melódica puede no salir en toda una unidad: la última
  // melodía de Practica y de Úsalo la lleva, donde el curso la canta (adr/0249).
  // Y la primera, en mayor y con su nota cromática (adr/0251); la de en medio de
  // Practica, que tiene tres, la lleva en menor (adr/0255).
  const loQueSePide = (indice: number): LoQueSePide => {
    if (momento === 'aprende') {
      return null;
    }
    if (indice === cuantos - 1) {
      return 'melodica';
    }
    return indice === 0 ? 'cromatismo' : 'cromatismo-en-menor';
  };
  let ejercicios: Ejercicio[];
  switch (unit.practica) {
    case 'leer-ritmo':
      ejercicios = Array.from({ length: cuantos }, (_, indice) => {
        const compases = Math.max(1, nivel.ritmo.compases + mas);
        // La última lectura de Practica y de Úsalo va en amalgama donde el curso
        // la lee (adr/0263): por azar podría no salir en toda la unidad.
        const enAmalgama =
          momento !== 'aprende' && indice === cuantos - 1
            ? ritmoEnAmalgama(nivel, compases, salDe(indice))
            : null;
        // Y la primera, con cambios de compás (adr/0266), por lo mismo.
        const conCambios =
          momento !== 'aprende' && indice === 0
            ? ritmoConCambios(nivel, compases, salDe(indice))
            : null;
        // Y la de en medio de Practica, con equivalencia (adr/0267).
        const conEquivalencia =
          momento === 'practica' && indice === 1
            ? ritmoConEquivalencia(nivel, compases, salDe(indice))
            : null;
        // Y la última de Aprende, con un quintillo o un seisillo (adr/0277).
        const conGrupo =
          momento === 'aprende' && indice === cuantos - 1
            ? ritmoConGrupo(nivel, compases, salDe(indice))
            : null;
        return (
          enAmalgama ??
          conCambios ??
          conEquivalencia ??
          conGrupo ??
          ritmoDelNivel(nivel, compases, salDe(indice))
        );
      });
      break;
    case 'cantar':
      ejercicios = Array.from({ length: cuantos }, (_, indice) => {
        const { oido, tonalidad } = melodiaDelNivel(
          nivel,
          largo(nivel.melodia.notas),
          salDe(indice),
          loQueSePide(indice),
        );
        return cantarLaMelodia(
          oido,
          tonalidad.tonic,
          tonalidad.mode,
          nivel.melodia.sensible?.avisa,
        );
      });
      break;
    case 'dictado':
      ejercicios = Array.from({ length: cuantos }, (_, indice) => {
        const { oido, tonalidad } = melodiaDelNivel(
          nivel,
          largo(nivel.melodia.notas),
          salDe(indice),
          loQueSePide(indice),
        );
        return dictadoEscrito(
          oido,
          tonalidad.tonic,
          tonalidad.mode,
          nivel.melodia.sensible?.avisa,
          // El segundo de cada lección, en clave de fa (adr/0262).
          nivel.melodia.dictadoEnFa === true && indice === 1 ? 'fa' : 'sol',
        );
      });
      break;
    case 'leer-notas':
      ejercicios = lecturas(nivel, momento, sal);
      break;
  }
  return ejercicios.map((ejercicio, indice) => ({
    clase: 'ejercicio',
    id: `${ejercicio.tipo}:${unit.id}-${momento}-${indice}`,
    origen: { unitId: unit.id, index: POSICION_DE_LA_PRACTICA },
    ejercicio,
  }));
}

/**
 * La única posición que una unidad práctica tiene en la cola del repaso
 * (adr/0282): «esta destreza, a este nivel», y no un ejercicio concreto.
 */
export const POSICION_DE_LA_PRACTICA = 0;
