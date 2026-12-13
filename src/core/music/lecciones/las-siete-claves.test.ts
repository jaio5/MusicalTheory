import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { Exercise, LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { notaDelPaso, pasoEnElPentagrama } from '../pentagrama';
import { keyScale, keyTonic, spelledName } from '../spelling';
import { lasSieteClavesLesson } from './las-siete-claves';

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

describe('Las siete claves', () => {
  it('en las veinticuatro tonalidades: de tres a cinco puntos, cinco o seis preguntas de cuatro opciones y una sola buena', () => {
    for (const [tonic, mode] of tonalidades()) {
      comprobarLaForma(lasSieteClavesLesson(tonic, mode), keyName(tonic, mode));
    }
  });

  it('lo dibujado en do en 3.ª y en 4.ª es la tónica y la dominante, dentro del pentagrama', () => {
    for (const [tonic, mode] of tonalidades()) {
      const ejercicios = lasSieteClavesLesson(tonic, mode).exercises;
      const dibujados = ejercicios.filter((exercise) => exercise.pentagrama !== undefined);
      expect(dibujados).toHaveLength(2);
      const [enTercera, enCuarta] = dibujados as [Exercise, Exercise];
      expect(enTercera.pentagrama!.clave).toBe('do3');
      expect(enCuarta.pentagrama!.clave).toBe('do4');
      expect(buena(enTercera)).toBe(spelledName(keyTonic(tonic, mode)));
      expect(buena(enCuarta)).toBe(spelledName(keyScale(tonic, mode)[4]!));
      for (const { pentagrama } of dibujados) {
        const [nota] = pentagrama!.notas;
        const paso = pasoEnElPentagrama(nota!, pentagrama!.clave);
        expect(paso).toBeGreaterThanOrEqual(0);
        expect(paso).toBeLessThanOrEqual(8);
        // La letra dibujada es la que la clave pone en ese sitio.
        expect(notaDelPaso(paso, pentagrama!.clave).letter).toBe(nota!.letter);
      }
    }
  });

  it('la nota de cada sitio sale de la clave preguntada', () => {
    for (const [tonic, mode] of tonalidades()) {
      const leer = lasSieteClavesLesson(tonic, mode).exercises[1]!;
      expect(buena(leer)).toBe(keyTonic(tonic, mode).letter);
    }
    // Do mayor pregunta la clave de do en 4.ª: el Do natural va en la cuarta línea.
    const doMayor = lasSieteClavesLesson(0, 'major').exercises;
    expect(doMayor[1]!.prompt).toBe(
      'En clave de do en 4.ª, ¿qué nota natural se escribe en la cuarta línea?',
    );
    expect(doMayor[0]!.prompt).toBe('¿En qué clave se escribe la parte del violín?');
    expect(buena(doMayor[0]!)).toBe('Sol en 2.ª');
    expect(lasSieteClavesLesson(1, 'major').exercises[0]!.prompt).toBe(
      '¿En qué clave se escribe la parte de la viola?',
    );
  });
});
