import { describe, expect, it } from 'vitest';

import { findUnit, UNIT_ORDER, type TheoryUnit, type Unit } from './curriculum';
import { EAR_KINDS, earExercises, type EarKind } from './ear';
import { keyName, type KeyMode } from './keys';
import { escribeEnTonalidad } from './la-tonalidad-de-la-unidad';
import { lessonNotes } from './lessons';
import type { PitchClass } from './notes';

const TONALIDADES: ReadonlyArray<readonly [PitchClass, KeyMode]> = Array.from(
  { length: 12 },
  (_, tonica) => tonica as PitchClass,
).flatMap((tonica) => [[tonica, 'major'] as const, [tonica, 'minor'] as const]);

function unidad(id: string): Unit {
  return findUnit(id)!.unit;
}

/** Lo que se contesta en una clase de oído, sin el orden de las opciones. */
function respuestas(kind: EarKind, tonica: PitchClass, modo: KeyMode): string {
  return earExercises(kind, tonica, modo)
    .map((ejercicio) =>
      ejercicio.choices
        .map((opcion) => opcion.text)
        .sort()
        .join('|'),
    )
    .sort()
    .join('\n');
}

describe('si la unidad se escribe en una tonalidad', () => {
  it('la primera, la de las notas, sí: nombra las de la tonalidad', () => {
    expect(escribeEnTonalidad(unidad('e1-notas'))).toBe(true);
  });

  it('el ritmo y la expresión, no', () => {
    expect(escribeEnTonalidad(unidad('e1-ritmo'))).toBe(false);
    expect(escribeEnTonalidad(unidad('e1-expresion'))).toBe(false);
  });

  it('el dictado rítmico y el de intervalos, no; el de grados, sí', () => {
    expect(escribeEnTonalidad(unidad('e1-oido-ritmo'))).toBe(false);
    expect(escribeEnTonalidad(unidad('e2-oido-intervalos'))).toBe(false);
    expect(escribeEnTonalidad(unidad('e1-oido'))).toBe(true);
  });

  it('las prácticas, nunca: la tonalidad la pone su curso', () => {
    const practicas = UNIT_ORDER.map(unidad).filter((u) => u.kind === 'practica');
    expect(practicas.length).toBeGreaterThan(0);
    expect(practicas.some(escribeEnTonalidad)).toBe(false);
  });

  it('las de tocar, siempre', () => {
    const deTocar = UNIT_ORDER.map(unidad).filter((u) => u.kind === 'play');
    expect(deTocar.length).toBeGreaterThan(0);
    expect(deTocar.every(escribeEnTonalidad)).toBe(true);
  });

  /*
    Las dos listas son a mano, y aquí se comprueban contra lo que de verdad se
    pregunta: una lección nueva de ritmo que nombrara la tonalidad, o una clase
    de oído nueva que contestara con acordes, saldría aquí.
  */
  it('la teoría sin tonalidad no nombra ninguna de las veinticuatro', () => {
    const sin = UNIT_ORDER.map(unidad).filter(
      (u): u is TheoryUnit => u.kind === 'theory' && !escribeEnTonalidad(u),
    );
    expect(sin.length).toBeGreaterThan(0);
    for (const u of sin) {
      for (const [tonica, modo] of TONALIDADES) {
        expect(JSON.stringify(lessonNotes(u.lesson, tonica, modo))).not.toContain(
          keyName(tonica, modo),
        );
      }
    }
  });

  it('en oído, sale la barra justo donde lo que se contesta cambia con la tonalidad', () => {
    for (const kind of Object.keys(EAR_KINDS) as EarKind[]) {
      const cambia = TONALIDADES.some(
        ([tonica, modo]) => respuestas(kind, tonica, modo) !== respuestas(kind, 0, modo),
      );
      expect(
        escribeEnTonalidad({
          id: kind,
          title: kind,
          kind: 'ear',
          ear: kind,
          xp: 0,
          asignatura: 'armonia',
        }),
      ).toBe(cambia);
    }
  });
});
