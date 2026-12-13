/**
 * El simulacro de la prueba de acceso a 1.º de Profesional: la parte de Lenguaje
 * Musical, con sus cuatro ejercicios y una nota de 0 a 10 en cada uno.
 *
 * **Es una práctica y no coloca a nadie** (adr/0167): no abre ni cierra unidades,
 * no cambia por dónde empiezas, no suma XP ni apunta nada en el avance. Dice cómo
 * irías hoy y a qué unidades volver, y se puede repetir cuantas veces se quiera.
 *
 * La prueba es la de los conservatorios de Elche y Elda: lectura rítmica, lectura
 * entonada, un test de teoría de veinte preguntas y un dictado de ocho compases.
 * Aquí cada ejercicio se hace con **el mejor tipo de paso que existe hoy**, y eso
 * está escrito en un registro, `PARTES_DEL_SIMULACRO`: una entrada por parte, con
 * los tipos que usa, de dónde los saca y cuál la haría más parecida a la prueba
 * cuando llegue. Cambiar una parte a un tipo nuevo es cambiar su entrada: el
 * resto —la pantalla, la nota, el final— lee el registro.
 *
 * **La nota se calcula como la del CPM de Elche** (adr/0175): el test resta por
 * error, la entonación pesa los acordes y la lectura, y la parte de Lenguaje no se
 * aprobaría con un ejercicio por debajo de 4. La fuente es la programación de la
 * prueba de acceso a 1.º de Profesional del centro, actualizada en marzo de 2026,
 * «Criterios de calificación» (programación de centro, no norma):
 * https://portal.edu.gva.es/cpmelx/wp-content/uploads/sites/1933/2026/05/CONTENIDOS-LENGUAJE-MUSICAL-PRUEBA-ACCESO.-1o-EP.-2026.pdf
 *
 * Dominio puro, con una semilla: la misma semilla da el mismo simulacro.
 */

import { barajada, semillaDe } from './baraja';
import { COURSES, type Destreza, type TheoryUnit, type Unit } from './curriculum';
import { earExercises } from './ear';
import { deLaPregunta, dictadoConstruido, TOLERANCIA_AL_CANTAR } from './ejercicios/derivar';
import { cantarLaMelodia, dictadoEscrito, leerElRitmo } from './ejercicios/practicos';
import type {
  Cantar,
  Ejercicio,
  Origen,
  PasoDeEjercicio,
  TipoDeEjercicio,
} from './ejercicios/tipos';
import type { KeyMode } from './keys';
import { lessonNotes } from './lessons';
import type { PitchClass } from './notes';
import { keyScale, spelledName } from './spelling';

/** Con qué se construye una parte: la semilla de esa parte y la tonalidad. */
export interface ParaConstruir {
  readonly semilla: number;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}

/**
 * Un apartado de una parte que la prueba puntúa aparte y pondera: en la lectura
 * entonada, los acordes y la lectura.
 */
export interface Apartado {
  /** Cómo se llama en pantalla: «Acordes tonales». */
  readonly nombre: string;
  /** Lo que pesa en la nota de la parte, de 0 a 1. Los de una parte suman 1. */
  readonly peso: number;
  /** Los tipos de paso que son de este apartado: ningún tipo está en dos. */
  readonly tipos: readonly TipoDeEjercicio[];
}

/**
 * Cómo se saca la nota de una parte, de 0 a 10.
 *
 * - `aciertos`: lo acertado sobre lo contestado, por diez. Es lo que hay cuando
 *   la prueba lo deja al tribunal: la lectura rítmica y el dictado se puntúan «de
 *   0 a 10» aplicando los criterios de evaluación, sin fórmula.
 * - `test`: cada acierto vale su parte de diez, cada error resta `restaPorError`
 *   de lo que vale un acierto y lo no contestado vale cero. En Elche, veinte
 *   preguntas: +0,5 el acierto y −0,25 el error, que es la mitad.
 * - `apartados`: cada apartado por aciertos, y la parte es su media ponderada.
 */
