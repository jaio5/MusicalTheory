import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { Exercise, LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { gruposArtificialesLesson } from './grupos-artificiales';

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

describe('Los grupos artificiales', () => {
  it('en las veinticuatro tonalidades: de tres a cinco puntos, cinco o seis preguntas de cuatro opciones y una sola buena', () => {
    for (const [tonic, mode] of tonalidades()) {
      comprobarLaForma(gruposArtificialesLesson(tonic, mode), keyName(tonic, mode));
    }
  });

  it('mide cada grupo por la figura con que se escribe', () => {
    const [ocupa, sitio, nombre] = gruposArtificialesLesson(0, 'major').exercises;
    expect(ocupa!.prompt).toContain('quintillo de semicorcheas');
    expect(buena(ocupa!)).toBe('Una negra');
    expect(sitio!.prompt).toContain('cuatrillo');
    expect(buena(sitio!)).toBe('Tres');
    expect(nombre!.prompt).toContain('cinco figuras iguales en el sitio de cuatro');
    expect(buena(nombre!)).toBe('Quintillo');
  });

  it('el dosillo y el cuatrillo van en los compuestos', () => {
    expect(gruposArtificialesLesson(0, 'major').exercises[3]!.prompt).toContain('dosillo');
    expect(gruposArtificialesLesson(1, 'major').exercises[3]!.prompt).toContain('cuatrillo');
  });
});
