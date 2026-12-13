import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { Exercise, LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { keyScale, spelledName } from '../spelling';
import { ornamentosLesson } from './ornamentos';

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

describe('Los ornamentos', () => {
  it('en las veinticuatro tonalidades: de tres a cinco puntos, cinco o seis preguntas de cuatro opciones y una sola buena', () => {
    for (const [tonic, mode] of tonalidades()) {
      comprobarLaForma(ornamentosLesson(tonic, mode), keyName(tonic, mode));
    }
  });

  it('las vecinas son las de la escala de quien estudia, en las veinticuatro', () => {
    for (const [tonic, mode] of tonalidades()) {
      const escala = keyScale(tonic, mode).map(spelledName);
      const [mordente, , trino] = ornamentosLesson(tonic, mode).exercises;
      const [principal, arriba, vuelta] = buena(mordente!).split(' · ');
      const i = escala.indexOf(principal!);
      expect(i, keyName(tonic, mode)).toBeGreaterThanOrEqual(0);
      expect(arriba).toBe(escala[(i + 1) % 7]);
      expect(vuelta).toBe(principal);
      expect(trino!.prompt).toContain(`sobre ${principal}:`);
      expect(buena(trino!)).toBe(escala[(i + 1) % 7]);
    }
  });

  it('en Do mayor: mordente sobre E, grupeto E por arriba y abajo, y la apoyatura se lleva la mitad', () => {
    const [mordente, grupeto, , apoyatura] = ornamentosLesson(0, 'major').exercises;
    expect(buena(mordente!)).toBe('E · F · E');
    expect(buena(grupeto!)).toBe('F · E · D · E');
    expect(buena(apoyatura!)).toBe('Una corchea');
  });

  it('el grupeto invertido empieza por abajo', () => {
    const grupeto = ornamentosLesson(1, 'major').exercises[1]!;
    expect(grupeto.prompt).toContain('invertido');
    expect(buena(grupeto).split(' · ')[0]).not.toBe(buena(grupeto).split(' · ')[2]);
  });
});
