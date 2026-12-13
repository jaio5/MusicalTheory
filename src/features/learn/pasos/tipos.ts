import type { EarExercise, Ejercicio, KeyMode, Notacion, PitchClass, Respuesta } from '@core/music';

/**
 * Lo que recibe la pieza de cada tipo de ejercicio.
 *
 * **La pieza lleva lo que se está contestando** —lo elegido, las fichas puestas,
 * las notas marcadas— y avisa de cada cambio con la respuesta ya escrita en el
 * idioma del dominio (`Respuesta`). Quien la monta, la lección, decide cuándo
 * se comprueba y con qué: `comprobar` del dominio. Así ninguna pieza sabe qué es
 * acertar, y ninguna corrige por su cuenta (ESTILO, «ninguna corrige»).
 *
 * Una pieza se monta de nuevo en cada vuelta de su paso (`key`), así que lo que
 * lleve dentro empieza en blanco cuando lo fallado vuelve al final.
 */
export interface PropsDelPaso<E extends Ejercicio> {
  readonly ejercicio: E;
  /** Ya comprobado: se enseña corregido y no se puede cambiar. */
  readonly corregido: boolean;
  /** Lo contestado hasta ahora, o nulo si se ha deshecho todo. */
  readonly onResponder: (respuesta: Respuesta | null) => void;
  readonly notacion: Notacion;
  /** El id del título del paso, que da nombre al grupo de opciones. */
  readonly etiquetadaPor: string;
}

/** Lo que además necesita una pieza que suena. */
export interface ConSonido {
  /** Hace sonar un ejercicio de oído en la tonalidad de la lección. */
  readonly onOir: (oido: EarExercise) => void;
}

/** La tonalidad en la que va la lección: la que escribe y la que suena. */
export interface Tonalidad {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}

/**
 * Lo que necesita una pieza que se contesta con el micro: tocar y cantar.
 *
 * Esas no pasan por «Comprobar»: las juzga el motor de tono, nota a nota, y
 * avisan una vez al terminar (`onResuelto`). `tropiezos` son las posiciones que
 * costaron —en tocar, las notas que se soltaron dos veces—, para la cola del
 * repaso.
 */
export interface DelMicro {
  readonly tonalidad: Tonalidad;
  readonly notacion: Notacion;
  readonly onResuelto: (acierto: boolean, tropiezos: readonly number[]) => void;
}
