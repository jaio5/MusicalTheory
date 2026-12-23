import { beforeEach, describe, expect, it } from 'vitest';

import { EMPTY_ARRANGEMENT, pitchClassFromName, type CapturedChord } from '@core/music';

import { useArrangementStore } from './arrangement-store';
import { escribirUnaGrabacion } from './escribir-una-grabacion';
import { hechosDeComponer } from './hechos-de-componer';
import { useSessionStore } from './session-store';

const C = pitchClassFromName('C');
const G = pitchClassFromName('G');

/** Do, Sol y Do, dos segundos cada uno, empezando medio segundo dentro. */
const ACORDES: CapturedChord[] = [
  { root: C, notes: [0, 4, 7], at: 500 },
  { root: G, notes: [7, 11, 2], at: 2500 },
  { root: C, notes: [0, 4, 7], at: 4500 },
];

/** Un análisis cada 50 ms que suena, con nota o sin ella. */
function analisis(desde: number, cuantos: number, midi: number | null) {
  return Array.from({ length: cuantos }, (_, i) => ({
    at: desde + i * 50,
    midi,
    clarity: midi === null ? 0 : 0.98,
    rms: 0.05,
  }));
}

/** Una escala de Do, una negra a 120 cada nota, empezando a los 300 ms. */
const ESCALA = [60, 62, 64, 65, 67, 69, 71, 72].flatMap((midi, i) =>
  analisis(300 + i * 500, 10, midi),
);

function partes() {
  return useArrangementStore.getState().arrangement.parts;
}

beforeEach(() => {
  useSessionStore.getState().actions.reset();
  useSessionStore.getState().actions.setTempo(120, 4);
  useArrangementStore.getState().actions.replace(EMPTY_ARRANGEMENT);
});

/**
 * **Una grabación que se sube entra como una toma** (adr/0229): sale sola si es
 * rasgueo o punteo y en qué tonalidad, y el compás uno es el primer sonido.
 */
