import { describe, expect, it } from 'vitest';

import { COURSES, findUnit } from '../curriculum';
import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import { pitchClassFromName, type PitchClass } from '../notes';
import { resolveDegree, type DegreeSymbol } from '../progressions';
import { CONTENIDOS_DE_UNIDAD } from '../presentaciones';
import { LECCIONES_DE_COMPOSICION } from './composicion';

type Id = keyof typeof LECCIONES_DE_COMPOSICION;
const IDS = Object.keys(LECCIONES_DE_COMPOSICION) as Id[];
const MODOS = ['major', 'minor'] as const;
const C = pitchClassFromName('C');
const D = pitchClassFromName('D');
const G = pitchClassFromName('G');
const A = pitchClassFromName('A');
const E = pitchClassFromName('E');

function todas(): Array<[PitchClass, KeyMode]> {
  return Array.from({ length: 12 }, (_, tonic) =>
    MODOS.map((mode) => [tonic as PitchClass, mode] as [PitchClass, KeyMode]),
  ).flat();
}

/** La lección tal como se escribe, con la buena delante: sin barajar. */
function leccion(id: Id, tonic: PitchClass, mode: KeyMode): LessonNotes {
  return LECCIONES_DE_COMPOSICION[id](tonic, mode);
}

function buena(notes: LessonNotes, indice: number): string {
  return notes.exercises[indice]!.choices.find((choice) => choice.correct)!.text;
}

function malas(notes: LessonNotes, indice: number): string[] {
  return notes.exercises[indice]!.choices.filter((c) => !c.correct).map((c) => c.text);
}

const LETRAS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

/** Qué tecla suena con un nombre escrito como `F##` o `Ebb`. */
function altura(nombre: string): number {
  const letra = LETRAS.indexOf(nombre[0]!);
  const sube = (nombre.match(/#/g) ?? []).length;
  const baja = (nombre.slice(1).match(/b/g) ?? []).length;
  return (((NATURAL[letra]! + sube - baja) % 12) + 12) % 12;
}

/** Las tres teclas de un acorde escrito: `Em`, `F#dim`, `Bb`. */
function teclas(acorde: string): number[] {
  const [, raiz, sufijo] = /^([A-G][#b]*)(m|dim)?$/.exec(acorde)!;
  const r = altura(raiz!);
  const [t, q] = sufijo === 'm' ? [3, 7] : sufijo === 'dim' ? [3, 6] : [4, 7];
  return [r, (r + t) % 12, (r + q) % 12];
}

/** Lo que da `resolveDegree` para ese grado, como teclas. */
function delMotor(tonic: PitchClass, mode: KeyMode, grado: DegreeSymbol): number[] {
  return [...resolveDegree(tonic, mode, grado).notes];
}

describe('Las lecciones de composición, en las veinticuatro tonalidades', () => {
  it('cada una explica de tres a cinco cosas y pregunta de cinco a seis', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of todas()) {
        const notes = leccion(id, tonic, mode);
        const donde = `${keyName(tonic, mode)} ${id}`;

        expect(notes.points.length, donde).toBeGreaterThanOrEqual(3);
        expect(notes.points.length, donde).toBeLessThanOrEqual(5);
        expect(notes.exercises.length, donde).toBeGreaterThanOrEqual(5);
        expect(notes.exercises.length, donde).toBeLessThanOrEqual(6);
      }
    }
  });

  it('cuatro opciones, una sola buena y delante, ninguna repetida y siempre un porqué', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of todas()) {
        for (const exercise of leccion(id, tonic, mode).exercises) {
          const donde = `${keyName(tonic, mode)} ${id}: ${exercise.prompt}`;

          expect(exercise.choices, donde).toHaveLength(4);
          expect(exercise.choices[0]!.correct, donde).toBe(true);
          expect(
            exercise.choices.filter((choice) => choice.correct),
            donde,
          ).toHaveLength(1);
          expect(new Set(exercise.choices.map((choice) => choice.text)).size, donde).toBe(4);
          expect(exercise.why.trim(), donde).not.toBe('');
        }
      }
    }
  });

  it('nada se queda sin rellenar', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of todas()) {
        const notes = leccion(id, tonic, mode);
        const texto = [
          ...notes.points,
          ...notes.exercises.flatMap((e) => [e.prompt, e.why, ...e.choices.map((c) => c.text)]),
        ].join(' ');

        expect(texto, `${keyName(tonic, mode)} ${id}`).not.toMatch(/undefined|NaN|\$\{|-1/);
      }
    }
  });
});

