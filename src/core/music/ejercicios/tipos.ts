/**
 * La lección de tres partes, como datos: una lista de pasos, y cada paso una
 * tarjeta con una idea o un ejercicio de un tipo.
 *
 * **Datos y no pantallas**: lo que se pinta —el botón de «Comprobar», la hoja de
 * respuesta, el mástil, el pentagrama— lo decide quien pinta, y aquí solo está lo
 * que hace falta para preguntar y para saber si se acertó. Así la lección se
 * prueba sin un navegador, como el resto del temario. El porqué, los tipos y las
 * alternativas, en
 * [adr/0161](../../../../docs/adr/0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md).
 */

import type { ArpegioId } from '../arpegios';
import type { Celda, EarExercise } from '../ear';
import type { Choice } from '../lessons';
import type { KeySignature } from '../circle-of-fifths';
import type { Clave, NotaEscrita, PentagramaDibujado } from '../pentagrama';
import type { PitchClass } from '../notes';
import type { ScaleId } from '../scales';

/** Las tres lecciones de cada unidad, en su orden. */
export type Momento = 'aprende' | 'practica' | 'usalo';

export const MOMENTOS: readonly Momento[] = ['aprende', 'practica', 'usalo'];

/** Cómo se llama cada lección en pantalla. */
export const NOMBRE_DEL_MOMENTO: Readonly<Record<Momento, string>> = {
  aprende: 'Aprende',
  practica: 'Practica',
  usalo: 'Úsalo',
};

/**
 * De qué pregunta guardada sale un paso: la unidad y la **posición** de la
 * pregunta en su lista, la misma llave que guarda la cola de repaso
 * (`review.ts`).
 *
 * Es lo que conserva el repaso: un paso que sale de la pregunta 3 de
 * `e1-grados` lleva `{ unitId: 'e1-grados', index: 3 }` aunque se pregunte con
 * otra cara —verdadero o falso, construir el dictado—, y fallarlo apunta esa
 * misma posición. Un paso derivado del dominio que no es ninguna pregunta
 * guardada —ordenar una escala, emparejar figuras— no tiene origen: se repite al
 * final de la lección si se falla, pero no va a la cola, porque la cola no podría
 * volver a generarlo.
 */
export interface Origen {
  readonly unitId: string;
  readonly index: number;
}

/** Una idea, en una tarjeta. No se contesta: se lee y se sigue. */
export interface Tarjeta {
  readonly clase: 'tarjeta';
  /** Único dentro de la lección; sirve de `key` y para retomar. */
  readonly id: string;
  readonly texto: string;
}

/** Elegir entre opciones escritas: lo que eran las preguntas de la «Prueba». */
export interface Elegir {
  readonly tipo: 'elegir';
  readonly enunciado: string;
  readonly opciones: readonly Choice[];
  readonly porque: string;
}

/** Elegir mirando un pentagrama: la nota, el intervalo o la armadura dibujados. */
export interface LeerPentagrama {
  readonly tipo: 'leer-pentagrama';
  readonly enunciado: string;
  readonly pentagrama: PentagramaDibujado;
  readonly opciones: readonly Choice[];
  readonly porque: string;
}

/**
 * Una pregunta con una respuesta propuesta, y decir si es la buena. Sale de las
 * mismas preguntas de elegir: la propuesta es la buena o una de las malas.
 */
export interface VerdaderoOFalso {
  readonly tipo: 'verdadero-o-falso';
  readonly enunciado: string;
  readonly propuesta: string;
  readonly verdadera: boolean;
  readonly porque: string;
  /** Si la pregunta era de oído, lo que suena antes de contestar. */
  readonly oido?: EarExercise;
}

/** Poner fichas en orden: las notas de una escala, de grave a agudo. */
export interface Ordenar {
  readonly tipo: 'ordenar';
  readonly enunciado: string;
  /** En el orden bueno. Quien pinta las enseña barajadas (`fichasBarajadas`). */
  readonly fichas: readonly string[];
  readonly porque: string;
}

/** Unir cada cosa de la izquierda con la suya de la derecha. */
export interface Emparejar {
  readonly tipo: 'emparejar';
  readonly enunciado: string;
  readonly parejas: readonly { readonly izquierda: string; readonly derecha: string }[];
  readonly porque: string;
}

/** Escuchar y elegir: un ejercicio de oído de los de siempre (`ear.ts`). */
export interface EscucharYElegir {
  readonly tipo: 'escuchar-y-elegir';
  readonly oido: EarExercise;
}

