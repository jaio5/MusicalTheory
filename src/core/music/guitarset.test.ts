import { describe, expect, it } from 'vitest';

import {
  acordesDelJams,
  CABECERA_DE_ETIQUETAS,
  cifradoDeHarte,
  filasDeGuitarset,
  leerNombreDeGuitarset,
  tonalidadDeHarte,
  tonalidadDelJams,
} from './guitarset';
import { leerEtiquetas } from './medir-tomas';

describe('las etiquetas de Harte', () => {
  it('traduce las cuatro de la partitura', () => {
    expect(cifradoDeHarte('D#:maj')).toBe('D#');
    expect(cifradoDeHarte('A:min')).toBe('Am');
    expect(cifradoDeHarte('G:7')).toBe('G7');
    expect(cifradoDeHarte('F#:hdim7')).toBe('F#m7b5');
  });

  it('quita tensiones, omisiones y bajo, y deja las especies sin tabla en la que llevan', () => {
    expect(cifradoDeHarte('C:maj7(11)/4')).toBe('Cmaj7');
    expect(cifradoDeHarte('A:min7/b7')).toBe('Am7');
    expect(cifradoDeHarte('E:7(*5)/1')).toBe('E7');
    expect(cifradoDeHarte('Bb:maj6')).toBe('Bb6');
    expect(cifradoDeHarte('G:11(*5)/4')).toBe('G7');
    expect(cifradoDeHarte('D:minmaj7/1')).toBe('Dm');
    expect(cifradoDeHarte('C')).toBe('C');
  });

  it('con solo intervalos, busca la especie que tenga exactamente esos', () => {
    expect(cifradoDeHarte('C:(1,5)/1')).toBe('C5');
    expect(cifradoDeHarte('C:(1,b3,5)')).toBe('Cm');
    expect(cifradoDeHarte('C:(1,#4,5)')).toBeNull();
    expect(cifradoDeHarte('C:(1,3,#5)')).toBe('Caug');
  });

  it('lo que no es un acorde que se sepa escribir es nulo', () => {
    expect(cifradoDeHarte('N')).toBeNull();
    expect(cifradoDeHarte('X')).toBeNull();
    expect(cifradoDeHarte('F:(1)/1')).toBeNull();
    expect(cifradoDeHarte('C:(1,5,b7)/1')).toBeNull();
    expect(cifradoDeHarte('C:(1,*5)')).toBeNull();
    expect(cifradoDeHarte('C:(1,15)')).toBeNull();
    expect(cifradoDeHarte('C:raro')).toBeNull();
    // `E#` no lo lee la aplicación: mejor un hueco que un acorde equivocado.
    expect(cifradoDeHarte('E#:maj')).toBeNull();
  });

  it('las tonalidades, mayor o menor; otro modo no', () => {
    expect(tonalidadDeHarte('Eb:major')).toBe('Eb');
    expect(tonalidadDeHarte('F#:minor')).toBe('F#m');
    expect(tonalidadDeHarte('D:dorian')).toBeNull();
  });
});

describe('el nombre de una toma', () => {
  it('lee guitarrista, pieza, tempo y si acompaña o puntea', () => {
    expect(leerNombreDeGuitarset('00_BN1-129-Eb_comp')).toEqual({
      guitarrista: '00',
      pieza: 'BN1',
      bpm: 129,
      forma: 'acompañamiento',
    });
    expect(leerNombreDeGuitarset('05_Funk3-98-A_solo')?.forma).toBe('punteo');
    expect(leerNombreDeGuitarset('guitarra1_portatil_Am')).toBeNull();
  });
});

/** Un JAMS mínimo con lo que se lee: dos anotaciones de acordes y la tonalidad. */
function jams(tocado: [unknown, number, number][], tonalidad: unknown = 'Eb:major') {
  const datos = (lista: [unknown, number, number][]) =>
    lista.map(([value, time, duration]) => ({ time, duration, value, confidence: null }));
  return {
    annotations: [
      { namespace: 'beat_position', data: [] },
      { namespace: 'chord', data: datos([['D#:maj', 0, 4]]) },
      { namespace: 'chord', data: datos(tocado) },
      { namespace: 'key_mode', data: datos([[tonalidad, 0, 8]]) },
    ],
  };
}

