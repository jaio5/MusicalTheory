import { describe, expect, it } from 'vitest';

import { writtenBlock, type Arrangement, type Block, type Part } from './arrangement';
import {
  GOLPES,
  PATRONES,
  TODAS_LAS_PISTAS,
  loQueSuena,
  sonidoConBanda,
  type OpcionesDeLaBanda,
} from './banda';
import type { LeadNote } from './melody';
import type { TimedEvent } from './playback';
import { soundOf } from './arrangement';
import { STYLE_IDS } from './styles';

/**
 * La banda.
 *
 * Lo que se fija aquí es lo que un músico oiría mal: el bombo y la caja donde
 * van, el bajo tocando la fundamental del acorde que suena —y no la del de al
 * lado—, el swing donde tiene que llegar tarde y el redoble solo cuando lleva a
 * algún sitio. El timbre no se prueba aquí: eso es del reproductor.
 */

const DO = 0;

function parte(id: string, blocks: Block[], extra: Partial<Part> = {}): Part {
  return { id, name: id, blocks, notes: [], bars: 4, ...extra };
}

/** I – V – vi – IV en Do, un compás cada uno. */
const CUATRO: Arrangement = {
  parts: [
    parte('estrofa', [
      writtenBlock('b1', 'I', 4),
      writtenBlock('b2', 'V', 4),
      writtenBlock('b3', 'vi', 4),
      writtenBlock('b4', 'IV', 4),
    ]),
  ],
};

function opciones(extra: Partial<OpcionesDeLaBanda> = {}): OpcionesDeLaBanda {
  return { estilo: 'rock', beatsPerBar: 4, pistas: TODAS_LAS_PISTAS, ...extra };
}

function de(eventos: readonly TimedEvent[], instrumento: TimedEvent['instrumento']) {
  return eventos.filter((evento) => evento.instrumento === instrumento);
}

/** Dónde entra un golpe de batería, en pulsos, en el primer compás. */
function golpesDe(eventos: readonly TimedEvent[], golpe: number, hasta = 4): number[] {
  return de(eventos, 'bateria')
    .filter((evento) => evento.midis.includes(golpe) && evento.startBeat < hasta)
    .map((evento) => evento.startBeat);
}

