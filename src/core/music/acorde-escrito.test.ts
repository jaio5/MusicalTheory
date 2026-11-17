import { describe, expect, it } from 'vitest';

import { STANDARD_TUNING } from '../instrument/guitar';
import { golpesDeLaTablatura, PATRONES } from '../instrument/rasgueo';
import { acordeDeCifrado, digitarAcordes } from '../instrument/tablatura';
import {
  acordeEscrito,
  acordeParaEscribir,
  compasesEscritos,
  describirPartitura,
  notasDelAcorde,
  partirEnFiguras,
  partirSilencio,
  seEscribeOctavado,
  type FiguraEscrita,
} from './acorde-escrito';
import { spelledName } from './spelling';

/**
 * Los acordes en partitura.
 *
 * Lo que se defiende es la letra: un acorde se escribe con las letras que le
 * tocan —G#dim con Si y Re, Cdim7 con Si doble bemol, E7#9 con Fa doble
 * sostenido—, porque en el pentagrama la letra es la línea. Y que todo compás
 * salga lleno, con silencios donde la mano derecha no toca.
 */

function nombres(cifrado: string): string[] {
  return notasDelAcorde(acordeParaEscribir(cifrado)!).map(spelledName);
}

function dicha(figura: FiguraEscrita): string {
  const notas = figura.notas.map((nota) => `${spelledName({ ...nota, pitch: 0 })}${nota.octave}`);
  return `${figura.inicio}+${figura.duracion}${figura.notas.length === 0 ? ' silencio' : ` ${notas.join('.')}`}`;
}

describe('las notas del acorde, por letra', () => {
  it('cada intervalo con su letra', () => {
    expect(nombres('C')).toEqual(['C', 'E', 'G']);
    expect(nombres('Bb')).toEqual(['Bb', 'D', 'F']);
    expect(nombres('F#m7')).toEqual(['F#', 'A', 'C#', 'E']);
    expect(nombres('G#dim')).toEqual(['G#', 'B', 'D']);
    expect(nombres('Caug')).toEqual(['C', 'E', 'G#']);
    expect(nombres('Bm7b5')).toEqual(['B', 'D', 'F', 'A']);
    expect(nombres('Csus4')).toEqual(['C', 'F', 'G']);
    expect(nombres('Dsus2')).toEqual(['D', 'E', 'A']);
  });

  it('la sexta es una sexta y la séptima disminuida, una séptima', () => {
    expect(nombres('C6')).toEqual(['C', 'E', 'G', 'A']);
    expect(nombres('Cdim7')).toEqual(['C', 'Eb', 'Gb', 'Bbb']);
  });

  it('la novena aumentada es una segunda, no una tercera menor', () => {
    expect(nombres('E7#9')).toEqual(['E', 'F##', 'G#', 'B', 'D']);
    expect(nombres('C7b9')).toEqual(['C', 'Db', 'E', 'G', 'Bb']);
  });

  it('un cifrado que no se lee no se escribe', () => {
    expect(acordeParaEscribir('Hm')).toBeNull();
  });

  it('si el cifrado no empieza por una letra, la fundamental se escribe con sostenido', () => {
    expect(notasDelAcorde({ cifrado: '?', root: 1, notes: [1, 5, 8] }).map(spelledName)).toEqual([
      'C#',
      'E#',
      'G#',
    ]);
  });
});

