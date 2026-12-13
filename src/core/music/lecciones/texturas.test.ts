import { describe, expect, it } from 'vitest';

import { texturas } from './texturas';

describe('La lección de texturas', () => {
  const notes = texturas();

  it('explica de tres a cinco cosas y pregunta de cinco a seis', () => {
    expect(notes.points.length).toBeGreaterThanOrEqual(3);
    expect(notes.points.length).toBeLessThanOrEqual(5);
    expect(notes.exercises.length).toBeGreaterThanOrEqual(5);
    expect(notes.exercises.length).toBeLessThanOrEqual(6);
  });

  it('cuatro opciones, una sola buena y delante, ninguna repetida y siempre un porqué', () => {
    for (const exercise of notes.exercises) {
      expect(exercise.choices, exercise.prompt).toHaveLength(4);
      expect(exercise.choices[0]!.correct, exercise.prompt).toBe(true);
      expect(exercise.choices.filter((choice) => choice.correct)).toHaveLength(1);
      expect(new Set(exercise.choices.map((choice) => choice.text)).size).toBe(4);
      expect(exercise.why.trim()).not.toBe('');
    }
  });

  it('el unísono de muchos sigue siendo monodia', () => {
    expect(notes.exercises[0]!.choices[0]!.text).toMatch(/^Monodia/);
  });
});