describe('la bateria', () => {
  it('el rock lleva el bombo en el uno y el tres y la caja en el dos y el cuatro', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones());

    expect(golpesDe(events, GOLPES.bombo)).toEqual([0, 2, 2.5]);
    expect(golpesDe(events, GOLPES.caja)).toEqual([1, 3]);
  });

  it('cada parte entra con el platillo, y ese golpe no lleva charles', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones());

    expect(golpesDe(events, GOLPES.platillo)).toEqual([0]);
    expect(golpesDe(events, GOLPES.charles)).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
  });

  it('la casilla dice la fuerza del golpe', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'funk' }));
    const charles = de(events, 'bateria').filter((evento) => evento.midis[0] === GOLPES.charles);

    // `xoxo`: el de la semicorchea de en medio, flojo.
    expect(charles.find((evento) => evento.startBeat === 0.25)!.fuerza).toBe(0.4);
    expect(charles.find((evento) => evento.startBeat === 0.5)!.fuerza).toBe(0.75);
  });

  it('con swing, la corchea de detras llega a dos tercios del pulso', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'blues' }));

    expect(golpesDe(events, GOLPES.charles, 2)).toEqual([2 / 3, 1, 1 + 2 / 3]);
  });

  it('el redoble lleva a la parte siguiente, y al final de la cancion no hay', () => {
    const dos: Arrangement = {
      parts: [parte('a', [writtenBlock('a1', 'I', 4)]), parte('b', [writtenBlock('b1', 'IV', 4)])],
    };
    const { events } = sonidoConBanda(dos, DO, 'major', opciones());
    const cajas = golpesDe(events, GOLPES.caja, 8);

    // El último pulso de la primera parte, a semicorcheas; en la segunda, el
    // compás normal hasta el final.
    expect(cajas).toEqual([1, 3, 3.25, 3.5, 3.75, 5, 7]);
    expect(golpesDe(events, GOLPES.platillo, 8)).toEqual([0, 4]);
  });

  it('el redoble crece', () => {
    const dos: Arrangement = {
      parts: [parte('a', [writtenBlock('a1', 'I', 4)]), parte('b', [writtenBlock('b1', 'IV', 4)])],
    };
    const { events } = sonidoConBanda(dos, DO, 'major', opciones());
    const redoble = de(events, 'bateria').filter(
      (evento) => evento.midis[0] === GOLPES.caja && evento.startBeat >= 3,
    );

    const fuerzas = redoble.map((evento) => evento.fuerza!);
    expect(fuerzas).toEqual([...fuerzas].sort((a, b) => a - b));
    expect(fuerzas.at(-1)).toBe(1);
  });

  it('con swing, el redoble va a corcheas', () => {
    const dos: Arrangement = {
      parts: [parte('a', [writtenBlock('a1', 'I', 4)]), parte('b', [writtenBlock('b1', 'IV', 4)])],
    };
    const { events } = sonidoConBanda(dos, DO, 'major', opciones({ estilo: 'blues' }));

    expect(golpesDe(events, GOLPES.caja, 4)).toEqual([1, 3, 3 + 2 / 3]);
  });

  it('el reggae no toca el bombo en el uno: lo toca en el tres', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'reggae' }));

    expect(golpesDe(events, GOLPES.bombo)).toEqual([2]);
  });

  it('una parte vacia no se toca, ni su platillo', () => {
    const conHueco: Arrangement = {
      parts: [parte('nada', []), ...CUATRO.parts],
    };
    const { events } = sonidoConBanda(conHueco, DO, 'major', opciones());

    expect(golpesDe(events, GOLPES.platillo, 16)).toEqual([0]);
  });

  it('el punteo que se sale de los acordes tambien lleva bateria', () => {
    const nota: LeadNote = { id: 'n', offset: 0, start: 6, length: 2 };
    const soloPunteo: Arrangement = {
      parts: [parte('p', [writtenBlock('p1', 'I', 4)], { notes: [nota] })],
    };
    const { events } = sonidoConBanda(soloPunteo, DO, 'major', opciones());

    expect(golpesDe(events, GOLPES.caja, 8)).toEqual([1, 3, 5, 7]);
  });
});