export type ComoSePuntua =
  | { readonly como: 'aciertos' }
  | { readonly como: 'test'; readonly restaPorError: number }
  | { readonly como: 'apartados'; readonly apartados: readonly Apartado[] };

/**
 * Una parte de la prueba y cómo se hace aquí hoy.
 *
 * **La destreza es la llave**: las cuatro destrezas de Lenguaje Musical son las
 * cuatro partes de la prueba (`curriculum.ts`), y así lo fallado lleva a las
 * unidades de esa destreza sin otra tabla.
 */
export interface ParteDelSimulacro {
  readonly destreza: Destreza;
  /** Cómo se llama en pantalla: «Lectura rítmica». */
  readonly nombre: string;
  /** Lo que pide la prueba de verdad, en minúscula: va detrás de «En la prueba:». */
  readonly enLaPrueba: string;
  /** Lo que se hace aquí hoy, sin adornos, detrás de «Aquí:»: es lo que la separa de la prueba. */
  readonly aqui: string;
  /** Los tipos de paso con que se pregunta hoy. Su prueba lo vigila. */
  readonly tipos: readonly TipoDeEjercicio[];
  /**
   * El tipo que la haría más parecida a la prueba, cuando exista: entonces se
   * cambia `tipos`, `aqui` y `construir`, y esto pasa a nulo.
   */
  readonly cuandoLlegue: string | null;
  /**
   * Adónde ir si se falla un paso que no sale de una pregunta guardada: la unidad
   * práctica de su destreza (adr/0169). Leer un ritmo, cantar una melodía o
   * escribir un dictado se practica haciéndolo, no en la unidad de oído que
   * reconoce el ritmo o la melodía de la que salen.
   */
  readonly unidadDeRepuesto: string;
  /** Cómo se puntúa, como en la prueba de Elche. */
  readonly puntua: ComoSePuntua;
  readonly construir: (para: ParaConstruir) => readonly PasoDeEjercicio[];
}

/** Las unidades del Elemental, que es lo que se examina para entrar al Profesional. */
const DEL_ELEMENTAL: readonly Unit[] = COURSES.filter(
  (course) => course.grade === 'elemental',
).flatMap((course) => course.units);

/** Las claves se leen en la lectura rítmica, no se preguntan en el test. */
const LAS_CLAVES = 'e1-claves';

/**
 * Las preguntas de teoría de unas unidades, repartidas: una de cada unidad por
 * turno, para que veinte preguntas no sean doce de la misma. Cuáles y en qué
 * orden sale de la semilla.
 */
function preguntasDe(
  unidades: readonly TheoryUnit[],
  cuantas: number,
  { semilla, tonic, mode }: ParaConstruir,
): PasoDeEjercicio[] {
  const porUnidad = barajada(unidades, semilla).map((unit) => {
    const preguntas = lessonNotes(unit.lesson, tonic, mode).exercises;
    const orden = barajada(
      preguntas.map((_, index) => index),
      semillaDe(`${semilla}|${unit.id}`),
    );
    return orden.map((index) => deLaPregunta({ unitId: unit.id, index }, preguntas[index]!));
  });
  return porTurnos(porUnidad, cuantas);
}

/** Una de cada lista por turno hasta tener `cuantas`, o hasta que se acaben. */
function porTurnos<T>(listas: readonly (readonly T[])[], cuantas: number): T[] {
  const largo = Math.max(0, ...listas.map((lista) => lista.length));
  return Array.from({ length: largo }, (_, vuelta) =>
    listas.flatMap((lista) => lista.slice(vuelta, vuelta + 1)),
  )
    .flat()
    .slice(0, cuantas);
}

/** Las unidades de teoría del Elemental que cumplen algo. */
function deTeoria(cumple: (unit: TheoryUnit) => boolean): readonly TheoryUnit[] {
  return DEL_ELEMENTAL.filter((unit): unit is TheoryUnit => unit.kind === 'theory' && cumple(unit));
}

