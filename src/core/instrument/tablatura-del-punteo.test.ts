import { describe, expect, it } from 'vitest';

import { MAX_CAPO } from '../music/song';
import { STANDARD_TUNING, type GuitarString } from './guitar';
import {
  conElCapo,
  notasDelPunteo,
  posicionesDeUnaNota,
  tabDelPunteo,
  tabEnTexto,
  type NotaParaTab,
  type TabDelPunteo,
} from './tablatura-del-punteo';

/**
 * La tablatura del punteo: en qué cuerda y en qué traste va cada nota.
 *
 * Lo que se defiende es lo que haría un profesor con la guitarra en las manos:
 * la escala en primera posición como la enseña cualquier método, la mano quieta
 * cuando la melodía vive arriba, el capo que no cambia los trastes de lo que se
 * transpone con él, y la cuerda que pide quien toca respetada mientras exista.
 */

/** Notas seguidas de un pulso, a partir de sus alturas. */
function seguidas(alturas: readonly number[], cuerdas: readonly (number | undefined)[] = []) {
  return alturas.map((midi, i): NotaParaTab => ({
    id: `n${i}`,
    midi,
    start: i,
    length: 1,
    ...(cuerdas[i] === undefined ? {} : { cuerda: cuerdas[i] }),
  }));
}

function sitios(tab: TabDelPunteo): string[] {
  return tab.notas.map((nota) => `${nota.cuerda}:${nota.traste}`);
}

/** Do mayor de Do3 a Do4. */
const DO_MAYOR = [48, 50, 52, 53, 55, 57, 59, 60];

describe('posicionesDeUnaNota', () => {
  it('da todos los sitios del Mi agudo, del aire al catorce', () => {
    expect(posicionesDeUnaNota(64)).toEqual([
      { cuerda: 1, traste: 0 },
      { cuerda: 2, traste: 5 },
      { cuerda: 3, traste: 9 },
      { cuerda: 4, traste: 14 },
      { cuerda: 5, traste: 19 },
    ]);
  });

  it('cuenta los trastes desde el capo y no baja de la cuerda al aire con él', () => {
    expect(posicionesDeUnaNota(42, { capo: 2 })).toEqual([{ cuerda: 6, traste: 0 }]);
    expect(posicionesDeUnaNota(40, { capo: 2 })).toEqual([]);
  });

  it('llega al traste 22 de una eléctrica y no pasa de ahí', () => {
    expect(posicionesDeUnaNota(86)).toEqual([{ cuerda: 1, traste: 22 }]);
    expect(posicionesDeUnaNota(87)).toEqual([]);
  });

  it('el Mi2 cabe, el Re#2 no', () => {
    expect(posicionesDeUnaNota(40)).toEqual([{ cuerda: 6, traste: 0 }]);
    expect(posicionesDeUnaNota(39)).toEqual([]);
  });

  it('respeta los trastes del mástil, contados desde la cejuela', () => {
    expect(posicionesDeUnaNota(64, { trastes: 12 })).toHaveLength(3);
    // Con el capo en el 7 y doce trastes, quedan cinco por encima de él.
    expect(posicionesDeUnaNota(64 + 7 + 5, { capo: 7, trastes: 12 })).toEqual([
      { cuerda: 1, traste: 5 },
    ]);
  });

  it('en un empate entre cuerdas afinadas igual, la más aguda', () => {
    const dobles: GuitarString[] = [
      { number: 2, midi: 50, label: 'D' },
      { number: 1, midi: 50, label: 'D' },
    ];
    expect(posicionesDeUnaNota(52, { afinacion: dobles })).toEqual([
      { cuerda: 1, traste: 2 },
      { cuerda: 2, traste: 2 },
    ]);
  });

  it('una altura que no es un semitono entero no está en ningún traste', () => {
    expect(posicionesDeUnaNota(60.5)).toEqual([]);
  });
});

