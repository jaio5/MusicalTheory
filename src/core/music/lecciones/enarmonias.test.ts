import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { Exercise, LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { parseSpelledName } from '../spelling';
import { enarmoniasLesson } from './enarmonias';

function* tonalidades(): Generator<[PitchClass, KeyMode]> {
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const mode of ['major', 'minor'] as const) {
      yield [tonic as PitchClass, mode];
    }
  }
}

const buena = (exercise: Exercise) => exercise.choices.find((choice) => choice.correct)!.text;

function comprobarLaForma(notes: LessonNotes, donde: string) {
  expect(notes.points.length, donde).toBeGreaterThanOrEqual(3);
  expect(notes.points.length, donde).toBeLessThanOrEqual(5);
  expect(notes.exercises.length, donde).toBeGreaterThanOrEqual(5);
  expect(notes.exercises.length, donde).toBeLessThanOrEqual(6);
  for (const exercise of notes.exercises) {
    const aqui = `${donde}: ${exercise.prompt}`;
    expect(exercise.choices, aqui).toHaveLength(4);
    expect(
      exercise.choices.filter((choice) => choice.correct),
      aqui,
    ).toHaveLength(1);
    expect(new Set(exercise.choices.map((choice) => choice.text)).size, aqui).toBe(4);
    for (const texto of [exercise.prompt, exercise.why, ...exercise.choices.map((c) => c.text)]) {
      expect(texto.trim(), aqui).not.toBe('');
      expect(texto, aqui).not.toMatch(/undefined|NaN|\[object/);
    }
  }
}

const malas = (exercise: Exercise) =>
  exercise.choices.filter((choice) => !choice.correct).map((choice) => choice.text);

describe('Las tonalidades enarmónicas', () => {
  it('en las veinticuatro tonalidades: de tres a cinco puntos, cinco o seis preguntas de cuatro opciones y una sola buena', () => {
    for (const [tonic, mode] of tonalidades()) {
      comprobarLaForma(enarmoniasLesson(tonic, mode), keyName(tonic, mode));
    }
  });

  it('la enarmónica suena igual, cambia de letra, conserva el modo y las armaduras suman doce', () => {
    for (const [tonic, mode] of tonalidades()) {
      const [enarmonica, cuantas] = enarmoniasLesson(tonic, mode).exercises;
      const [nota, modo] = buena(enarmonica!).split(' ');
      const otra = parseSpelledName(nota!);
      expect(otra.pitch, keyName(tonic, mode)).toBe(tonic);
      expect(modo).toBe(mode === 'major' ? 'mayor' : 'menor');
      const n = Number(cuantas!.prompt.match(/lleva (\d+|un)/)?.[1]?.replace('un', '1') ?? 0);
      expect(Number(buena(cuantas!)) + n, keyName(tonic, mode)).toBe(12);
    }
  });

  it('las malas no llevan doble alteración', () => {
    const dobles = /(?<![A-G])[A-G](##|bb)(?![#b])/;
    for (const [tonic, mode] of tonalidades()) {
      for (const exercise of enarmoniasLesson(tonic, mode).exercises) {
        for (const mala of malas(exercise)) {
          expect(mala, `${keyName(tonic, mode)}: ${exercise.prompt}`).not.toMatch(dobles);
        }
      }
    }
  });

  it('B mayor y Cb mayor; Do mayor solo tiene una enarmónica teórica', () => {
    expect(buena(enarmoniasLesson(11, 'major').exercises[0]!)).toBe('Cb mayor');
    const doMayor = enarmoniasLesson(0, 'major');
    expect(buena(doMayor.exercises[0]!)).toBe('Dbb mayor');
    expect(doMayor.points[2]).toContain('C mayor no lleva alteraciones');
    expect(doMayor.points[2]).toContain('teórica');
    expect(doMayor.exercises[1]!.prompt).toContain('¿Cuántos bemoles llevaría Dbb mayor?');
  });
});