/** Los ejercicios de oído de las unidades del Elemental de una clase. */
function deOido(clases: readonly string[], para: ParaConstruir) {
  return DEL_ELEMENTAL.flatMap((unit) =>
    unit.kind === 'ear' && clases.includes(unit.ear)
      ? earExercises(unit.ear, para.tonic, para.mode).map((oido, index) => ({
          origen: { unitId: unit.id, index },
          oido,
        }))
      : [],
  );
}

/** La tónica cantable, entre Fa#3 y Fa4, como la de `cantarElIntervalo`. */
function tonicaCantable(tonic: PitchClass): number {
  return 60 + tonic > 66 ? 48 + tonic : 60 + tonic;
}

/** El La del diapasón, La3 en el índice de la voz: de donde parte la prueba. */
const LA_DEL_DIAPASON = 57;

/** Un paso de cantar que no sale de ningún ejercicio de oído. */
function cantar(id: string, ejercicio: Omit<Cantar, 'tipo' | 'toleranciaCents'>): PasoDeEjercicio {
  return {
    clase: 'ejercicio',
    id: `cantar:${id}`,
    origen: null,
    ejercicio: { tipo: 'cantar', toleranciaCents: TOLERANCIA_AL_CANTAR, ...ejercicio },
  };
}

/**
 * Antes de leer entonado, la prueba pide cantar a capela el I–IV–V–I desde el La
 * y la tónica. Con un paso que canta una nota, se canta la tónica desde el La y
 * las fundamentales del IV y del V desde la tónica.
 */
function elIIVVI({ tonic, mode }: ParaConstruir): PasoDeEjercicio[] {
  const escala = keyScale(tonic, mode);
  const tonica = tonicaCantable(tonic);
  const porque =
    'En la prueba, antes de leer, se canta el I–IV–V–I a capela, partiendo del La y de la tónica.';
  return [
    cantar('tonica', {
      enunciado: `Suena el La del diapasón. Canta la tónica: ${spelledName(escala[0]!)}.`,
      referencia: LA_DEL_DIAPASON,
      objetivo: tonica,
      nombre: spelledName(escala[0]!),
      porque,
    }),
    cantar('cuarto', {
      enunciado: `Suena la tónica. Canta la fundamental del IV: ${spelledName(escala[3]!)}.`,
      referencia: tonica,
      objetivo: tonica + 5,
      nombre: spelledName(escala[3]!),
      porque,
    }),
    cantar('quinto', {
      enunciado: `Suena la tónica. Canta la fundamental del V: ${spelledName(escala[4]!)}.`,
      referencia: tonica,
      objetivo: tonica + 7,
      nombre: spelledName(escala[4]!),
      porque,
    }),
  ];
}

/** Otra cara de una pregunta de oído, con su origen: lo fallado lleva a su unidad. */
function conOrigen(origen: Origen, ejercicio: Ejercicio): PasoDeEjercicio {
  return {
    clase: 'ejercicio',
    id: `${ejercicio.tipo}:${origen.unitId}-${origen.index}`,
    origen,
    ejercicio,
  };
}

/**
 * Lo práctico que sale de una pregunta de oído —leer su ritmo, cantar o escribir
 * su melodía— **sin su origen**: fallarlo lleva a la unidad práctica de la parte
 * (`unidadDeRepuesto`), que es donde se aprende a hacerlo. El id sigue saliendo de
 * la pregunta, para que dos pasos no se llamen igual.
 */
function practico(origen: Origen, ejercicio: Ejercicio): PasoDeEjercicio {
  return { ...conOrigen(origen, ejercicio), origen: null };
}

/**
 * Las cuatro partes, en el orden de la prueba.
 *
 * Las cuentas son las de la prueba donde se puede: veinte preguntas de teoría y
 * ocho compases de dictado, uno por paso. La lectura rítmica y la entonada son de
 * 12 a 24 compases que se leen de corrido; aquí son pasos sueltos, y son menos
 * para que el simulacro entero quepa en veinte minutos.
 */
