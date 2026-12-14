/**
 * **Los retos de componer**: pasos pequeños, en orden, que dicen qué hacer ahora
 * (adr/0195).
 *
 * Quien no sabe música abre componer y no sabe por dónde empezar. Los retos son
 * el camino de un juego: uno cada vez, con lo que hay que hacer y una pista, y
 * al conseguirlo se pasa al siguiente. **Cada uno se comprueba con la canción**,
 * no con un botón de «hecho»: el reto de acabar en casa se supera cuando la
 * canción acaba en casa.
 *
 * Dos no se ven en la canción —afinar y tocarla entera— y llegan como logros
 * que apunta quien los vio pasar (el afinador, el ensayo).
 *
 * Lo que enseña cada uno es lo mismo que «Lo que has hecho» (adr/0192) dice
 * después: la casa, la tensión que vuelve, las partes. Los retos lo piden antes.
 */

import type { Arrangement } from './arrangement';
import type { DegreeSymbol } from './progressions';

/** Lo que se consigue fuera de la canción y se apunta al verlo pasar. */
export type Logro = 'afinado' | 'ensayado';

export type RetoId =
  | 'afinar'
  | 'primer-acorde'
  | 'tres-acordes'
  | 'acaba-en-casa'
  | 'tension-y-vuelta'
  | 'melodia'
  | 'dos-partes'
  | 'tocarla-entera';

export interface Reto {
  readonly id: RetoId;
  readonly titulo: string;
  /** Qué hacer, en una frase y sin jerga. */
  readonly que: string;
  /** Por qué, o cómo: lo que se aprende haciéndolo. */
  readonly pista: string;
}

export const RETOS: readonly Reto[] = [
  {
    id: 'afinar',
    titulo: 'Afina la guitarra',
    que: 'Toca cada cuerda al aire en el afinador de Herramientas hasta que diga que está afinada.',
    pista: 'Con la guitarra desafinada, hasta los acordes bien puestos suenan mal.',
  },
  {
    id: 'primer-acorde',
    titulo: 'Tu primer acorde',
    que: 'Pulsa Tocar y rasguea un acorde, o elige uno de los que te propongo.',
    pista: 'Un acorde ya es el principio de una canción.',
  },
  {
    id: 'tres-acordes',
    titulo: 'Tres acordes distintos',
    que: 'Junta tres acordes diferentes en una parte.',
    pista: 'Con tres acordes se escribe medio repertorio de rock y de pop.',
  },
  {
    id: 'acaba-en-casa',
    titulo: 'Acaba en casa',
    que: 'Haz que el último acorde de la canción sea el de su tonalidad.',
    pista: 'La casa es el acorde donde todo descansa: acabar ahí suena a final.',
  },
  {
    id: 'tension-y-vuelta',
    titulo: 'Tensión y vuelta',
    que: 'Pon el acorde V justo antes de la casa.',
    pista: 'El V pide volver a casa, y es el paso que más cierra.',
  },
  {
    id: 'melodia',
    titulo: 'Una melodía encima',
    que: 'Toca un punteo de cuatro notas o más, o escríbelo en el pentagrama.',
    pista: 'Los acordes son el suelo; la melodía es lo que se tararea.',
  },
  {
    id: 'dos-partes',
    titulo: 'Estrofa y estribillo',
    que: 'Añade otra parte a la canción.',
    pista: 'Dos partes que se turnan ya son una forma de canción.',
  },
  {
    id: 'tocarla-entera',
    titulo: 'Tócala entera',
    que: 'En Ensayar, tócate la canción de principio a fin.',
    pista: 'Tocarla entera es lo que la convierte en tuya.',
  },
];

/** Las notas que hacen falta para que un punteo cuente como melodía. */
export const NOTAS_DE_UNA_MELODIA = 4;

const CASA: readonly DegreeSymbol[] = ['I', 'i'];