describe('el JAMS', () => {
  it('escribe lo tocado con sus segundos, salta lo intraducible y junta lo repetido', () => {
    const lo = jams([
      ['D#:sus2(7)/1', 0, 1.23456],
      ['D#:sus2', 1.23456, 1],
      ['F:(1)/1', 2.23456, 1],
      ['G#:maj6(*5)/1', 3.23456, 2],
      ['G#:maj', 5.23456, 0],
      ['A#:7', 5.23456, 1],
      [42, 6.23456, 1],
    ]);
    expect(acordesDelJams(lo)).toBe('D#sus2@0-2.235 G#6@3.235-5.235 A#7@5.235-6.235');
    expect(acordesDelJams(lo, 'partitura')).toBe('D#@0-4');
  });

  it('lo repetido con un hueco en medio son dos', () => {
    expect(
      acordesDelJams(
        jams([
          ['C:maj', 0, 1],
          ['C:maj', 2, 1],
        ]),
      ),
    ).toBe('C@0-1 C@2-3');
  });

  it('la tonalidad, o vacío si no se sabe', () => {
    expect(tonalidadDelJams(jams([]))).toBe('Eb');
    expect(tonalidadDelJams(jams([], 'D:dorian'))).toBe('');
    expect(tonalidadDelJams(jams([], 7))).toBe('');
    expect(tonalidadDelJams({ annotations: [] })).toBe('');
  });

  it('dice qué falta si no es un JAMS o no trae acordes', () => {
    expect(() => acordesDelJams(null)).toThrow(/no trae «annotations»/);
    expect(() => acordesDelJams({ annotations: [] })).toThrow(/acordes de la tocado/);
  });
});

describe('las filas de etiquetas.csv', () => {
  it('una por micro, con el guitarrista, la forma, la tonalidad y el conjunto', () => {
    const filas = filasDeGuitarset('04_Rock2-142-D_solo', jams([['D:maj', 0, 2]]), [
      'u87',
      'pastilla',
    ]);
    expect(filas).toEqual([
      '04_Rock2-142-D_solo_mic.wav;gs-04;u87;D@0-2;punteo;Eb;ciego',
      '04_Rock2-142-D_solo_mix.wav;gs-04;pastilla;D@0-2;punteo;Eb;ciego',
    ]);
    // Y lo que sale lo lee el banco tal cual.
    const etiqueta = leerEtiquetas(`${CABECERA_DE_ETIQUETAS}\n${filas[0]}\n`).get(
      '04_Rock2-142-D_solo_mic',
    )!;
    expect(etiqueta).toMatchObject({ guitarra: 'gs-04', micro: 'u87', forma: 'punteo' });
    expect(etiqueta.conjunto).toBe('ciego');
    expect(etiqueta.tramos).toEqual([{ desde: 0, hasta: 2 }]);
  });

  it('de los guitarristas 00 a 03 es de ajuste, y con la partitura si se pide', () => {
    expect(filasDeGuitarset('01_BN1-129-Eb_comp', jams([]), ['u87'], 'partitura')).toEqual([
      '01_BN1-129-Eb_comp_mic.wav;gs-01;u87;D#@0-4;acompañamiento;Eb;ajuste',
    ]);
  });

  it('un nombre ajeno o una toma sin acordes no dan fila', () => {
    expect(() => filasDeGuitarset('otra', jams([]), ['u87'])).toThrow(
      /no es un nombre de GuitarSet/,
    );
    expect(() => filasDeGuitarset('01_BN1-129-Eb_comp', jams([['N', 0, 2]]), ['u87'])).toThrow(
      /ningún acorde/,
    );
  });
});
