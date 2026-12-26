import { describe, expect, it } from 'vitest';

import type { CapturedChord } from '@core/music';

import {
  anacrusaDe,
  hojaDeLoOido,
  PULSOS_PARA_LA_BARRA,
  PULSOS_POR_COMPAS,
  TEMPO_POR_DEFECTO,
} from './hoja-de-lo-oido';

function oido(root: number, notes: number[], at: number, mas: Partial<CapturedChord> = {}) {
  return { root, notes, at, score: 0.9, margin: 0.4, ...mas } as CapturedChord;
}

const DO = (at: number) => oido(0, [0, 4, 7], at);
const LA_MENOR = (at: number) => oido(9, [9, 0, 4], at);

/** La hoja en una línea: el cifrado donde entra y un punto donde sigue. */
function enLinea(hoja: NonNullable<ReturnType<typeof hojaDeLoOido>>): string {
  return hoja.pulsos.map((p) => p.cifrado ?? '.').join(' ');
}

describe('la hoja de lo oído', () => {
  it('sin acordes no hay hoja', () => {
    expect(hojaDeLoOido([], 10_000, 120)).toBeNull();
  });

  it('empieza donde entra el primer acorde, y cada uno va en el pulso en que suena', () => {
    // A 120, un pulso cada medio segundo. Lo de antes del primero no se escribe.
    const hoja = hojaDeLoOido([DO(1000.4), LA_MENOR(2000)], 5000, 120)!;

    expect(hoja.bpm).toBe(120);
    expect(hoja.pulsosPorCompas).toBe(PULSOS_POR_COMPAS);
    expect(hoja.empiezaEnMs).toBe(1000);
    // El La menor sigue en el segundo compás, y se vuelve a nombrar al empezarlo.
    expect(enLinea(hoja)).toBe('C . Am . Am . . .');
    expect(hoja.acordes).toBe(2);
  });

  it('los pulsos se cuentan desde el primer acorde, no desde el principio del fichero', () => {
    // El primero entra en 300: el segundo, en 800, cae justo en el segundo pulso.
    expect(enLinea(hojaDeLoOido([DO(300), LA_MENOR(800)], 2300, 120)!)).toBe('C Am . .');
  });

  it('un cambio a mitad de pulso se va al pulso que más ocupa', () => {
    // Entra en el 0,2 del segundo pulso: ese pulso ya es suyo. En el 0,7, el siguiente.
    expect(enLinea(hojaDeLoOido([DO(0), LA_MENOR(600)], 2000, 120)!)).toBe('C Am . .');
    expect(enLinea(hojaDeLoOido([DO(0), LA_MENOR(850)], 2000, 120)!)).toBe('C . Am .');
  });

  it('un acorde que dura menos que un pulso no llega a escribirse', () => {
    const hoja = hojaDeLoOido([DO(0), LA_MENOR(520), DO(600)], 2000, 120)!;

    expect(enLinea(hoja)).toBe('C C . .');
    expect(hoja.acordes).toBe(2);
  });

  it('lleva la posición del acorde, de la sexta a la primera', () => {
    const hoja = hojaDeLoOido([DO(0)], 2000, 120)!;

    expect(hoja.pulsos[0]!.trastes).toEqual([null, 3, 2, 0, 1, 0]);
  });

  it('el último compás se completa, y el último acorde tiene al menos su pulso', () => {
    // Dura 2,6 s a 120: seis pulsos, que son dos compases.
    expect(hojaDeLoOido([DO(0)], 2600, 120)!.pulsos).toHaveLength(8);
    // El fichero «acaba» antes que su último acorde: se le da un pulso.
    expect(enLinea(hojaDeLoOido([DO(0), LA_MENOR(2100)], 2000, 120)!)).toBe('C . . . Am . . .');
  });

  it('sin tempo se escribe al de por defecto, y uno disparatado se acota', () => {
    expect(hojaDeLoOido([DO(0)], 1000, null)!.bpm).toBe(TEMPO_POR_DEFECTO);
    expect(hojaDeLoOido([DO(0)], 1000, 20)!.bpm).toBe(50);
    expect(hojaDeLoOido([DO(0)], 1000, 400)!.bpm).toBe(220);
    expect(hojaDeLoOido([DO(0)], 1000, 97.6)!.bpm).toBe(98);
  });

  it('lo oído con duda lleva su interrogación', () => {
    const hoja = hojaDeLoOido([oido(0, [0, 4, 7], 0, { margin: 0.01 })], 1000, 120)!;

    expect(hoja.pulsos[0]!.cifrado).toBe('C?');
  });

  it('con un Mi, La o Si bemol la hoja entera va con bemoles; sin ninguno, con sostenidos', () => {
    const reBemol = (at: number) => oido(1, [1, 5, 8], at);
    const faSostenidoMenor = (at: number) => oido(6, [6, 9, 1], at);

    expect(enLinea(hojaDeLoOido([oido(8, [8, 0, 3], 0), reBemol(500)], 1000, 120)!)).toBe(
      'Ab Db . .',
    );
    expect(enLinea(hojaDeLoOido([faSostenidoMenor(0), reBemol(500)], 1000, 120)!)).toBe(
      'F#m C# . .',
    );
  });

  it('un acorde que no cabe en la mano se queda en silencio con su nombre', () => {
    const racimo = oido(0, [0, 1, 2, 3, 4, 5, 6], 0);

    const pulso = hojaDeLoOido([racimo], 500, 120)!.pulsos[0]!;

    expect(pulso.trastes).toBeNull();
    expect(pulso.cifrado).toBeDefined();
  });
});

