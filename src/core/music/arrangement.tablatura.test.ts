/**
 * Lo que la canción guarda para la tablatura: la cuerda de cada nota, el capo, y
 * las partes que solo tienen punteo.
 *
 * Va aparte de `arrangement.test.ts` porque es un tema entero —qué viaja y qué
 * se borra— y allí ya hay mil líneas de lo demás.
 */

import { describe, expect, it } from 'vitest';

import {
  addBlock,
  addNote,
  addPart,
  afinacionDe,
  arrangementFromSong,
  capoDe,
  EMPTY_ARRANGEMENT,
  fixBlock,
  leerMontaje,
  moveBlock,
  moveNote,
  movePart,
  removeNote,
  removePart,
  renamePart,
  resizeNote,
  sectionsFromArrangement,
  setAfinacion,
  setBlockShape,
  setCapo,
  setNoteString,
  translateToMode,
  writtenBlock,
  type Arrangement,
} from './arrangement';
import { escribirCopia, leerCopia } from './copia-de-la-cancion';
import type { LeadNote } from './melody';
import { MAX_CAPO, parseSong, type Song } from './song';

function nota(id: string, extra: Partial<LeadNote> = {}): LeadNote {
  return { id, offset: 0, start: 0, length: 1, ...extra };
}

/** Una parte con un acorde y una nota fijada en la tercera cuerda. */
function conCuerda(): Arrangement {
  let a = addPart(EMPTY_ARRANGEMENT, 'p');
  a = addBlock(a, 'p', writtenBlock('b', 'I', 4));
  return addNote(a, 'p', nota('n', { offset: 7, start: 1, cuerda: 3 }));
}

function laNota(a: Arrangement): LeadNote {
  return a.parts[0]!.notes[0]!;
}

