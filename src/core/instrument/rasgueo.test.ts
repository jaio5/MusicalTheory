import { describe, expect, it } from 'vitest';

import { degreesFor } from '../music/progressions';
import { SHARP_NAMES, type PitchClass } from '../music/notes';
import { STYLE_IDS } from '../music/styles';
import {
  cuerdasDelGolpe,
  describirPatron,
  golpesDeLaTablatura,
  PATRON_DEL_ESTILO,
  PATRON_IDS,
  PATRONES,
  patronDelEstilo,
} from './rasgueo';
import { acordeDeCifrado, acordeDeGrado, digitarAcordes, type Tablatura } from './tablatura';

/**
 * La mano derecha.
 *
 * Lo que se defiende: que la lista sea cerrada y cada estilo tenga el suyo, que
 * todo golpe caiga en la rejilla de la casa (así tiene figura en la partitura),
 * y que al ponerlo sobre unos acordes **cada acorde suene** y cada golpe toque
 * cuerdas que suenan en su forma.
 */

function tab(cifrados: [string, number][], pulsosPorCompas = 4): Tablatura {
  return digitarAcordes(
    cifrados.map(([cifrado, pulsos]) => acordeDeCifrado(cifrado, pulsos)!),
    { pulsosPorCompas },
  );
}

describe('la lista de patrones', () => {
  it('cada estilo de la aplicación tiene su patrón', () => {
    for (const estilo of STYLE_IDS) {
      expect(PATRONES[PATRON_DEL_ESTILO[estilo]], estilo).toBeDefined();
      expect(patronDelEstilo(estilo).id).toBe(PATRON_DEL_ESTILO[estilo]);
    }
    expect(patronDelEstilo('flamenco').id).toBe('rumba');
    expect(patronDelEstilo('reggae').id).toBe('skank');
  });

  it('los patrones se llaman por su id y cada uno dice de dónde sale', () => {
    for (const id of PATRON_IDS) {
      const patron = PATRONES[id];
      expect(patron.id).toBe(id);
      expect(patron.porque.length, id).toBeGreaterThan(40);
    }
  });

  it('todo golpe cae en la rejilla de la semicorchea, dentro de su ciclo y en orden', () => {
    for (const id of PATRON_IDS) {
      const { golpes, ciclo } = PATRONES[id];
      expect(4 % ciclo, id).toBe(0);
      golpes.forEach((golpe, i) => {
        expect((golpe.en * 4) % 1, id).toBe(0);
        expect(golpe.en, id).toBeLessThan(ciclo);
        if (i > 0) {
          expect(golpe.en, id).toBeGreaterThan(golpes[i - 1]!.en);
        }
      });
    }
  });

  it('el «arriba» no va nunca a las graves salvo en el galope, que es púa alterna', () => {
    for (const id of PATRON_IDS) {
      for (const golpe of PATRONES[id].golpes) {
        if (golpe.mano === 'arriba' && id !== 'galope') {
          expect(golpe.cuerdas, id).toEqual(['agudas']);
        }
      }
    }
  });
});

