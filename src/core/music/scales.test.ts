import { describe, expect, it } from 'vitest';

import { pitchClassFromName, type PitchClass } from './notes';
import {
  accidentalForScale,
  HEPTATONIC_SCALE_IDS,
  isHeptatonic,
  isInScale,
  SCALE_IDS,
  scaleDegree,
  scaleNotes,
  type ScaleId,
} from './scales';
import { parseSpelledName, scaleNoteNames } from './spelling';

const C = pitchClassFromName('C');
const A = pitchClassFromName('A');

describe('cada escala da sus notas desde C, escritas como se escriben', () => {
  const expected: Readonly<Record<ScaleId, readonly string[]>> = {
    major: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    naturalMinor: ['C', 'D', 'Eb', 'F', 'G', 'Ab', 'Bb'],
    majorPentatonic: ['C', 'D', 'E', 'G', 'A'],
    minorPentatonic: ['C', 'Eb', 'F', 'G', 'Bb'],
    blues: ['C', 'Eb', 'F', 'Gb', 'G', 'Bb'],
    majorBlues: ['C', 'D', 'Eb', 'E', 'G', 'A'],
    dorian: ['C', 'D', 'Eb', 'F', 'G', 'A', 'Bb'],
    mixolydian: ['C', 'D', 'E', 'F', 'G', 'A', 'Bb'],
    phrygian: ['C', 'Db', 'Eb', 'F', 'G', 'Ab', 'Bb'],
    lydian: ['C', 'D', 'E', 'F#', 'G', 'A', 'B'],
    locrian: ['C', 'Db', 'Eb', 'F', 'Gb', 'Ab', 'Bb'],
    harmonicMinor: ['C', 'D', 'Eb', 'F', 'G', 'Ab', 'B'],
    melodicMinor: ['C', 'D', 'Eb', 'F', 'G', 'A', 'B'],
    wholeTone: ['C', 'D', 'E', 'F#', 'G#', 'A#'],
  };

  for (const id of SCALE_IDS) {
    it(id, () => {
      expect(scaleNoteNames(C, id)).toEqual(expected[id]);
    });
  }

  it('cubre las catorce escalas que pide el producto', () => {
    expect(SCALE_IDS).toHaveLength(14);
  });
});

