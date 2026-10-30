import { describe, expect, it } from 'vitest';

import {
  CLASES_MINIMAS,
  leerNotas,
  leerVentanasDeNotas,
  notasDeLaVentana,
  sinFantasmasDeOctava,
  type NotaOida,
} from './notas-a-acorde';
import { noteName } from './notes';

/** Notas que suenan a la vez, de `desde` a `hasta`, con la misma confianza. */
function acorde(midis: readonly number[], desde = 0, hasta = 1, confianza = 0.8): NotaOida[] {
  return midis.map((midi) => ({ midi, desde, hasta, confianza }));
}

const DO_MAYOR = [48, 52, 55, 60, 64];
const LA_MENOR = [45, 52, 57, 60, 64];

describe('las notas de una ventana', () => {
  it('pesan su confianza por lo que suenan dentro, y la misma altura suma', () => {
    const notas: NotaOida[] = [
      { midi: 60, desde: 0, hasta: 0.5, confianza: 0.8 },
      { midi: 60, desde: 0.5, hasta: 2, confianza: 0.4 },
      { midi: 48, desde: 0.75, hasta: 2, confianza: 1 },
    ];

    const dentro = notasDeLaVentana(notas, 0.25, 1);

    expect(dentro.map((nota) => nota.midi)).toEqual([48, 60]);
    expect(dentro[0]!.peso).toBeCloseTo(0.25);
    expect(dentro[1]!.peso).toBeCloseTo(0.25 * 0.8 + 0.5 * 0.4);
  });

  it('lo que no toca la ventana o no tiene confianza no está', () => {
    const notas: NotaOida[] = [
      { midi: 60, desde: 2, hasta: 3, confianza: 1 },
      { midi: 64, desde: 0, hasta: 1, confianza: 0 },
    ];

    expect(notasDeLaVentana(notas, 0, 1)).toEqual([]);
  });
});

describe('los fantasmas de octava', () => {
  it('un Do2 más flojo que el Do3 de encima, sin nada en medio, se va', () => {
    const notas = [
      { midi: 36, peso: 0.2 },
      { midi: 48, peso: 0.8 },
      { midi: 52, peso: 0.8 },
    ];

    expect(sinFantasmasDeOctava(notas).map((nota) => nota.midi)).toEqual([48, 52]);
  });

  it('se quitan varios seguidos', () => {
    const notas = [
      { midi: 24, peso: 0.1 },
      { midi: 36, peso: 0.2 },
      { midi: 48, peso: 0.8 },
    ];

    expect(sinFantasmasDeOctava(notas).map((nota) => nota.midi)).toEqual([48]);
  });

  it('un bajo doblado con notas en medio es de verdad, aunque suene menos', () => {
    const notas = [
      { midi: 48, peso: 0.3 },
      { midi: 52, peso: 0.8 },
      { midi: 60, peso: 0.9 },
    ];

    expect(sinFantasmasDeOctava(notas)).toHaveLength(3);
  });

  it('el grave que suena tanto como su octava se queda', () => {
    const notas = [
      { midi: 36, peso: 0.8 },
      { midi: 48, peso: 0.8 },
    ];

    expect(sinFantasmasDeOctava(notas)).toHaveLength(2);
  });

  it('sin octava encima no hay fantasma, y sin notas no hay nada', () => {
    expect(sinFantasmasDeOctava([{ midi: 40, peso: 0.1 }])).toHaveLength(1);
    expect(sinFantasmasDeOctava([])).toEqual([]);
  });
});

