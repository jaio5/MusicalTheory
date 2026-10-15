import { describe, expect, it } from 'vitest';

import { ARPEGIO_IDS, ARPEGIOS, arpegioEnLaTonalidad, type ArpegioId } from './arpegios';
import type { KeyMode } from './keys';
import { pitchClassFromName, type PitchClass } from './notes';
import { intervalBetween, keyDegree, spelledName } from './spelling';

const C = pitchClassFromName('C');
const A = pitchClassFromName('A');

/** Los acordes de un arpegio como se leen: cifrado y notas. */
function leido(id: ArpegioId, tonic: PitchClass, mode: KeyMode): string[] {
  return arpegioEnLaTonalidad(id, tonic, mode).map(
    ({ cifrado, notas }) => `${cifrado}: ${notas.map(({ nota }) => spelledName(nota)).join(' ')}`,
  );
}

describe('los arpegios en Do mayor', () => {
  it('los tonales: I, IV, V y vuelta al I', () => {
    expect(leido('tonales', C, 'major')).toEqual(['C: C E G', 'F: F A C', 'G: G B D', 'C: C E G']);
  });

  it('las inversiones empiezan por su bajo, y el cifrado lo dice con la barra', () => {
    expect(leido('inversiones', C, 'major')).toEqual(['C: C E G', 'C/E: E G C', 'C/G: G C E']);
  });

  it('las tres séptimas sobre la tónica', () => {
    expect(leido('septimas', C, 'major')).toEqual([
      'Cmaj7: C E G B',
      'C7: C E G Bb',
      'Cm7: C Eb G Bb',
    ]);
  });

  it('el ii–V–I', () => {
    expect(leido('ii-v-i', C, 'major')).toEqual(['Dm7: D F A C', 'G7: G B D F', 'Cmaj7: C E G B']);
  });

  it('la dominante de la dominante trae la F#, no un Gb', () => {
    expect(leido('secundaria', C, 'major')).toEqual(['D7: D F# A C', 'G: G B D', 'C: C E G']);
  });
});

describe('los arpegios en La menor', () => {
  it('los tonales: i, iv y el V mayor, con la sensible G#', () => {
    expect(leido('tonales', A, 'minor')).toEqual([
      'Am: A C E',
      'Dm: D F A',
      'E: E G# B',
      'Am: A C E',
    ]);
  });

  it('el ii–V–i lleva el ii semidisminuido', () => {
    expect(leido('ii-v-i', A, 'minor')).toEqual(['Bm7b5: B D F A', 'E7: E G# B D', 'Am7: A C E G']);
  });

  it('la dominante de la dominante es B7, con D#', () => {
    expect(leido('secundaria', A, 'minor')).toEqual(['B7: B D# F# A', 'E: E G# B', 'Am: A C E']);
  });
});

/** Lo que tiene que ser cada especie, medido con intervalos escritos y no con semitonos. */
const ESPECIES: Readonly<Record<string, readonly string[]>> = {
  '': ['3M', '5J'],
  m: ['3m', '5J'],
  maj7: ['3M', '5J', '7M'],
  '7': ['3M', '5J', '7m'],
  m7: ['3m', '5J', '7m'],
  m7b5: ['3m', '5d', '7m'],
};

const CALIDAD: Readonly<Record<string, string>> = {
  major: 'M',
  minor: 'm',
  perfect: 'J',
  diminished: 'd',
  augmented: 'A',
};

describe('en las veinticuatro tonalidades', () => {
  const tonalidades = (['major', 'minor'] as const).flatMap((mode) =>
    Array.from({ length: 12 }, (_, tonic) => ({ tonic: tonic as PitchClass, mode })),
  );

  it('cada acorde son terceras apiladas sobre su grado, con la especie que dice el cifrado', () => {
    for (const { tonic, mode } of tonalidades) {
      for (const id of ARPEGIO_IDS) {
        const definidos = ARPEGIOS[id].acordes[mode];
        arpegioEnLaTonalidad(id, tonic, mode).forEach((acorde, indice) => {
          const donde = `${acorde.cifrado} de ${id} en ${tonic} ${mode}`;
          const { grado, inversion = 0 } = definidos[indice]!;
          // La fundamental es el grado tal como lo escribe la armadura.
          const fundamental = keyDegree(tonic, mode, grado);
          expect(acorde.cifrado.startsWith(spelledName(fundamental)), donde).toBe(true);

          // Se deshace la inversión para medir desde la fundamental.
          const notas = [
            ...acorde.notas.slice(acorde.notas.length - inversion),
            ...acorde.notas.slice(0, acorde.notas.length - inversion),
          ].map(({ nota }) => nota);
          expect(notas[0], donde).toEqual(fundamental);
          const sufijo = acorde.cifrado.slice(spelledName(fundamental).length).split('/')[0]!;
          const intervalos = notas.slice(1).map((nota) => {
            const { number, quality } = intervalBetween(fundamental, nota);
            return `${number}${CALIDAD[quality]}`;
          });
          expect(intervalos, donde).toEqual(ESPECIES[sufijo]);

          // Ninguna nota con más de dos alteraciones: se lee con la guitarra en las manos.
          for (const nota of notas) {
            expect(Math.abs(nota.alter), donde).toBeLessThanOrEqual(2);
          }
        });
      }
    }
  });

  it('cada acorde sube de su bajo a su nota más aguda, y la altura casa con la letra', () => {
    for (const { tonic, mode } of tonalidades) {
      for (const id of ARPEGIO_IDS) {
        for (const { cifrado, notas } of arpegioEnLaTonalidad(id, tonic, mode)) {
          const alturas = notas.map(({ semitonos }) => semitonos);
          expect(alturas, cifrado).toEqual([...alturas].sort((x, y) => x - y));
          expect(new Set(alturas).size, cifrado).toBe(alturas.length);
          for (const { nota, semitonos } of notas) {
            expect((tonic + semitonos) % 12, cifrado).toBe(nota.pitch);
          }
          // El bajo nunca cae por debajo de la tónica ni pasa de la octava.
          expect(alturas[0], cifrado).toBeGreaterThanOrEqual(0);
          expect(alturas[0], cifrado).toBeLessThan(12);
        }
      }
    }
  });

  /**
   * La pantalla agrupa las notas por tramos del mismo acorde: dos acordes iguales
   * seguidos se pintarían como uno solo de seis notas.
   */
  it('ningún arpegio repite un acorde dos veces seguidas', () => {
    for (const { tonic, mode } of tonalidades) {
      for (const id of ARPEGIO_IDS) {
        const cifrados = arpegioEnLaTonalidad(id, tonic, mode).map(({ cifrado }) => cifrado);
        cifrados.slice(1).forEach((cifrado, indice) => {
          expect(cifrado, id).not.toBe(cifrados[indice]);
        });
      }
    }
  });

  it('en mayor y en menor tiene las mismas notas por acorde', () => {
    // El repaso apunta pasos: si un modo tuviera más, lo fallado en uno
    // apuntaría a un paso que en el otro no existe.
    for (const id of ARPEGIO_IDS) {
      const cuantas = (mode: KeyMode) =>
        arpegioEnLaTonalidad(id, C, mode).map(({ notas }) => notas.length);
      expect(cuantas('major'), id).toEqual(cuantas('minor'));
    }
  });
});