describe('tabDelPunteo', () => {
  it('escribe la escala de Do en primera posición, como el método', () => {
    const tab = tabDelPunteo(seguidas(DO_MAYOR));
    expect(sitios(tab)).toEqual(['5:3', '4:0', '4:2', '4:3', '3:0', '3:2', '2:0', '2:1']);
    expect(tab.capo).toBe(0);
    expect(tab.afinacion).toBe(STANDARD_TUNING);
    expect(tab.fuera).toEqual([]);
    expect(tab.notas.every((nota) => !nota.pedida)).toBe(true);
  });

  it('con capo 2, la escala de Re sale con los mismos trastes que la de Do', () => {
    const re = tabDelPunteo(seguidas(DO_MAYOR.map((midi) => midi + 2)), { capo: 2 });
    expect(sitios(re)).toEqual(sitios(tabDelPunteo(seguidas(DO_MAYOR))));
    expect(re.capo).toBe(2);
  });

  it('sin capo, la escala de Re no se escribe igual que la de Do', () => {
    const re = tabDelPunteo(seguidas(DO_MAYOR.map((midi) => midi + 2)));
    expect(sitios(re)).not.toEqual(sitios(tabDelPunteo(seguidas(DO_MAYOR))));
  });

  it('un riff grave de la sexta se queda en la sexta', () => {
    // Mi, Fa, Sol, Fa, Mi: 0-1-3-1-0, lo único que da la guitarra por debajo del La.
    const tab = tabDelPunteo(seguidas([40, 41, 43, 41, 40]));
    expect(sitios(tab)).toEqual(['6:0', '6:1', '6:3', '6:1', '6:0']);
  });

  it('el La del riff va al aire en la quinta, salvo que se pida en la sexta', () => {
    const riff = [40, 43, 45, 43];
    expect(sitios(tabDelPunteo(seguidas(riff)))).toEqual(['6:0', '6:3', '5:0', '6:3']);

    const pedida = tabDelPunteo(seguidas(riff, [undefined, undefined, 6]));
    expect(sitios(pedida)).toEqual(['6:0', '6:3', '6:5', '6:3']);
    expect(pedida.notas.map((nota) => nota.pedida)).toEqual([false, false, true, false]);
  });

  it('una cuerda pedida arrastra a sus vecinas a su posición', () => {
    // Mi4 y Fa#4: solas van a la primera, al aire y en el 2.
    expect(sitios(tabDelPunteo(seguidas([64, 66])))).toEqual(['1:0', '1:2']);
    // Con el Mi pedido en la tercera (el 9), el Fa# se coge en el 7 de la segunda.
    const tab = tabDelPunteo(seguidas([64, 66], [3]));
    expect(sitios(tab)).toEqual(['3:9', '2:7']);
    expect(tab.notas[0]!.pedida).toBe(true);
  });

  it('con la mano arriba, el Si no se deja al aire: se pisa sin mover la mano', () => {
    // La, Si, Do#, con el La pedido en el 7 de la cuarta: la mano en la cuarta
    // posición coge el Si con el índice en la tercera, no la segunda al aire.
    const tab = tabDelPunteo(seguidas([57, 59, 61], [4]));
    expect(sitios(tab)).toEqual(['4:7', '3:4', '3:6']);
    // Sin pedir nada, abajo, el mismo Si sí va al aire.
    expect(sitios(tabDelPunteo(seguidas([57, 59, 61])))).toEqual(['3:2', '2:0', '2:2']);
  });

  it('una cuerda pedida donde la nota no cabe se recoloca y lo dice', () => {
    // El Mi2 solo existe en la sexta; pedido en la primera, no se puede.
    const tab = tabDelPunteo(seguidas([40], [1]));
    expect(tab.notas).toEqual([
      { id: 'n0', start: 0, length: 1, cuerda: 6, traste: 0, pedida: false },
    ]);
  });

  it('una cuerda pedida que no existe en la afinación tampoco se respeta', () => {
    const tab = tabDelPunteo(seguidas([64], [7]));
    expect(tab.notas[0]).toMatchObject({ cuerda: 1, traste: 0, pedida: false });
  });

  it('lo que no cabe en la guitarra va aparte y no corta la cadena', () => {
    const tab = tabDelPunteo(seguidas([38, 48, 100, 50]));
    expect(tab.fuera).toEqual(['n0', 'n2']);
    // El Re2 se sale por debajo de la sexta; el Mi7, por encima del último traste.
    expect(tab.graves).toEqual(['n0']);
    expect(tab.notas.map((nota) => nota.id)).toEqual(['n1', 'n3']);
    expect(sitios(tab)).toEqual(['5:3', '4:0']);
  });

  it('el capo deja fuera lo que queda por debajo de él', () => {
    const tab = tabDelPunteo(seguidas([40, 41, 42]), { capo: 2 });
    expect(tab.fuera).toEqual(['n0', 'n1']);
    expect(tab.graves).toEqual(['n0', 'n1']);
    expect(sitios(tab)).toEqual(['6:0']);
  });

  it('el capo se redondea y se lleva a su rango', () => {
    expect(tabDelPunteo([], { capo: 2.4 }).capo).toBe(2);
    expect(tabDelPunteo([], { capo: -3 }).capo).toBe(0);
    expect(tabDelPunteo([], { capo: 12 }).capo).toBe(MAX_CAPO);
    expect(tabDelPunteo([], { capo: Number.NaN }).capo).toBe(0);
  });

  it('sin notas, una tablatura vacía', () => {
    expect(tabDelPunteo([])).toEqual({
      afinacion: STANDARD_TUNING,
      capo: 0,
      notas: [],
      fuera: [],
      graves: [],
    });
  });

  it('ordena por el principio y, a la vez, por el orden de llegada', () => {
    const tab = tabDelPunteo([
      { id: 'b', midi: 64, start: 2, length: 1 },
      { id: 'a', midi: 60, start: 0, length: 1 },
      { id: 'c', midi: 62, start: 2, length: 1 },
    ]);
    expect(tab.notas.map((nota) => nota.id)).toEqual(['a', 'b', 'c']);
  });

  it('dos notas solapadas no van en la misma cuerda si hay otra', () => {
    // Mi4 y Fa4 a la vez: los dos cabrían abajo en la primera, al aire y en el 1.
    const tab = tabDelPunteo([
      { id: 'a', midi: 64, start: 0, length: 2 },
      { id: 'b', midi: 65, start: 1, length: 1 },
    ]);
    expect(tab.notas[0]!.cuerda).not.toBe(tab.notas[1]!.cuerda);
  });

  it('si solo caben en la misma cuerda, se escriben igual', () => {
    const tab = tabDelPunteo([
      { id: 'a', midi: 40, start: 0, length: 2 },
      { id: 'b', midi: 41, start: 1, length: 1 },
    ]);
    expect(sitios(tab)).toEqual(['6:0', '6:1']);
  });

  it('con el mástil entero bajo el capo solo quedan las cuerdas al aire', () => {
    const tab = tabDelPunteo(seguidas([47, 48]), { capo: 7, trastes: 7 });
    expect(sitios(tab)).toEqual(['6:0']);
    expect(tab.fuera).toEqual(['n1']);
  });

  it('pasado el doce cuesta más: el Mi5 en la primera y no en la segunda', () => {
    expect(sitios(tabDelPunteo(seguidas([76])))).toEqual(['1:12']);
    expect(sitios(tabDelPunteo(seguidas([79])))).toEqual(['1:15']);
  });

  it('una caja que no cabe abajo se toca entera en su posición, sin reptar por la primera', () => {
    // Si menor pentatónica en la séptima: Si2, Re3, Mi3, Fa#3, La3, Si3, Re4, Mi4,
    // Fa#4, La4, Si4, Re5. Las dos últimas solo se llegan subiendo la mano.
    const tab = tabDelPunteo(seguidas([47, 50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74]));
    expect(sitios(tab)).toEqual([
      '6:7',
      '6:10',
      '5:7',
      '5:9',
      '4:7',
      '4:9',
      '3:7',
      '3:9',
      '2:7',
      '2:10',
      '1:7',
      '1:10',
    ]);
  });

  it('una frase que cabe en la primera posición se queda en ella', () => {
    // Estrellita en Do grave: el Sol va al aire en la tercera, no en el 5 de la cuarta.
    const tab = tabDelPunteo(seguidas([48, 48, 55, 55, 57, 57, 55]));
    expect(sitios(tab)).toEqual(['5:3', '5:3', '3:0', '3:0', '3:2', '3:2', '3:0']);
  });

  it('una frase que no cabe abajo se toca en su caja, sin bajar a por cuerdas al aire', () => {
    // La4, Sol4, Mi4, Re4, Si3, La3: el La4 no existe en la primera posición, así
    // que es un solo (adr/0247). El Mi y el Si se pisan con la mano en la segunda,
    // y no al aire como en una melodía de método.
    const tab = tabDelPunteo(seguidas([69, 67, 64, 62, 59, 57]));
    expect(sitios(tab)).toEqual(['1:5', '1:3', '2:5', '2:3', '3:4', '3:2']);
    // Sin el La4 cabe abajo, y entonces sí van al aire.
    expect(sitios(tabDelPunteo(seguidas([67, 64, 62, 59, 57])))).toEqual([
      '1:3',
      '1:0',
      '2:3',
      '2:0',
      '3:2',
    ]);
  });

  it('con la mano en la duodécima, el Mi se pisa en el 14 y no al aire', () => {
    // Mi menor pentatónica arriba: Mi4, Sol4, La4, Si4, Re5, Mi5, Sol5 y vuelta al Mi4.
    const tab = tabDelPunteo(seguidas([64, 67, 69, 71, 74, 76, 79, 64]));
    expect(sitios(tab)).toEqual(['4:14', '3:12', '3:14', '2:12', '2:15', '1:12', '1:15', '4:14']);
  });

  it('una nota pedida en la sexta lleva la escala de La entera a la cuarta posición', () => {
    const laMayor = [45, 47, 49, 50, 52, 54, 56, 57];
    expect(sitios(tabDelPunteo(seguidas(laMayor)))).toEqual([
      '5:0',
      '5:2',
      '5:4',
      '4:0',
      '4:2',
      '4:4',
      '3:1',
      '3:2',
    ]);
    expect(sitios(tabDelPunteo(seguidas(laMayor, [6])))).toEqual([
      '6:5',
      '6:7',
      '5:4',
      '5:5',
      '5:7',
      '4:4',
      '4:6',
      '4:7',
    ]);
  });

  it('salta la cuerda solo si compensa', () => {
    // Mi3 y Sol4: de la cuarta a la primera; mover la mano costaría más.
    expect(sitios(tabDelPunteo(seguidas([52, 67])))).toEqual(['4:2', '1:3']);
  });
});

