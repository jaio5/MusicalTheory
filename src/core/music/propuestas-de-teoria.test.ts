import { describe, expect, it } from 'vitest';

import {
  blockChord,
  confirmNote,
  writtenBlock,
  type Arrangement,
  type Block,
  type Part,
} from './arrangement';
import type { KeyMode } from './keys';
import { midiOf, type LeadNote } from './melody';
import { normalizePitchClass, pitchClassFromName, type PitchClass } from './notes';
import type { DegreeSymbol } from './progressions';
import { notasDeLaTonalidad, propuestasDeTeoria } from './propuestas-de-teoria';

/**
 * Lo que la teoría propone cambiar en lo que se oyó (adr/0194). Se fija la lista
 * cerrada de reglas, y con propiedades que ninguna propuesta diga algo falso:
 * que lo que propone quitar no es de la tonalidad, y lo que pone sí encaja.
 */
const C = pitchClassFromName('C');
const A = pitchClassFromName('A');

function oido(id: string, degree: DegreeSymbol, alternatives: DegreeSymbol[], confidence = 0.9) {
  return { ...writtenBlock(id, degree, 4), source: 'heard', confidence, alternatives } as Block;
}

function nota(
  id: string,
  offset: number,
  start = 0,
  length = 1,
  /** Nulo: escrita a mano, sin la claridad con la que se oyó. */
  clarity: number | null = 0.9,
) {
  return { id, offset, start, length, ...(clarity === null ? {} : { clarity }) } as LeadNote;
}

function parte(blocks: Block[], notes: LeadNote[] = [], id = 'p'): Part {
  return { id, name: 'Parte', blocks, notes, bars: 4 };
}

function cancion(...parts: Part[]): Arrangement {
  return { parts };
}

describe('las notas de la tonalidad', () => {
  it('en mayor, la escala; en menor, la natural y su sensible', () => {
    expect([...notasDeLaTonalidad(C, 'major')].sort((a, b) => a - b)).toEqual([
      0, 2, 4, 5, 7, 9, 11,
    ]);
    expect([...notasDeLaTonalidad(A, 'minor')].sort((a, b) => a - b)).toEqual([
      0, 2, 4, 5, 7, 8, 9, 11,
    ]);
  });
});

describe('una nota oída que choca', () => {
  it('fuera de la tonalidad y del acorde, larga y a un semitono: la nota del acorde', () => {
    const [propuesta] = propuestasDeTeoria(
      cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 6)])),
      C,
      'major',
    );

    expect(propuesta).toEqual({
      tipo: 'nota',
      partId: 'p',
      id: 'n',
      offset: 7,
      de: 'F#',
      a: 'G',
      porque:
        'F# dura 1 pulso y roza a G, que está a un semitono y es de C. Si querías G, cámbiala; si la buscabas (una nota de blues, una apoyatura), déjala.',
    });
  });

  it('hacia abajo si es abajo donde está la del acorde', () => {
    const [propuesta] = propuestasDeTeoria(
      cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 3)])),
      C,
      'major',
    );
    expect(propuesta).toMatchObject({ offset: 4, a: 'E' });
  });

  it('se busca el acorde que suena en su pulso', () => {
    const [propuesta] = propuestasDeTeoria(
      cancion(parte([writtenBlock('a', 'I', 4), writtenBlock('b', 'V', 4)], [nota('n', 1, 5)])),
      C,
      'major',
    );
    // C# sobre G: la de al lado del acorde es D.
    expect(propuesta).toMatchObject({ offset: 2, a: 'D', id: 'n' });
  });

  it('con las dos vecinas en el acorde, la de arriba', () => {
    // Sobre Am7 (A C E G), G# está a un semitono de G y de A, las dos del acorde.
    const [propuesta] = propuestasDeTeoria(
      cancion(parte([writtenBlock('a', 'vi', 4, 'minor7')], [nota('n', 8)])),
      C,
      'major',
    );
    expect(propuesta).toMatchObject({ offset: 9, a: 'A' });
  });

  it('lo escrito a mano no se toca', () => {
    expect(
      propuestasDeTeoria(
        cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 6, 0, 1, null)])),
        C,
        'major',
      ),
    ).toEqual([]);
  });

  it('una nota de paso corta es música', () => {
    expect(
      propuestasDeTeoria(
        cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 6, 0, 0.5)])),
        C,
        'major',
      ),
    ).toEqual([]);
  });

  it('ni lo que es de la tonalidad, ni lo que es del acorde prestado', () => {
    expect(
      propuestasDeTeoria(
        cancion(
          parte(
            [writtenBlock('a', 'I', 4), writtenBlock('b', 'bVII', 4)],
            [nota('fa', 5), nota('sib', 10, 4)],
          ),
        ),
        C,
        'major',
      ),
    ).toEqual([]);
  });

  it('sin una del acorde a un semitono, nada', () => {
    // Bb sobre C: ni A ni B son de C.
    expect(
      propuestasDeTeoria(cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 10)])), C, 'major'),
    ).toEqual([]);
  });

  it('donde no suena ningún acorde, nada', () => {
    expect(
      propuestasDeTeoria(
        cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 6, 6)])),
        C,
        'major',
      ),
    ).toEqual([]);
  });

  it('dada por buena, ya no se propone', () => {
    const montaje = cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 6)]));
    expect(propuestasDeTeoria(confirmNote(montaje, 'n'), C, 'major')).toEqual([]);
  });
});