export const PARTES_DEL_SIMULACRO: readonly ParteDelSimulacro[] = [
  {
    destreza: 'ritmo',
    nombre: 'Lectura rítmica',
    enLaPrueba:
      'leer a primera vista de 12 a 24 compases, en claves de sol, fa y do, con amalgamas y del dosillo al seisillo.',
    aqui: 'seis ritmos que se leen y se pulsan con el metrónomo, y dos notas que se leen en su clave.',
    tipos: ['leer-ritmo', 'elegir', 'leer-pentagrama'],
    cuandoLlegue: null,
    // Los ritmos son los del dictado de 1.º y 2.º, con síncopa, tresillo y 6/8.
    unidadDeRepuesto: 'e2-leer-ritmo',
    puntua: { como: 'aciertos' },
    construir: (para) => {
      const ritmos = barajada(deOido(['rhythm', 'syncopation'], para), para.semilla)
        .slice(0, 6)
        // Los dictados rítmicos son todos un compás de ritmo: siempre se leen.
        .map(({ origen, oido }) => practico(origen, leerElRitmo(oido)!));
      const claves = preguntasDe(
        deTeoria((unit) => unit.id === LAS_CLAVES),
        2,
        para,
      );
      return [...ritmos, ...claves];
    },
  },
  {
    destreza: 'entonacion',
    nombre: 'Lectura entonada',
    enLaPrueba:
      'cantar a primera vista de 12 a 24 compases, hasta con cuatro alteraciones, tras cantar a capela el I–IV–V–I.',
    aqui: 'el I–IV–V–I desde el La, nota a nota, y tres melodías cortas leídas en el pentagrama. Escucha el micro.',
    tipos: ['cantar', 'cantar-melodia'],
    cuandoLlegue: null,
    // Hasta dos alteraciones, en mayor y en menor: lo que se canta en 3.º.
    unidadDeRepuesto: 'e3-cantar',
    /*
      En Elche: «Acordes tonales: 40 %. Lectura entonada: 60 %». Los acordes son
      el I–IV–V–I a capela; aquí se cantan sus fundamentales nota a nota
      (`elIIVVI`, pasos de tipo `cantar`), y la lectura son las melodías
      (`cantar-melodia`). Lo que se parece a la prueba es el peso, no el ejercicio.
    */
    puntua: {
      como: 'apartados',
      apartados: [
        { nombre: 'Acordes tonales', peso: 0.4, tipos: ['cantar'] },
        { nombre: 'Lectura entonada', peso: 0.6, tipos: ['cantar-melodia'] },
      ],
    },
    construir: (para) => {
      const melodias = barajada(deOido(['melody'], para), para.semilla)
        .slice(0, 3)
        .map(({ origen, oido }) => practico(origen, cantarLaMelodia(oido, para.tonic, para.mode)));
      return [...elIIVVI(para), ...melodias];
    },
  },
  {
    destreza: 'teoria',
    nombre: 'Test de teoría',
    enLaPrueba:
      'veinte preguntas de tres opciones en cuarenta minutos: intervalos, escalas, grados, acordes, agógica, dinámica y articulación.',
    aqui: 'veinte preguntas de la teoría del Elemental, sin reloj.',
    tipos: ['elegir', 'leer-pentagrama'],
    cuandoLlegue: null,
    unidadDeRepuesto: 'e2-intervalos',
    // En Elche: «Acertada: 0'5. Errónea restará 0'25. No contestada: 0».
    puntua: { como: 'test', restaPorError: 0.5 },
    construir: (para) =>
      preguntasDe(
        deTeoria((unit) => unit.destreza === 'teoria' && unit.id !== LAS_CLAVES),
        20,
        para,
      ),
  },
  {
    destreza: 'audicion',
    nombre: 'Dictado',
    enLaPrueba:
      'un dictado rítmico-melódico de ocho compases en clave de sol, con hasta dos alteraciones.',
    aqui: 'ocho compases, uno por paso: cuatro de ritmo que se escriben con fichas y cuatro de melodía que se escriben en el pentagrama.',
    tipos: ['dictado-ritmico', 'dictado-melodico'],
    cuandoLlegue: null,
    // El rítmico lleva a su dictado de oído; el melódico, a escribirlo en 3.º.
    unidadDeRepuesto: 'e3-dictado',
    puntua: { como: 'aciertos' },
    construir: (para) => {
      const ritmos = barajada(deOido(['rhythm', 'syncopation'], para), para.semilla)
        .map(({ origen, oido }) => dictadoConstruido(origen, oido))
        .filter((paso): paso is PasoDeEjercicio => paso !== null)
        .slice(0, 4);
      const melodias = barajada(deOido(['melody'], para), para.semilla)
        .slice(0, 4)
        .map(({ origen, oido }) => practico(origen, dictadoEscrito(oido, para.tonic, para.mode)));
      return [...ritmos, ...melodias];
    },
  },
];

