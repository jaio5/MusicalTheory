import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { Exercise, LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { amalgamaLesson } from './amalgama-y-cambios-de-compas';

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

describe('Amalgama y cambios de compás', () => {
  it('en las veinticuatro tonalidades: de tres a cinco puntos, cinco o seis preguntas de cuatro opciones y una sola buena', () => {
    for (const [tonic, mode] of tonalidades()) {
      comprobarLaForma(amalgamaLesson(tonic, mode), keyName(tonic, mode));
    }
  });

  it('cuenta los pulsos por grupos, no por corcheas', () => {
    const [pulsos] = amalgamaLesson(0, 'major').exercises;
    expect(pulsos!.prompt).toContain('5/8 que se agrupa 2+3');
    expect(buena(pulsos!)).toBe('Dos');
  });

  it('pone el acento en la primera corchea de cada grupo', () => {
    // Do mayor pregunta el 5/8 en 3+2; Re mayor, el 7/8 en 2+3+2.
    expect(buena(amalgamaLesson(0, 'major').exercises[1]!)).toBe('1.ª y 4.ª');
    expect(buena(amalgamaLesson(2, 'major').exercises[1]!)).toBe('1.ª, 3.ª y 6.ª');
  });

  it('la menor cambia de ejemplo respecto a la mayor de la misma tónica', () => {
    const mayor = amalgamaLesson(0, 'major').exercises.map((exercise) => exercise.prompt);
    const menor = amalgamaLesson(0, 'minor').exercises.map((exercise) => exercise.prompt);
    expect(menor).not.toEqual(mayor);
  });
});
