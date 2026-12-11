import type { Part } from '@core/music';

/**
 * Dónde está un acorde dicho como se busca: «Estrofa, compás 3».
 *
 * Lo usan las dos maneras de corregir —la cola del lienzo y los acordes de la
 * toma—, y tienen que decirlo igual: es el mismo acorde visto desde dos sitios.
 */
export function dondeEsta(sitio: { part: Part; index: number }, beatsPerBar: number): string {
  const inicio = sitio.part.blocks
    .slice(0, sitio.index)
    .reduce((suma, block) => suma + block.beats, 0);
  return `${sitio.part.name}, compás ${Math.floor(inicio / beatsPerBar) + 1}`;
}
