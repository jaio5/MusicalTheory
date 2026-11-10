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

export interface NotaDeLaParte {
  readonly destreza: Destreza;
  readonly nombre: string;
  readonly total: number;
  /** Los que se contestaron: el total menos lo saltado. */
  readonly contestados: number;
  readonly aciertos: number;
  /** De 0 a 10 con un decimal, o nula si no se contestó nada de la parte. */
  readonly nota: number | null;
  readonly fallados: readonly PasoDeEjercicio[];
  /** Las unidades a las que volver, la que más fallos explica primero. */
  readonly unidades: readonly string[];
}

export interface NotaDelSimulacro {
  readonly partes: readonly NotaDeLaParte[];
  /** La media de las partes con nota, o nula si no hay ninguna. */
  readonly media: number | null;
}

/** Con un decimal, como se dan las notas. */
function conUnDecimal(valor: number): number {
  return Math.round(valor * 10) / 10;
}

/**
 * La nota, **proporcional y sin eliminatorias**: cada parte vale los aciertos
 * sobre lo contestado, por diez, y la media pesa las cuatro igual. En la prueba
 * de verdad la parte de Lenguaje entera se aprueba con un cinco; aquí un ejercicio
 * flojo no anula los demás, porque lo que interesa es ver dónde flojeas.
 *
 * Lo saltado —«Ahora sin micro»— no se cuenta como fallo: se dice que quedó sin
 * hacer, y una parte sin nada contestado no tiene nota ni entra en la media.
 */
export function puntuarSimulacro(simulacro: Simulacro, lo: LoContestado): NotaDelSimulacro {
  const fallados = new Set(lo.fallados);
  const saltados = new Set(lo.saltados);
  const partes = simulacro.partes.map((construida): NotaDeLaParte => {
    const parte = PARTES_DEL_SIMULACRO.find((una) => una.destreza === construida.destreza)!;
    const hechos = construida.pasos.filter((paso) => !saltados.has(paso.id));
    const mal = hechos.filter((paso) => fallados.has(paso.id));
    const aciertos = hechos.length - mal.length;
    const cuantas = new Map<string, number>();
    for (const paso of mal) {
      const unidad = paso.origen?.unitId ?? parte.unidadDeRepuesto;
      cuantas.set(unidad, (cuantas.get(unidad) ?? 0) + 1);
    }
    return {
      destreza: parte.destreza,
      nombre: parte.nombre,
      total: construida.pasos.length,
      contestados: hechos.length,
      aciertos,
      nota: hechos.length === 0 ? null : conUnDecimal((10 * aciertos) / hechos.length),
      fallados: mal,
      unidades: [...cuantas].sort((a, b) => b[1] - a[1]).map(([unidad]) => unidad),
    };
  });
  const conNota = partes.flatMap((parte) => (parte.nota === null ? [] : [parte.nota]));
  return {
    partes,
    media:
      conNota.length === 0
        ? null
        : conUnDecimal(conNota.reduce((suma, nota) => suma + nota, 0) / conNota.length),
  };
}