describe('la cuerda de una nota', () => {
  it('una nota entra con su cuerda si es una de las seis', () => {
    expect(laNota(conCuerda()).cuerda).toBe(3);
  });

  it('una cuerda que no existe no entra, y la nota sí', () => {
    for (const cuerda of [0, 7, 2.5, Number.NaN]) {
      const a = addNote(addPart(EMPTY_ARRANGEMENT, 'p'), 'p', nota('n', { cuerda }));
      expect(laNota(a)).not.toHaveProperty('cuerda');
    }
  });

  it('fijar la de una nota no toca a las demás', () => {
    const a = addNote(conCuerda(), 'p', nota('m', { start: 2 }));
    const b = setNoteString(a, 'm', 5);
    expect(b.parts[0]!.notes.map((n) => n.cuerda)).toEqual([3, 5]);
    expect(b.parts[0]!.notes[0]).toBe(a.parts[0]!.notes[0]);
  });

  it('se fija, se cambia y se suelta', () => {
    const fijada = setNoteString(conCuerda(), 'n', 1);
    expect(laNota(fijada).cuerda).toBe(1);
    const suelta = setNoteString(fijada, 'n', null);
    expect(laNota(suelta)).not.toHaveProperty('cuerda');
    expect(laNota(suelta).offset).toBe(7);
  });

  // Es lo que mira el deshacer: si no cambia nada, no se apila un paso.
  it('lo que no cambia nada devuelve el mismo montaje', () => {
    const a = conCuerda();
    expect(setNoteString(a, 'n', 3)).toBe(a);
    expect(setNoteString(a, 'no-existe', 2)).toBe(a);
    const sinCuerda = setNoteString(a, 'n', null);
    expect(setNoteString(sinCuerda, 'n', null)).toBe(sinCuerda);
  });

  // Pulsar una cuerda que no existe no es pedir que se olvide la que había.
  it('una cuerda que no existe no cambia la que había', () => {
    const a = conCuerda();
    expect(setNoteString(a, 'n', 0)).toBe(a);
    expect(setNoteString(a, 'n', 7)).toBe(a);
    expect(setNoteString(a, 'n', 1.5)).toBe(a);
  });

  it('moverla en el tiempo o estirarla la conserva', () => {
    expect(laNota(moveNote(conCuerda(), 'n', 3, 7)).cuerda).toBe(3);
    expect(laNota(resizeNote(conCuerda(), 'n', 2)).cuerda).toBe(3);
  });

  // La cuerda se eligió para esa altura: en otra puede ni llegar.
  it('cambiarla de altura la borra', () => {
    const subida = laNota(moveNote(conCuerda(), 'n', 1, 8));
    expect(subida.offset).toBe(8);
    expect(subida).not.toHaveProperty('cuerda');
    const enDiagonal = laNota(moveNote(conCuerda(), 'n', 2, 5));
    expect(enDiagonal.start).toBe(2);
    expect(enDiagonal).not.toHaveProperty('cuerda');
  });

  // Un arrastre llama a `moveNote` en cada paso: lo que cuenta es dónde acaba,
  // comparado con cómo estaba la nota al empezar el gesto.
  it('volverla a la altura de partida le devuelve la cuerda que tenía', () => {
    const dePartida = laNota(conCuerda());
    const subida = moveNote(conCuerda(), 'n', 1, 9, dePartida);
    expect(laNota(subida)).not.toHaveProperty('cuerda');
    const devuelta = laNota(moveNote(subida, 'n', 2, 7, dePartida));
    expect(devuelta).toMatchObject({ start: 2, offset: 7, cuerda: 3 });
    // Si al empezar no tenía cuerda, volver no se la inventa.
    const sinCuerda = laNota(moveNote(subida, 'n', 1, 7, { ...dePartida, cuerda: undefined }));
    expect(sinCuerda).not.toHaveProperty('cuerda');
  });

  // Ni la tonalidad ni el modo tocan las notas: la cuerda se queda.
  it('lo que no toca la nota no toca su cuerda', () => {
    expect(laNota(translateToMode(conCuerda(), 'minor')).cuerda).toBe(3);
    expect(laNota(setCapo(conCuerda(), 2)).cuerda).toBe(3);
  });

  it('se lee del lienzo guardado, y una que no es cuerda se olvida', () => {
    const leida = leerMontaje(JSON.parse(JSON.stringify(conCuerda())));
    expect(laNota(leida!).cuerda).toBe(3);

    const rara = leerMontaje({
      parts: [
        {
          id: 'p',
          name: 'P',
          blocks: [],
          notes: [
            { id: 'a', offset: 0, start: 0, length: 1, cuerda: 9 },
            { id: 'b', offset: 2, start: 1, length: 1, cuerda: '2' },
          ],
        },
      ],
    });
    expect(rara!.parts[0]!.notes).toHaveLength(2);
    expect(rara!.parts[0]!.notes.some((n) => 'cuerda' in n)).toBe(false);
  });

  it('va a la cuenta de cuarta y vuelve', () => {
    let a = addNote(conCuerda(), 'p', nota('m', { offset: 2, start: 2 }));
    a = removeNote(addNote(a, 'p', nota('x', { start: 3 })), 'x');
    const [seccion] = sectionsFromArrangement(a, 4);
    // La de sin cuerda sigue siendo una terna: lo de antes se guarda igual.
    expect(seccion?.lead).toEqual([
      [7, 1, 1, 3],
      [2, 2, 1],
    ]);

    const cancion = parseSong({ tonic: 0, mode: 'major', sections: [seccion] }, 'c')!;
    const notas = arrangementFromSong(cancion, 4).parts[0]!.notes;
    expect(notas.map((n) => n.cuerda)).toEqual([3, undefined]);
    expect(notas[1]).not.toHaveProperty('cuerda');
  });
});

