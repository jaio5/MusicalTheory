import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { analisisArmonicoCoral } from './analisis-armonico-coral';

const LETRAS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

function todas(): Array<[PitchClass, KeyMode]> {
  return Array.from({ length: 12 }, (_, tonic) =>
    (['major', 'minor'] as const).map(
      (mode) => [tonic as PitchClass, mode] as [PitchClass, KeyMode],
    ),
  ).flat();
}

function leccion(tonic: PitchClass, mode: KeyMode): LessonNotes {
  return analisisArmonicoCoral(tonic, mode);
}

function buena(notes: LessonNotes, indice: number): string {
  return notes.exercises[indice]!.choices.find((choice) => choice.correct)!.text;
}

/** La letra (0 a 6) y la tecla de un nombre como `F##` o `Ebb`. */
function leer(nombre: string): { letra: number; altura: number } {
  const letra = LETRAS.indexOf(nombre[0]!);
  const sube = (nombre.match(/#/g) ?? []).length;
  const baja = (nombre.slice(1).match(/b/g) ?? []).length;
  return { letra, altura: (((NATURAL[letra]! + sube - baja) % 12) + 12) % 12 };
}

/** La nota que está `letras` letras y `semitonos` semitonos sobre la tónica. */
function esperada(tonic: PitchClass, mode: KeyMode, letras: number, semitonos: number) {
  const tonica = leer(keyName(tonic, mode));
  return { letra: (tonica.letra + letras) % 7, altura: (tonic + semitonos) % 12 };
}

describe('La lección de análisis de un coral, en las veinticuatro tonalidades', () => {
  it('explica de tres a cinco cosas y pregunta de cinco a seis', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion(tonic, mode);
      expect(notes.points.length).toBeGreaterThanOrEqual(3);
      expect(notes.points.length).toBeLessThanOrEqual(5);
      expect(notes.exercises.length).toBeGreaterThanOrEqual(5);
      expect(notes.exercises.length).toBeLessThanOrEqual(6);
    }
  });

  it('cuatro opciones, una sola buena y delante, ninguna repetida y siempre un porqué', () => {
    for (const [tonic, mode] of todas()) {
      for (const exercise of leccion(tonic, mode).exercises) {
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

  it('la tercera de la dominante es la sensible, escrita en la séptima letra', () => {
    for (const [tonic, mode] of todas()) {
      const [, sensible] = / tiene ([A-G][#b]*), su tercera/.exec(
        leccion(tonic, mode).exercises[1]!.prompt,
      )!;
      expect(leer(sensible!), keyName(tonic, mode)).toEqual(esperada(tonic, mode, 6, 11));
    }
  });

  it('la cadencia rota va al sexto grado: menor en mayor y mayor en menor', () => {
    for (const [tonic, mode] of todas()) {
      const [, V, VI] = /acaba ([A-G][#b]*)–([A-G][#b]*m?)\./.exec(
        leccion(tonic, mode).exercises[3]!.prompt,
      )!;
      const donde = keyName(tonic, mode);
      expect(leer(V!), donde).toEqual(esperada(tonic, mode, 4, 7));
      expect(leer(VI!), donde).toEqual(esperada(tonic, mode, 5, mode === 'major' ? 9 : 8));
      expect(VI!.endsWith('m'), donde).toBe(mode === 'major');
    }
  });

  it('el cuarto grado subido y su cadencia llevan a la tonalidad de la dominante', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion(tonic, mode);
      const [, alterada, suV, suI] =
        /aparece ([A-G][#b]*) y la frase cierra ([A-G][#b]*)–([A-G][#b]*m?)\./.exec(
          notes.exercises[5]!.prompt,
        )!;
      const [, destino, modo] = /^A ([A-G][#b]*) (mayor|menor)/.exec(buena(notes, 5))!;
      const donde = keyName(tonic, mode);

      expect(leer(alterada!), donde).toEqual(esperada(tonic, mode, 3, 6));
      expect(leer(suV!), donde).toEqual(esperada(tonic, mode, 1, 2));
      expect(leer(destino!), donde).toEqual(esperada(tonic, mode, 4, 7));
      expect(modo, donde).toBe(mode === 'major' ? 'mayor' : 'menor');
      expect(suI!.endsWith('m'), donde).toBe(mode === 'minor');
    }
  });
});
