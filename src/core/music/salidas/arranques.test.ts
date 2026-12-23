import { describe, expect, it } from 'vitest';

import { blockChord, writtenBlock } from '../arrangement';
import { degreesFor } from '../progressions';
import { ARRANQUES_POR_IDEA, arranquesDeUnaIdea, type Arranque } from './arranques';
import { INSPIRACION_IDS, INSPIRACIONES, type InspiracionId } from './inspiracion';

/**
 * Los arranques de una idea.
 *
 * Son una lista escrita a mano, así que lo que aquí se prueba es **que la lista no
 * miente**: que lo que se enseña bajo «Flamenco» pasa la misma vara con la que se
 * juzga una salida flamenca.
 */

const todos = INSPIRACION_IDS.flatMap((idea) =>
  arranquesDeUnaIdea(idea).map((arranque) => ({ idea, arranque })),
);

const grados = (arranque: Arranque) => arranque.pasos.map((paso) => paso.degree);

/** Lo que se mira de un arranque: todo lo pone él, porque no hay nada tuyo. */
function mira(arranque: Arranque) {
  const cancion = arranque.pasos.map((paso) => ({ ...paso, move: null }));
  return {
    mode: arranque.mode,
    cancion,
    nuevos: cancion,
    colores: [],
    path: 'seguir' as const,
  };
}

/**
 * Las que al retocar **se miden contra lo tuyo** —un color que entra, un
 * movimiento que se hace— y aquí no tienen contra qué: se comprueban con lo que su
 * `queEs` promete, dicho sobre un arranque entero.
 */
const PROPIAS: Partial<Record<InspiracionId, (arranque: Arranque) => boolean>> = {
  // Menor, o un mayor al que le entra un acorde prestado del menor.
  'mas-triste': (arranque) =>
    arranque.mode === 'minor' || grados(arranque).some((grado) => ['iv', 'bVI'].includes(grado)),
  // Mayor, y más acordes mayores que menores.
  'mas-alegre': (arranque) =>
    arranque.mode === 'major' &&
    grados(arranque).filter((grado) => ['I', 'IV', 'V'].includes(grado)).length * 2 >
      arranque.pasos.length,
  // La dominante de la dominante, justo antes de la dominante.
  'que-suba': (arranque) => grados(arranque).join(' ').includes('V/V V'),
  // Acordes de dos compases, y despacio.
  'que-respire': (arranque) =>
    arranque.pasos.every((paso) => paso.beats === 8) && arranque.bpm <= 72,
  // Dos acordes que se turnan, y ninguno más.
  funk: (arranque) =>
    new Set(grados(arranque)).size === 2 &&
    arranque.pasos.every((paso, i) => i === 0 || paso.degree !== arranque.pasos[i - 1]!.degree),
};

describe('arranquesDeUnaIdea', () => {
  it('da tres de cada idea, con identificadores que no se repiten', () => {
    for (const idea of INSPIRACION_IDS) {
      expect(arranquesDeUnaIdea(idea)).toHaveLength(ARRANQUES_POR_IDEA);
    }
    expect(new Set(todos.map(({ arranque }) => arranque.id)).size).toBe(todos.length);
  });

  it.each(todos)('$arranque.id cumple lo que su idea promete', ({ idea, arranque }) => {
    const propia = PROPIAS[idea];
    expect(
      propia === undefined ? INSPIRACIONES[idea].cumple(mira(arranque)) : propia(arranque),
    ).toBe(true);
  });

  it.each(todos)('$arranque.id se puede escribir y sonar en su tonalidad', ({ arranque }) => {
    const delModo = degreesFor(arranque.mode);
    for (const paso of arranque.pasos) {
      expect(delModo).toContain(paso.degree);
      const acorde = blockChord(
        arranque.tonic,
        arranque.mode,
        writtenBlock('', paso.degree, paso.beats, paso.especie),
      );
      expect(acorde.notes.length).toBeGreaterThanOrEqual(2);
    }
  });

  /**
   * Los de la bossa descansan en la sexta (adr/0238): los tres la llevan en la
   * tónica, mayor o menor —el tercero con su novena encima (adr/0294)—, y se escriben con su cifrado de cancionero.
   */
  it('los de la bossa llevan la tonica con sexta', () => {
    const cifrados = arranquesDeUnaIdea('bossa').map((arranque) =>
      arranque.pasos.map(
        (paso) =>
          blockChord(
            arranque.tonic,
            arranque.mode,
            writtenBlock('', paso.degree, paso.beats, paso.especie),
          ).symbol,
      ),
    );
    expect(cifrados).toEqual([
      ['Dmaj7', 'D6', 'Em7', 'A7'],
      ['Am7', 'Bm7b5', 'E7', 'Am6'],
      ['G69', 'E7', 'Am7', 'D7'],
    ]);
  });

  it('cada uno llena compases enteros y lleva un tempo que se puede tocar', () => {
    for (const { arranque } of todos) {
      const pulsos = arranque.pasos.reduce((total, paso) => total + paso.beats, 0);
      expect(pulsos % arranque.pulsosPorCompas).toBe(0);
      expect(pulsos).toBeGreaterThanOrEqual(16);
      expect(arranque.bpm).toBeGreaterThanOrEqual(60);
      expect(arranque.bpm).toBeLessThanOrEqual(160);
    }
  });

  it('todos van a cuatro menos el vals de folk, que va a tres (adr/0295)', () => {
    const aTres = todos.filter(({ arranque }) => arranque.pulsosPorCompas !== 4);
    expect(aTres.map(({ arranque }) => [arranque.id, arranque.pulsosPorCompas])).toEqual([
      ['folk-3', 3],
    ]);
    expect(aTres[0]!.arranque.pasos.every((paso) => paso.beats === 3)).toBe(true);
  });

  it('los tres de una idea no son el mismo giro con otro nombre', () => {
    for (const idea of INSPIRACION_IDS) {
      const giros = arranquesDeUnaIdea(idea).map(
        (arranque) =>
          `${arranque.mode} ${arranque.pasos.map((paso) => `${paso.degree}:${paso.beats}`).join(' ')}`,
      );
      expect(new Set(giros).size).toBe(ARRANQUES_POR_IDEA);
      const nombres = arranquesDeUnaIdea(idea).map((arranque) => arranque.nombre);
      expect(new Set(nombres).size).toBe(ARRANQUES_POR_IDEA);
    }
  });

  it('una idea que solo se cumple en un modo no trae arranques del otro', () => {
    for (const { idea, arranque } of todos) {
      const soloEn = INSPIRACIONES[idea].soloEn;
      if (soloEn !== undefined) {
        expect(arranque.mode).toBe(soloEn);
      }
    }
  });
});
