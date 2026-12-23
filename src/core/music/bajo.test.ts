import { describe, expect, it } from 'vitest';

import {
  arrangementFromSong,
  blockChord,
  fixBlock,
  leerMontaje,
  playbackStepsOf,
  sectionsFromArrangement,
  setBlockBass,
  soundOf,
  tramosDe,
  writtenBlock,
  type Arrangement,
  type Block,
} from './arrangement';
import {
  BAJOS,
  bajoPara,
  bajoQueEs,
  bajosPosibles,
  cifradoConBajo,
  esBajoDelBloque,
  esInversion,
  nombreDelBajo,
  notaDelBajo,
  partirElBajoEscrito,
} from './bajo';
import { TODAS_LAS_PISTAS, sonidoConBanda } from './banda';
import { scheduleProgression, voiceForPlayback } from './playback';
import { parseSong } from './song';
import { STYLE_IDS } from './styles';

/**
 * Las inversiones (adr/0281): un bloque guarda qué nota de su acorde va abajo.
 *
 * Lo que se fija aquí es que esa nota **sigue al acorde** —otra tonalidad, otro
 * modo— y que llega a todos los sitios donde el acorde se escribe o suena: el
 * cifrado, lo que se oye, el bajo de la banda y lo que se guarda.
 */
const DO = 0;
const RE = 2;
const MI = 4;
const SOL = 7;

function con(bloque: Block, extra: Partial<Block>): Block {
  return { ...bloque, ...extra };
}

function cancion(...blocks: Block[]): Arrangement {
  return { parts: [{ id: 'p', name: 'Estrofa', blocks, notes: [], bars: 4 }] };
}

describe('qué nota del acorde va abajo', () => {
  it('la tercera, la quinta y la séptima salen del acorde, no de la escala', () => {
    // Do mayor y Do menor: la tercera es Mi o Mi bemol.
    expect(notaDelBajo(DO, [0, 4, 7], 'tercera')).toBe(4);
    expect(notaDelBajo(DO, [0, 3, 7], 'tercera')).toBe(3);
    expect(notaDelBajo(DO, [0, 4, 7], 'quinta')).toBe(7);
    // La quinta disminuida y la aumentada son la quinta de su acorde.
    expect(notaDelBajo(DO, [0, 3, 6], 'quinta')).toBe(6);
    expect(notaDelBajo(DO, [0, 4, 8], 'quinta')).toBe(8);
    expect(notaDelBajo(SOL, [7, 11, 2, 5], 'septima')).toBe(5);
    expect(notaDelBajo(DO, [0, 4, 7, 11], 'septima')).toBe(11);
  });

  it('lo que el acorde no lleva no se puede poner abajo', () => {
    // Una tríada no tiene séptima, ni una quinta sola o un suspendido tercera.
    expect(notaDelBajo(DO, [0, 4, 7], 'septima')).toBeNull();
    expect(notaDelBajo(DO, [0, 7], 'tercera')).toBeNull();
    expect(notaDelBajo(DO, [0, 5, 7], 'tercera')).toBeNull();
    expect(bajosPosibles(DO, [0, 7])).toEqual(['quinta']);
    expect(bajosPosibles(DO, [0, 4, 7])).toEqual(['tercera', 'quinta']);
    expect(bajosPosibles(SOL, [7, 11, 2, 5])).toEqual(BAJOS);
  });

  it('a nueve semitonos está la séptima disminuida, y en un acorde de sexta no es séptima', () => {
    expect(notaDelBajo(DO, [0, 3, 6, 9], 'septima')).toBe(9);
    expect(notaDelBajo(DO, [0, 4, 7, 9], 'septima')).toBeNull();
  });

  it('la tercera de un 7#9 es la mayor, que la otra es la novena', () => {
    expect(notaDelBajo(MI, [4, 8, 11, 2, 7], 'tercera')).toBe(8);
  });

  it('dice qué nota del acorde es una altura', () => {
    expect(bajoQueEs(DO, [0, 4, 7], 4)).toBe('tercera');
    expect(bajoQueEs(DO, [0, 4, 7], 7)).toBe('quinta');
    // La fundamental no es una inversión, ni una nota de fuera.
    expect(bajoQueEs(DO, [0, 4, 7], 0)).toBeNull();
    expect(bajoQueEs(DO, [0, 4, 7], 2)).toBeNull();
  });

  it('reconoce las tres inversiones y las once distancias', () => {
    expect(esBajoDelBloque('tercera')).toBe(true);
    expect(esBajoDelBloque('+1')).toBe(true);
    expect(esBajoDelBloque('+11')).toBe(true);
    expect(esBajoDelBloque('novena')).toBe(false);
    expect(esBajoDelBloque('+0')).toBe(false);
    expect(esBajoDelBloque('+12')).toBe(false);
    expect(esBajoDelBloque(3)).toBe(false);
    expect(esInversion('quinta')).toBe(true);
    expect(esInversion('+2')).toBe(false);
  });

  it('una altura se guarda como inversión si es del acorde y como distancia si no', () => {
    expect(bajoPara(DO, [0, 4, 7], 4)).toBe('tercera');
    expect(bajoPara(DO, [0, 4, 7], 2)).toBe('+2');
    expect(bajoPara(DO, [0, 4, 7], 11)).toBe('+11');
    expect(bajoPara(SOL, [7, 11, 2], 5)).toBe('+10');
    expect(bajoPara(DO, [0, 4, 7], 0)).toBeNull();
  });

  it('el bajo de fuera está a su distancia, lleve el acorde lo que lleve', () => {
    expect(notaDelBajo(DO, [0, 4, 7], '+2')).toBe(2);
    expect(notaDelBajo(SOL, [7, 2], '+10')).toBe(5);
  });
});

