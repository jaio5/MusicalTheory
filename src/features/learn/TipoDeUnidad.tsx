import type { ReactElement } from 'react';

import type { QuePractica, Unit } from '@core/music';
import {
  IconoLapiz,
  IconoMetronomo,
  IconoMicro,
  IconoNota,
  IconoOido,
  IconoTeoria,
  IconoTocar,
} from '@ui/icons';

/**
 * El tipo que se pinta: el de la unidad, y en las prácticas lo que se hace en
 * ellas —pulsar, cantar, escribir, leer—, que son cuatro cosas distintas aunque
 * las cuatro sean `practica` (adr/0169).
 */
export type Tipo = Exclude<Unit['kind'], 'practica'> | QuePractica;

/** Lo que se pinta de una unidad: su tipo, o lo que se hace si es práctica. */
export function tipoDe(unit: Unit): Tipo {
  return unit.kind === 'practica' ? unit.practica : unit.kind;
}

/**
 * Qué se hace en una unidad, dicho con un dibujo y con una palabra.
 *
 * Estaba escrito en dos sitios —el nodo del camino y el botón de seguir— como
 * `kind === 'play' ? IconoTocar : IconoTeoria`, y por eso las unidades de oído
 * salían con el libro de teoría: el ternario no sabía que había una tercera. Una
 * tabla con todas las claves del tipo hace que TypeScript se queje si llega otra,
 * en vez de pintarla con el icono de otra.
 */
const ICONO: Readonly<Record<Tipo, () => ReactElement>> = {
  theory: IconoTeoria,
  ear: IconoOido,
  play: IconoTocar,
  'leer-ritmo': IconoMetronomo,
  cantar: IconoMicro,
  dictado: IconoLapiz,
  'leer-notas': IconoNota,
};

/** El nombre del tipo junto al nodo: lo que hace falta saber antes de entrar. */
export const NOMBRE_DEL_TIPO: Readonly<Record<Tipo, string>> = {
  theory: 'Teoría',
  ear: 'Oído',
  play: 'Con la guitarra',
  'leer-ritmo': 'Pulsando',
  cantar: 'Cantando',
  dictado: 'Escribiendo lo que suena',
  'leer-notas': 'Leyendo deprisa',
};

export function IconoDeUnidad({ kind }: { readonly kind: Tipo }) {
  const Icono = ICONO[kind];
  return <Icono />;
}

/** El avance de un curso: «5 de 9 hechas», y «0 de 1 hecha» si solo tiene una. */
export function cuantasHechas(hechas: number, total: number): string {
  return `${hechas} de ${total} ${total === 1 ? 'hecha' : 'hechas'}`;
}