/** Si la canción, tal como está, cumple el reto. Afinar y tocarla entera no se ven en ella. */
function seVeEnLaCancion(id: RetoId, arrangement: Arrangement): boolean {
  const { parts } = arrangement;
  const bloques = parts.flatMap((part) => part.blocks);
  switch (id) {
    case 'primer-acorde':
      return bloques.length > 0;
    case 'tres-acordes':
      return parts.some((part) => new Set(part.blocks.map((block) => block.degree)).size >= 3);
    case 'acaba-en-casa': {
      const ultimo = bloques.at(-1);
      return ultimo !== undefined && CASA.includes(ultimo.degree);
    }
    case 'tension-y-vuelta':
      return parts.some((part) =>
        part.blocks.some(
          (block, indice) =>
            block.degree === 'V' && CASA.includes(part.blocks[indice + 1]?.degree ?? 'V'),
        ),
      );
    case 'melodia':
      return parts.some((part) => part.notes.length >= NOTAS_DE_UNA_MELODIA);
    case 'dos-partes':
      return parts.length >= 2;
    default:
      return false;
  }
}

const POR_LOGRO: Readonly<Partial<Record<RetoId, Logro>>> = {
  afinar: 'afinado',
  'tocarla-entera': 'ensayado',
};

/**
 * Los retos que se cumplen ahora: por la canción, por los logros apuntados, o
 * porque ya se cumplieron antes (`yaConseguidos`), que un reto superado no se
 * pierde por borrar la canción.
 */
export function retosCumplidos(
  arrangement: Arrangement,
  logros: ReadonlySet<Logro>,
  yaConseguidos: ReadonlySet<RetoId>,
): ReadonlySet<RetoId> {
  return new Set(
    RETOS.filter((reto) => {
      const logro = POR_LOGRO[reto.id];
      return (
        yaConseguidos.has(reto.id) ||
        (logro !== undefined && logros.has(logro)) ||
        seVeEnLaCancion(reto.id, arrangement)
      );
    }).map((reto) => reto.id),
  );
}

/** El reto de ahora: el primero sin cumplir, o nulo si están todos. */
export function retoDeAhora(cumplidos: ReadonlySet<RetoId>): Reto | null {
  return RETOS.find((reto) => !cumplidos.has(reto.id)) ?? null;
}

/** Lo que se guarda de los retos en este navegador: lo conseguido y los logros. */
export interface LoGuardadoDeLosRetos {
  readonly conseguidos: ReadonlySet<RetoId>;
  readonly logros: ReadonlySet<Logro>;
}

export const NADA_GUARDADO: LoGuardadoDeLosRetos = { conseguidos: new Set(), logros: new Set() };

const IDS: ReadonlySet<string> = new Set(RETOS.map((reto) => reto.id));
const LOGROS: ReadonlySet<string> = new Set(['afinado', 'ensayado']);

function deLaLista<T extends string>(valor: unknown, validos: ReadonlySet<string>): Set<T> {
  return new Set(
    Array.isArray(valor)
      ? valor.filter((uno): uno is T => typeof uno === 'string' && validos.has(uno))
      : [],
  );
}

/**
 * Lee lo guardado. **Lo roto o lo de otra versión no rompe nada**: se queda lo
 * que se reconoce y lo demás se descarta, que un reto que ya no existe no tiene
 * dónde pintarse.
 */
export function leerLosRetos(crudo: string | null): LoGuardadoDeLosRetos {
  if (crudo === null) {
    return NADA_GUARDADO;
  }
  let valor: unknown;
  try {
    valor = JSON.parse(crudo);
  } catch {
    return NADA_GUARDADO;
  }
  const objeto = (typeof valor === 'object' && valor !== null ? valor : {}) as Record<
    string,
    unknown
  >;
  return {
    conseguidos: deLaLista<RetoId>(objeto.conseguidos, IDS),
    logros: deLaLista<Logro>(objeto.logros, LOGROS),
  };
}

export function escribirLosRetos(guardado: LoGuardadoDeLosRetos): string {
  return JSON.stringify({
    conseguidos: [...guardado.conseguidos].sort(),
    logros: [...guardado.logros].sort(),
  });
}