describe('transposición', () => {
  it('A menor natural son las notas blancas', () => {
    expect(scaleNoteNames(A, 'naturalMinor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  });

  it('la pentatónica menor de La es la caja del rock', () => {
    expect(scaleNoteNames(A, 'minorPentatonic')).toEqual(['A', 'C', 'D', 'E', 'G']);
  });

  it('el blues de La añade la quinta bemol', () => {
    // Eb y no D#: es una quinta rebajada, y un grado rebajado se escribe bemol.
    expect(scaleNoteNames(A, 'blues')).toEqual(['A', 'C', 'D', 'Eb', 'E', 'G']);
  });

  it('el lidio de Fa y el locrio de Si son las notas blancas', () => {
    expect(scaleNoteNames(pitchClassFromName('F'), 'lydian')).toEqual([
      'F',
      'G',
      'A',
      'B',
      'C',
      'D',
      'E',
    ]);
    expect(scaleNoteNames(pitchClassFromName('B'), 'locrian')).toEqual([
      'B',
      'C',
      'D',
      'E',
      'F',
      'G',
      'A',
    ]);
  });

  it('la menor melódica de La sube la sexta y la séptima con sostenidos', () => {
    // Con la armadura de su relativa, como la armónica, saldría Gb y Ab.
    expect(scaleNoteNames(A, 'melodicMinor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F#', 'G#']);
  });

  it('el locrio de Fa sale de Gb mayor y lleva bemoles, no la tónica sola', () => {
    // F# mayor llamaría E# a su tónica; con sostenidos sería F F# G# A# B C# D#.
    // La quinta disminuida es Cb y no B: una letra por grado.
    expect(accidentalForScale(pitchClassFromName('F'), 'locrian')).toBe('flat');
    expect(scaleNoteNames(pitchClassFromName('F'), 'locrian')).toEqual([
      'F',
      'Gb',
      'Ab',
      'Bb',
      'Cb',
      'Db',
      'Eb',
    ]);
    // La sexta casilla sigue siendo F# para todas las demás tónicas.
    expect(accidentalForScale(pitchClassFromName('F#'), 'major')).toBe('sharp');
  });
});

describe('pertenencia y grados', () => {
  it('dice si una nota está en la escala', () => {
    expect(isInScale(pitchClassFromName('E'), C, 'major')).toBe(true);
    expect(isInScale(pitchClassFromName('D#'), C, 'major')).toBe(false);
  });

  it('numera los grados desde uno', () => {
    expect(scaleDegree(C, C, 'major')).toBe(1);
    expect(scaleDegree(pitchClassFromName('G'), C, 'major')).toBe(5);
    expect(scaleDegree(pitchClassFromName('C#'), C, 'major')).toBeNull();
  });
});

describe('escalas de siete notas', () => {
  it('marca como heptatónicas solo las que lo son', () => {
    for (const id of HEPTATONIC_SCALE_IDS) {
      expect(isHeptatonic(id)).toBe(true);
    }
    expect(isHeptatonic('minorPentatonic')).toBe(false);
    expect(isHeptatonic('blues')).toBe(false);
    expect(isHeptatonic('majorBlues')).toBe(false);
    expect(isHeptatonic('wholeTone')).toBe(false);
  });

  it('la lista de las de siete son todas las del catálogo que tienen siete', () => {
    // Si una escala nueva de siete no entra en la lista, la guarda de tipo miente.
    expect([...HEPTATONIC_SCALE_IDS].sort()).toEqual(SCALE_IDS.filter(isHeptatonic).sort());
  });
});

describe('Cómo se escribe cada escala', () => {
  it('la pentatónica menor de C lleva bemoles', () => {
    expect(scaleNoteNames(pitchClassFromName('C'), 'minorPentatonic')).toEqual([
      'C',
      'Eb',
      'F',
      'G',
      'Bb',
    ]);
  });

  it('la pentatónica menor de B lleva sostenidos', () => {
    // Sale de D mayor, que tiene dos sostenidos: la tercera es F#, no Gb.
    expect(scaleNoteNames(pitchClassFromName('B'), 'minorPentatonic')).toEqual([
      'B',
      'D',
      'E',
      'F#',
      'A',
    ]);
  });

  it('C mixolidio baja la séptima a Bb, no la sube a A#', () => {
    expect(scaleNoteNames(pitchClassFromName('C'), 'mixolydian')).toContain('Bb');
  });

  it('la mayor de C no lleva ninguna alteración', () => {
    expect(scaleNoteNames(pitchClassFromName('C'), 'major')).toEqual([
      'C',
      'D',
      'E',
      'F',
      'G',
      'A',
      'B',
    ]);
  });

  it('el blues de A escribe la nota de paso como bemol', () => {
    expect(scaleNoteNames(pitchClassFromName('A'), 'blues')).toEqual([
      'A',
      'C',
      'D',
      'Eb',
      'E',
      'G',
    ]);
  });
});

/**
 * La menor armónica sale de la armadura de su relativa y sube la séptima: con una
 * sola alteración para toda la escala, La menor armónica se escribía con Ab y Re
 * menor con Db, y el mástil enseñaba la sensible como un grado rebajado.
 */
describe('cada escala se escribe con su letra', () => {
  it('la menor armónica lleva la sensible subida: G# en La, C# en Re', () => {
    expect(scaleNoteNames(A, 'harmonicMinor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G#']);
    expect(scaleNoteNames(pitchClassFromName('D'), 'harmonicMinor')).toEqual([
      'D',
      'E',
      'F',
      'G',
      'A',
      'Bb',
      'C#',
    ]);
  });

  it('en las doce tónicas, las de siete notas usan las siete letras y suenan lo que dicen', () => {
    for (let tonic = 0; tonic < 12; tonic++) {
      for (const id of HEPTATONIC_SCALE_IDS) {
        const nombres = scaleNoteNames(tonic as PitchClass, id);
        const notas = nombres.map(parseSpelledName);
        expect(new Set(notas.map((nota) => nota.letter)).size, `${tonic} ${id}`).toBe(7);
        expect(
          notas.map((nota) => nota.pitch),
          `${tonic} ${id}`,
        ).toEqual(scaleNotes(tonic as PitchClass, id));
      }
    }
  });

  it('las demás suenan lo que dicen, y ninguna lleva dos notas con el mismo nombre', () => {
    for (let tonic = 0; tonic < 12; tonic++) {
      for (const id of SCALE_IDS) {
        const nombres = scaleNoteNames(tonic as PitchClass, id);
        expect(nombres.map((nombre) => parseSpelledName(nombre).pitch)).toEqual(
          scaleNotes(tonic as PitchClass, id),
        );
        expect(new Set(nombres).size, `${tonic} ${id}`).toBe(nombres.length);
      }
    }
  });
});