describe('cómo se escribe', () => {
  it('el bajo lleva la letra que le toca en su acorde', () => {
    expect(cifradoConBajo('C', DO, [0, 4, 7], 4)).toBe('C/E');
    expect(cifradoConBajo('E', MI, [4, 8, 11], 8)).toBe('E/G#');
    expect(cifradoConBajo('Cm', DO, [0, 3, 7], 3)).toBe('Cm/Eb');
    expect(cifradoConBajo('Ab', 8, [8, 0, 3], 0)).toBe('Ab/C');
    expect(nombreDelBajo('G7', SOL, [7, 11, 2, 5], 5)).toBe('F');
  });

  it('el bajo de fuera se escribe por su distancia a la fundamental', () => {
    expect(cifradoConBajo('C', DO, [0, 4, 7], 2)).toBe('C/D');
    expect(cifradoConBajo('C', DO, [0, 4, 7], 11)).toBe('C/B');
    expect(cifradoConBajo('C', DO, [0, 4, 7], 10)).toBe('C/Bb');
    expect(cifradoConBajo('C', DO, [0, 4, 7], 6)).toBe('C/F#');
    expect(cifradoConBajo('Bb', 10, [10, 2, 5], 0)).toBe('Bb/C');
    expect(cifradoConBajo('F#m', 6, [6, 9, 1], 4)).toBe('F#m/E');
  });

  it('lo tecleado se parte por la barra', () => {
    expect(partirElBajoEscrito('C')).toEqual({ acorde: 'C', bajo: null });
    expect(partirElBajoEscrito('C/E')).toEqual({ acorde: 'C', bajo: 4 });
    // La barra de la sexta con novena no es la del bajo (adr/0294).
    expect(partirElBajoEscrito('G6/9')).toEqual({ acorde: 'G69', bajo: null });
    expect(partirElBajoEscrito('G6/9/B')).toEqual({ acorde: 'G69', bajo: 11 });
    expect(partirElBajoEscrito('D/f#')).toEqual({ acorde: 'D', bajo: 6 });
    expect(partirElBajoEscrito('F/Bb')).toEqual({ acorde: 'F', bajo: 10 });
    // A medio escribir sigue siendo el acorde; lo que no es una nota no es un bajo.
    expect(partirElBajoEscrito('C/')).toEqual({ acorde: 'C', bajo: null });
    expect(partirElBajoEscrito('C/x')).toEqual({ acorde: 'C', bajo: null });
  });
});