describe('lo que no es roce', () => {
  it('la que baja se escribe con bemol, por a dónde va', () => {
    // Ab sobre C baja a G: se escribe Ab y no G#.
    const [propuesta] = propuestasDeTeoria(
      cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 8)])),
      C,
      'major',
    );
    expect(propuesta).toMatchObject({ de: 'Ab', a: 'G', offset: 7 });
  });

  it('una apoyatura ya resuelta en la nota del acorde', () => {
    expect(
      propuestasDeTeoria(
        cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 6, 0, 1), nota('sol', 7, 1, 1)])),
        C,
        'major',
      ),
    ).toEqual([]);
  });

  it('pero si la siguiente llega tarde, o es otra, sí se propone', () => {
    const tarde = propuestasDeTeoria(
      cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 6, 0, 1), nota('sol', 7, 2, 1)])),
      C,
      'major',
    );
    const otra = propuestasDeTeoria(
      cancion(parte([writtenBlock('a', 'I', 4)], [nota('n', 6, 0, 1), nota('mi', 4, 1, 1)])),
      C,
      'major',
    );
    expect(tarde.map((una) => una.id)).toEqual(['n']);
    expect(otra.map((una) => una.id)).toEqual(['n']);
  });

  it('sobre un acorde de fuera de la tonalidad no se mira', () => {
    // Db sobre Ab (bVI): roza C, pero allí la tonalidad no dice qué es roce.
    expect(
      propuestasDeTeoria(cancion(parte([writtenBlock('a', 'bVI', 4)], [nota('n', 1)])), C, 'major'),
    ).toEqual([]);
  });
});

describe('un acorde oído fuera de la tonalidad', () => {
  it('se mira con su especie: F5 es de C mayor aunque el iv no lo sea', () => {
    expect(
      propuestasDeTeoria(
        cancion(parte([{ ...oido('a', 'iv', ['IV']), especie: 'quinta' }])),
        C,
        'major',
      ),
    ).toEqual([]);
  });

  it('con su especie, un I menor es de fuera, y se dice que es el acorde', () => {
    const [propuesta] = propuestasDeTeoria(
      cancion(parte([{ ...oido('a', 'I', ['vi']), especie: 'menor' }])),
      C,
      'major',
    );
    expect(propuesta).toMatchObject({ de: 'Cm', a: 'Am' });
    expect(propuesta!.porque).toBe(
      'El acorde Cm es de fuera de C mayor, y al oírlo dudé con Am, que sí es de ella. Si buscabas Cm, déjalo: los acordes de fuera de la tonalidad también se usan.',
    );
  });

  it('una dominante secundaria se dice por lo que es, y antes de su destino no se toca', () => {
    const [suelta] = propuestasDeTeoria(
      cancion(parte([oido('a', 'V/vi', ['iii']), writtenBlock('b', 'IV', 4)])),
      C,
      'major',
    );
    expect(suelta!.porque).toContain(
      'Si buscabas E, déjalo: es la dominante de Am, y suele ir justo antes de él.',
    );
    expect(
      propuestasDeTeoria(
        cancion(parte([oido('a', 'V/vi', ['iii']), writtenBlock('b', 'vi', 4)])),
        C,
        'major',
      ),
    ).toEqual([]);
  });

  it('el napolitano se dice por su nombre, y antes del V no se toca', () => {
    const [suelto] = propuestasDeTeoria(
      cancion(parte([oido('a', 'bII', ['ii°']), writtenBlock('b', 'i', 4)])),
      A,
      'minor',
    );
    expect(suelto!.porque).toContain('es el acorde napolitano');
    expect(
      propuestasDeTeoria(
        cancion(parte([oido('a', 'bII', ['ii°']), writtenBlock('b', 'V', 4)])),
        A,
        'minor',
      ),
    ).toEqual([]);
  });

  it('en mayor, el iv junto al IV o al I es el prestado de siempre', () => {
    for (const vecinos of [
      [writtenBlock('x', 'I', 4), oido('a', 'iv', ['IV'])],
      [oido('a', 'iv', ['IV']), writtenBlock('x', 'IV', 4)],
    ]) {
      expect(propuestasDeTeoria(cancion(parte(vecinos)), C, 'major')).toEqual([]);
    }
    expect(
      propuestasDeTeoria(
        cancion(parte([writtenBlock('x', 'V', 4), oido('a', 'iv', ['IV'])])),
        C,
        'major',
      ).map((una) => una.id),
    ).toEqual(['a']);
  });

  it('el A mayor en A menor dice que es el acorde, no «A no es de A menor»', () => {
    const [propuesta] = propuestasDeTeoria(cancion(parte([oido('a', 'V/iv', ['i'])])), A, 'minor');
    expect(propuesta!.porque).toMatch(/^El acorde A es de fuera de A menor/);
  });

  it('si el motor dudó con uno de la tonalidad, se propone ese', () => {
    const [propuesta] = propuestasDeTeoria(cancion(parte([oido('a', 'bVII', ['V'])])), C, 'major');

    expect(propuesta).toEqual({
      tipo: 'acorde',
      partId: 'p',
      id: 'a',
      degree: 'V',
      de: 'Bb',
      a: 'G',
      porque:
        'Bb es de fuera de C mayor, y al oírlo dudé con G, que sí es de ella. Si buscabas Bb, déjalo: es un acorde prestado de C menor.',
    });
  });

  it('si lo que dudó tampoco es de la tonalidad, es un prestado y se deja', () => {
    expect(propuestasDeTeoria(cancion(parte([oido('a', 'bVII', ['bVI'])])), C, 'major')).toEqual(
      [],
    );
  });

  it('lo dudoso lo pregunta «No lo oí claro», y lo escrito no se toca', () => {
    expect(
      propuestasDeTeoria(
        cancion(
          parte([
            oido('a', 'bVII', ['V'], 0.01),
            { ...writtenBlock('b', 'bVII', 4), alternatives: ['V'] },
          ]),
        ),
        C,
        'major',
      ),
    ).toEqual([]);
  });

  it('el V mayor del menor es de la tonalidad: lleva la sensible', () => {
    expect(propuestasDeTeoria(cancion(parte([oido('a', 'V', ['i'])])), A, 'minor')).toEqual([]);
  });
});