/** Una parte construida: sus pasos, con un id que dice de qué parte son. */
export interface ParteConstruida {
  readonly destreza: Destreza;
  readonly pasos: readonly PasoDeEjercicio[];
}

export interface Simulacro {
  readonly semilla: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly partes: readonly ParteConstruida[];
}

/**
 * Las tonalidades en que puede salir: hasta dos alteraciones, que es lo que
 * admite el dictado y cabe en la lectura entonada, que llega a cuatro.
 */
export const TONALIDADES_DEL_SIMULACRO: readonly {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}[] = [
  { tonic: 0, mode: 'major' },
  { tonic: 7, mode: 'major' },
  { tonic: 2, mode: 'major' },
  { tonic: 5, mode: 'major' },
  { tonic: 10, mode: 'major' },
  { tonic: 9, mode: 'minor' },
  { tonic: 4, mode: 'minor' },
  { tonic: 11, mode: 'minor' },
  { tonic: 2, mode: 'minor' },
  { tonic: 7, mode: 'minor' },
];

/**
 * Construye el simulacro. **La tonalidad la pone la prueba**, no quien se
 * examina: sin `tonic`, sale de la semilla entre las de hasta dos alteraciones.
 * Con `tonic`, en esa, mayor salvo que se diga otra cosa.
 */
export function simulacroDeAcceso(semilla: string, tonic?: PitchClass, mode?: KeyMode): Simulacro {
  const base = semillaDe(`simulacro|${semilla}`);
  const tonalidad =
    tonic === undefined
      ? TONALIDADES_DEL_SIMULACRO[base % TONALIDADES_DEL_SIMULACRO.length]!
      : { tonic, mode: mode ?? 'major' };
  const partes = PARTES_DEL_SIMULACRO.map((parte) => ({
    destreza: parte.destreza,
    pasos: parte
      .construir({ semilla: semillaDe(`${semilla}|${parte.destreza}`), ...tonalidad })
      .map((paso) => ({ ...paso, id: `${parte.destreza}/${paso.id}` })),
  }));
  return { semilla, ...tonalidad, partes };
}

/** Todos los pasos, en el orden de la prueba: se hacen seguidos. */
export function pasosDelSimulacro(simulacro: Simulacro): readonly PasoDeEjercicio[] {
  return simulacro.partes.flatMap((parte) => parte.pasos);
}

/** Lo que se sabe al acabar: qué pasos se fallaron y cuáles se saltaron, por su id. */
export interface LoContestado {
  readonly fallados: readonly string[];
  readonly saltados: readonly string[];
}

/** La nota de un apartado de una parte: la de los acordes o la de la lectura entonada. */
export interface NotaDelApartado {
  readonly nombre: string;
  readonly peso: number;
  /** De 0 a 10 con un decimal, o nula si no se contestó nada del apartado. */
  readonly nota: number | null;
}