describe('el bajo', () => {
  it('toca la fundamental de cada acorde en la octava del bajo', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones());
    const primeras = [0, 4, 8, 12].map(
      (pulso) => de(events, 'bajo').find((evento) => evento.startBeat === pulso)!.midis[0],
    );

    // Do, Sol, La y Fa, todos entre el Mi grave y el Re#.
    expect(primeras).toEqual([36, 31, 33, 29]);
    expect(de(events, 'bajo').every((evento) => evento.midis[0]! >= 28)).toBe(true);
  });

  it('se calla donde cambia el acorde', () => {
    const dos: Arrangement = {
      parts: [parte('p', [writtenBlock('p1', 'I', 1), writtenBlock('p2', 'IV', 3)])],
    };
    const { events } = sonidoConBanda(dos, DO, 'major', opciones({ estilo: 'cine' }));
    const bajo = de(events, 'bajo');

    // El pedal del cine dura el compás entero, pero el Do se corta en el uno.
    expect(bajo[0]).toMatchObject({ startBeat: 0, beats: 1, midis: [36] });
    expect(bajo[1]).toMatchObject({ startBeat: 1, beats: 3, midis: [29] });
  });

  it('un acorde que entra donde el patron calla tiene su fundamental', () => {
    const aMitad: Arrangement = {
      parts: [parte('p', [writtenBlock('p1', 'I', 3), writtenBlock('p2', 'V', 5)])],
    };
    const { events } = sonidoConBanda(aMitad, DO, 'major', opciones({ estilo: 'country' }));

    expect(de(events, 'bajo').find((evento) => evento.startBeat === 3)!.midis).toEqual([31]);
  });

  it('el country alterna fundamental y quinta', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'country' }));
    const compas = de(events, 'bajo').filter((evento) => evento.startBeat < 4);

    expect(compas.map((evento) => evento.midis[0])).toEqual([36, 43]);
  });

  it('la tercera es la del acorde, no la de la tonalidad', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'jazz' }));
    // El vi de Do es La menor: su tercera es Do.
    const tercera = de(events, 'bajo').find((evento) => evento.startBeat === 9)!;

    expect(tercera.midis).toEqual([33 + 3]);
  });

  it('el bajo que camina llega medio tono por debajo del acorde siguiente', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'jazz' }));
    // El cuarto pulso del Do lleva al Sol: Fa#.
    const llegada = de(events, 'bajo').find((evento) => evento.startBeat === 3)!;

    expect(llegada.midis).toEqual([31 - 1]);
  });

  it('al final de la cancion no hay adonde llegar y toca la quinta', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'jazz' }));
    const ultima = de(events, 'bajo').at(-1)!;

    // El Fa del final: su quinta es Do.
    expect(ultima.midis).toEqual([29 + 7]);
  });

  it('la llegada mira el acorde de la parte siguiente', () => {
    const dos: Arrangement = {
      parts: [parte('a', [writtenBlock('a1', 'I', 4)]), parte('b', [writtenBlock('b1', 'V', 4)])],
    };
    const { events } = sonidoConBanda(dos, DO, 'major', opciones({ estilo: 'jazz' }));

    expect(de(events, 'bajo').find((evento) => evento.startBeat === 3)!.midis).toEqual([30]);
  });

  it('la septima del acorde si la lleva, y la menor si no', () => {
    const conSeptima: Arrangement = {
      parts: [parte('p', [writtenBlock('p1', 'I', 4, 'major7'), writtenBlock('p2', 'I', 4)])],
    };
    const { events } = sonidoConBanda(conSeptima, DO, 'major', opciones({ estilo: 'funk' }));
    const septimas = de(events, 'bajo').filter(
      (evento) => evento.startBeat === 2.75 || evento.startBeat === 6.75,
    );

    expect(septimas.map((evento) => evento.midis[0])).toEqual([36 + 11, 36 + 10]);
  });

  it('lo que el acorde no lleva se supone', () => {
    // Una quinta sin tercera: el bajo de jazz toca la quinta donde iría la tercera.
    const sinTercera: Arrangement = {
      parts: [parte('p', [writtenBlock('p1', 'I', 4, 'quinta')])],
    };
    const { events } = sonidoConBanda(sinTercera, DO, 'major', opciones({ estilo: 'jazz' }));

    expect(de(events, 'bajo').find((evento) => evento.startBeat === 1)!.midis).toEqual([43]);
  });

  it('el boogie del blues sube a la sexta', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'blues' }));
    const enElDos = de(events, 'bajo').find((evento) => evento.startBeat === 2)!;

    expect(enElDos.midis).toEqual([36 + 9]);
  });

  it('una nota sin acorde debajo no se toca', () => {
    const nota: LeadNote = { id: 'n', offset: 0, start: 4, length: 4 };
    const conCola: Arrangement = {
      parts: [parte('p', [writtenBlock('p1', 'I', 4)], { notes: [nota] })],
    };
    const { events } = sonidoConBanda(conCola, DO, 'major', opciones());

    expect(de(events, 'bajo').every((evento) => evento.startBeat < 4)).toBe(true);
    expect(de(events, 'acordes').every((evento) => evento.startBeat < 4)).toBe(true);
  });
});

