/**
 * Hacer una lección: qué paso toca, si se acertó y qué vuelve al final.
 *
 * **Lo fallado vuelve al final de la lección** con otra cara —las opciones en
 * otro orden— y la lección termina cuando todo se ha acertado una vez. Sin vidas y
 * sin bloquear: como mucho dura los pasos fallados de más, y no hay forma de
 * quedarse atascado, porque un paso que se acierta no vuelve. Lo fallado va además
 * a la cola del repaso si tiene origen; eso lo apunta quien llama, con
 * `missQuestion`, igual que hoy (adr/0161).
 *
 * Es una máquina de estados pura: cada respuesta devuelve un estado nuevo, y la
 * pantalla solo pinta el paso actual.
 */

import { barajada, semillaDe } from '../baraja';
import type { Celda } from '../ear';
import type { PitchClass } from '../notes';
import { mismaNotaEscrita, type NotaEscrita } from '../pentagrama';
import type { Letter } from '../spelling';

import { juzgarLosPulsos, marcaDeLaLectura, pulsosBien } from './practicos';
import type { Ejercicio, LoQuePide, Paso } from './tipos';

/** Lo que hace falta para seguir una lista de pasos: una lección o la práctica del día. */
export interface ConPasos {
  readonly pasos: readonly Paso[];
}

export interface EnLaLeccion {
  /** Lo que queda por hacer, el actual primero. */
  readonly cola: readonly Paso[];
  /** Los pasos ya superados: leídos o acertados. */
  readonly hechos: number;
  /** Cuántas veces ha vuelto cada paso, por su id: es la sal de su otra cara. */
  readonly vueltas: Readonly<Record<string, number>>;
  /** Los ejercicios que se fallaron alguna vez, por su id. */
  readonly fallados: readonly string[];
  /** Los ejercicios acertados a la primera. */
  readonly aLaPrimera: number;
  /** Aciertos seguidos ahora mismo; un fallo lo pone a cero. */
  readonly seguidas: number;
  /** Pasos que se saltaron con «Ahora sin guitarra» o «Ahora sin sonido». */
  readonly saltados: number;
  /**
   * Si lo fallado **no vuelve**: el simulacro de la prueba de acceso, donde cada
   * pregunta se contesta una vez, como en el examen (adr/0167). Sin el campo,
   * vuelve, que es la lección.
   */
  readonly sinVolver?: boolean;
  /**
   * Si **el primer fallo la acaba**: el reto de la unidad, que es del tirón
   * (adr/0258). Lo que quedaba no se hace, y `fallados` dice que no salió.
   */
  readonly alPrimerFallo?: boolean;
}

/** Cómo se hace una lista de pasos: de partida, como una lección. */
export interface ComoSeHace {
  /** Lo fallado se da por contestado y no vuelve al final (adr/0167). */
  readonly sinVolver?: boolean;
  /** El primer fallo acaba la lista (adr/0258). */
  readonly alPrimerFallo?: boolean;
}

export function empezarLeccion(leccion: ConPasos, como: ComoSeHace = {}): EnLaLeccion {
  return {
    cola: leccion.pasos,
    hechos: 0,
    vueltas: {},
    fallados: [],
    aLaPrimera: 0,
    seguidas: 0,
    saltados: 0,
    ...(como.sinVolver === true ? { sinVolver: true } : {}),
    ...(como.alPrimerFallo === true ? { alPrimerFallo: true } : {}),
  };
}

/** El paso que toca, o nulo si la lección está terminada. */
export function pasoActual(estado: EnLaLeccion): Paso | null {
  return estado.cola[0] ?? null;
}

export function leccionTerminada(estado: EnLaLeccion): boolean {
  return estado.cola.length === 0;
}

/**
 * Si cuenta como hecha: terminada **y sin nada saltado**. Saltar los pasos de
 * guitarra deja la lección pendiente —su muesca sin encender— y no resta nada.
 */
export function leccionCompleta(estado: EnLaLeccion): boolean {
  return leccionTerminada(estado) && estado.saltados === 0;
}

/** De 0 a 1: lo hecho sobre lo hecho más lo que queda, contando lo que volvió. */
export function avanceDeLaLeccion(estado: EnLaLeccion): number {
  const total = estado.hechos + estado.cola.length;
  return total === 0 ? 1 : estado.hechos / total;
}