export interface NotaDeLaParte {
  readonly destreza: Destreza;
  readonly nombre: string;
  readonly total: number;
  /** Los que se contestaron: el total menos lo saltado. */
  readonly contestados: number;
  readonly aciertos: number;
  /** De 0 a 10 con un decimal, o nula si no se contestó nada de la parte. */
  readonly nota: number | null;
  /** Los apartados con su nota, si la parte se puntúa por apartados; si no, ninguno. */
  readonly apartados: readonly NotaDelApartado[];
  readonly fallados: readonly PasoDeEjercicio[];
  /** Las unidades a las que volver, la que más fallos explica primero. */
  readonly unidades: readonly string[];
}

/** Lo que la parte de Lenguaje Musical pide en la prueba de Elche para aprobarse. */
export const PARA_APROBAR = {
  /** La media de los cuatro ejercicios, igual o mayor. */
  media: 5,
  /** Ningún ejercicio por debajo. */
  cadaParte: 4,
} as const;

/**
 * Lo que diría la prueba con estas notas, **solo de la parte de Lenguaje
 * Musical**, que es el 40 % de la prueba de acceso (Orden 8/2026, anexo VI); el
 * 60 % es el instrumento, que aquí no se mide. Se ve al acabar y se va: no se
 * guarda ni coloca a nadie (adr/0167).
 */
export interface LoQueDiriaLaPrueba {
  /**
   * Si se aprobaría: media de 5 o más y ninguna parte por debajo de 4. Nulo si
   * falta la nota de alguna parte y ninguna de las que hay la suspende ya.
   */
  readonly seAprobaria: boolean | null;
  /** Las partes con nota por debajo de 4, en el orden de la prueba. */
  readonly porDebajo: readonly NotaDeLaParte[];
  /** Las partes sin nota, porque se saltaron enteras. */
  readonly sinNota: readonly NotaDeLaParte[];
}

export interface NotaDelSimulacro {
  readonly partes: readonly NotaDeLaParte[];
  /** La media de las partes con nota, o nula si no hay ninguna. */
  readonly media: number | null;
  readonly prueba: LoQueDiriaLaPrueba;
}

/** Con un decimal, como se dan las notas. */
function conUnDecimal(valor: number): number {
  return Math.round(valor * 10) / 10;
}

/** Lo acertado sobre lo contestado, por diez; nula si no se contestó nada. */
function porAciertos(hechos: number, mal: number): number | null {
  return hechos === 0 ? null : (10 * (hechos - mal)) / hechos;
}

/**
 * La nota de una parte sin redondear, según cómo se puntúa, y la de sus
 * apartados. Lo saltado no es un fallo; en el test es una pregunta en blanco, que
 * vale cero, como en la prueba.
 */
function notaSegun(
  puntua: ComoSePuntua,
  pasos: readonly PasoDeEjercicio[],
  hechos: readonly PasoDeEjercicio[],
  mal: readonly PasoDeEjercicio[],
): { readonly nota: number | null; readonly apartados: readonly NotaDelApartado[] } {
  if (puntua.como === 'aciertos') {
    return { nota: porAciertos(hechos.length, mal.length), apartados: [] };
  }
  if (puntua.como === 'test') {
    const vale = 10 / pasos.length;
    const bien = hechos.length - mal.length;
    return {
      // «Se puntuará de 0 a 10»: con muchos errores, se queda en cero.
      nota:
        hechos.length === 0
          ? null
          : Math.max(0, bien * vale - mal.length * vale * puntua.restaPorError),
      apartados: [],
    };
  }
  const apartados = puntua.apartados.map((apartado): NotaDelApartado => {
    const es = (paso: PasoDeEjercicio) => apartado.tipos.includes(paso.ejercicio.tipo);
    const nota = porAciertos(hechos.filter(es).length, mal.filter(es).length);
    return { nombre: apartado.nombre, peso: apartado.peso, nota };
  });
  // Un apartado sin nada contestado no cuenta: la parte se queda con el otro entero.
  const conNota = apartados.flatMap(({ peso, nota }) => (nota === null ? [] : [{ peso, nota }]));
  const pesos = conNota.reduce((suma, { peso }) => suma + peso, 0);
  return {
    nota:
      conNota.length === 0
        ? null
        : conNota.reduce((suma, { peso, nota }) => suma + peso * nota, 0) / pesos,
    apartados: apartados.map((apartado) => ({
      ...apartado,
      nota: apartado.nota === null ? null : conUnDecimal(apartado.nota),
    })),
  };
}

