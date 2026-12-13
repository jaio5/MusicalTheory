import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { formaSonata } from './forma-sonata';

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

/** «En F# mayor, …» → la letra, la tecla y el modo. */
function tonalidad(texto: string): { letra: number; altura: number; modo: string } {
  const [, nombre, modo] = /([A-G][#b]*) (mayor|menor)/.exec(texto)!;
  const letra = LETRAS.indexOf(nombre![0]!);
  const sube = (nombre!.match(/#/g) ?? []).length;
  const baja = (nombre!.slice(1).match(/b/g) ?? []).length;
  return { letra, altura: (((NATURAL[letra]! + sube - baja) % 12) + 12) % 12, modo: modo! };
}

describe('La lección de forma sonata, en las veinticuatro tonalidades', () => {
  it('explica de tres a cinco cosas y pregunta de cinco a seis', () => {
    for (const [tonic, mode] of todas()) {
      const notes = formaSonata(tonic, mode);
      expect(notes.points.length).toBeGreaterThanOrEqual(3);
      expect(notes.points.length).toBeLessThanOrEqual(5);
      expect(notes.exercises.length).toBeGreaterThanOrEqual(5);
      expect(notes.exercises.length).toBeLessThanOrEqual(6);
    }
  });

  it('cuatro opciones, una sola buena y delante, ninguna repetida y siempre un porqué', () => {
    for (const [tonic, mode] of todas()) {
      for (const exercise of formaSonata(tonic, mode).exercises) {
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

  it('el segundo tema va a la dominante en mayor y a la relativa mayor en menor, por letra', () => {
    for (const [tonic, mode] of todas()) {
      const tonica = tonalidad(keyName(tonic, mode));
      const segundo = tonalidad(buena(formaSonata(tonic, mode), 0));
      const [letras, semitonos] = mode === 'major' ? [4, 7] : [2, 3];
      const donde = keyName(tonic, mode);

      expect(segundo.modo, donde).toBe('mayor');
      expect(segundo.letra, donde).toBe((tonica.letra + letras) % 7);
      expect(segundo.altura, donde).toBe((tonic + semitonos) % 12);
    }
  });

  it('en la reexposición el segundo tema vuelve a la tónica', () => {
    for (const [tonic, mode] of todas()) {
      expect(buena(formaSonata(tonic, mode), 1)).toBe(`En la tónica, ${keyName(tonic, mode)}`);
    }
  });
});