/**
 * Sigue: una tarjeta se da por leída; un ejercicio necesita saber si se acertó.
 *
 * Acertado, sale de la cola. Fallado, vuelve al final con otra cara; **sin
 * volver** (el simulacro), sale también, apuntado como fallado; y **al primer
 * fallo** (el reto de la unidad) se acaba ahí, con lo que quedaba sin hacer. Con
 * la lección terminada no hace nada.
 */
export function seguir(estado: EnLaLeccion, acierto = true): EnLaLeccion {
  const [actual, ...resto] = estado.cola;
  if (actual === undefined) {
    return estado;
  }
  if (actual.clase === 'tarjeta' || acierto) {
    const primera = actual.clase === 'ejercicio' && !estado.fallados.includes(actual.id);
    return {
      ...estado,
      cola: resto,
      hechos: estado.hechos + 1,
      aLaPrimera: estado.aLaPrimera + (primera ? 1 : 0),
      seguidas: actual.clase === 'ejercicio' ? estado.seguidas + 1 : estado.seguidas,
    };
  }
  const fallados = estado.fallados.includes(actual.id)
    ? estado.fallados
    : [...estado.fallados, actual.id];
  if (estado.alPrimerFallo === true) {
    return { ...estado, cola: [], fallados, seguidas: 0 };
  }
  if (estado.sinVolver === true) {
    return { ...estado, cola: resto, hechos: estado.hechos + 1, fallados, seguidas: 0 };
  }
  const vuelta = (estado.vueltas[actual.id] ?? 0) + 1;
  return {
    ...estado,
    cola: [
      ...resto,
      { ...actual, ejercicio: otraCara(actual.ejercicio, `${actual.id}|${vuelta}`) },
    ],
    vueltas: { ...estado.vueltas, [actual.id]: vuelta },
    fallados,
    seguidas: 0,
  };
}

/**
 * Quita lo que queda que pide guitarra (o sonido): «Ahora sin guitarra». Lo
 * quitado no se cuenta como hecho ni como fallado, y deja la lección pendiente.
 */
export function saltarLosQuePiden(estado: EnLaLeccion, pide: LoQuePide): EnLaLeccion {
  const quedan = estado.cola.filter((paso) => !pideLoQue(paso, pide));
  return {
    ...estado,
    cola: quedan,
    saltados: estado.saltados + estado.cola.length - quedan.length,
  };
}

/** Si un paso pide algo: la guitarra pide también el micro, y el micro, sonido no. */
function pideLoQue(paso: Paso, pide: LoQuePide): boolean {
  const necesita = loQuePide(paso);
  return necesita === pide || (pide === 'guitarra' && necesita === 'micro');
}

/** Lo que necesita un paso para poder hacerse. */
export function loQuePide(paso: Paso): LoQuePide {
  if (paso.clase === 'tarjeta') {
    return 'nada';
  }
  switch (paso.ejercicio.tipo) {
    case 'escuchar-y-elegir':
    case 'dictado-ritmico':
    case 'leer-ritmo':
    case 'dictado-melodico':
      return 'sonido';
    case 'verdadero-o-falso':
      return paso.ejercicio.oido === undefined ? 'nada' : 'sonido';
    case 'tocar':
      return 'guitarra';
    case 'cantar':
    case 'cantar-melodia':
      return 'micro';
    default:
      return 'nada';
  }
}

/**
 * La otra cara de un ejercicio que vuelve: las mismas opciones en otro orden, para
 * que no se conteste por el sitio. Lo que no tiene opciones vuelve igual.
 */
export function otraCara(ejercicio: Ejercicio, sal: string): Ejercicio {
  const semilla = semillaDe(sal);
  switch (ejercicio.tipo) {
    case 'elegir':
    case 'leer-pentagrama':
      return { ...ejercicio, opciones: barajada(ejercicio.opciones, semilla) };
    case 'escuchar-y-elegir':
      return {
        ...ejercicio,
        oido: { ...ejercicio.oido, choices: barajada(ejercicio.oido.choices, semilla) },
      };
    default:
      return ejercicio;
  }
}