describe('Los esquemas del pop', () => {
  it('I–V–vi–IV en Sol mayor es G–D–Em–C, y su rotación empieza por Em', () => {
    const notes = leccion('esquemasPop', G, 'major');
    expect(buena(notes, 0)).toBe('G–D–Em–C');
    expect(notes.exercises[1]!.prompt).toContain('Em–C–G–D');
    expect(buena(notes, 2)).toBe('G–Em–C–D');
  });

  it('el blues pone el IV en el compás 5 y el V en el 9', () => {
    const notes = leccion('esquemasPop', C, 'major');
    expect(buena(notes, 3)).toBe('F, el IV');
    expect(buena(notes, 4)).toBe('G, el V');
    expect(buena(notes, 5)).toBe('C, F y G');
  });

  it('en La menor, i–VI–III–VII y la andaluza con el V mayor', () => {
    const notes = leccion('esquemasPop', A, 'minor');
    expect(buena(notes, 0)).toBe('Am–F–C–G');
    expect(buena(notes, 2)).toBe('Am–G–F–E');
    expect(buena(notes, 4)).toBe('Dm, el iv');
    expect(buena(notes, 5)).toBe('Am, Dm y Em');
  });

  it('la sensible de la andaluza se escribe con su letra: Fa doble sostenido en Sol# menor', () => {
    const notes = leccion('esquemasPop', pitchClassFromName('G#'), 'minor');
    expect(buena(notes, 2)).toBe('G#m–F#–E–D#');
    expect(buena(notes, 3)).toContain('F##');
  });

  it('cada acorde del bucle suena lo que dice resolveDegree, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const grados: DegreeSymbol[] =
        mode === 'major' ? ['I', 'V', 'vi', 'IV'] : ['i', 'VI', 'III', 'VII'];
      const acordes = buena(leccion('esquemasPop', tonic, mode), 0).split('–');
      acordes.forEach((acorde, indice) => {
        expect(teclas(acorde), `${keyName(tonic, mode)} ${acorde}`).toEqual(
          delMotor(tonic, mode, grados[indice]!),
        );
      });
    }
  });
});

describe('IV–I y el rock', () => {
  it('el doble plagal en Re mayor es C–G–D', () => {
    const notes = leccion('plagalRock', D, 'major');
    expect(buena(notes, 0)).toBe('G–D');
    expect(buena(notes, 2)).toBe('C');
    expect(buena(notes, 3)).toBe('C–G–D');
  });

  it('el bVII de una tonalidad de sostenidos se escribe con su letra', () => {
    // Fa# mayor: el séptimo grado es Mi#, y rebajado, Mi. No Fa.
    expect(buena(leccion('plagalRock', pitchClassFromName('F#'), 'major'), 2)).toBe('E');
    expect(buena(leccion('plagalRock', pitchClassFromName('F#'), 'major'), 3)).toBe('E–B–F#');
  });

  it('el corpus se cita solo por lo que dice, y se cuenta pero no se pregunta', () => {
    for (const mode of MODOS) {
      const notes = leccion('plagalRock', C, mode);
      expect(notes.points[1]).toContain('tanto o más que V–I');
      expect(notes.points.join(' ')).not.toMatch(/%|por ciento/);
      expect(notes.exercises.map((e) => e.prompt).join(' ')).not.toMatch(/Clercq|Temperley/);
    }
  });

  it('la segunda pregunta busca el acorde que cae una cuarta sobre el IV, en las veinticuatro', () => {
    expect(buena(leccion('plagalRock', C, 'major'), 1)).toBe('Bb');
    expect(buena(leccion('plagalRock', A, 'minor'), 1)).toBe('G');
    for (const [tonic, mode] of todas()) {
      const notes = leccion('plagalRock', tonic, mode);
      const raiz = teclas(buena(notes, 1))[0]!;
      const [, iv] = buena(notes, 3)
        .split('–')
        .map((acorde) => teclas(acorde)[0]!);
      expect((raiz - iv! + 12) % 12, keyName(tonic, mode)).toBe(5);
    }
  });

  it('en mayor, el bVII se toma prestado del menor paralelo antes de hablar de modos', () => {
    const notes = leccion('plagalRock', C, 'major');
    expect(buena(notes, 5)).toBe('Del menor paralelo, C menor, donde es el VII');
    expect(notes.exercises[5]!.prompt).not.toContain('mixolidio');
    // Db mayor: su menor paralelo se escribe con su letra, y se aclara cómo se usa.
    expect(buena(leccion('plagalRock', pitchClassFromName('Db'), 'major'), 5)).toContain(
      'Db menor',
    );
  });

  it('en La menor, plagal iv–i, doble plagal G–Dm–Am y el mixolidio de La mayor', () => {
    const notes = leccion('plagalRock', A, 'minor');
    expect(buena(notes, 0)).toBe('Dm–Am');
    expect(buena(notes, 2)).toBe('G');
    expect(buena(notes, 3)).toBe('G–Dm–Am');
    expect(buena(notes, 4)).toBe('F–G–Am');
    expect(buena(notes, 5)).toBe('A–G–D');
  });

  it('la homónima de Re# menor se escribe Re# mayor, con su bVII en Do#', () => {
    const notes = leccion('plagalRock', pitchClassFromName('D#'), 'minor');
    expect(buena(notes, 5)).toBe('D#–C#–G#');
    expect(notes.exercises[5]!.why).toContain('Eb mayor');
  });

  it('el doble plagal baja la fundamental una cuarta en cada paso, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const [a, b, c] = buena(leccion('plagalRock', tonic, mode), 3)
        .split('–')
        .map((acorde) => teclas(acorde)[0]!);
      expect((a! - b! + 12) % 12, keyName(tonic, mode)).toBe(5);
      expect((b! - c! + 12) % 12, keyName(tonic, mode)).toBe(5);
      expect(c, keyName(tonic, mode)).toBe(tonic);
    }
  });
});