/**
 * El dictado rítmico **construido**: suena el compás y se escribe con fichas de
 * figura, en vez de elegirlo entre cuatro escritos. Sale de los mismos dictados
 * de `ear.ts`, y se acierta si las celdas son las del ritmo que sonó.
 */
export interface DictadoRitmico {
  readonly tipo: 'dictado-ritmico';
  readonly enunciado: string;
  /** Lo que suena, con su pulso: el ejercicio de oído del que sale. */
  readonly oido: EarExercise;
  /** Las celdas buenas, en orden. */
  readonly ritmo: readonly Celda[];
  /** Las fichas que se ofrecen para escribirlo: las del ritmo y alguna más. */
  readonly fichas: readonly Celda[];
  readonly compuesto: boolean;
  readonly porque: string;
}

/** Tocar en el mástil dibujado dónde están unas notas. */
export interface MarcarMastil {
  readonly tipo: 'marcar-mastil';
  readonly enunciado: string;
  /** Las notas que hay que marcar, por su clase de altura. */
  readonly notas: readonly PitchClass[];
  /** Cómo se escriben, en el mismo orden, para la hoja de respuesta. */
  readonly nombres: readonly string[];
  readonly porque: string;
}

/**
 * Tocar con la guitarra, escuchado por el micro: un tramo de la escala o del
 * arpegio de la unidad, o entero.
 *
 * Las notas son las del ejercicio de tocar de siempre (`createExercise` y
 * `createArpeggioExercise` en `features/learn/exercise.ts`), de la `desde` a la
 * anterior a `hasta`: el dominio no las escribe dos veces. **Fallar una nota
 * apunta su propia posición** —`desde` más su sitio en el tramo—, que es la que
 * guarda la cola de las unidades de tocar.
 */
export interface Tocar {
  readonly tipo: 'tocar';
  readonly enunciado: string;
  readonly que:
    | { readonly escala: ScaleId; readonly arpegio?: undefined }
    | { readonly arpegio: ArpegioId; readonly escala?: undefined };
  readonly desde: number;
  readonly hasta: number;
}

/**
 * Cantar una nota o un intervalo sobre una nota que suena, validado por el
 * detector de tono (que llega a la voz, de 70 a 1400 Hz).
 *
 * Las alturas van en MIDI y no en nombres porque es lo que compara el detector;
 * el nombre, para decirlo, va aparte. Se valida la altura, no la sílaba: decir
 * «do» o «la» no se puede comprobar sin reconocer el habla.
 */
export interface Cantar {
  readonly tipo: 'cantar';
  readonly enunciado: string;
  /** La nota que suena primero, de referencia. */
  readonly referencia: number;
  /** La que hay que cantar. Igual que la referencia es cantar la nota dada. */
  readonly objetivo: number;
  /** Cómo se escribe la nota que hay que cantar. */
  readonly nombre: string;
  /** Cuánto puede desviarse lo cantado, en cents, y seguir valiendo. */
  readonly toleranciaCents: number;
  readonly porque: string;
}

/**
 * Leer un ritmo escrito y **pulsarlo** a su tiempo: suena un compás de
 * metrónomo de entrada y luego se pulsa cada golpe que suena, con el metrónomo
 * sonando debajo. Lo que se contesta son los instantes de cada pulsación, y los
 * juzga `juzgarLosPulsos` con una tolerancia que sigue al tempo
 * (`toleranciaDelPulso`, adr/0168).
 */
export interface LeerRitmo {
  readonly tipo: 'leer-ritmo';
  readonly enunciado: string;
  /** Lo que se lee, en celdas, como en el dictado rítmico: un compás o varios. */
  readonly ritmo: readonly Celda[];
  /** Seis por ocho: el pulso es la negra con puntillo. */
  readonly compuesto: boolean;
  /** Pulsos por compás: el de entrada tiene los mismos. */
  readonly pulsosPorCompas: number;
  /**
   * Pulsos por minuto: negras, negras con puntillo si es compuesto, o corcheas
   * si es de amalgama.
   */
  readonly bpm: number;
  /**
   * Compás de amalgama (adr/0263): las corcheas de cada grupo, `[3, 2]` en un 5/8.
   * El pulso es la corchea, que es lo único igual de un grupo a otro.
   */
  readonly amalgama?: readonly number[];
  /**
   * Cambios de compás (adr/0266): las negras de cada compás, `[2, 3, 2]` si va de
   * 2/4 a 3/4 y vuelve. La negra no cambia, y `pulsosPorCompas` es el primero, que
   * es el que mide la entrada.
   */
  readonly cambios?: readonly number[];
  /**
   * Cambio de compás con equivalencia (adr/0267): si cada compás es compuesto.
   * `[false, true, false]` va de 2/4 a 6/8 y vuelve con «negra = negra con
   * puntillo»: el pulso no se mueve y cambia en cuántas partes se divide. Todos
   * tienen `pulsosPorCompas` pulsos, y `compuesto` dice cómo es el primero.
   */
  readonly equivalencia?: readonly boolean[];
  readonly porque: string;
}

