import { describe, expect, it } from 'vitest';

import { blockChord } from '../music/arrangement';
import type { EspecieDeBloque } from '../music/chords';
import type { KeyMode } from '../music/keys';
import { midiToPitchClass, pitchClassFromName, type PitchClass } from '../music/notes';
import { degreesFor } from '../music/progressions';
import { STANDARD_TUNING, type GuitarString } from './guitar';
import {
  acordeDeCifrado,
  acordeDeGrado,
  compasDe,
  describirTablatura,
  digitarAcordes,
  digitarLosBloques,
  elegirFormas,
  formasParaElegir,
  posicionDeLaMano,
  trastesEnTexto,
  type AcordeATocar,
} from './tablatura';
import { chordVoicings, relativeIntervals, voicingToText, type Voicing } from './voicings';

/**
 * La tablatura: qué forma se coge de cada acorde.
 *
 * Lo que se defiende es lo que nota quien toca: que **todo acorde que la
 * aplicación puede escribir tenga una forma que se coge con una mano**, que la
 * mano no salte de un extremo a otro del mástil cuando hay una forma cerca, y que
 * quien no ve el dibujo tenga la misma digitación en texto.
 */

function fila(...cifrados: string[]): AcordeATocar[] {
  return cifrados.map((cifrado) => acordeDeCifrado(cifrado, 4)!);
}

function textos(cifrados: string[]): string[] {
  return digitarAcordes(fila(...cifrados)).acordes.map((acorde) => trastesEnTexto(acorde.trastes));
}

describe('leer los acordes', () => {
  it('por su cifrado, con el cifrado bien escrito', () => {
    expect(acordeDeCifrado('f#m7', 2)).toEqual({
      cifrado: 'F#m7',
      root: 6,
      notes: [6, 9, 1, 4],
      pulsos: 2,
    });
  });

  it('lo que no se reconoce no es un acorde', () => {
    expect(acordeDeCifrado('Hm', 4)).toBeNull();
  });

  it('por su grado, con el cifrado de la tira', () => {
    expect(acordeDeGrado(0, 'major', { degree: 'vi', beats: 4 })).toMatchObject({
      cifrado: 'Am',
      root: 9,
      pulsos: 4,
    });
    expect(acordeDeGrado(0, 'major', { degree: 'V', especie: 'dominant7', beats: 2 }).cifrado).toBe(
      'G7',
    );
    // Una especie nula es la tríada, como en la salida.
    expect(acordeDeGrado(0, 'major', { degree: 'V', especie: null, beats: 2 }).cifrado).toBe('G');
  });

  it('los intervalos se cuentan desde la fundamental, sin repetir el orden', () => {
    expect(relativeIntervals({ root: 9, notes: [9, 0, 4] })).toEqual([0, 3, 7]);
  });
});

describe('la mano', () => {
  const forma = (frets: (number | null)[], position: number) => ({ frets, position });

  it('las formas al aire están en la primera posición aunque pisen el 2 o el 3', () => {
    expect(posicionDeLaMano(forma([3, 2, 0, 0, 0, 3], 2))).toBe(0);
    expect(posicionDeLaMano(forma([0, 0, 0, 0, 0, 0], 0))).toBe(0);
  });

  it('una cejilla o una forma de mástil, en su traste', () => {
    expect(posicionDeLaMano(forma([1, 3, 3, 2, 1, 1], 1))).toBe(1);
    // Una cuerda al aire con la mano en el 5 no la baja a la primera posición.
    expect(posicionDeLaMano(forma([null, 0, 7, 5, 5, 5], 5))).toBe(5);
  });
});

