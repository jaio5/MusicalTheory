import { describe, expect, it } from 'vitest';

import { LOS_DE_LA_TONALIDAD, opcionesParaCorregir } from './corregir-un-acorde';
import { degreesFor } from './progressions';

describe('las opciones para corregir un acorde', () => {
  it('primero lo que consideró el motor, después los de la tonalidad', () => {
    expect(opcionesParaCorregir('major', 'vi', ['IV'])).toEqual(['IV', 'I', 'V', 'ii', 'iii']);
  });

  it('sin repetir ninguno y sin el que ya está', () => {
    const opciones = opcionesParaCorregir('minor', 'i', ['VI', 'i', 'VI', 'bII']);

    expect(opciones).toEqual(['VI', 'bII', 'VII', 'III', 'iv', 'V', 'v']);
    expect(new Set(opciones).size).toBe(opciones.length);
  });

  it('sin nada del motor, siguen estando todos los de la tonalidad menos el puesto', () => {
    expect(opcionesParaCorregir('major', 'I', [])).toEqual(['IV', 'V', 'vi', 'ii', 'iii']);
  });

  // Que nadie meta un grado que el modo no tiene: `blockChord` no perdona un `I`
  // en menor, y la pantalla entera caería por un botón.
  it('los de la tonalidad son grados de su modo', () => {
    for (const mode of ['major', 'minor'] as const) {
      for (const grado of LOS_DE_LA_TONALIDAD[mode]) {
        expect(degreesFor(mode)).toContain(grado);
      }
    }
  });
});