describe('notasDelPunteo', () => {
  it('pasa por midiOf: en Do, el offset 0 es el Do4', () => {
    expect(
      notasDelPunteo(
        [
          { id: 'a', offset: 0, start: 0, length: 1 },
          { id: 'b', offset: -12, start: 1, length: 0.5, cuerda: 5 },
        ],
        0,
      ),
    ).toEqual([
      { id: 'a', midi: 60, start: 0, length: 1 },
      { id: 'b', midi: 48, start: 1, length: 0.5, cuerda: 5 },
    ]);
  });

  it('en La, el offset 0 es el La4', () => {
    expect(notasDelPunteo([{ id: 'a', offset: 0, start: 0, length: 1 }], 9)[0]!.midi).toBe(69);
  });
});

describe('tabEnTexto', () => {
  describe('con corcheas de tresillo (adr/0293)', () => {
    const T = 1 / 3;
    const nota = (id: string, start: number, length: number, cuerda: number, traste: number) => ({
      id,
      start,
      length,
      cuerda,
      traste,
      pedida: false,
    });
    const con = (notas: TabDelPunteo['notas']): TabDelPunteo => ({
      afinacion: STANDARD_TUNING,
      capo: 0,
      notas,
      fuera: [],
      graves: [],
    });

    it('el pulso de tresillo va en tres columnas y lleva un «3» debajo; los demás, en su rejilla', () => {
      const texto = tabEnTexto(
        con([
          nota('a', 0, 1, 1, 5),
          nota('b', 1, T, 1, 5),
          nota('c', 1 + T, T, 1, 7),
          nota('d', 1 + 2 * T, T, 1, 8),
          nota('e', 2, 0.5, 2, 10),
          nota('f', 3.75, 0.25, 6, 3),
        ]),
        { pulsosPorCompas: 4 },
      );
      expect(texto).toBe(
        [
          'e|-5---578---------|',
          'B|--------10-------|',
          'G|-----------------|',
          'D|-----------------|',
          'A|-----------------|',
          'E|----------------3|',
          '       3',
        ].join('\n'),
      );
    });

    it('una línea sin tresillos no lleva la fila de debajo, y la que los tiene sí', () => {
      const lineas = tabEnTexto(
        con([nota('a', 0, 1, 1, 0), nota('b', 4 + 2 * T, T, 1, 2), nota('c', 4 + T, 0.25, 3, 4)]),
        { pulsosPorCompas: 4, compasesPorLinea: 1 },
      ).split('\n');
      // Seis cuerdas, la línea en blanco, seis cuerdas y la fila del «3».
      expect(lineas).toHaveLength(14);
      expect(lineas[7]).toBe('e|---2------------|');
      // La que comparte pulso con el tresillo va a su tercio más cercano.
      expect(lineas[9]).toBe('G|--4-------------|');
      expect(lineas[13]).toBe('   3');
    });

    it('un tresillo que acaba justo en la barra no abre un compás de más', () => {
      const texto = tabEnTexto(
        con([nota('a', 3, T, 1, 1), nota('b', 3 + T, T, 1, 2), nota('c', 3 + 2 * T, T, 1, 3)]),
        { pulsosPorCompas: 4 },
      );
      expect(texto.split('\n')[0]).toBe('e|-------------123|');
    });

    it('una de tresillo en una cuerda que la afinación no tiene no cambia el pulso', () => {
      const texto = tabEnTexto(con([nota('a', 0, T, 9, 1), nota('b', 0.5, 0.5, 1, 2)]), {
        pulsosPorCompas: 1,
      });
      expect(texto.split('\n')).toEqual([
        'e|---2-|',
        'B|-----|',
        'G|-----|',
        'D|-----|',
        'A|-----|',
        'E|-----|',
      ]);
    });
  });

  it('escribe un ejemplo pequeño exacto, con un traste de dos cifras', () => {
    const tab: TabDelPunteo = {
      afinacion: STANDARD_TUNING,
      capo: 0,
      notas: [
        { id: 'a', start: 0, length: 1, cuerda: 1, traste: 0, pedida: false },
        { id: 'b', start: 1, length: 1, cuerda: 2, traste: 1, pedida: false },
        { id: 'c', start: 2, length: 1, cuerda: 1, traste: 12, pedida: false },
        { id: 'd', start: 3, length: 1, cuerda: 6, traste: 3, pedida: false },
      ],
      fuera: [],
      graves: [],
    };
    expect(tabEnTexto(tab, { pulsosPorCompas: 4, columnasPorPulso: 2 })).toBe(
      [
        'e|-0---12---|',
        'B|---1------|',
        'G|----------|',
        'D|----------|',
        'A|----------|',
        'E|--------3-|',
      ].join('\n'),
    );
  });

  it('pone el título y el capo arriba, y parte los compases en líneas', () => {
    const tab = tabDelPunteo(seguidas([42, 44, 46]), { capo: 2 });
    expect(
      tabEnTexto(tab, {
        pulsosPorCompas: 2,
        columnasPorPulso: 1,
        compasesPorLinea: 1,
        titulo: 'Riff',
      }),
    ).toBe(
      [
        'Riff',
        'Capo 2',
        '',
        'e|---|',
        'B|---|',
        'G|---|',
        'D|---|',
        'A|---|',
        'E|-02|',
        '',
        'e|---|',
        'B|---|',
        'G|---|',
        'D|---|',
        'A|---|',
        'E|-4-|',
      ].join('\n'),
    );
  });

  it('por defecto, cuatro columnas por pulso y un compás aunque no haya notas', () => {
    expect(tabEnTexto(tabDelPunteo([]), { pulsosPorCompas: 3 }).split('\n')[0]).toBe(
      'e|-------------|',
    );
  });

  it('cuenta el último compás aunque la nota acabe en él', () => {
    const tab = tabDelPunteo([{ id: 'a', midi: 64, start: 3, length: 2 }]);
    const primera = tabEnTexto(tab, { pulsosPorCompas: 4, columnasPorPulso: 1 }).split('\n')[0];
    expect(primera).toBe('e|----0|-----|');
  });

  it('alinea los nombres de una afinación con sostenidos', () => {
    const afinacion: GuitarString[] = [
      { number: 2, midi: 49, label: 'C#' },
      { number: 1, midi: 52, label: 'E' },
    ];
    const tab: TabDelPunteo = {
      afinacion,
      capo: 0,
      notas: [
        { id: 'a', start: 0, length: 1, cuerda: 2, traste: 0, pedida: false },
        // Una cuerda que no está en la afinación no se escribe en ningún sitio.
        { id: 'b', start: 0, length: 1, cuerda: 5, traste: 0, pedida: false },
      ],
      fuera: [],
      graves: [],
    };
    expect(tabEnTexto(tab, { pulsosPorCompas: 1, columnasPorPulso: 1 })).toBe(
      ['E |--|', 'C#|-0|'].join('\n'),
    );
  });
});

describe('conElCapo', () => {
  it('nombra el capo solo si lo hay', () => {
    expect(conElCapo(3)).toBe(' con el capo en el 3');
    expect(conElCapo(0)).toBe('');
  });
});
