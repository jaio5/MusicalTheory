import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { formasDeVariacionYRondo } from './formas-de-variacion-y-rondo';

const LETRAS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

function todas(): Array<[PitchClass, KeyMode]> {
  return Array.from({ length: 12 }, (_, tonic) =>
    (['major', 'minor'] as const).map(
      (mode) => [tonic as PitchClass, mode] as [PitchClass, KeyMode],
    ),
  ).flat();
}

function buena(notes: LessonNotes, indice: number): string {
  return notes.exercises[indice]!.choices.find((choice) => choice.correct)!.text;
}

/** «En Gb menor, la homónima» → la tecla y el modo. */
function tonalidad(texto: string): { altura: number; modo: string; letra: string } {
  const [, nombre, modo] = /En ([A-G][#b]*) (mayor|menor)/.exec(texto)!;
  const sube = (nombre!.match(/#/g) ?? []).length;
  const baja = (nombre!.slice(1).match(/b/g) ?? []).length;
  const altura = (((NATURAL[LETRAS.indexOf(nombre![0]!)]! + sube - baja) % 12) + 12) % 12;
  return { altura, modo: modo!, letra: nombre![0]! };
}

describe('La lección de variaciones, rondó y lied, en las veinticuatro tonalidades', () => {
  it('explica de tres a cinco cosas y pregunta de cinco a seis', () => {
    for (const [tonic, mode] of todas()) {
      const notes = formasDeVariacionYRondo(tonic, mode);
      expect(notes.points.length).toBeGreaterThanOrEqual(3);
      expect(notes.points.length).toBeLessThanOrEqual(5);
      expect(notes.exercises.length).toBeGreaterThanOrEqual(5);
      expect(notes.exercises.length).toBeLessThanOrEqual(6);
    }
  });

  it('cuatro opciones, una sola buena y delante, ninguna repetida y siempre un porqué', () => {
    for (const [tonic, mode] of todas()) {
      for (const exercise of formasDeVariacionYRondo(tonic, mode).exercises) {
        const donde = `${keyName(tonic, mode)}: ${exercise.prompt}`;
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
  });

  it('la variación en el otro modo va a la homónima, con la letra de la tónica', () => {
    for (const [tonic, mode] of todas()) {
      const homonima = tonalidad(buena(formasDeVariacionYRondo(tonic, mode), 1));
      expect(homonima.altura, keyName(tonic, mode)).toBe(tonic);
      expect(homonima.modo).toBe(mode === 'major' ? 'menor' : 'mayor');
      expect(homonima.letra).toBe(keyName(tonic, mode)[0]);
    }
  });

  it('el estribillo del rondó vuelve en la tónica', () => {
    for (const [tonic, mode] of todas()) {
      expect(buena(formasDeVariacionYRondo(tonic, mode), 3)).toContain(keyName(tonic, mode));
    }
  });
});