describe('las formas de cada acorde', () => {
  it('C Am F G salen como en cualquier cancionero', () => {
    expect(textos(['C', 'Am', 'F', 'G'])).toEqual(['x32010', 'x02210', '133211', '320003']);
  });

  it('la F lleva su cejilla para dibujarla', () => {
    const [, , f] = digitarAcordes(fila('C', 'Am', 'F', 'G')).acordes;
    expect(f!.cejilla).toEqual({ traste: 1, desde: 0, hasta: 5 });
    expect(f!.forma).toBe('1.ª posición con cejilla');
  });

  it('la F#m es la de cejilla en el 2, no una forma rara para quedarse al aire', () => {
    expect(textos(['F#m', 'D', 'A', 'E'])[0]).toBe('244222');
  });

  it('con la mano quieta: entre dos acordes al aire no se sube al quinto traste', () => {
    const solos = fila('C', 'D9', 'C').map((acorde) =>
      voicingToText(chordVoicings(acorde.root, relativeIntervals(acorde), { limit: 6 })[0]!),
    );
    // Cada uno por separado: C al aire, D9 en el 3 y vuelta al aire.
    expect(solos).toEqual(['x32010', 'x54530', 'x32010']);
    const tab = digitarAcordes(fila('C', 'D9', 'C'));
    const posiciones = tab.acordes.map((acorde) => acorde.posicion);
    const salto = (lista: number[]) =>
      lista.slice(1).reduce((suma, p, i) => suma + Math.abs(p - lista[i]!), 0);
    expect(salto(posiciones)).toBeLessThan(10);
  });

  it('no busca nada si no hay formas', () => {
    expect(elegirFormas([])).toEqual([]);
    expect(elegirFormas([[], []])).toEqual([-1, -1]);
  });

  it('un acorde sin forma no corta la cadena: se mide el salto entre sus vecinos', () => {
    const una = (frets: (number | null)[], position: number, score: number): Voicing => ({
      frets,
      position,
      score,
      sounding: 6,
      barre: false,
      name: '',
    });
    const aire = una([0, 2, 2, 1, 0, 0], 0, 16);
    const arriba = una([null, 7, 9, 9, 9, 7], 7, 15);
    const abajo = una([null, 0, 2, 2, 2, 0], 0, 14.9);
    expect(elegirFormas([[aire], [], [arriba, abajo]])).toEqual([0, -1, 1]);
  });
});

describe('colocar en el tiempo', () => {
  it('cada acorde empieza donde acaba el anterior, y se cuentan los compases', () => {
    const tab = digitarAcordes([acordeDeCifrado('C', 2)!, acordeDeCifrado('G', 4)!]);
    expect(tab.acordes.map((acorde) => acorde.inicio)).toEqual([0, 2]);
    expect(tab.compases).toBe(2);
    expect(tab.pulsosPorCompas).toBe(4);
    expect(tab.afinacion).toBe(STANDARD_TUNING);
    expect(compasDe(tab, 5.5)).toBe(1);
  });

  it('en tres por cuatro, con su compás', () => {
    const tab = digitarAcordes(fila('C', 'G'), { pulsosPorCompas: 3 });
    expect(tab.compases).toBe(3);
  });

  it('sin acordes hay un compás vacío, no cero', () => {
    expect(digitarAcordes([]).compases).toBe(1);
  });
});

describe('cuando el acorde no cabe', () => {
  // Tres cuerdas: Re, Sol y Si. Las cuatríadas no caben enteras.
  const tres: GuitarString[] = [
    { number: 3, midi: 50, label: 'D' },
    { number: 2, midi: 55, label: 'G' },
    { number: 1, midi: 59, label: 'B' },
  ];

  it('se quita la quinta, que es lo primero que se quita', () => {
    const [c7] = digitarAcordes(fila('C7'), { afinacion: tres }).acordes;
    expect(c7!.trastes).not.toBeNull();
    const suenan = new Set(
      c7!.trastes!.flatMap((traste, i) =>
        traste === null ? [] : [midiToPitchClass(tres[i]!.midi + traste)],
      ),
    );
    // Do, Mi y Si bemol: sin el Sol.
    expect([...suenan].sort((a, b) => a - b)).toEqual([0, 4, 10]);
  });

  it('y si ni así cabe, se dice: sin forma', () => {
    const tab = digitarAcordes(fila('C9', 'C'), { afinacion: tres });
    expect(tab.acordes[0]!.trastes).toBeNull();
    expect(tab.acordes[0]!.cejilla).toBeNull();
    expect(tab.acordes[0]!.forma).toBeNull();
    expect(tab.acordes[0]!.posicion).toBe(0);
    expect(describirTablatura(tab)).toContain('C9, sin forma');
  });

  it('una tríada sin quinta que quitar, o una quinta sola, se quedan sin forma', () => {
    const dos = tres.slice(0, 2);
    expect(digitarAcordes(fila('Cdim'), { afinacion: dos }).acordes[0]!.trastes).toBeNull();
    expect(
      digitarAcordes(fila('C5'), { afinacion: tres.slice(0, 1) }).acordes[0]!.trastes,
    ).toBeNull();
  });
});

/**
 * Lo que de verdad importa: la aplicación nunca propone un acorde que no se
 * pueda tocar. Se recorren los grados de las veinticuatro tonalidades, cada uno
 * en tríada y con cada especie que un bloque puede llevar.
 */
