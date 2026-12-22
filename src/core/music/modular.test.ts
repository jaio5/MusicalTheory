import { describe, expect, it } from 'vitest';

import {
  blockChord,
  MAX_PARTS,
  ponerParteEnLaVecina,
  tonicaDe,
  type Arrangement,
} from './arrangement';
import { modulaciones, tonalidadDeLlegada } from './modular';
import { pitchClassFromName, type NoteName, type PitchClass } from './notes';
import { resolveDegree } from './progressions';

/**
 * Modular a la vecina con un pivote (adr/0259): el pivote es el mismo acorde en
 * las dos tonalidades, y la parte nueva trae la dominante de la que llega.
 */

const MODOS = ['major', 'minor'] as const;
const TONICAS = Array.from({ length: 12 }, (_, tonic) => tonic as PitchClass);

describe('las modulaciones a la vecina', () => {
  it('son tres por modo: a la dominante, a la subdominante y a la relativa', () => {
    for (const mode of MODOS) {
      expect(modulaciones(mode).map((una) => [una.a, una.sube])).toEqual([
        ['dominante', 7],
        ['subdominante', 5],
        ['relativa', undefined],
      ]);
    }
  });

  it('la relativa llega al otro modo y las vecinas se quedan en el suyo (adr/0261)', () => {
    const [aSol, aFa, aLaMenor] = modulaciones('major');
    expect(tonalidadDeLlegada(0, 'major', aSol!)).toEqual({ tonic: 7, mode: 'major' });
    expect(tonalidadDeLlegada(0, 'major', aFa!)).toEqual({ tonic: 5, mode: 'major' });
    expect(tonalidadDeLlegada(0, 'major', aLaMenor!)).toEqual({ tonic: 9, mode: 'minor' });
    expect(tonalidadDeLlegada(9, 'minor', modulaciones('minor')[2]!)).toEqual({
      tonic: 0,
      mode: 'major',
    });
  });

  it('el pivote es el mismo acorde en la tonalidad que se deja y en la que llega', () => {
    for (const mode of MODOS) {
      for (const tonic of TONICAS) {
        for (const una of modulaciones(mode)) {
          const antes = resolveDegree(tonic, mode, una.pivote.antes);
          const llegada = tonalidadDeLlegada(tonic, mode, una);
          const despues = resolveDegree(llegada.tonic, llegada.mode, una.pivote.despues);
          expect([despues.root, [...despues.notes].sort()]).toEqual([
            antes.root,
            [...antes.notes].sort(),
          ]);
          // Y es por donde empieza la parte nueva, dicho en el tono en que se escribe.
          expect(una.degrees[0]).toBe(
            una.sube === undefined ? una.pivote.antes : una.pivote.despues,
          );
        }
      }
    }
  });

  it('la parte nueva trae la dominante de la tonalidad a la que va y, detrás, su tónica', () => {
    for (const mode of MODOS) {
      for (const tonic of TONICAS) {
        for (const una of modulaciones(mode)) {
          const llegada = tonalidadDeLlegada(tonic, mode, una);
          const dominante = resolveDegree(llegada.tonic, llegada.mode, 'V');
          const tonica = resolveDegree(
            llegada.tonic,
            llegada.mode,
            llegada.mode === 'major' ? 'I' : 'i',
          );
          const acordes = una.degrees.map((degree) =>
            resolveDegree(tonicaDe(tonic, una), mode, degree),
          );
          const notas = (acorde: { notes: readonly number[] }) => [...acorde.notes].sort().join();
          const v = acordes.findIndex((acorde) => notas(acorde) === notas(dominante));
          expect(v).toBeGreaterThan(0);
          expect(notas(acordes[v + 1]!)).toBe(notas(tonica));
        }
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
    // A la relativa, con los grados de la propia tonalidad.
    expect(acordes('C', 'major', 2)).toEqual(['Am', 'E', 'Am', 'G']);
    expect(acordes('A', 'minor', 2)).toEqual(['C', 'G', 'C', 'E']);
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

  it('a la relativa la parte no lleva subida: va en la tonalidad de la canción', () => {
    n = 0;
    const nueva = ponerParteEnLaVecina(montaje, 'estrofa', modulaciones('major')[2]!, nuevoId)
      .parts[1]!;
    expect(nueva).not.toHaveProperty('sube');
    expect(nueva.blocks.map((block) => block.degree)).toEqual(['vi', 'V/vi', 'vi', 'V']);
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