describe('el acompanamiento', () => {
  it('toca el acorde que suena con el ritmo del estilo', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'reggae' }));
    const compas = de(events, 'acordes').filter((evento) => evento.startBeat < 4);

    expect(compas.map((evento) => evento.startBeat)).toEqual([0.5, 1.5, 2.5, 3.5]);
    expect(compas[0]!.midis).toEqual([48, 52, 55]);
  });

  it('cada golpe enciende el bloque de su acorde', () => {
    const { events, owners } = sonidoConBanda(CUATRO, DO, 'major', opciones());
    const dueños = events
      .map((evento, i) => ({ evento, dueño: owners[i] }))
      .filter(({ evento }) => evento.instrumento === 'acordes' && evento.startBeat >= 4)
      .slice(0, 3)
      .map(({ dueño }) => dueño);

    expect(dueños).toEqual(['b2', 'b2', 'b2']);
  });

  it('la bateria no enciende ningun bloque', () => {
    const { events, owners } = sonidoConBanda(CUATRO, DO, 'major', opciones());
    const ajenos = events
      .map((evento, i) => ({ evento, dueño: owners[i] }))
      .filter(({ evento }) => evento.instrumento === 'bateria');

    expect(ajenos.every(({ dueño }) => dueño === null)).toBe(true);
  });

  it('sin acompanamiento, el bajo enciende el bloque de su acorde', () => {
    const { events, owners } = sonidoConBanda(
      CUATRO,
      DO,
      'major',
      opciones({ pistas: { ...TODAS_LAS_PISTAS, acompanamiento: false } }),
    );
    const delBajo = events
      .map((evento, i) => ({ evento, dueño: owners[i] }))
      .filter(({ evento }) => evento.instrumento === 'bajo' && evento.startBeat % 4 === 0)
      .map(({ dueño }) => dueño);

    expect(delBajo).toEqual(['b1', 'b2', 'b3', 'b4']);
  });

  it('el acorde se calla donde cambia', () => {
    const corto: Arrangement = {
      parts: [parte('p', [writtenBlock('p1', 'I', 1), writtenBlock('p2', 'IV', 3)])],
    };
    const { events } = sonidoConBanda(corto, DO, 'major', opciones({ estilo: 'cine' }));

    expect(de(events, 'acordes')[0]).toMatchObject({ startBeat: 0, beats: 1 });
  });
});

describe('las pistas y lo que entra', () => {
  it('cada pista se apaga suelta', () => {
    const sinBateria = sonidoConBanda(
      CUATRO,
      DO,
      'major',
      opciones({ pistas: { ...TODAS_LAS_PISTAS, bateria: false } }),
    ).events;
    const sinBajo = sonidoConBanda(
      CUATRO,
      DO,
      'major',
      opciones({ pistas: { ...TODAS_LAS_PISTAS, bajo: false } }),
    ).events;
    const sinAcordes = sonidoConBanda(
      CUATRO,
      DO,
      'major',
      opciones({ pistas: { ...TODAS_LAS_PISTAS, acompanamiento: false } }),
    ).events;

    expect(de(sinBateria, 'bateria')).toHaveLength(0);
    expect(de(sinBajo, 'bajo')).toHaveLength(0);
    // Sin acompañamiento no suena ningún acorde: es para tocarlo uno mismo.
    expect(
      sinAcordes.some(
        (evento) => evento.instrumento !== 'bateria' && evento.instrumento !== 'bajo',
      ),
    ).toBe(false);
  });

  it('el punteo entra si se pide, y no si no', () => {
    const nota: LeadNote = { id: 'n', offset: 4, start: 1, length: 1 };
    const conPunteo: Arrangement = {
      parts: [parte('p', [writtenBlock('p1', 'I', 4)], { notes: [nota] })],
    };

    expect(de(sonidoConBanda(conPunteo, DO, 'major', opciones()).events, 'punteo')).toHaveLength(1);
    expect(
      de(sonidoConBanda(conPunteo, DO, 'major', opciones({ withMelody: false })).events, 'punteo'),
    ).toHaveLength(0);
  });

  it('una parte suelta suena desde el principio', () => {
    const dos: Arrangement = {
      parts: [parte('a', [writtenBlock('a1', 'I', 4)]), parte('b', [writtenBlock('b1', 'IV', 4)])],
    };
    const { events } = sonidoConBanda(dos, DO, 'major', opciones({ partId: 'b' }));

    expect(Math.min(...events.map((evento) => evento.startBeat))).toBe(0);
    expect(de(events, 'bajo')[0]!.midis).toEqual([29]);
  });

  it('las vueltas se tocan cada una con su platillo', () => {
    const dosVeces: Arrangement = {
      parts: [parte('a', [writtenBlock('a1', 'I', 4)], { repeats: 2 })],
    };
    const { events } = sonidoConBanda(dosVeces, DO, 'major', opciones());

    expect(golpesDe(events, GOLPES.platillo, 8)).toEqual([0, 4]);
  });

  it('salen en orden', () => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo: 'funk' }));
    const instantes = events.map((evento) => evento.startBeat);

    expect(instantes).toEqual([...instantes].sort((a, b) => a - b));
  });
});