describe('todo acorde de las 24 tonalidades se toca', () => {
  const ESPECIES: (EspecieDeBloque | undefined)[] = [
    undefined,
    'major7',
    'dominant7',
    'minor7',
    'halfDiminished7',
    'diminished7',
    'minorMajor7',
    'augmentedMajor7',
    'quinta',
    'sus2',
    'sus4',
    'dim',
    'aug',
    'menor',
    'sexta',
    'sextaMenor',
    'add9',
  ];

  function dedos(trastes: readonly (number | null)[], cejilla: boolean): number {
    const pisadas = trastes.filter((traste): traste is number => traste !== null && traste > 0);
    if (!cejilla) {
      return pisadas.length;
    }
    const menor = Math.min(...pisadas);
    return 1 + pisadas.filter((traste) => traste > menor).length;
  }

  for (const mode of ['major', 'minor'] as KeyMode[]) {
    for (let tonica = 0; tonica < 12; tonica += 1) {
      it(`${tonica} ${mode}`, () => {
        for (const degree of degreesFor(mode)) {
          for (const especie of ESPECIES) {
            const acorde = blockChord(tonica as PitchClass, mode, {
              degree,
              ...(especie ? { especie } : {}),
            });
            const [digitado] = digitarAcordes([
              { cifrado: acorde.symbol, root: acorde.root, notes: acorde.notes, pulsos: 4 },
            ]).acordes;
            const trastes = digitado!.trastes;
            const que = `${acorde.symbol} (${degree} ${especie ?? 'tríada'})`;
            expect(trastes, que).not.toBeNull();
            const pisadas = trastes!.filter(
              (traste): traste is number => traste !== null && traste > 0,
            );
            // Cuatro dedos, cuatro trastes, la fundamental abajo y todas sus notas;
            // en una cuatríada la quinta puede faltar, como en C7 x32310.
            expect(dedos(trastes!, digitado!.cejilla !== null), que).toBeLessThanOrEqual(4);
            if (pisadas.length > 0) {
              expect(Math.max(...pisadas) - Math.min(...pisadas), que).toBeLessThan(4);
            }
            const suenan = trastes!.flatMap((traste, i) =>
              traste === null ? [] : [midiToPitchClass(STANDARD_TUNING[i]!.midi + traste)],
            );
            expect(suenan[0], que).toBe(acorde.root);
            const quinta = (acorde.root + 7) % 12;
            const quePide = acorde.notes.filter(
              (nota) => acorde.notes.length < 4 || nota !== quinta || suenan.includes(nota),
            );
            expect(new Set(suenan), que).toEqual(new Set(quePide));
          }
        }
      });
    }
  }
});

describe('la tablatura con palabras', () => {
  it('compás a compás, con la digitación y la cejilla', () => {
    const tab = digitarAcordes([
      acordeDeCifrado('C', 2)!,
      acordeDeCifrado('F', 2)!,
      acordeDeCifrado('G', 4)!,
    ]);
    expect(describirTablatura(tab, 'pop')).toBe(
      'Tablatura de 2 compases, rasgueo pop. Compás 1: C, x32010; F, 133211, cejilla en el 1. Compás 2: G, 320003.',
    );
    expect(describirTablatura(digitarAcordes(fila('Em')))).toBe(
      'Tablatura de 1 compás. Compás 1: Em, 022000.',
    );
  });
});

/**
 * Los bloques de una parte, digitados para la hoja (adr/0193): la misma forma
 * que la tablatura de los acordes, con el bloque del que sale para poder elegirlo
 * al pulsarla.
 */
describe('digitar los bloques de una parte', () => {
  it('cada forma lleva el bloque del que sale, y su sitio en el tiempo', () => {
    const digitados = digitarLosBloques(
      [
        { id: 'a', degree: 'vi', beats: 4 },
        { id: 'b', degree: 'IV', beats: 2 },
        { id: 'c', degree: 'I', beats: 2 },
      ],
      pitchClassFromName('C'),
      'major',
    );

    expect(digitados.map((acorde) => acorde.blockId)).toEqual(['a', 'b', 'c']);
    expect(digitados.map((acorde) => acorde.cifrado)).toEqual(['Am', 'F', 'C']);
    expect(digitados.map((acorde) => acorde.inicio)).toEqual([0, 4, 6]);
    expect(trastesEnTexto(digitados[0]!.trastes)).toBe('x02210');
  });

  /** Los acordes de una bossa en Re: las formas de cancionero, con su sexta (adr/0238). */
  it('un bloque con sexta o con novena añadida tiene su forma', () => {
    const enRe = digitarLosBloques(
      [
        { id: 'a', degree: 'I', beats: 4, especie: 'major7' },
        { id: 'b', degree: 'I', beats: 4, especie: 'sexta' },
        { id: 'c', degree: 'ii', beats: 4, especie: 'sextaMenor' },
        { id: 'd', degree: 'IV', beats: 4, especie: 'add9' },
      ],
      pitchClassFromName('D'),
      'major',
    );

    expect(enRe.map((acorde) => acorde.cifrado)).toEqual(['Dmaj7', 'D6', 'Em6', 'Gadd9']);
    expect(trastesEnTexto(enRe[1]!.trastes)).toBe('xx0202');
    for (const acorde of enRe) {
      expect(acorde.trastes, acorde.cifrado).not.toBeNull();
    }
  });

  it('con capo, las formas se cuentan desde el capo', () => {
    const [sinCapo] = digitarLosBloques(
      [{ id: 'a', degree: 'I', beats: 4 }],
      pitchClassFromName('D'),
      'major',
    );
    const [conCapo] = digitarLosBloques(
      [{ id: 'a', degree: 'I', beats: 4 }],
      pitchClassFromName('D'),
      'major',
      {
        capo: 2,
      },
    );

    expect(conCapo!.trastes).not.toEqual(sinCapo!.trastes);
  });

  it('sin bloques, nada', () => {
    expect(digitarLosBloques([], pitchClassFromName('C'), 'major')).toEqual([]);
  });
});