/**
 * Cantar una melodía corta escrita en el pentagrama, nota a nota, validada por el
 * detector de tono **sin la octava**, como `Cantar`. Antes suena la referencia
 * —el I–IV–V–I y la primera nota—, que es como empieza la lectura entonada de la
 * prueba de acceso.
 */
export interface CantarMelodia {
  readonly tipo: 'cantar-melodia';
  readonly enunciado: string;
  /** Lo que se lee: la clave, la armadura y las notas. */
  readonly pentagrama: PentagramaDibujado;
  /** Lo que se canta, en MIDI, una por nota del pentagrama. */
  readonly alturas: readonly number[];
  /** Cómo se escriben, para la hoja de respuesta. */
  readonly nombres: readonly string[];
  /** Lo que suena antes de cantar: la cadencia y la primera nota. */
  readonly referencia: EarExercise;
  readonly toleranciaCents: number;
  readonly porque: string;
}

/**
 * El dictado melódico **escrito**: suena la melodía y se escribe en el pentagrama
 * nota a nota, con el ritmo dado (todas iguales). Se acierta si cada nota es la
 * suya: letra, alteración y octava.
 */
export interface DictadoMelodico {
  readonly tipo: 'dictado-melodico';
  readonly enunciado: string;
  /** Lo que suena: la casa y la melodía, el ejercicio de oído del que sale. */
  readonly oido: EarExercise;
  readonly clave: Clave;
  readonly armadura?: KeySignature;
  /** Las notas buenas, en orden. */
  readonly notas: readonly NotaEscrita[];
  /** Cuántas del principio se dan escritas: la primera, como en el conservatorio. */
  readonly dadas: number;
  readonly porque: string;
}

/**
 * Leer deprisa: las notas salen una tras otra en el pentagrama y se nombran
 * eligiendo entre las siete. Hay un objetivo —tantas en tantos segundos— y al
 * acabar se da la marca. Sin vidas: una mal no corta nada.
 */
export interface LecturaRapida {
  readonly tipo: 'lectura-rapida';
  readonly enunciado: string;
  readonly clave: Clave;
  readonly notas: readonly NotaEscrita[];
  /** El tiempo del objetivo. */
  readonly segundos: number;
  /** Cuántas bien hacen falta, dentro del tiempo, para darla por buena. */
  readonly paraPasar: number;
  readonly porque: string;
}

/** Los catorce tipos de ejercicio. */
export type Ejercicio =
  | Elegir
  | LeerPentagrama
  | VerdaderoOFalso
  | Ordenar
  | Emparejar
  | EscucharYElegir
  | DictadoRitmico
  | MarcarMastil
  | Tocar
  | Cantar
  | LeerRitmo
  | CantarMelodia
  | DictadoMelodico
  | LecturaRapida;

export type TipoDeEjercicio = Ejercicio['tipo'];

/** Un paso que se contesta. */
export interface PasoDeEjercicio {
  readonly clase: 'ejercicio';
  /** Único dentro de la lección; un paso que vuelve al final conserva el suyo. */
  readonly id: string;
  /** La pregunta guardada de la que sale, o nulo si sale del dominio. */
  readonly origen: Origen | null;
  readonly ejercicio: Ejercicio;
}

export type Paso = Tarjeta | PasoDeEjercicio;

/**
 * Lo que pide un paso para hacerse, para poder saltarlo con «Ahora sin
 * guitarra» o «Ahora sin sonido» sin quedarse atascado.
 */
export type LoQuePide = 'nada' | 'sonido' | 'guitarra' | 'micro';

/** Una de las tres lecciones de una unidad. */
export interface Leccion {
  readonly unitId: string;
  readonly momento: Momento;
  /** 0, 1 o 2: la que se apunta en el avance (`completarLeccion`). */
  readonly numero: number;
  readonly pasos: readonly Paso[];
}
