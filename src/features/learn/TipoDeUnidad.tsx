import type { ReactElement } from 'react';

import type { Unit } from '@core/music';
import { IconoOido, IconoTeoria, IconoTocar } from '@ui/icons';

type Tipo = Unit['kind'];

/**
 * Qué se hace en una unidad, dicho con un dibujo y con una palabra.
 *
 * Estaba escrito en dos sitios —el nodo del camino y el botón de seguir— como
 * `kind === 'play' ? IconoTocar : IconoTeoria`, y por eso las unidades de oído
 * salían con el libro de teoría: el ternario no sabía que había una tercera. Una
 * tabla con las tres claves del tipo hace que TypeScript se queje si llega una
 * cuarta, en vez de pintarla con el icono de otra.
 */
const ICONO: Readonly<Record<Tipo, () => ReactElement>> = {
  theory: IconoTeoria,
  ear: IconoOido,
  play: IconoTocar,
};

/** El nombre del tipo junto al nodo: lo que hace falta saber antes de entrar. */
export const NOMBRE_DEL_TIPO: Readonly<Record<Tipo, string>> = {
  theory: 'Teoría',
  ear: 'Oído',
  play: 'Con la guitarra',
};

export function IconoDeUnidad({ kind }: { readonly kind: Tipo }) {
  const Icono = ICONO[kind];
  return <Icono />;
}

/** El avance de un curso: «5 de 9 hechas», y «0 de 1 hecha» si solo tiene una. */
export function cuantasHechas(hechas: number, total: number): string {
  return `${hechas} de ${total} ${total === 1 ? 'hecha' : 'hechas'}`;
}