/** Lo que se contesta en cada tipo de ejercicio. */
export type Respuesta =
  | { readonly tipo: 'opcion'; readonly texto: string }
  | { readonly tipo: 'verdadero-o-falso'; readonly dice: boolean }
  | { readonly tipo: 'orden'; readonly fichas: readonly string[] }
  | { readonly tipo: 'parejas'; readonly parejas: Readonly<Record<string, string>> }
  | { readonly tipo: 'ritmo'; readonly celdas: readonly Celda[] }
  | { readonly tipo: 'mastil'; readonly notas: readonly PitchClass[] }
  | { readonly tipo: 'del-micro'; readonly acierto: boolean }
  /** Leer un ritmo: cuándo se pulsó, en ms desde el primer pulso del ritmo. */
  | { readonly tipo: 'pulsos'; readonly instantes: readonly number[] }
  /** El dictado escrito: una nota por hueco, o nulo si está vacío. */
  | { readonly tipo: 'notas'; readonly notas: readonly (NotaEscrita | null)[] }
  /** Leer deprisa: la letra elegida para cada nota y lo que se tardó en todas. */
  | { readonly tipo: 'lectura'; readonly letras: readonly Letter[]; readonly ms: number };

function iguales<T>(una: readonly T[], otra: readonly T[]): boolean {
  return una.length === otra.length && una.every((valor, indice) => valor === otra[indice]);
}

/**
 * Si una respuesta es la buena. **La opción se contesta por su texto**, no por su
 * sitio: la otra cara cambia el orden, y un índice guardado apuntaría a otra.
 *
 * Tocar y cantar los juzga el micro (el motor de tono, con su tolerancia), y aquí
 * solo llega si acertó. Una respuesta de otro tipo que el ejercicio es un fallo.
 */
export function comprobar(ejercicio: Ejercicio, respuesta: Respuesta): boolean {
  switch (ejercicio.tipo) {
    case 'elegir':
    case 'leer-pentagrama':
      return (
        respuesta.tipo === 'opcion' &&
        ejercicio.opciones.some((opcion) => opcion.correct && opcion.text === respuesta.texto)
      );
    case 'escuchar-y-elegir':
      return (
        respuesta.tipo === 'opcion' &&
        ejercicio.oido.choices.some((opcion) => opcion.correct && opcion.text === respuesta.texto)
      );
    case 'verdadero-o-falso':
      return respuesta.tipo === 'verdadero-o-falso' && respuesta.dice === ejercicio.verdadera;
    case 'ordenar':
      return respuesta.tipo === 'orden' && iguales(respuesta.fichas, ejercicio.fichas);
    case 'emparejar':
      return (
        respuesta.tipo === 'parejas' &&
        Object.keys(respuesta.parejas).length === ejercicio.parejas.length &&
        ejercicio.parejas.every((pareja) => respuesta.parejas[pareja.izquierda] === pareja.derecha)
      );
    case 'dictado-ritmico':
      return respuesta.tipo === 'ritmo' && iguales(respuesta.celdas, ejercicio.ritmo);
    case 'marcar-mastil': {
      if (respuesta.tipo !== 'mastil') {
        return false;
      }
      const marcadas = new Set(respuesta.notas);
      return (
        marcadas.size === new Set(ejercicio.notas).size &&
        ejercicio.notas.every((nota) => marcadas.has(nota))
      );
    }
    case 'tocar':
    case 'cantar':
    case 'cantar-melodia':
      return respuesta.tipo === 'del-micro' && respuesta.acierto;
    case 'leer-ritmo':
      return (
        respuesta.tipo === 'pulsos' && pulsosBien(juzgarLosPulsos(ejercicio, respuesta.instantes))
      );
    case 'dictado-melodico':
      return (
        respuesta.tipo === 'notas' &&
        respuesta.notas.length === ejercicio.notas.length &&
        ejercicio.notas.every((nota, sitio) => {
          const escrita = respuesta.notas[sitio];
          return escrita != null && mismaNotaEscrita(escrita, nota);
        })
      );
    case 'lectura-rapida': {
      if (respuesta.tipo !== 'lectura') {
        return false;
      }
      const { aciertos, aTiempo } = marcaDeLaLectura(ejercicio, respuesta.letras, respuesta.ms);
      return aTiempo && aciertos >= ejercicio.paraPasar;
    }
  }
}
