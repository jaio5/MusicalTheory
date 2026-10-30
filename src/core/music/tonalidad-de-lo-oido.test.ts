import { describe, expect, it } from 'vitest';

import type { CapturedChord } from './capture';
import { parseChordSymbol } from './chord-symbols';
import { keyName } from './keys';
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

  /** Una progresión de acordes por su cifrado, un compás de dos segundos cada uno. */
  function progresion(...cifrados: string[]): CapturedChord[] {
    return cifrados.map((cifrado, i) => {
      const leido = parseChordSymbol(cifrado)!;
      return { root: leido.root, notes: leido.notes, at: i * 2000 };
    });
  }
  const tonalidadDe = (...cifrados: string[]) =>
    tonalidadDeLoOido(progresion(...cifrados), cifrados.length * 2000)?.name;

  it('G Bm Em C (BN3-119-G de GuitarSet) es Sol mayor: el C no cabe en Si menor', () => {
    // Lo que leyó el motor de la toma, con lo que duró cada uno en pulsos: el G y
    // el Bm largos, y un C de paso al final. Los perfiles solos decían Si menor.
    const leidos: [string, number][] = [
      ['G', 3],
      ['Bm', 9],
      ['G', 9],
      ['Em', 1],
      ['G', 3],
      ['Bm', 2],
      ['G', 2],
      ['Em', 2],
      ['Bm', 2],
      ['Em', 2],
      ['C', 2],
      ['Em', 2],
    ];
    let at = 0;
    const acordes = leidos.map(([cifrado, pulsos]) => {
      const leido = parseChordSymbol(cifrado)!;
      const acorde: CapturedChord = { root: leido.root, notes: leido.notes, at };
      at += pulsos * 500;
      return acorde;
    });
    expect(tonalidadDeLoOido(acordes, at)?.name).toBe(keyName(7, 'major'));
    expect(tonalidadDe('G', 'Bm', 'Em', 'C', 'G', 'Bm', 'Em', 'C')).toBe(keyName(7, 'major'));
  });

  it('las progresiones de siempre, en mayor', () => {
    expect(tonalidadDe('C', 'Am', 'F', 'G', 'C')).toBe(keyName(0, 'major'));
    expect(tonalidadDe('C', 'G', 'Am', 'F')).toBe(keyName(0, 'major'));
    expect(tonalidadDe('D', 'G', 'A', 'D')).toBe(keyName(2, 'major'));
    expect(tonalidadDe('E', 'B', 'C#m', 'A', 'E')).toBe(keyName(4, 'major'));
    // Termina en su dominante y empieza en casa: sigue siendo La mayor.
    expect(tonalidadDe('A', 'D', 'F#m', 'E')).toBe(keyName(9, 'major'));
  });

  it('las de siempre, en menor: con la sensible y sin ella', () => {
    expect(tonalidadDe('Am', 'Dm', 'E', 'Am')).toBe(keyName(9, 'minor'));
    expect(tonalidadDe('Am', 'G', 'F', 'E')).toBe(keyName(9, 'minor'));
    expect(tonalidadDe('Dm', 'Bb', 'C', 'Dm')).toBe(keyName(2, 'minor'));
    expect(tonalidadDe('Em', 'C', 'G', 'D', 'Em')).toBe(keyName(4, 'minor'));
  });

  it('la relativa solo si los cierres la piden', () => {
    // Las mismas notas, y empieza y acaba en Mi menor.
    expect(tonalidadDe('Em', 'G', 'C', 'D', 'Em')).toBe(keyName(4, 'minor'));
    // Las mismas notas, y empieza y acaba en Sol.
    expect(tonalidadDe('G', 'Em', 'C', 'D', 'G')).toBe(keyName(7, 'major'));
  });

  it('un acorde de paso que no cabe no tira la tonalidad', () => {
    // Un Bb de un instante entre veinte compases en Do.
    const acordes = progresion(...Array.from({ length: 20 }, (_, i) => (i % 2 ? 'F' : 'C')));
    const conPaso = [
      ...acordes,
      { ...progresion('Bb')[0]!, at: 40_000 },
      { ...acordes[0]!, at: 40_200 },
    ];
    expect(tonalidadDeLoOido(conPaso, 42_000)?.name).toBe(keyName(0, 'major'));
  });

  it('sin cierres que lo digan, desempata lo que suena su tónica', () => {
    // Ni empieza ni acaba en tónica; F suena más que Dm.
    const acordes = progresion('Gm', 'F', 'C', 'Gm');
    const largos = [
      acordes[0]!,
      acordes[1]!,
      { ...acordes[2]!, at: 12_000 },
      { ...acordes[3]!, at: 14_000 },
    ];
    expect(tonalidadDeLoOido(largos, 16_000)?.name).toBe(keyName(5, 'major'));
  });

  it('un último acorde que acaba antes de empezar no pesa nada', () => {
    expect(tonalidadDeLoOido([oido(5000, 'C', 'E', 'G')], 1000)).toBeNull();
  });
});
