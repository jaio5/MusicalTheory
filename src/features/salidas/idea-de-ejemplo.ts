/**
 * La idea de ejemplo que ve quien no tiene el plan Medio: **una**, sobre su canción,
 * construida aquí con el dominio y sin llamar a la ruta (adr/0153).
 *
 * Una y fija —seguirla, o cambiar el final si ya no cabe nada detrás— y no la que
 * pidan los chips: con los chips sería pedir ideas gratis, que es justo lo que el
 * ADR 0151 decidió no regalar. Lo que se enseña es cómo es una idea de verdad, con
 * su consejo, su tablatura y su porqué.
 *
 * Fichero aparte porque **trae el dominio entero al navegador** —el generador de
 * salidas y su juez, unas decenas de KB— y solo lo necesita quien no tiene el plan:
 * la pantalla lo pide con `import()` cuando hace falta.
 */

import { tituloEnLlano } from '@core/music';

import { validateSalidas, type SalidaPropuesta } from './contract';
import { salidasDe } from './menu';
import type { SalidasRequest } from './peticion';

/** La mejor idea del menú para esta petición, escrita por el dominio, o nula si no hay ninguna. */
export function ideaDeEjemplo(peticion: SalidasRequest): SalidaPropuesta | null {
  const [mejor] = salidasDe(peticion);
  if (mejor === undefined) {
    return null;
  }
  // Por el mismo validador que lo que contesta la ruta: así el ejemplo lleva el
  // título, el consejo y los colores que llevaría una idea pedida.
  const [idea] = validateSalidas(
    { versions: [{ opcion: 1, title: tituloEnLlano(mejor), why: mejor.que }] },
    peticion,
    { origen: 'dominio' },
  );
  /* v8 ignore next -- lo que sale del menú pasa el validador por construcción */
  return idea ?? null;
}