describe('el capo', () => {
  it('sin decir nada no hay capo, y el montaje no lleva el campo', () => {
    expect(capoDe(EMPTY_ARRANGEMENT)).toBe(0);
    expect(EMPTY_ARRANGEMENT).not.toHaveProperty('capo');
  });

  it('se pone, se mueve y se quita', () => {
    const puesto = setCapo(EMPTY_ARRANGEMENT, 3);
    expect(capoDe(puesto)).toBe(3);
    const quitado = setCapo(puesto, 0);
    expect(capoDe(quitado)).toBe(0);
    // Quitado no deja un cero escrito: lo que no dice nada no se guarda.
    expect(quitado).not.toHaveProperty('capo');
  });

  it('lo de fuera de rango va al traste más cercano, y lo que no es un número a cero', () => {
    expect(capoDe(setCapo(EMPTY_ARRANGEMENT, 99))).toBe(MAX_CAPO);
    expect(capoDe(setCapo(EMPTY_ARRANGEMENT, -2))).toBe(0);
    expect(capoDe(setCapo(EMPTY_ARRANGEMENT, 2.6))).toBe(3);
    expect(capoDe(setCapo(setCapo(EMPTY_ARRANGEMENT, 4), Number.NaN))).toBe(0);
  });

  it('poner el que ya hay devuelve el mismo montaje', () => {
    const a = setCapo(EMPTY_ARRANGEMENT, 2);
    expect(setCapo(a, 2)).toBe(a);
    expect(setCapo(EMPTY_ARRANGEMENT, 0)).toBe(EMPTY_ARRANGEMENT);
  });

  // Cada función que rehace la lista de partes tiene que traer el capo consigo:
  // si una lo olvidara, mover una parte quitaría el capo sin decir nada.
  it('ningún cambio de las partes se lleva el capo', () => {
    let a = setCapo(conCuerda(), 5);
    a = addPart(a, 'q');
    a = addBlock(a, 'q', writtenBlock('c', 'V', 4));
    a = moveBlock(a, 'c', 'p', 0);
    a = movePart(a, 'q', 0);
    a = renamePart(a, 'p', 'Riff');
    a = fixBlock(a, 'c', 'IV');
    a = moveNote(a, 'n', 2, 9);
    a = removePart(a, 'q');
    expect(capoDe(a)).toBe(5);
  });

  it('se lee del lienzo, y uno que no es un traste vale cero', () => {
    const conCapo = leerMontaje(JSON.parse(JSON.stringify(setCapo(conCuerda(), 4))));
    expect(capoDe(conCapo!)).toBe(4);
    for (const capo of [MAX_CAPO + 1, -1, 1.5, '3', null]) {
      const leido = leerMontaje({ parts: [], capo });
      expect(leido).toEqual({ parts: [] });
    }
  });

  it('la afinación se pone y se quita, y la estándar no deja campo', () => {
    const puesta = setAfinacion(EMPTY_ARRANGEMENT, 'dropD');
    expect(afinacionDe(puesta)).toBe('dropD');
    expect(setAfinacion(puesta, 'dropD')).toBe(puesta);
    expect(setAfinacion(EMPTY_ARRANGEMENT, 'standard')).toBe(EMPTY_ARRANGEMENT);
    const quitada = setAfinacion(puesta, 'standard');
    expect(afinacionDe(quitada)).toBe('standard');
    expect(quitada).not.toHaveProperty('afinacion');
  });

  it('la afinación va con el capo: ningún cambio se la lleva, y se lee del lienzo y de la guardada', () => {
    let a = setAfinacion(setCapo(conCuerda(), 2), 'openG');
    a = addPart(a, 'q');
    a = movePart(a, 'q', 0);
    a = removePart(a, 'q');
    expect(afinacionDe(a)).toBe('openG');
    expect(capoDe(a)).toBe(2);

    const leida = leerMontaje(JSON.parse(JSON.stringify(a)));
    expect(afinacionDe(leida!)).toBe('openG');
    expect(capoDe(leida!)).toBe(2);
    expect(leerMontaje({ parts: [], afinacion: 'inventada' })).toEqual({ parts: [] });
    expect(leerMontaje({ parts: [], afinacion: 'dropC' })).toEqual({
      parts: [],
      afinacion: 'dropC',
    });

    const guardada = {
      id: 'x',
      name: 'Riff',
      tonic: 2,
      mode: 'major',
      bpm: null,
      sections: [{ name: 'A', degrees: ['I'] }],
      updatedAt: 0,
    } as const;
    expect(arrangementFromSong(guardada)).not.toHaveProperty('afinacion');
    expect(afinacionDe(arrangementFromSong({ ...guardada, afinacion: 'dropD' }))).toBe('dropD');
  });

  it('va y vuelve en la copia', () => {
    const copia = leerCopia(
      escribirCopia({
        tonic: 4,
        mode: 'major',
        bpm: 90,
        beatsPerBar: 4,
        arrangement: setCapo(conCuerda(), 2),
      }),
    );
    expect(capoDe(copia!.arrangement)).toBe(2);
    expect(laNota(copia!.arrangement).cuerda).toBe(3);
  });

  it('vuelve de una canción de la cuenta, y sin capo no aparece', () => {
    const cancion: Song = {
      id: 'c',
      name: 'Con capo',
      tonic: 0,
      mode: 'major',
      bpm: null,
      capo: 3,
      sections: [{ name: 'A', degrees: ['I'] }],
      updatedAt: 1,
    };
    expect(capoDe(arrangementFromSong(cancion, 4))).toBe(3);
    expect(arrangementFromSong({ ...cancion, capo: 0 }, 4)).not.toHaveProperty('capo');
    // Un capo roto en una canción construida a mano tampoco entra.
    expect(arrangementFromSong({ ...cancion, capo: 40 }, 4)).not.toHaveProperty('capo');
  });
});