describe('el acorde en el pentagrama', () => {
  it('sin digitación, en posición cerrada desde la octava del Do central', () => {
    const escrito = acordeEscrito(acordeParaEscribir('Am7')!);
    expect(escrito.octavado).toBe(false);
    expect(escrito.notas).toEqual([
      { letter: 'A', alter: 0, octave: 4 },
      { letter: 'C', alter: 0, octave: 5 },
      { letter: 'E', alter: 0, octave: 5 },
      { letter: 'G', alter: 0, octave: 5 },
    ]);
  });

  it('con la digitación, las notas de cada cuerda una octava por encima', () => {
    const escrito = acordeEscrito(acordeParaEscribir('C')!, {
      trastes: [null, 3, 2, 0, 1, 0],
      afinacion: STANDARD_TUNING,
    });
    expect(escrito.octavado).toBe(true);
    expect(escrito.notas.map((nota) => `${nota.letter}${nota.octave}`)).toEqual([
      'C4',
      'E4',
      'G4',
      'C5',
      'E5',
    ]);
  });

  it('el unísono de dos cuerdas se escribe una vez', () => {
    // E a la quinta en la segunda cuerda y la primera al aire: el mismo Mi.
    const escrito = acordeEscrito(acordeParaEscribir('E')!, {
      trastes: [null, null, null, null, 5, 0],
      afinacion: STANDARD_TUNING,
    });
    expect(escrito.notas).toHaveLength(1);
  });

  it('la octava se cuenta por la letra: el Si sostenido de abajo es de la octava de abajo', () => {
    // G# con cejilla en el 4: la tercera es Si sostenido, que suena como un Do5
    // y se escribe en la octava del Si, la 4.
    const escrito = acordeEscrito(acordeParaEscribir('G#')!, {
      trastes: [4, 6, 6, 5, 4, 4],
      afinacion: STANDARD_TUNING,
    });
    expect(
      escrito.notas.map((nota) => `${spelledName({ ...nota, pitch: 0 })}${nota.octave}`),
    ).toEqual(['G#3', 'D#4', 'G#4', 'B#4', 'D#5', 'G#5']);
  });
});

describe('las figuras', () => {
  it('los silencios se cuentan pulso a pulso: primero se llega al pulso', () => {
    expect(partirSilencio(0, 4)).toEqual([4]);
    expect(partirSilencio(1.25, 4)).toEqual([0.25, 0.5, 2]);
    expect(partirSilencio(1, 4)).toEqual([1, 2]);
    expect(partirSilencio(2, 4)).toEqual([2]);
    expect(partirSilencio(0.5, 1.75)).toEqual([0.5, 0.5, 0.25]);
    expect(partirSilencio(3.75, 4)).toEqual([0.25]);
    expect(partirSilencio(0, 0.5)).toEqual([0.5]);
    expect(partirSilencio(0, 0.25)).toEqual([0.25]);
    expect(partirSilencio(1.5, 1.75)).toEqual([0.25]);
  });

  it('lo que no cabe en una figura se parte de mayor a menor', () => {
    expect(partirEnFiguras(4)).toEqual([4]);
    expect(partirEnFiguras(2.5)).toEqual([2, 0.5]);
    expect(partirEnFiguras(0.75)).toEqual([0.5, 0.25]);
    expect(partirEnFiguras(0)).toEqual([]);
  });
});