describe('Motivo y frase', () => {
  it('la frase cierra en la tónica y el motivo se varía a otra altura', () => {
    const notes = leccion('motivoYFrase', E, 'major');
    expect(buena(notes, 4)).toBe('E');
    expect(notes.exercises[1]!.prompt).toContain('E–F#–G#');
    expect(notes.exercises[1]!.prompt).toContain('F#–G#–A');
    expect(notes.exercises[3]!.prompt).toContain('B');
    expect(buena(leccion('motivoYFrase', A, 'minor'), 4)).toBe('A');
    // La buena nombra lo mismo que el punto que lo explica.
    expect(buena(notes, 1)).toMatch(/^Una progresión \(o secuencia\) melódica/);
    expect(notes.points[1]).toContain('progresión (o secuencia) melódica');
  });
});

describe('Periodo y forma', () => {
  it('el antecedente se queda en la dominante y el consecuente cierra en la tónica', () => {
    const notes = leccion('periodoYForma', C, 'major');
    expect(buena(notes, 0)).toBe('En G: lo deja abierto');
    expect(buena(notes, 1)).toBe('En la tónica, C: cierra el periodo');
    expect(buena(notes, 2)).toBe('Paralelo');
    expect(buena(notes, 3)).toBe('El estribillo');
  });
});

describe('Armonizar una melodía', () => {
  it('en Do mayor, la tónica está en F y la quinta en C, Em y G', () => {
    const notes = leccion('armonizar', C, 'major');
    expect(notes.points[1]).toContain('C está en C, F y Am');
    expect(buena(notes, 0)).toBe('F');
    expect(buena(notes, 1)).toBe('C, Em y G');
    expect(buena(notes, 4)).toBe('G');
  });

  it('en La menor el V es el mayor y no tiene el Sol natural', () => {
    const notes = leccion('armonizar', A, 'minor');
    expect(buena(notes, 0)).toBe('Dm');
    expect(buena(notes, 1)).toBe('Am, C y E');
    expect(buena(notes, 4)).toBe('E');
  });

  it('lo que se dice que tiene la nota la tiene, y lo que choca no, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('armonizar', tonic, mode);
      const donde = keyName(tonic, mode);
      const uno = tonic;
      const tres = (tonic + (mode === 'major' ? 4 : 3)) % 12;
      const cinco = (tonic + 7) % 12;

      // La tónica en el tiempo fuerte: la buena la tiene y las malas no.
      expect(teclas(buena(notes, 0)), donde).toContain(uno);
      for (const mala of malas(notes, 0)) {
        expect(teclas(mala), `${donde} ${mala}`).not.toContain(uno);
      }
      // Los tres acordes con la quinta, y que cada trío malo falle en alguno.
      for (const acorde of buena(notes, 1).split(/, | y /)) {
        expect(teclas(acorde), `${donde} ${acorde}`).toContain(cinco);
      }
      for (const trio of malas(notes, 1)) {
        expect(
          trio.split(/, | y /).some((acorde) => !teclas(acorde).includes(cinco)),
          `${donde} ${trio}`,
        ).toBe(true);
      }
      // La tercera en el tiempo fuerte: solo choca la buena.
      expect(teclas(buena(notes, 4)), donde).not.toContain(tres);
      for (const mala of malas(notes, 4)) {
        expect(teclas(mala), `${donde} ${mala}`).toContain(tres);
      }
    }
  });
});