describe('una parte con punteo y sin acordes', () => {
  function soloPunteo(): Arrangement {
    let a = addPart(EMPTY_ARRANGEMENT, 'riff', 'Riff');
    a = addNote(a, 'riff', nota('n1', { offset: -20 }));
    return addNote(a, 'riff', nota('n2', { offset: -17, start: 1, cuerda: 6 }));
  }

  it('se guarda en la cuenta, con su punteo y sin un grado', () => {
    const secciones = sectionsFromArrangement(soloPunteo(), 4);
    expect(secciones).toEqual([
      {
        name: 'Riff',
        degrees: [],
        lead: [
          [-20, 0, 1],
          [-17, 1, 1, 6],
        ],
      },
    ]);
  });

  it('y la vacía de todo sigue sin guardarse', () => {
    const a = addPart(soloPunteo(), 'vacia');
    expect(sectionsFromArrangement(a, 4).map((s) => s.name)).toEqual(['Riff']);
  });

  it('da la vuelta entera por la cuenta', () => {
    const secciones = sectionsFromArrangement(soloPunteo(), 4);
    const cancion = parseSong({ tonic: 0, mode: 'major', sections: secciones }, 'c');
    expect(cancion).not.toBeNull();
    const vuelta = arrangementFromSong(cancion!, 4);
    expect(vuelta.parts[0]!.blocks).toEqual([]);
    expect(vuelta.parts[0]!.notes.map((n) => [n.offset, n.cuerda])).toEqual([
      [-20, undefined],
      [-17, 6],
    ]);
  });
});

