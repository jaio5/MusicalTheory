import { describe, expect, it } from 'vitest';

import { coloresDe } from './colores';
import type { PasoPosible, PathStep } from './tipos';

const tuyos = (texto: string): PathStep[] =>
  texto.split(' ').map((degree) => ({ degree: degree as PathStep['degree'], beats: 4 }));
const cancion = (texto: string): PasoPosible[] =>
  tuyos(texto).map((paso) => ({ ...paso, move: null }));

/**
 * Cómo acaba una canción tiene tres respuestas y no dos: en casa, en el aire, o en
 * el reposo frigio de una andaluza, que no es la tónica y sí es acabar.
 */
describe('cómo acaba', () => {
  it('en la tónica cierra, y fuera de ella se queda abierta', () => {
    expect(coloresDe('major', tuyos('I V vi IV'), cancion('I V vi IV I IV V I'))).toContain(
      'cierra',
    );
    expect(coloresDe('major', tuyos('I V vi IV'), cancion('I V vi IV I ii V'))).toContain(
      'abierto',
    );
  });

  it('una andaluza que vuelve a bajar hasta su V reposa, con estilo o sin él', () => {
    const colores = coloresDe('minor', tuyos('i VII VI V'), cancion('i VII VI V i VII VI V'));
    expect(colores).toContain('reposa');
    expect(colores).not.toContain('abierto');
    // Parada en el VII no ha llegado a ningún sitio.
    expect(coloresDe('minor', tuyos('i VII VI V'), cancion('i VII VI V i VII'))).toContain(
      'abierto',
    );
  });

  it('en un mayor con el estilo flamenco, bajar al V de la relativa por el IV reposa', () => {
    const baja = cancion('I V vi IV vi V IV V/vi');
    const colores = coloresDe('major', tuyos('I V vi IV'), baja, 'flamenco');
    expect(colores).toContain('reposa');
    // El acorde en el que descansa no cuenta como tensión, aunque se escriba V/vi.
    expect(colores).not.toContain('tension');
    // Sin el estilo, el mismo final es una dominante secundaria colgada.
    const colgada = coloresDe('major', tuyos('I V vi IV'), baja);
    expect(colgada).toContain('abierto');
    expect(colgada).toContain('tension');
  });
});