describe('escribir una grabacion', () => {
  it('unos acordes entran como acordes, con la tonalidad que sale de ellos', () => {
    const escrita = escribirUnaGrabacion(
      { chords: ACORDES, fotogramas: analisis(500, 120, null), dura: 6500 },
      { nombre: 'ensayo' },
    );

    expect(escrita.papel).toBe('ritmica');
    expect(escrita.deducida).toEqual({ tonic: C, mode: 'major' });
    expect(useSessionStore.getState().pinnedKey).toEqual({ tonic: C, mode: 'major' });
    expect(partes()).toHaveLength(1);
    expect(partes()[0]!.name).toBe('ensayo');
    expect(partes()[0]!.blocks.map((bloque) => bloque.degree)).toEqual(['I', 'V', 'I']);
    // El primero empieza en el compás uno aunque el fichero tuviera silencio
    // delante: dos segundos a 120 son un compás entero, no tres pulsos y medio.
    expect(partes()[0]!.blocks.map((bloque) => bloque.beats)).toEqual([4, 4, 4]);
  });

  it('un punteo entra como notas, con la tonalidad de sus notas y desde su primer sonido', () => {
    const escrita = escribirUnaGrabacion(
      { chords: [], fotogramas: ESCALA, dura: 4500 },
      { nombre: 'solo' },
    );

    expect(escrita.papel).toBe('punteo');
    expect(escrita.deducida).toEqual({ tonic: C, mode: 'major' });
    expect(partes()[0]!.blocks).toEqual([]);
    expect(partes()[0]!.notes).toHaveLength(8);
    expect(partes()[0]!.notes[0]!.start).toBe(0);
  });

  it('con la tonalidad fijada manda la fijada, y no se dice que saliera de aqui', () => {
    useSessionStore.getState().actions.pinKey({ tonic: G, mode: 'major' });

    const escrita = escribirUnaGrabacion(
      { chords: ACORDES, fotogramas: [], dura: 6500 },
      { nombre: 'ensayo' },
    );

    expect(escrita.deducida).toBeNull();
    expect(useSessionStore.getState().pinnedKey).toEqual({ tonic: G, mode: 'major' });
    expect(partes()[0]!.blocks.map((bloque) => bloque.degree)).toEqual(['IV', 'I', 'IV']);
  });

  it('se puede leer como lo otro, diciendolo', () => {
    const oida = { chords: ACORDES, fotogramas: ESCALA, dura: 6500 };

    expect(escribirUnaGrabacion(oida, { nombre: 'a', papel: 'ritmica' }).papel).toBe('ritmica');
    expect(partes()[0]!.blocks.length).toBeGreaterThan(0);
    expect(escribirUnaGrabacion(oida, { nombre: 'b', papel: 'punteo' }).papel).toBe('punteo');
    expect(partes()[1]!.notes.length).toBeGreaterThan(0);
  });

  it('sin acordes que leer lo dice, y no fija ni escribe nada', () => {
    const escrita = escribirUnaGrabacion(
      { chords: [], fotogramas: [], dura: 3000 },
      { nombre: 'x' },
    );

    expect(escrita).toEqual({
      partId: null,
      partIds: [],
      papel: 'ritmica',
      bpm: 120,
      deducida: null,
      aviso: 'No he podido leer ni un acorde de la grabación.',
    });
    expect(useSessionStore.getState().pinnedKey).toBeNull();
    expect(partes()).toHaveLength(0);
  });

  it('leida como punteo sin una nota, lo dice en sus terminos', () => {
    const escrita = escribirUnaGrabacion(
      { chords: ACORDES, fotogramas: analisis(0, 40, null), dura: 3000 },
      { nombre: 'x', papel: 'punteo' },
    );

    expect(escrita.aviso).toBe('No he podido leer ni una nota de la grabación.');
    expect(escrita.partId).toBeNull();
  });

  it('con tonalidad pero sin nada escrito no se da por deducida', () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });

    const escrita = escribirUnaGrabacion(
      { chords: [], fotogramas: [], dura: 3000 },
      { nombre: 'x', papel: 'punteo' },
    );

    expect(escrita.partId).toBeNull();
    expect(escrita.deducida).toBeNull();
  });

  it('con tonalidad y sin un acorde, lo dice y no escribe', () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });

    const escrita = escribirUnaGrabacion(
      { chords: [], fotogramas: analisis(0, 40, null), dura: 3000 },
      { nombre: 'x' },
    );

    expect(escrita.papel).toBe('ritmica');
    expect(escrita.partId).toBeNull();
    expect(escrita.aviso).toMatch(/No he podido leer ni un acorde/);
  });

  /**
   * **El tempo que salió del audio** (adr/0230): se escribe contra él y, si ha
   * entrado algo, se queda como el de la canción.
   */
  it('con el tempo del audio se escribe contra el, y se queda puesto', () => {
    const escrita = escribirUnaGrabacion(
      { chords: ACORDES, fotogramas: [], dura: 6500 },
      { nombre: 'ensayo', bpm: 60 },
    );

    expect(escrita.bpm).toBe(60);
    expect(useSessionStore.getState().bpm).toBe(60);
    // Dos segundos a 60 son dos pulsos, no los cuatro que serían a 120.
    expect(partes()[0]!.blocks.map((bloque) => bloque.beats)).toEqual([2, 2, 2]);
  });

  it('un tempo fuera de lo que se puede marcar se recorta', () => {
    const escrita = escribirUnaGrabacion(
      { chords: ACORDES, fotogramas: [], dura: 6500 },
      { nombre: 'ensayo', bpm: 1000 },
    );

    expect(escrita.bpm).toBe(300);
  });

  it('si no entra nada, el tempo de la cancion no se toca', () => {
    escribirUnaGrabacion({ chords: [], fotogramas: [], dura: 3000 }, { nombre: 'x', bpm: 60 });
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    escribirUnaGrabacion({ chords: [], fotogramas: [], dura: 3000 }, { nombre: 'x', bpm: 60 });

    expect(useSessionStore.getState().bpm).toBe(120);
  });

  it('los acordes de un fichero no cuentan como oidos por el micro', () => {
    const hechos: string[] = [];
    const baja = hechosDeComponer.suscribir((hecho) => hechos.push(hecho));

    escribirUnaGrabacion({ chords: ACORDES, fotogramas: [], dura: 6500 }, { nombre: 'ensayo' });
    baja();

    expect(hechos).not.toContain('oido');
  });
});

/**
 * **Una capa trae su cuenta** (adr/0290): se sabe en qué milisegundo cae el
 * compás uno y no hay que suponerlo.
 */
describe('con el compás uno dicho', () => {
  it('los acordes se cuadran desde ahí y no desde el primero', () => {
    // El compás uno, un segundo antes del primer acorde: a 120, dos pulsos.
    escribirUnaGrabacion(
      { chords: ACORDES, fotogramas: analisis(500, 120, null), dura: 6500 },
      { nombre: 'Capa 1', empiezaEn: -500 },
    );

    // Los bloques no tienen silencio: el primero llena también los dos pulsos de antes.
    expect(partes()[0]!.blocks.map((bloque) => [bloque.degree, bloque.beats])).toEqual([
      ['I', 6],
      ['V', 4],
      ['I', 4],
    ]);
  });

  it('un punteo cuenta sus pulsos desde ahí', () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    escribirUnaGrabacion(
      { chords: [], fotogramas: ESCALA, dura: 4500 },
      { nombre: 'Capa 1', papel: 'punteo', empiezaEn: -700 },
    );

    // La primera nota suena un segundo después del compás uno: en el pulso dos.
    expect(
      partes()[0]!
        .notes.slice(0, 3)
        .map((nota) => nota.start),
    ).toEqual([2, 3, 4]);
  });
});