describe('las cuerdas de un golpe', () => {
  const C = [null, 3, 2, 0, 1, 0];
  const G = [3, 2, 0, 0, 0, 3];

  it('se cuentan sobre las que suenan en la forma', () => {
    expect(cuerdasDelGolpe(C, ['todas'])).toEqual([1, 2, 3, 4, 5]);
    expect(cuerdasDelGolpe(C, ['graves'])).toEqual([1, 2, 3]);
    expect(cuerdasDelGolpe(C, ['agudas'])).toEqual([3, 4, 5]);
    expect(cuerdasDelGolpe(C, ['bajo'])).toEqual([1]);
    expect(cuerdasDelGolpe(G, ['bajo'])).toEqual([0]);
    expect(cuerdasDelGolpe(C, ['alterno'])).toEqual([2]);
  });

  it('una cuerda por su número, si suena; si va muda, nada', () => {
    expect(cuerdasDelGolpe(C, [1])).toEqual([5]);
    expect(cuerdasDelGolpe(C, [3])).toEqual([3]);
    expect(cuerdasDelGolpe([null, null, 0, 2, 3, null], [1])).toEqual([]);
  });

  it('lo que se toca a la vez se junta sin repetir', () => {
    expect(cuerdasDelGolpe(C, ['bajo', 'agudas'])).toEqual([1, 3, 4, 5]);
    expect(cuerdasDelGolpe(C, ['todas', 'bajo'])).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('los golpes sobre unos acordes', () => {
  it('el pop, en un compás de C', () => {
    const golpes = golpesDeLaTablatura(tab([['C', 4]]), PATRONES.pop);
    expect(golpes.map((golpe) => [golpe.inicio, golpe.mano, golpe.duracion])).toEqual([
      [0, 'abajo', 1],
      [1, 'abajo', 0.5],
      [1.5, 'arriba', 1],
      [2.5, 'arriba', 0.5],
      [3, 'abajo', 0.5],
      [3.5, 'arriba', 0.5],
    ]);
    expect(golpes[0]!.acento).toBe(true);
    expect(golpes[0]!.trastes).toEqual([null, 3, 2, 0, 1, 0]);
    // El «arriba» solo pisa las de arriba.
    expect(golpes[2]!.trastes).toEqual([null, null, null, 0, 1, 0]);
  });

  it('el patrón va pegado al compás: un acorde que entra en el 3 toma los golpes desde ahí', () => {
    const golpes = golpesDeLaTablatura(
      tab([
        ['C', 2],
        ['G', 2],
      ]),
      PATRONES.pop,
    );
    expect(golpes.filter((golpe) => golpe.acorde === 1).map((golpe) => golpe.inicio)).toEqual([
      2.5, 3, 3.5,
    ]);
    // Nadie dura más allá del cambio... ni de la barra.
    expect(golpes.find((golpe) => golpe.inicio === 1.5)!.duracion).toBe(1);
  });

  it('el reggae calla en el 1 y corta en el 2 y el 4', () => {
    const golpes = golpesDeLaTablatura(tab([['Am', 4]]), PATRONES.skank);
    expect(golpes.map((golpe) => [golpe.inicio, golpe.duracion, golpe.corto])).toEqual([
      [1, 0.25, true],
      [3, 0.25, true],
    ]);
  });

  it('un acorde al que no le cae ningún golpe se toca al entrar', () => {
    // El reggae no toca en el 1: un acorde de un pulso en el 1 se quedaría mudo.
    const golpes = golpesDeLaTablatura(
      tab([
        ['C', 1],
        ['G', 3],
      ]),
      PATRONES.skank,
    );
    expect(golpes[0]).toMatchObject({ inicio: 0, acorde: 0, mano: 'abajo', duracion: 1 });
  });

  it('sin acordes no hay golpes', () => {
    expect(golpesDeLaTablatura(digitarAcordes([]), PATRONES.pop)).toEqual([]);
  });

  it('sin patrón, un golpe por acorde que dura hasta la barra', () => {
    const golpes = golpesDeLaTablatura(
      tab([
        ['C', 2],
        ['G', 4],
      ]),
      null,
    );
    expect(golpes.map((golpe) => [golpe.inicio, golpe.duracion])).toEqual([
      [0, 2],
      [2, 2],
    ]);
  });

  it('en tres por cuatro, el ciclo de cuatro se corta en el tercer pulso', () => {
    const golpes = golpesDeLaTablatura(tab([['D', 6]], 3), PATRONES.pop);
    expect(golpes.map((golpe) => golpe.inicio)).toEqual([0, 1, 1.5, 2.5, 3, 4, 4.5, 5.5]);
  });

  it('el último compás a medias se acaba con los acordes', () => {
    const golpes = golpesDeLaTablatura(tab([['E', 2]]), PATRONES.negras);
    expect(golpes.map((golpe) => golpe.inicio)).toEqual([0, 1]);
  });

  it('un arpegio sobre una cuerda muda se salta, y un acorde sin forma no suena', () => {
    // Una forma sin la primera cuerda, armada a mano: el anular del arpegio no tiene
    // dónde ir y ese golpe se calla en vez de inventarse una nota.
    const base = tab([['C', 4]]);
    const sinPrimera: Tablatura = {
      ...base,
      acordes: [{ ...base.acordes[0]!, trastes: [null, 3, 2, 0, 1, null] }],
    };
    const golpes = golpesDeLaTablatura(sinPrimera, PATRONES.arpegio);
    expect(golpes.map((golpe) => golpe.inicio)).toEqual([0, 0.5, 1, 2, 2.5, 3]);

    const sinForma: Tablatura = { ...base, acordes: [{ ...base.acordes[0]!, trastes: null }] };
    expect(golpesDeLaTablatura(sinForma, PATRONES.pop)).toEqual([]);
  });

  it('cada estilo pone a sonar cada acorde de C G Am F', () => {
    const progresion = tab([
      ['C', 4],
      ['G', 4],
      ['Am', 2],
      ['F', 2],
    ]);
    for (const id of PATRON_IDS) {
      const golpes = golpesDeLaTablatura(progresion, PATRONES[id]);
      for (let acorde = 0; acorde < 4; acorde += 1) {
        expect(
          golpes.some((golpe) => golpe.acorde === acorde),
          `${id} ${acorde}`,
        ).toBe(true);
      }
      for (const golpe of golpes) {
        expect(golpe.duracion, id).toBeGreaterThan(0);
        expect(golpe.cuerdas.length, id).toBeGreaterThan(0);
      }
    }
  });
});

describe('el rock no se come la tercera', () => {
  /** Si alguna cuerda del golpe toca la tercera de su acorde. */
  function conTercera(tablatura: Tablatura, golpe: ReturnType<typeof golpesDeLaTablatura>[0]) {
    const { root, notes } = tablatura.acordes[golpe.acorde]!;
    const tercera = [3, 4].map((i) => (root + i) % 12).find((n) => notes.includes(n as PitchClass));
    return golpe.cuerdas.some(
      (cuerda) => (tablatura.afinacion[cuerda]!.midi + golpe.trastes[cuerda]!) % 12 === tercera,
    );
  }

  it('en las 24 tonalidades, cada golpe de un acorde mayor o menor la lleva', () => {
    const sinTercera: string[] = [];
    let golpes = 0;
    for (const mode of ['major', 'minor'] as const) {
      for (let tonica = 0; tonica < 12; tonica += 1) {
        const tablatura = digitarAcordes(
          degreesFor(mode)
            .filter((degree) => !degree.includes('°'))
            .map((degree) => acordeDeGrado(tonica as PitchClass, mode, { degree, beats: 4 })),
        );
        for (const golpe of golpesDeLaTablatura(tablatura, PATRONES.rock)) {
          golpes += 1;
          if (!conTercera(tablatura, golpe)) {
            sinTercera.push(
              `${SHARP_NAMES[tonica]} ${mode}: ${tablatura.acordes[golpe.acorde]!.cifrado}`,
            );
          }
        }
      }
    }
    expect([...new Set(sinTercera)]).toEqual([]);
    expect(golpes).toBeGreaterThan(24 * 6 * 8);
  });

  it('IV y iv ya no se escriben iguales: F 133211 llega a la A, y Fm a la Ab', () => {
    const golpe = (cifrado: string) => golpesDeLaTablatura(tab([[cifrado, 4]]), PATRONES.rock)[0]!;
    expect(golpe('F').trastes).not.toEqual(golpe('Fm').trastes);
    expect(golpe('F').cuerdas).toHaveLength(4);
    // C x32010 ya la tiene en la quinta y la cuarta: no se alarga.
    expect(golpe('C').cuerdas).toEqual([1, 2, 3]);
  });

  it('un acorde sin tercera se queda en las tres de abajo', () => {
    expect(golpesDeLaTablatura(tab([['Dsus4', 4]]), PATRONES.rock)[0]!.cuerdas).toHaveLength(3);
  });
});

describe('el patrón con palabras', () => {
  it('se cuenta como en clase: el pulso, «y», «e» y «a»', () => {
    expect(describirPatron(PATRONES.pop)).toBe(
      'Rasgueo pop: abajo en el 1, abajo en el 2, arriba en el 2 y, arriba en el 3 y, abajo en el 4, arriba en el 4 y.',
    );
    expect(describirPatron(PATRONES.galope)).toBe(
      'Rasgueo galope: abajo en el 1, abajo en el 1 y, arriba en el 1 a, y se repite cada pulso.',
    );
    expect(describirPatron(PATRONES.funk)).toContain('arriba en el 1 e');
    expect(describirPatron(PATRONES.shuffle)).toMatch(/^Rasgueo shuffle con swing: /);
    expect(describirPatron(PATRONES.rumba)).toContain('apagado en el 2');
    expect(describirPatron(PATRONES.travis)).toContain('pulsada en el 1');
    expect(describirPatron(PATRONES.skank)).toContain('se repite cada 2 pulsos');
  });
});