describe('los compases', () => {
  const progresion = () =>
    digitarAcordes([acordeDeCifrado('C', 2)!, acordeDeCifrado('G', 4)!, acordeDeCifrado('Am', 2)!]);

  it('en bloques: cada acorde lo que dura, ligado por encima de la barra', () => {
    const compases = compasesEscritos(progresion(), null);
    expect(compases).toHaveLength(2);
    const [uno, dos] = compases;
    expect(uno!.figuras.map((figura) => [figura.inicio, figura.duracion, figura.cifrado])).toEqual([
      [0, 2, 'C'],
      [2, 2, 'G'],
    ]);
    expect(uno!.figuras[1]!.ligada).toBe(true);
    // El G sigue en el compás 2 sin volver a escribir el cifrado.
    expect(dos!.figuras.map((figura) => [figura.inicio, figura.duracion, figura.cifrado])).toEqual([
      [0, 2, null],
      [2, 2, 'Am'],
    ]);
    expect(dos!.figuras[0]!.ligada).toBe(false);
    expect(dos!.figuras[0]!.mano).toBeNull();
  });

  it('un acorde que no cabe en una figura sale en dos, ligadas', () => {
    const tab = digitarAcordes([acordeDeCifrado('D', 2.5)!, acordeDeCifrado('A', 1.5)!]);
    const [compas] = compasesEscritos(tab, null);
    expect(
      compas!.figuras.map((figura) => [figura.duracion, figura.ligada, figura.cifrado]),
    ).toEqual([
      [2, true, 'D'],
      [0.5, false, null],
      [1.5, false, 'A'],
    ]);
  });

  it('con el rasgueo, cada golpe con las notas que toca y silencios entre medias', () => {
    const tab = digitarAcordes([acordeDeCifrado('C', 4)!]);
    const [compas] = compasesEscritos(tab, golpesDeLaTablatura(tab, PATRONES.skank));
    expect(compas!.figuras.map(dicha)).toEqual([
      '0+1 silencio',
      '1+0.25 G4.C5.E5',
      '1.25+0.25 silencio',
      '1.5+0.5 silencio',
      '2+1 silencio',
      '3+0.25 G4.C5.E5',
      '3.25+0.25 silencio',
      '3.5+0.5 silencio',
    ]);
    expect(compas!.figuras[1]!.cifrado).toBe('C');
    expect(compas!.figuras[5]!.cifrado).toBeNull();
    expect(compas!.figuras[1]!.mano).toBe('abajo');
  });

  it('el bajo de un bolero es una nota sola', () => {
    const tab = digitarAcordes([acordeDeCifrado('C', 4)!]);
    const [compas] = compasesEscritos(tab, golpesDeLaTablatura(tab, PATRONES.bolero));
    expect(dicha(compas!.figuras[0]!)).toBe('0+1 C4');
  });

  it('el último compás se llena de silencio', () => {
    const tab = digitarAcordes([acordeDeCifrado('E', 3)!]);
    const [compas] = compasesEscritos(tab, null);
    expect(compas!.figuras.map((figura) => [figura.duracion, figura.notas.length])).toEqual([
      [3, 6],
      [1, 0],
    ]);
  });

  it('una alteración vale hasta la barra; se repite si cambia, y el becuadro la quita', () => {
    // Sin digitación: E en cerrada lleva G#4, y C lleva G4 natural.
    const tab = {
      ...digitarAcordes([
        acordeDeCifrado('E', 1)!,
        acordeDeCifrado('E', 1)!,
        acordeDeCifrado('C', 1)!,
        acordeDeCifrado('E', 1)!,
      ]),
    };
    const sinFormas = {
      ...tab,
      acordes: tab.acordes.map((acorde) => ({ ...acorde, trastes: null })),
    };
    const [compas] = compasesEscritos(sinFormas, null);
    const signoDelSol = compas!.figuras.map(
      (figura) => figura.notas.find((nota) => nota.letter === 'G')!.signo,
    );
    expect(signoDelSol).toEqual([1, null, 0, 1]);
    // El Mi de la primera línea.
    expect(compas!.figuras[0]!.notas[0]!.paso).toBe(0);
    expect(seEscribeOctavado(sinFormas)).toBe(false);
    expect(seEscribeOctavado(tab)).toBe(true);
  });
});

describe('la partitura con palabras', () => {
  it('compás a compás, con las figuras, las notas y los silencios', () => {
    const tab = digitarAcordes([acordeDeCifrado('Em', 2)!, acordeDeCifrado('Am', 4)!]);
    const compases = compasesEscritos(tab, null);
    expect(
      describirPartitura(compases, { octavado: true, swing: true, numeracion: 'cientifica' }),
    ).toBe(
      'Partitura en clave de sol, una octava por encima de lo que suena, como se escribe la guitarra, con swing. ' +
        'Compás 1: Em, blanca: E3 B3 E4 G4 B4 E5; Am, blanca: A3 E4 A4 C5 E5, ligada. ' +
        'Compás 2: blanca: A3 E4 A4 C5 E5; silencio de blanca.',
    );
    // En la de conservatorio, una octava menos en cada nota (adr/0177).
    expect(
      describirPartitura(compases, { octavado: true, swing: false, numeracion: 'conservatorio' }),
    ).toContain('Compás 1: Em, blanca: E2 B2 E3 G3 B3 E4;');
    expect(
      describirPartitura([], { octavado: false, swing: false, numeracion: 'conservatorio' }),
    ).toBe('Partitura en clave de sol.');
  });
});