describe('dónde cae la barra', () => {
  // A 120, un pulso cada medio segundo.
  const PULSO = 500;
  const enLosPulsos = (...pulsos: number[]) =>
    pulsos.map((pulso, i) => (i % 2 === 0 ? DO : LA_MENOR)(pulso * PULSO));

  it('con los cambios cada cuatro pulsos desde el primero, la barra está en el primero', () => {
    expect(anacrusaDe(enLosPulsos(0, 4, 8, 12), PULSO)).toBe(0);
  });

  it('un acorde solo, o dos, no mueven la barra', () => {
    expect(anacrusaDe(enLosPulsos(0), PULSO)).toBe(0);
    expect(anacrusaDe(enLosPulsos(0, 2), PULSO)).toBe(0);
  });

  it('si los cambios caen dos pulsos después, lo oído entró a mitad de compás', () => {
    expect(anacrusaDe(enLosPulsos(0, 2, 6, 10), PULSO)).toBe(2);
    expect(anacrusaDe(enLosPulsos(0, 3, 7), PULSO)).toBe(3);
  });

  it('hace falta ventaja sobre el primer pulso, y un empate entre otros dos no mueve nada', () => {
    // Dos en el pulso dos y uno en el cero: falta ventaja.
    expect(anacrusaDe(enLosPulsos(0, 2, 4, 6), PULSO)).toBe(0);
    // Dos en el uno y dos en el tres.
    expect(anacrusaDe(enLosPulsos(0, 1, 3, 5, 7), PULSO)).toBe(0);
  });

  it('dos acordes que entran en el mismo pulso cuentan una vez', () => {
    expect(anacrusaDe([DO(0), LA_MENOR(520), DO(600)], PULSO)).toBe(0);
  });

  it('no mira más allá de ocho compases, donde un tempo algo errado ya ha corrido los cambios', () => {
    const lejos = PULSOS_PARA_LA_BARRA + 2;
    expect(anacrusaDe(enLosPulsos(0, lejos, lejos + 4, lejos + 8), PULSO)).toBe(0);
  });

  it('la hoja abre con un compás corto de esos pulsos, y nombra el acorde en cada barra', () => {
    const hoja = hojaDeLoOido([DO(1000), LA_MENOR(2000), DO(4000), LA_MENOR(6000)], 8000, 120)!;

    expect(hoja.anacrusa).toBe(2);
    // Sigue empezando en el primer acorde: lo que se mueve es la barra.
    expect(hoja.empiezaEnMs).toBe(1000);
    expect(enLinea(hoja)).toBe('C . Am . . . C . . . Am . . .');
    // Dos pulsos y tres compases enteros.
    expect(hoja.pulsos).toHaveLength(2 + 3 * PULSOS_POR_COMPAS);
  });

  it('a tres por cuatro, la barra se busca cada tres pulsos y en ocho compases de tres', () => {
    // Cada tres desde el primero: a tres no hay anacrusa; a cuatro tampoco, repartidos.
    expect(anacrusaDe(enLosPulsos(0, 3, 6, 9), PULSO, 3)).toBe(0);
    // Dos pulsos después, y luego cada tres.
    expect(anacrusaDe(enLosPulsos(0, 2, 5, 8), PULSO, 3)).toBe(2);
    // Más allá de ocho compases de tres ya no se mira.
    expect(anacrusaDe(enLosPulsos(0, 26, 29, 32), PULSO, 3)).toBe(0);
  });

  it('pedida a tres, la hoja lleva compases de tres y nombra el acorde en cada barra', () => {
    const hoja = hojaDeLoOido([DO(0), LA_MENOR(3000)], 4500, 120, 'leida', 3)!;

    expect(hoja.pulsosPorCompas).toBe(3);
    expect(hoja.pulsos).toHaveLength(9);
    expect(enLinea(hoja)).toBe('C . . C . . Am . .');
  });

  it('a seis por ocho lleva compases de dos pulsos y el tempo va de dos en dos (adr/0306)', () => {
    // A 80 el pulso dura 750 ms: dos compases de Do y uno de La menor.
    const hoja = hojaDeLoOido([DO(0), LA_MENOR(3000)], 4500, 80, 'leida', 2)!;

    expect(hoja.pulsosPorCompas).toBe(2);
    expect(hoja.bpm).toBe(80);
    expect(enLinea(hoja)).toBe('C . C . Am .');
    // Un tempo impar no se puede guardar en negras enteras: se va al par de al lado.
    expect(hojaDeLoOido([DO(0)], 4000, 77, 'leida', 2)!.bpm).toBe(78);
    expect(hojaDeLoOido([DO(0)], 4000, 77, 'leida', 3)!.bpm).toBe(77);
  });

  it('a seis por ocho la barra solo puede caer en el otro pulso', () => {
    expect(anacrusaDe(enLosPulsos(0, 1, 3, 5), PULSO, 2)).toBe(1);
    expect(anacrusaDe(enLosPulsos(0, 2, 4, 6), PULSO, 2)).toBe(0);
  });

  it('sin anacrusa la hoja lo dice con un cero', () => {
    expect(hojaDeLoOido([DO(0), LA_MENOR(2000)], 4000, 120)!.anacrusa).toBe(0);
  });
});