describe('la forma de un acorde', () => {
  const FORMA = [null, 3, 5, 5, 5, 3];

  function conAcordes(): Arrangement {
    let a = addPart(EMPTY_ARRANGEMENT, 'p');
    a = addBlock(a, 'p', writtenBlock('b', 'I', 8));
    return addBlock(a, 'p', writtenBlock('c', 'V', 4));
  }
  const elBloque = (a: Arrangement, i = 0) => a.parts[0]!.blocks[i]!;

  it('se fija en su bloque y no toca a los demás', () => {
    const a = conAcordes();
    const b = setBlockShape(a, 'b', FORMA);

    expect(elBloque(b).forma).toEqual(FORMA);
    expect(elBloque(b, 1)).toBe(elBloque(a, 1));
    // Una copia: lo que venga de fuera no se queda enganchado al montaje.
    expect(elBloque(b).forma).not.toBe(FORMA);
  });

  it('se suelta, y el bloque queda sin el campo', () => {
    const suelta = setBlockShape(setBlockShape(conAcordes(), 'b', FORMA), 'b', null);

    expect(elBloque(suelta)).not.toHaveProperty('forma');
  });

  it('lo que no cambia nada devuelve el mismo montaje', () => {
    const a = conAcordes();
    const fijada = setBlockShape(a, 'b', FORMA);

    expect(setBlockShape(a, 'b', null)).toBe(a);
    expect(setBlockShape(a, 'no-existe', FORMA)).toBe(a);
    expect(setBlockShape(fijada, 'b', [...FORMA])).toBe(fijada);
  });

  it('lo que no es una forma no entra', () => {
    const a = conAcordes();

    for (const rara of [
      [3, 2, 0],
      [0, 0, 0, 0, 0, 2.5],
      [0, 0, 0, 0, 0, 99],
      [0, 0, 0, 0, 0, -1],
    ]) {
      expect(setBlockShape(a, 'b', rara)).toBe(a);
    }
    expect(setBlockShape(a, 'b', [null, null, null, null, null, null])).toBe(a);
  });

  it('se guarda con la canción, en paralelo a los grados, y vuelve al abrirla', () => {
    const a = setBlockShape(conAcordes(), 'b', FORMA);

    const [seccion] = sectionsFromArrangement(a, 4);
    // El bloque de dos compases la lleva en los dos.
    expect(seccion?.formas).toEqual([FORMA, FORMA, null]);

    const song = parseSong(
      { title: 'x', tonic: 0, mode: 'major', bpm: 100, sections: [seccion] },
      's',
    );
    const vuelta = arrangementFromSong(song!, 4);
    expect(elBloque(vuelta).forma).toEqual(FORMA);
    expect(elBloque(vuelta).beats).toBe(8);
    expect(elBloque(vuelta, 1)).not.toHaveProperty('forma');
  });

  it('una canción sin formas se guarda sin el campo, y una forma rara se lee como ninguna', () => {
    expect(sectionsFromArrangement(conAcordes(), 4)[0]).not.toHaveProperty('formas');

    const rara = parseSong(
      {
        title: 'x',
        tonic: 0,
        mode: 'major',
        bpm: 100,
        sections: [{ name: 'Estrofa', degrees: ['I', 'V'], formas: [[1, 2], 'x32010'] }],
      },
      's',
    );
    expect(rara?.sections[0]).not.toHaveProperty('formas');
    const sinLista = parseSong(
      {
        title: 'x',
        tonic: 0,
        mode: 'major',
        bpm: 100,
        sections: [{ name: 'Estrofa', degrees: ['I'], formas: 'no' }],
      },
      's',
    );
    expect(sinLista?.sections[0]).not.toHaveProperty('formas');
  });

  it('lo guardado en el navegador la conserva, y descarta la que no lo es', () => {
    const a = setBlockShape(conAcordes(), 'b', FORMA);
    expect(elBloque(leerMontaje(JSON.parse(JSON.stringify(a)))!).forma).toEqual(FORMA);

    const crudo = JSON.parse(JSON.stringify(a)) as { parts: { blocks: { forma: unknown }[] }[] };
    crudo.parts[0]!.blocks[0]!.forma = [1, 2, 3];
    expect(elBloque(leerMontaje(crudo)!)).not.toHaveProperty('forma');
  });

  it('se va con el acorde al moverlo a otra parte', () => {
    let a = setBlockShape(conAcordes(), 'b', FORMA);
    a = addPart(a, 'q');
    a = moveBlock(a, 'b', 'q', 0);

    expect(a.parts[1]!.blocks[0]!.forma).toEqual(FORMA);
  });
});