describe('Rearmonizar', () => {
  it('en Do mayor: Am por C, Fm por F y E por Em', () => {
    const notes = leccion('rearmonizar', C, 'major');
    expect(buena(notes, 0)).toBe('Am');
    expect(buena(notes, 2)).toBe('Fm');
    expect(buena(notes, 3)).toBe('E');
    expect(buena(notes, 4)).toContain('G#');
  });

  it('en La menor: F por Am, D por Dm y A por Am', () => {
    const notes = leccion('rearmonizar', A, 'minor');
    expect(buena(notes, 0)).toBe('F');
    expect(buena(notes, 2)).toBe('D');
    expect(buena(notes, 3)).toBe('A');
    expect(buena(notes, 4)).toContain('C#');
  });

  it('la buena conserva la nota de la melodía y las malas no, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('rearmonizar', tonic, mode);
      const donde = keyName(tonic, mode);
      // La 1, la 2 y la 3 preguntan con la tónica en la melodía; en mayor, la 3
      // la pregunta con la tercera.
      const tercera = (tonic + 4) % 12;
      const nota = [tonic, tonic, mode === 'major' ? tercera : tonic];
      [0, 2, 3].forEach((indice, i) => {
        // `G7` sale de mala: se mira la tríada, y su séptima, el IV, tampoco
        // es la tercera de la melodía.
        const triada = (acorde: string) => teclas(acorde.replace(/7$/, ''));
        expect(triada(buena(notes, indice)), `${donde} ${indice}`).toContain(nota[i]);
        for (const mala of malas(notes, indice)) {
          expect(triada(mala), `${donde} ${mala}`).not.toContain(nota[i]);
        }
      });
    }
  });
});

describe('Su sitio en el temario', () => {
  const unidadDe = (id: Id) =>
    COURSES.flatMap((course) => course.units).find(
      (unit) => unit.kind === 'theory' && unit.lesson === id,
    );

  it('cada lección tiene su unidad, con un título que cabe y de dos a cuatro contenidos', () => {
    for (const id of IDS) {
      const unidad = unidadDe(id);
      expect(unidad, id).toBeDefined();
      expect(unidad!.title.length, id).toBeLessThanOrEqual(45);
      expect(CONTENIDOS_DE_UNIDAD[unidad!.id]!.length, id).toBeGreaterThanOrEqual(2);
      expect(CONTENIDOS_DE_UNIDAD[unidad!.id]!.length, id).toBeLessThanOrEqual(4);
    }
  });

  it('lo básico del pop va en el Elemental', () => {
    for (const id of ['esquemasPop', 'motivoYFrase', 'periodoYForma', 'armonizar'] as const) {
      expect(findUnit(unidadDe(id)!.id)?.course.grade, id).toBe('elemental');
    }
  });
});

describe('En menor, los grados de menor', () => {
  it('la plagal en menor es del iv al i, y los tres de la menor natural son i, iv y v, en las doce', () => {
    for (let tonic = 0; tonic < 12; tonic++) {
      const pc = tonic as PitchClass;
      const donde = keyName(pc, 'minor');
      const plagal = leccion('plagalRock', pc, 'minor').exercises[0]!.why;
      expect(plagal, donde).toMatch(/^En menor la plagal va del iv al i: /);
      expect(plagal, donde).not.toContain('del IV al I');
      const tres = leccion('esquemasPop', pc, 'minor').exercises[5]!.prompt;
      expect(tres, donde).toContain('son el i, el iv y el v');
      expect(tres, donde).not.toContain('hacen de I, IV y V');
    }
  });
});