describe('el orden', () => {
  it('parte a parte: los acordes y luego las notas, por su pulso', () => {
    const propuestas = propuestasDeTeoria(
      cancion(
        parte(
          [oido('a', 'bVII', ['V']), writtenBlock('b', 'I', 4)],
          [nota('tarde', 6, 5), nota('pronto', 1, 4)],
          'uno',
        ),
        parte([oido('c', 'bVII', ['V'])], [], 'dos'),
      ),
      C,
      'major',
    );

    expect(propuestas.map((propuesta) => propuesta.id)).toEqual(['a', 'pronto', 'tarde', 'c']);
  });
});

/**
 * Propiedades: en las veinticuatro tonalidades, con una nota oída en cada
 * semitono sobre cada acorde de la tonalidad, toda propuesta quita una nota que
 * no es de la tonalidad ni del acorde y pone una que sí es del acorde, a un
 * semitono.
 */
describe('lo que propone no es falso', () => {
  const GRADOS: Record<KeyMode, DegreeSymbol[]> = {
    major: ['I', 'ii', 'iii', 'IV', 'V', 'vi'],
    minor: ['i', 'III', 'iv', 'v', 'V', 'VI', 'VII'],
  };

  it('en todas las tonalidades', () => {
    let vistas = 0;
    for (const mode of ['major', 'minor'] as const) {
      for (let tonica = 0; tonica < 12; tonica++) {
        const tonic = tonica as PitchClass;
        const deLaTonalidad = notasDeLaTonalidad(tonic, mode);
        for (const grado of GRADOS[mode]) {
          const acorde = blockChord(tonic, mode, { degree: grado });
          const notas = Array.from({ length: 12 }, (_, i) => nota(`n${i}`, i, 0, 1));
          for (const propuesta of propuestasDeTeoria(
            cancion(parte([writtenBlock('a', grado, 4)], notas)),
            tonic,
            mode,
          )) {
            if (propuesta.tipo !== 'nota') {
              throw new Error('solo hay notas');
            }
            const original = notas.find((una) => una.id === propuesta.id)!;
            const quita = normalizePitchClass(midiOf(original, tonic));
            const pone = normalizePitchClass(
              midiOf({ ...original, offset: propuesta.offset }, tonic),
            );
            expect(deLaTonalidad.has(quita)).toBe(false);
            expect(acorde.notes).not.toContain(quita);
            expect(acorde.notes).toContain(pone);
            expect(Math.abs(propuesta.offset - original.offset)).toBe(1);
            vistas += 1;
          }
        }
      }
    }
    expect(vistas).toBeGreaterThan(100);
  });
});