/**
 * La nota, **como la de la prueba del CPM de Elche** (adr/0175):
 *
 * - **Lectura rítmica y dictado**: lo acertado sobre lo contestado, por diez. La
 *   prueba los deja al tribunal, de 0 a 10, sin fórmula.
 * - **Lectura entonada**: los acordes tonales pesan un 40 % y la lectura un 60 %.
 * - **Test de teoría**: +0,5 el acierto, −0,25 el error y 0 la que queda en
 *   blanco, sobre veinte preguntas; nunca baja de cero.
 * - **La media** es la aritmética de las cuatro, y la parte de Lenguaje Musical
 *   **se aprobaría con una media de 5 o más y ninguna parte por debajo de 4**: con
 *   una por debajo, no, aunque la media pase de 5. Cada nota, con un decimal.
 *
 * Es solo la parte de Lenguaje Musical, el 40 % de la prueba: el instrumento, el
 * otro 60 %, no se mide aquí. Lo saltado —«Ahora sin micro»— no es un fallo: se
 * dice que quedó sin hacer, y una parte sin nada contestado no tiene nota ni entra
 * en la media. Por eso, sin las cuatro notas, lo que diría la prueba queda en el
 * aire, salvo que alguna ya baje de 4.
 */
export function puntuarSimulacro(simulacro: Simulacro, lo: LoContestado): NotaDelSimulacro {
  const fallados = new Set(lo.fallados);
  const saltados = new Set(lo.saltados);
  const partes = simulacro.partes.map((construida): NotaDeLaParte => {
    const parte = PARTES_DEL_SIMULACRO.find((una) => una.destreza === construida.destreza)!;
    const hechos = construida.pasos.filter((paso) => !saltados.has(paso.id));
    const mal = hechos.filter((paso) => fallados.has(paso.id));
    const cuantas = new Map<string, number>();
    for (const paso of mal) {
      const unidad = paso.origen?.unitId ?? parte.unidadDeRepuesto;
      cuantas.set(unidad, (cuantas.get(unidad) ?? 0) + 1);
    }
    const { nota, apartados } = notaSegun(parte.puntua, construida.pasos, hechos, mal);
    return {
      destreza: parte.destreza,
      nombre: parte.nombre,
      total: construida.pasos.length,
      contestados: hechos.length,
      aciertos: hechos.length - mal.length,
      nota: nota === null ? null : conUnDecimal(nota),
      apartados,
      fallados: mal,
      unidades: [...cuantas].sort((a, b) => b[1] - a[1]).map(([unidad]) => unidad),
    };
  });
  const conNota = partes.flatMap((parte) => (parte.nota === null ? [] : [parte.nota]));
  const media =
    conNota.length === 0
      ? null
      : conUnDecimal(conNota.reduce((suma, nota) => suma + nota, 0) / conNota.length);
  const porDebajo = partes.filter(
    (parte) => parte.nota !== null && parte.nota < PARA_APROBAR.cadaParte,
  );
  const sinNota = partes.filter((parte) => parte.nota === null);
  const seAprobaria =
    porDebajo.length > 0
      ? false
      : sinNota.length > 0
        ? null
        : // Con las cuatro partes con nota, hay media.
          media! >= PARA_APROBAR.media;
  return { partes, media, prueba: { seAprobaria, porDebajo, sinNota } };
}