/** La forma de un acorde elegida a mano (adr/0222). */
describe('la forma que elige quien toca', () => {
  const DO = pitchClassFromName('C');
  const BLOQUES = [
    { id: 'a', degree: 'I', beats: 4 },
    { id: 'b', degree: 'IV', beats: 4 },
    { id: 'c', degree: 'V', beats: 4 },
  ] as const;

  it('se elige entre las mismas que mira la búsqueda, la mejor primero', () => {
    const formas = formasParaElegir(BLOQUES[0], DO, 'major');

    expect(formas.length).toBeGreaterThan(1);
    expect(formas.length).toBeLessThanOrEqual(6);
    expect(trastesEnTexto(formas[0]!.frets)).toBe('x32010');
    expect(formasParaElegir(BLOQUES[0], DO, 'major', { candidatas: 2 })).toHaveLength(2);
  });

  it('la que se fija es la que sale en la hoja', () => {
    const [, otra] = formasParaElegir(BLOQUES[0], DO, 'major');
    const [suelto] = digitarLosBloques(BLOQUES, DO, 'major');
    expect(suelto!.trastes).not.toEqual(otra!.frets);

    const [fijado] = digitarLosBloques(
      [{ ...BLOQUES[0], forma: otra!.frets }, ...BLOQUES.slice(1)],
      DO,
      'major',
    );

    expect(fijado!.trastes).toEqual(otra!.frets);
    expect(fijado!.forma).toBe(otra!.name);
  });

  it('los de al lado se colocan alrededor de la fijada', () => {
    // El Fa arriba del mástil: el Do y el Sol dejan de ir al aire para no saltar.
    const arriba = formasParaElegir(BLOQUES[1], DO, 'major', { candidatas: 6 }).reduce(
      (una, otra) => (posicionDeLaMano(otra) > posicionDeLaMano(una) ? otra : una),
    );
    expect(posicionDeLaMano(arriba)).toBeGreaterThan(4);

    const sueltos = digitarLosBloques(BLOQUES, DO, 'major');
    const fijados = digitarLosBloques(
      [BLOQUES[0], { ...BLOQUES[1], forma: arriba.frets }, BLOQUES[2]],
      DO,
      'major',
    );

    expect(fijados[1]!.trastes).toEqual(arriba.frets);
    expect(fijados[0]!.posicion + fijados[2]!.posicion).toBeGreaterThan(
      sueltos[0]!.posicion + sueltos[2]!.posicion,
    );
  });

  it('una que ya no da el acorde no cuenta: se elige como siempre', () => {
    const [suelto] = digitarLosBloques(BLOQUES, DO, 'major');
    // La forma de Sol, fijada en un bloque que es Do; y una con menos cuerdas.
    for (const forma of [[3, 2, 0, 0, 0, 3], [3, 2, 0], null]) {
      const [fijado] = digitarLosBloques(
        [{ ...BLOQUES[0], forma }, ...BLOQUES.slice(1)],
        DO,
        'major',
      );
      expect(fijado!.trastes).toEqual(suelto!.trastes);
    }
  });

  it('con otro capo la misma forma es otro acorde, y deja de contar', () => {
    const [, otra] = formasParaElegir(BLOQUES[0], DO, 'major');
    const bloque = { ...BLOQUES[0], forma: otra!.frets };

    const [sinFijar] = digitarLosBloques([BLOQUES[0]], DO, 'major', { capo: 3 });
    const [conCapo] = digitarLosBloques([bloque], DO, 'major', { capo: 3 });

    expect(conCapo!.trastes).toEqual(sinFijar!.trastes);
  });

  it('con capo se elige entre las formas contadas desde él, y sin mástil no hay ninguna', () => {
    expect(trastesEnTexto(formasParaElegir(BLOQUES[0], DO, 'major', { capo: 3 })[0]!.frets)).toBe(
      'x02220',
    );
    expect(formasParaElegir(BLOQUES[1], DO, 'major', { capo: 9 })).toEqual([]);
  });
});
