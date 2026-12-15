import { describe, expect, it } from 'vitest';

import { CABECERA_DE_ETIQUETAS } from './guitarset';
import { acordesDelLab, conjuntoDeUnaCancion, filaDeUnaCancion, segmentosDelLab } from './lab';
import { leerEtiquetas } from './medir-tomas';

/** Como los de Isophonics: silencio, acordes de Harte con tensiones y bajo, y un final sin acorde. */
const LAB = `0.000000 0.500000 N
0.500000 2.612267 C
2.612267\t4.000000\tC:maj
4.000000 6.5 A:min7/b7
6.5 8 X
8 10.25 G:7(#9)
10.25 10.25 D
10.25 12 N
`;

describe('los acordes de un .lab', () => {
  it('se traducen con sus segundos, sin lo que no es acorde y juntando los seguidos iguales', () => {
    expect(acordesDelLab(LAB)).toBe('C@0.5-4 Am7@4-6.5 G7@8-10.25');
  });

  it('las líneas vacías y los comentarios no cuentan', () => {
    expect(acordesDelLab('# anotado por otra persona\n\n0 2 E:min\n')).toBe('Em@0-2');
  });

  it.each([
    ['le falta la etiqueta', '0 2'],
    ['le sobra algo', '0 2 C mayor'],
    ['el inicio no es un número', 'cero 2 C'],
    ['el fin no es un número', '0 dos C'],
    ['acaba antes de empezar', '3 2 C'],
    ['empieza antes de cero', '-1 2 C'],
  ])('una línea a la que %s es un error con su número', (_, linea) => {
    expect(() => acordesDelLab(`0 1 C\n${linea}`)).toThrow(/línea 2/);
  });
});

describe('un .lab como lo que escribió otro programa', () => {
  it('cada acorde con su fundamental, sus notas, su principio y su final en milisegundos', () => {
    expect(segmentosDelLab(LAB)).toEqual([
      { root: 0, notes: [0, 4, 7], at: 500, hasta: 4000 },
      { root: 9, notes: [9, 0, 4, 7], at: 4000, hasta: 6500 },
      { root: 7, notes: [7, 11, 2, 5], at: 8000, hasta: 10250 },
    ]);
  });
});

describe('a qué conjunto va una canción', () => {
  it('lo decide el nombre, igual en mayúsculas, y siempre lo mismo', () => {
    // «abc» suma 294, que es múltiplo de tres; «abd», 295.
    expect(conjuntoDeUnaCancion('abc')).toBe('ciego');
    expect(conjuntoDeUnaCancion('ABC')).toBe('ciego');
    expect(conjuntoDeUnaCancion('abd')).toBe('ajuste');
  });

  it('de un puñado de nombres, más o menos un tercio va al ciego', () => {
    const ciegas = Array.from({ length: 300 }, (_, i) => `cancion-${i}`).filter(
      (nombre) => conjuntoDeUnaCancion(nombre) === 'ciego',
    );
    expect(ciegas.length).toBeGreaterThan(80);
    expect(ciegas.length).toBeLessThan(120);
  });
});

describe('la fila de una canción', () => {
  it('la lee el banco: fichero, acordes con sus tiempos, forma y conjunto', () => {
    const fila = filaDeUnaCancion('abc', LAB);
    const leida = leerEtiquetas(`${CABECERA_DE_ETIQUETAS}\n${fila}\n`).get('abc')!;
    expect(leida.guitarra).toBe('cancion');
    expect(leida.micro).toBe('mezcla');
    expect(leida.forma).toBe('acompañamiento');
    expect(leida.conjunto).toBe('ciego');
    expect(leida.acordes).toHaveLength(3);
  });

  it('sin ningún acorde que se pueda escribir no hay fila', () => {
    expect(() => filaDeUnaCancion('x', '0 10 N\n')).toThrow(/ningún acorde/);
  });
});
