/**
 * Lo que tenías pensado al pedir ideas: el **rumbo**, en una lista cerrada.
 *
 * Vivía diluido en tres sitios —el `kind` continuar o retocar, el papel de la parte
 * y el texto libre— y el dominio solo leía los dos primeros: «quería otro final»
 * llegaba al modelo como una frase y al dominio como nada. Cada rumbo es algo que el
 * dominio **sabe construir y comprobar**: un camino, un color o lo que se añade, y
 * por eso es una lista cerrada y no texto (adr/0151).
 *
 * El rumbo **decide el `kind`**: quien elige «Otro final» no tiene por qué saber
 * que eso es retocar.
 */
import type { PathKind, PathStep, SalidaPosible } from './tipos';

export type Rumbo =
  | 'seguir'
  | 'que-cierre'
  | 'abierto'
  | 'mas-largo'
  | 'contraste'
  | 'estribillo-que-levante'
  | 'otro-final'
  | 'rearmonizar'
  | 'mas-lenta'
  | 'mas-movida';

/** Lo que el dominio sabe de un rumbo: cómo se llama, qué pide y cuándo se cumple. */
export interface DefinicionDeRumbo {
  readonly id: Rumbo;
  /** Cómo se dice en la pantalla, y en el aviso cuando ninguna lo cumple. */
  readonly nombre: string;
  readonly kind: PathKind;
  /** Si una salida lo cumple, mirando lo tuyo y lo que queda. */
  readonly cumple: (salida: SalidaPosible, original: readonly PathStep[]) => boolean;
}

/** Los compases que se añaden al continuar: los de las partes que no son la tuya. */
function añadidos(salida: SalidaPosible): number {
  return salida.secciones
    .filter((seccion) => !seccion.yours)
    .reduce((suma, seccion) => suma + seccion.steps.length, 0);
}

export const RUMBOS: Readonly<Record<Rumbo, DefinicionDeRumbo>> = {
  seguir: {
    id: 'seguir',
    nombre: 'Seguirla',
    kind: 'continuar',
    cumple: (salida) => salida.path === 'seguir',
  },
  'que-cierre': {
    id: 'que-cierre',
    nombre: 'Que cierre',
    kind: 'continuar',
    cumple: (salida) => salida.colores.includes('cierra'),
  },
  abierto: {
    id: 'abierto',
    nombre: 'Que se quede abierta',
    kind: 'continuar',
    cumple: (salida) => salida.colores.includes('abierto'),
  },
  'mas-largo': {
    id: 'mas-largo',
    nombre: 'Más larga',
    kind: 'continuar',
    // Que lo nuevo sea al menos tan largo como lo tuyo: si no, alarga un poco y ya.
    cumple: (salida, original) => añadidos(salida) >= original.length,
  },
  contraste: {
    id: 'contraste',
    nombre: 'Una parte distinta',
    kind: 'continuar',
    cumple: (salida) => salida.path === 'contraste',
  },
  'estribillo-que-levante': {
    id: 'estribillo-que-levante',
    nombre: 'Un estribillo que levante',
    kind: 'continuar',
    // «Que levante» no es una regla que el dominio sepa medir entera: se cumple
    // con una parte nueva que aclara o que tensa, que es lo que sabe contar.
    cumple: (salida) =>
      añadidos(salida) > 0 &&
      (salida.colores.includes('aclara') || salida.colores.includes('tension')),
  },
  'otro-final': {
    id: 'otro-final',
    nombre: 'Otro final',
    kind: 'retocar',
    cumple: (salida) => salida.path === 'otro-final',
  },
  rearmonizar: {
    id: 'rearmonizar',
    nombre: 'Los mismos compases, otro color',
    kind: 'retocar',
    cumple: (salida) => salida.path === 'rearmonizar',
  },
  'mas-lenta': {
    id: 'mas-lenta',
    nombre: 'Más lenta',
    kind: 'retocar',
    cumple: (salida) => salida.colores.includes('mas-lento'),
  },
  'mas-movida': {
    id: 'mas-movida',
    nombre: 'Más movida',
    kind: 'retocar',
    cumple: (salida) => salida.colores.includes('mas-rapido'),
  },
};

export const RUMBO_IDS: readonly Rumbo[] = Object.keys(RUMBOS) as Rumbo[];

/** Si un valor cualquiera, leído de una petición, es un rumbo. */
export function esRumbo(valor: unknown): valor is Rumbo {
  return typeof valor === 'string' && Object.hasOwn(RUMBOS, valor);
}

/** Lo que pide un rumbo: continuar la canción o retocar sus compases. */
export function kindDelRumbo(rumbo: Rumbo): PathKind {
  return RUMBOS[rumbo].kind;
}
