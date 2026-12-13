import { describe, expect, it } from 'vitest';

import { estilos } from './estilos';

describe('La lección de estilos', () => {
  const notes = estilos();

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

  it('no da fechas, que cambian según quién las cuente', () => {
    const todo = [
      ...notes.points,
      ...notes.exercises.flatMap((e) => [e.prompt, e.why, ...e.choices.map((c) => c.text)]),
    ].join(' ');
    expect(todo).not.toMatch(/\b1[5-9]\d\d\b|siglo/i);
  });
});