describe('el acorde de las notas', () => {
  it('Do, Sol y La menor en sus posturas abiertas', () => {
    const leer = (midis: readonly number[]) => {
      const ventana = leerNotas(acorde(midis), 0, 0.34);
      return `${noteName(ventana.chord!.root)}:${ventana.chord!.notes.length}`;
    };

    expect(leer(DO_MAYOR)).toBe('C:3');
    expect(leer([43, 47, 50, 55, 59, 67])).toBe('G:3');
    expect(leer(LA_MENOR)).toBe('A:3');
  });

  it('el centro de la ventana es su instante, en milisegundos', () => {
    expect(leerNotas(acorde(DO_MAYOR), 1, 1.5).at).toBe(1250);
  });

  it('el fantasma bajo el Mi de un Do/Mi no cambia el bajo', () => {
    const notas = [...acorde([52, 55, 60, 64]), { midi: 40, desde: 0, hasta: 1, confianza: 0.2 }];

    expect(leerNotas(notas, 0, 0.34).bajo).toBe(4);
    expect(leerNotas(acorde([45, 52, 57, 60, 64]), 0, 0.34).bajo).toBe(9);
  });

  it('el bajo desempata las mismas notas: con La abajo es Am7, con Do es C6', () => {
    const am7 = leerNotas(acorde([45, 52, 55, 60, 64]), 0, 0.34);
    const c6 = leerNotas(acorde([48, 52, 55, 57, 64]), 0, 0.34);

    expect(am7.chord!.root).toBe(9);
    expect(c6.chord!.root).toBe(0);
  });

  it('una cola floja del acorde de antes no cuenta', () => {
    const notas = [...acorde(DO_MAYOR), { midi: 62, desde: 0, hasta: 0.02, confianza: 0.3 }];

    const ventana = leerNotas(notas, 0, 0.34);

    expect(ventana.clases).toBe(3);
    expect(ventana.chord!.root).toBe(0);
  });

  it('una nota sola o dos no se inventan un acorde', () => {
    const sola = leerNotas(acorde([45, 57]), 0, 0.34);
    const quinta = leerNotas(acorde([48, 55, 60]), 0, 0.34);

    expect(sola).toMatchObject({ chord: null, clases: 1, bajo: 9, score: 0 });
    expect(quinta).toMatchObject({ chord: null, clases: 2, bajo: 0 });
    expect(CLASES_MINIMAS).toBe(3);
  });

  it('tres clases con la tercera floja salen como quinta, y una quinta no se escribe', () => {
    const notas = [...acorde([48, 55, 60], 0, 1, 1), ...acorde([52], 0, 1, 0.25)];

    expect(leerNotas(notas, 0, 1)).toMatchObject({ chord: null, clases: 3 });
  });

  it('lo que no se parece a ningún acorde tampoco', () => {
    // Un racimo cromático: cuatro clases seguidas no son ninguna especie.
    const racimo = leerNotas(acorde([60, 61, 62, 63]), 0, 0.34);

    expect(racimo).toMatchObject({ chord: null, clases: 4 });
  });

  it('el silencio no tiene bajo ni acorde', () => {
    expect(leerNotas([], 0, 0.34)).toMatchObject({ chord: null, bajo: null, clases: 0 });
  });

  it('escribe con bemoles y con el parecido que se le pida', () => {
    const notas = acorde([46, 50, 53]);

    expect(leerNotas(notas, 0, 0.34, { accidental: 'flat', minScore: 0.99 }).chord?.root).toBe(10);
    expect(leerNotas(notas, 0, 0.34, { minScore: 1.01 }).chord).toBeNull();
  });
});

describe('las ventanas de una grabación', () => {
  it('las del diferido, hasta donde cabe una entera', () => {
    const ventanas = leerVentanasDeNotas(acorde(DO_MAYOR, 0, 1), 1);

    // 0,341 s de ventana y 0,085 de salto: caben ocho en un segundo.
    expect(ventanas).toHaveLength(8);
    expect(ventanas[0]!.at).toBe(171);
    expect(ventanas.every((ventana) => ventana.chord?.root === 0)).toBe(true);
  });

  it('con otra ventana y otro salto', () => {
    const ventanas = leerVentanasDeNotas(acorde(LA_MENOR, 0, 2), 2, { ventana: 1, salto: 0.5 });

    expect(ventanas.map((ventana) => ventana.at)).toEqual([500, 1000, 1500]);
  });

  it('una grabación más corta que una ventana no tiene ninguna', () => {
    expect(leerVentanasDeNotas(acorde(DO_MAYOR), 0.2)).toEqual([]);
  });
});