describe('los compases que no son de cuatro', () => {
  it('en tres es un vals: bombo y dos golpes de caja', () => {
    const vals: Arrangement = { parts: [parte('p', [writtenBlock('p1', 'I', 3)])] };
    const { events } = sonidoConBanda(vals, DO, 'major', opciones({ beatsPerBar: 3 }));

    expect(golpesDe(events, GOLPES.bombo, 3)).toEqual([0]);
    expect(golpesDe(events, GOLPES.caja, 3)).toEqual([1, 2]);
  });

  it('un compas que no tiene patron propio usa el de cuatro', () => {
    const cinco: Arrangement = { parts: [parte('p', [writtenBlock('p1', 'I', 4)])] };
    const deCinco = sonidoConBanda(cinco, DO, 'major', opciones({ beatsPerBar: 5 })).events;
    const deCuatro = sonidoConBanda(cinco, DO, 'major', opciones({ beatsPerBar: 4 })).events;

    expect(golpesDe(deCinco, GOLPES.caja)).toEqual(golpesDe(deCuatro, GOLPES.caja));
  });
});

describe('los doce estilos', () => {
  it.each(STYLE_IDS)('%s toca las tres pistas dentro de la cancion', (estilo) => {
    const { events } = sonidoConBanda(CUATRO, DO, 'major', opciones({ estilo }));

    expect(de(events, 'bateria').length).toBeGreaterThan(0);
    expect(de(events, 'bajo').length).toBeGreaterThan(0);
    expect(de(events, 'acordes').length).toBeGreaterThan(0);
    expect(events.every((evento) => evento.startBeat >= 0 && evento.startBeat < 16)).toBe(true);
    expect(events.every((evento) => evento.beats > 0)).toBe(true);
  });

  it('cada linea de bateria tiene dieciseis casillas', () => {
    const lineas = Object.values(PATRONES).flatMap((patron) => Object.values(patron.bateria));

    expect(lineas.every((linea) => linea.length === 16)).toBe(true);
  });
});

describe('lo que suena', () => {
  it('sin banda, lo de siempre', () => {
    expect(loQueSuena(CUATRO, DO, 'major', null)).toEqual(soundOf(CUATRO, DO, 'major'));
  });

  it('con banda, la banda', () => {
    const banda = { estilo: 'pop', beatsPerBar: 4, pistas: TODAS_LAS_PISTAS } as const;

    expect(loQueSuena(CUATRO, DO, 'major', banda, 'estrofa', false)).toEqual(
      sonidoConBanda(CUATRO, DO, 'major', { ...banda, partId: 'estrofa', withMelody: false }),
    );
  });
});
