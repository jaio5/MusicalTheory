import { describe, expect, it } from 'vitest';

import {
  blockChord,
  MAX_PARTS,
  ponerParteEnLaVecina,
  tonicaDe,
  type Arrangement,
} from './arrangement';
import { modulaciones } from './modular';
import { pitchClassFromName, type NoteName, type PitchClass } from './notes';
import { resolveDegree } from './progressions';

/**
 * Modular a la vecina con un pivote (adr/0259): el pivote es el mismo acorde en
 * las dos tonalidades, y la parte nueva trae la dominante de la que llega.
 */

const MODOS = ['major', 'minor'] as const;
const TONICAS = Array.from({ length: 12 }, (_, tonic) => tonic as PitchClass);

describe('las modulaciones a la vecina', () => {
  it('son dos por modo: a la dominante y a la subdominante', () => {
    for (const mode of MODOS) {
      expect(modulaciones(mode).map((una) => [una.a, una.sube])).toEqual([
        ['dominante', 7],
        ['subdominante', 5],
      ]);
    }
  });

  it('el pivote es el mismo acorde en la tonalidad que se deja y en la que llega', () => {
    for (const mode of MODOS) {
      for (const tonic of TONICAS) {
        for (const una of modulaciones(mode)) {
          const antes = resolveDegree(tonic, mode, una.pivote.antes);
          const despues = resolveDegree(tonicaDe(tonic, una), mode, una.pivote.despues);
          expect([despues.root, [...despues.notes].sort()]).toEqual([
            antes.root,
            [...antes.notes].sort(),
          ]);
          // Y es por donde empieza la parte nueva.
          expect(una.degrees[0]).toBe(una.pivote.despues);
        }
      }
    }
  });

  it('la parte nueva trae la dominante de la vecina y, detrás, su tónica', () => {
    for (const mode of MODOS) {
      for (const una of modulaciones(mode)) {
        const v = una.degrees.indexOf('V');
        expect(v).toBeGreaterThan(0);
        expect(una.degrees[v + 1]).toBe(mode === 'major' ? 'I' : 'i');
      }
    }
  });

  it('desde Do mayor y desde La menor son los acordes de siempre', () => {
    const acordes = (tonica: NoteName, mode: 'major' | 'minor', cual: number) => {
      const una = modulaciones(mode)[cual]!;
      const vecina = tonicaDe(pitchClassFromName(tonica), una);
      return una.degrees.map((degree) => blockChord(vecina, mode, { degree }).symbol);
    };
    expect(acordes('C', 'major', 0)).toEqual(['Am', 'Em', 'D', 'G']);
    expect(acordes('C', 'major', 1)).toEqual(['Dm', 'C', 'F', 'G']);
    expect(acordes('A', 'minor', 0)).toEqual(['Am', 'B', 'Em', 'E']);
    expect(acordes('A', 'minor', 1)).toEqual(['F', 'A', 'Dm', 'E']);
  });

  it('acaba en la dominante de la tonalidad de la canción (adr/0260)', () => {
    for (const mode of MODOS) {
      for (const tonic of TONICAS) {
        for (const una of modulaciones(mode)) {
          const vuelta = resolveDegree(tonicaDe(tonic, una), mode, una.vuelta);
          const dominante = resolveDegree(tonic, mode, 'V');
          expect([vuelta.root, [...vuelta.notes].sort()]).toEqual([
            dominante.root,
            [...dominante.notes].sort(),
          ]);
          expect(una.degrees.at(-1)).toBe(una.vuelta);
        }
      }
    }
  });
});

describe('poner la parte nueva en la vecina', () => {
  const parte = (id: string) => ({ id, name: id, blocks: [], notes: [], bars: 4 });
  const montaje: Arrangement = { parts: [parte('estrofa'), parte('estribillo')] };
  let n = 0;
  const nuevoId = (prefijo: string) => `${prefijo}-${(n += 1)}`;

  it('va detrás de la parte, como un puente con un acorde por compás y su subida', () => {
    n = 0;
    const una = modulaciones('major')[0]!;
    const puesto = ponerParteEnLaVecina(montaje, 'estrofa', una, nuevoId);
    expect(puesto.parts.map((p) => p.id)).toEqual(['estrofa', 'parte-1', 'estribillo']);
    const nueva = puesto.parts[1]!;
    expect(nueva).toMatchObject({ name: 'Puente', role: 'puente', bars: 4, sube: 7, notes: [] });
    expect(nueva.blocks.map((block) => [block.degree, block.beats, block.source])).toEqual([
      ['ii', 4, 'written'],
      ['vi', 4, 'written'],
      ['V', 4, 'written'],
      ['I', 4, 'written'],
    ]);
    // En tres por cuatro, tres pulsos por compás.
    expect(
      ponerParteEnLaVecina(montaje, 'estrofa', una, nuevoId, 3).parts[1]!.blocks[0]!.beats,
    ).toBe(3);
  });

  it('sin la parte de antes, o sin sitio, deja la canción como estaba', () => {
    const una = modulaciones('minor')[1]!;
    expect(ponerParteEnLaVecina(montaje, 'no-esta', una, nuevoId)).toBe(montaje);
    const llena: Arrangement = {
      parts: Array.from({ length: MAX_PARTS }, (_, i) => parte(`p${i}`)),
    };
    expect(ponerParteEnLaVecina(llena, 'p0', una, nuevoId)).toBe(llena);
  });
});