describe('el bloque con su bajo', () => {
  const invertido = con(writtenBlock('a', 'I', 4), { bajo: 'tercera' });

  it('se cifra con la barra y trae la nota de abajo', () => {
    expect(blockChord(DO, 'major', invertido)).toMatchObject({ symbol: 'C/E', bass: 4 });
    expect(blockChord(DO, 'major', writtenBlock('a', 'I', 4)).bass).toBeUndefined();
  });

  it('el bajo sigue al acorde al cambiar de tonalidad y con la séptima', () => {
    expect(blockChord(RE, 'major', invertido).symbol).toBe('D/F#');
    expect(
      blockChord(DO, 'minor', con(writtenBlock('a', 'i', 4), { bajo: 'tercera' })).symbol,
    ).toBe('Cm/Eb');
    expect(
      blockChord(DO, 'major', con(writtenBlock('a', 'V', 4, 'dominant7'), { bajo: 'septima' }))
        .symbol,
    ).toBe('G7/F');
  });

  it('el bajo de fuera también sigue al acorde al cambiar de tonalidad', () => {
    const conRe = con(writtenBlock('a', 'I', 4), { bajo: '+2' });
    expect(blockChord(DO, 'major', conRe)).toMatchObject({ symbol: 'C/D', bass: 2 });
    expect(blockChord(RE, 'major', conRe).symbol).toBe('D/E');
    expect(
      setBlockBass(cancion(writtenBlock('a', 'I', 4)), 'a', '+11').parts[0]!.blocks[0]!.bajo,
    ).toBe('+11');
  });

  it('un bajo que el acorde no lleva lo deja en estado fundamental', () => {
    const quinta = con(writtenBlock('a', 'I', 4, 'quinta'), { bajo: 'tercera' });
    const acorde = blockChord(DO, 'major', quinta);
    expect(acorde.symbol).toBe('C5');
    expect(acorde.bass).toBeUndefined();
  });

  it('se pone, se cambia y se quita', () => {
    const base = cancion(writtenBlock('a', 'I', 4), writtenBlock('b', 'V', 4));
    const puesto = setBlockBass(base, 'a', 'quinta');
    expect(puesto.parts[0]!.blocks[0]!.bajo).toBe('quinta');
    expect(puesto.parts[0]!.blocks[1]!.bajo).toBeUndefined();

    const quitado = setBlockBass(puesto, 'a', null);
    expect('bajo' in quitado.parts[0]!.blocks[0]!).toBe(false);
  });

  it('lo que no cambia nada devuelve la misma canción', () => {
    const base = cancion(writtenBlock('a', 'I', 4));
    expect(setBlockBass(base, 'a', null).parts[0]).toBe(base.parts[0]);
    expect(setBlockBass(base, 'no-esta', 'tercera').parts[0]).toBe(base.parts[0]);
    expect(setBlockBass(base, 'a', 'novena' as never)).toBe(base);
  });

  it('corregir el acorde por otro se lleva el bajo, y confirmarlo no', () => {
    const oido = cancion(con(invertido, { source: 'heard', confidence: 0.02 }));
    expect('bajo' in fixBlock(oido, 'a', 'IV').parts[0]!.blocks[0]!).toBe(false);
    expect(fixBlock(oido, 'a', 'I', true).parts[0]!.blocks[0]!.bajo).toBe('tercera');
  });
});

