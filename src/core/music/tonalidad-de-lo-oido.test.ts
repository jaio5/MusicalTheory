import { describe, expect, it } from 'vitest';

import type { CapturedChord } from './capture';
import { pitchClassFromName, type NoteName, type PitchClass } from './notes';
import { tonalidadDeLoOido } from './tonalidad-de-lo-oido';

/** Un acorde oído en un instante, con sus notas por su nombre. */
function oido(at: number, ...notas: NoteName[]): CapturedChord {
  const notes = notas.map(pitchClassFromName) as PitchClass[];
  return { root: notes[0]!, notes, at };
}

describe('tonalidadDeLoOido', () => {
  it('sin acordes no hay tonalidad que decir', () => {
    expect(tonalidadDeLoOido([], 1000)).toBeNull();
  });

  it('G, C, D y G suenan a Sol mayor', () => {
    const tonalidad = tonalidadDeLoOido(
      [
        oido(0, 'G', 'B', 'D'),
        oido(2000, 'C', 'E', 'G'),
        oido(4000, 'D', 'F#', 'A'),
        oido(6000, 'G', 'B', 'D'),
      ],
      8000,
    );
    expect(tonalidad).toMatchObject({ tonic: pitchClassFromName('G'), mode: 'major' });
  });

  it('cada acorde pesa lo que sonó: el largo manda sobre el de paso', () => {
    // Am mucho tiempo y un C de paso: La menor, no Do mayor.
    const tonalidad = tonalidadDeLoOido(
      [
        oido(0, 'A', 'C', 'E'),
        oido(8000, 'C', 'E', 'G'),
        oido(8500, 'E', 'G#', 'B'),
        oido(10_000, 'A', 'C', 'E'),
      ],
      20_000,
    );
    expect(tonalidad).toMatchObject({ tonic: pitchClassFromName('A'), mode: 'minor' });
  });

  it('un último acorde que acaba antes de empezar no pesa nada', () => {
    expect(tonalidadDeLoOido([oido(5000, 'C', 'E', 'G')], 1000)).toBeNull();
  });
});
