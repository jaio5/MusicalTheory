import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { Exercise, LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { intervalBetween, intervalName, keyTonic, parseSpelledName } from '../spelling';
import { intervalosAlteradosLesson } from './intervalos-alterados';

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

describe('Los intervalos aumentados y disminuidos', () => {
  it('en las veinticuatro tonalidades: de tres a cinco puntos, cinco o seis preguntas de cuatro opciones y una sola buena', () => {
    for (const [tonic, mode] of tonalidades()) {
      comprobarLaForma(intervalosAlteradosLesson(tonic, mode), keyName(tonic, mode));
    }
  });

  it('la nota construida es la de verdad, por letra y por semitonos, y sin doble alteración', () => {
    for (const [tonic, mode] of tonalidades()) {
      const tonica = keyTonic(tonic, mode);
      const [construida] = intervalosAlteradosLesson(tonic, mode).exercises;
      const [, numero, especie] = construida!.prompt
        .match(/una (\S+) (\S+) por encima/)!
        .slice(0, 3);
      const nota = parseSpelledName(buena(construida!));
      expect(Math.abs(nota.alter), keyName(tonic, mode)).toBeLessThanOrEqual(1);
      expect(intervalName(intervalBetween(tonica, nota))).toBe(`${numero} ${especie}`);
    }
  });

  it('las malas no llevan doble alteración', () => {
    const dobles = /(?<![A-G])[A-G](##|bb)(?![#b])/;
    for (const [tonic, mode] of tonalidades()) {
      for (const exercise of intervalosAlteradosLesson(tonic, mode).exercises) {
        for (const mala of malas(exercise)) {
          expect(mala, `${keyName(tonic, mode)}: ${exercise.prompt}`).not.toMatch(dobles);
        }
      }
    }
  });

  it('el intervalo de la tonalidad es el que se dice: el tritono en mayor, la segunda aumentada en menor', () => {
    for (const [tonic, mode] of tonalidades()) {
      const ejercicio = intervalosAlteradosLesson(tonic, mode).exercises[1]!;
      const [, de, a] = ejercicio.prompt.match(/de (\S+) a (\S+), subiendo/)!;
      const intervalo = intervalBetween(parseSpelledName(de!), parseSpelledName(a!));
      expect(buena(ejercicio), keyName(tonic, mode)).toBe(`Una ${intervalName(intervalo)}`);
      expect(intervalo.quality).toMatch(/augmented|diminished/);
    }
    expect(intervalosAlteradosLesson(0, 'major').exercises[1]!.prompt).toContain('de F a B');
    expect(intervalosAlteradosLesson(8, 'minor').exercises[1]!.prompt).toContain('de E a F##');
  });

  it('en Do mayor: la cuarta aumentada es F#, la quinta disminuida Gb, y se invierten la una en la otra', () => {
    const notes = intervalosAlteradosLesson(0, 'major');
    expect(notes.points[1]).toContain('la cuarta aumentada es F# y la quinta disminuida, Gb');
    expect(buena(notes.exercises[0]!)).toBe('F#');
    expect(notes.exercises[2]!.prompt).toBe(
      'Si se invierte una cuarta aumentada, ¿qué intervalo queda?',
    );
    expect(buena(notes.exercises[2]!)).toBe('Una quinta disminuida');
    expect(buena(notes.exercises[3]!)).toBe('9');
    expect(buena(notes.exercises[4]!)).toBe('Una tercera menor');
    expect(notes.exercises[5]!.prompt).toBe('Al reducir una undécima aumentada, ¿qué queda?');
  });
});