describe('lo que suena', () => {
  it('las voces suben desde el bajo', () => {
    // Do, Mi, Sol en estado fundamental; Mi, Sol, Do con la tercera abajo.
    expect(voiceForPlayback(DO, [0, 4, 7], 48)).toEqual([48, 52, 55]);
    expect(voiceForPlayback(DO, [0, 4, 7], 48, 4)).toEqual([52, 55, 60]);
    expect(voiceForPlayback(DO, [0, 4, 7], 48, 7)).toEqual([55, 60, 64]);
  });

  it('un bajo que no es del acorde va debajo, con el acorde entero encima', () => {
    expect(voiceForPlayback(DO, [0, 4, 7], 48, 2)).toEqual([50, 52, 55, 60]);
  });

  it('la canción suena con cada acorde sobre su bajo', () => {
    const dos = cancion(
      con(writtenBlock('a', 'I', 4), { bajo: 'tercera' }),
      writtenBlock('b', 'V', 4),
    );
    const [tramo] = tramosDe(dos, DO, 'major');
    expect(tramo!.acordes[0]!.bass).toBe(4);
    expect('bass' in tramo!.acordes[1]!).toBe(false);

    const { events } = soundOf(dos, DO, 'major', null, false, 48);
    expect(events[0]!.midis).toEqual([52, 55, 60]);

    const pasos = playbackStepsOf(dos, DO, 'major');
    expect(pasos[0]!.bass).toBe(4);
    expect('bass' in pasos[1]!).toBe(false);
    expect(scheduleProgression(pasos, 120, 48)[0]!.midis).toEqual([52, 55, 60]);
  });

  it('el bajo de la banda toca el bajo del acorde donde tocaría la fundamental', () => {
    const dos = cancion(
      con(writtenBlock('a', 'I', 4), { bajo: 'tercera' }),
      con(writtenBlock('b', 'V', 4), { bajo: 'tercera' }),
    );
    const { events } = sonidoConBanda(dos, DO, 'major', {
      estilo: 'cine',
      beatsPerBar: 4,
      pistas: TODAS_LAS_PISTAS,
    });
    const bajo = events.filter((evento) => evento.instrumento === 'bajo');
    // Mi y Si, en la octava del bajo: las terceras de Do y de Sol.
    expect(bajo.find((evento) => evento.startBeat === 0)!.midis[0]! % 12).toBe(4);
    expect(bajo.find((evento) => evento.startBeat === 4)!.midis[0]! % 12).toBe(11);
  });

  it('la nota de llegada va al bajo del acorde que viene, y la octava sube desde el suyo', () => {
    const dos = cancion(
      con(writtenBlock('a', 'I', 4), { bajo: 'tercera' }),
      con(writtenBlock('b', 'IV', 4), { bajo: 'quinta' }),
    );
    for (const estilo of STYLE_IDS) {
      const { events } = sonidoConBanda(dos, DO, 'major', {
        estilo,
        beatsPerBar: 4,
        pistas: TODAS_LAS_PISTAS,
      });
      const bajo = events.filter((evento) => evento.instrumento === 'bajo');
      // El primero de cada compás es el bajo del acorde: Mi, y luego Do (la quinta de Fa).
      expect(bajo.find((evento) => evento.startBeat === 0)!.midis[0]! % 12).toBe(4);
      expect(bajo.find((evento) => evento.startBeat === 4)!.midis[0]! % 12).toBe(0);
    }
  });
});

describe('lo que se guarda', () => {
  const dos = cancion(
    con(writtenBlock('a', 'I', 8), { bajo: 'tercera' }),
    writtenBlock('b', 'V', 4),
  );

  it('va con la canción y vuelve con ella', () => {
    const [seccion] = sectionsFromArrangement(dos, 4);
    // Un bloque de dos compases lleva su bajo en los dos.
    expect(seccion!.bajos).toEqual(['tercera', 'tercera', null]);

    const vuelta = arrangementFromSong({
      id: 's',
      name: 'x',
      tonic: DO,
      mode: 'major',
      bpm: 100,
      sections: [seccion!],
      updatedAt: 0,
    } as never);
    expect(vuelta.parts[0]!.blocks.map((block) => block.bajo)).toEqual(['tercera', undefined]);
  });

  it('una canción sin inversiones se guarda como antes, sin el campo', () => {
    const [seccion] = sectionsFromArrangement(cancion(writtenBlock('a', 'I', 4)), 4);
    expect('bajos' in seccion!).toBe(false);
  });

  it('al leer una canción guardada, lo que no es un bajo no entra', () => {
    const leida = parseSong(
      {
        name: 'x',
        tonic: 0,
        mode: 'major',
        bpm: 100,
        sections: [{ name: 'A', degrees: ['I', 'V', 'IV'], bajos: ['quinta', 'novena'] }],
      },
      's',
    );
    expect(leida!.sections[0]!.bajos).toEqual(['quinta', null, null]);

    const sin = parseSong(
      { name: 'x', tonic: 0, mode: 'major', bpm: 100, sections: [{ name: 'A', degrees: ['I'] }] },
      's',
    );
    expect('bajos' in sin!.sections[0]!).toBe(false);
  });

  it('el lienzo guardado en el navegador lo lee, y descarta lo que no reconoce', () => {
    const crudo = JSON.parse(JSON.stringify(dos)) as { parts: { blocks: { bajo?: unknown }[] }[] };
    crudo.parts[0]!.blocks[1]!.bajo = 'novena';
    const leido = leerMontaje(crudo)!;
    expect(leido.parts[0]!.blocks[0]!.bajo).toBe('tercera');
    expect('bajo' in leido.parts[0]!.blocks[1]!).toBe(false);
  });
});
