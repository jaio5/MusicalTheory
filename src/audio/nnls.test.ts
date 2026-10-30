import { describe, expect, it } from 'vitest';

import { noteName, type PitchClass } from '@core/music';

import { puntear, rasguear, type Toma } from './guitarra-sintetica';
import { acordesConNnls, nnlsChromaOfBlock, segmentsOf, windowFor, type NnlsFrame } from './nnls';

const SAMPLE_RATE = 48_000;
const TOMA: Toma = { bpm: 90, antes: 0.5, pulsos: 8 };

/** Las posturas, cuerda a cuerda y de la sexta a la primera, en MIDI. */
const DO = [48, 52, 55, 60, 64];
const DO_CON_MI = [40, 48, 52, 55, 60, 64];
const LA_MENOR = [45, 52, 57, 60, 64];
const SOL = [43, 47, 50, 55, 59, 67];
const FA = [41, 48, 53, 57, 60, 65];

const nombre = (pc: PitchClass) => noteName(pc, 'sharp');
const notas = (acorde: { readonly notes: readonly PitchClass[] }) =>
  [...acorde.notes].map(nombre).sort();

function rasgueado(midis: readonly number[]): Float32Array {
  return rasguear([{ start: 0, beats: TOMA.pulsos, midis }], TOMA);
}

describe('acordes con croma NNLS', () => {
  it('un Do rasgueado sale Do, con sus tres notas', async () => {
    const acordes = await acordesConNnls(rasgueado(DO), SAMPLE_RATE);

    expect(acordes.length).toBeGreaterThan(0);
    for (const acorde of acordes) {
      expect(nombre(acorde.root)).toBe('C');
      // Puede salir con la séptima mayor por encima: lo que se apunta es la tríada.
      expect(notas(acorde)).toEqual(expect.arrayContaining(['C', 'E', 'G']));
      expect(acorde.score).toBeGreaterThan(0.7);
    }
  });

  it('un La menor sale menor: el quinto armónico del La no se cuela como Do sostenido', async () => {
    const acordes = await acordesConNnls(rasgueado(LA_MENOR), SAMPLE_RATE);

    expect(acordes.length).toBeGreaterThan(0);
    expect(acordes.every((a) => nombre(a.root) === 'A')).toBe(true);
    expect(acordes.some((a) => notas(a).includes('C'))).toBe(true);
    expect(acordes.some((a) => notas(a).includes('C#'))).toBe(false);
  });

  it('una nota sola no es un acorde, ni siquiera su quinta', async () => {
    // Un La 3 al aire: el diferido de picos lo lee `A5`.
    const la = puntear([{ start: 0, length: TOMA.pulsos, midi: 57 }], TOMA);
    expect(await acordesConNnls(la, SAMPLE_RATE)).toEqual([]);

    const doGrave = puntear([{ start: 0, length: TOMA.pulsos, midi: 48 }], TOMA);
    expect(await acordesConNnls(doGrave, SAMPLE_RATE)).toEqual([]);
  });

  it('Do con Mi abajo tiene Mi en el bajo, y sigue siendo Do', async () => {
    const senal = rasgueado(DO_CON_MI);
    const ventana = senal.subarray(SAMPLE_RATE, SAMPLE_RATE + windowFor(SAMPLE_RATE));

    const lectura = nnlsChromaOfBlock(ventana, SAMPLE_RATE);
    expect(lectura.bass).toBe(4);
    // El croma de bajo lo gana el Do, que suena dos veces: el bajo no sale de ahí.
    expect(lectura.bassChroma[4]).toBeGreaterThan(0);

    const acordes = await acordesConNnls(senal, SAMPLE_RATE);
    expect(acordes.length).toBeGreaterThan(0);
    expect(acordes.every((a) => nombre(a.root) === 'C')).toBe(true);
  });

  it('una progresión sale en orden', async () => {
    const toma: Toma = { bpm: 90, antes: 0.5, pulsos: 16 };
    const senal = rasguear(
      [DO, SOL, LA_MENOR, FA].map((midis, i) => ({ start: i * 4, beats: 4, midis })),
      toma,
    );

    const acordes = await acordesConNnls(senal, SAMPLE_RATE);
    const raices = acordes.map((a) => nombre(a.root)).filter((r, i, todas) => r !== todas[i - 1]);
    expect(raices).toEqual(['C', 'G', 'A', 'F']);
    // Con su instante, en orden.
    expect(acordes.map((a) => a.at)).toEqual([...acordes.map((a) => a.at)].sort((a, b) => a - b));
  });

  it('el silencio y lo demasiado corto no dan nada', async () => {
    expect(await acordesConNnls(new Float32Array(1000), SAMPLE_RATE)).toEqual([]);
    const sala = Float32Array.from({ length: 3 * SAMPLE_RATE }, (_, i) => Math.sin(i) * 0.001);
    expect(await acordesConNnls(sala, SAMPLE_RATE)).toEqual([]);
  });

  it('el perfil y la compresión se pueden barrer desde fuera', async () => {
    const senal = rasgueado(DO);
    const lineal = await acordesConNnls(senal, SAMPLE_RATE, {
      harmonicDecay: 0.6,
      compression: 1,
    });
    expect(lineal.some((a) => nombre(a.root) === 'C')).toBe(true);
  });

  it('la ventana dura lo mismo a otras frecuencias de muestreo', () => {
    expect(windowFor(48_000)).toBe(16_384);
    expect(windowFor(44_100)).toBe(16_384);
    expect(windowFor(16_000)).toBe(4096);
  });
});

describe('de las ventanas a los acordes', () => {
  const C = { root: 0 as PitchClass, notes: [0, 4, 7] as PitchClass[] };
  const G = { root: 7 as PitchClass, notes: [7, 11, 2] as PitchClass[] };
  const ventana = (at: number, chord: typeof C | null, score = 0.9): NnlsFrame => ({
    at,
    chord,
    score: chord === null ? 0 : score,
    margin: chord === null ? 0 : 0.1,
  });

  it('una ventana suelta de otro acorde la corrige la secuencia', () => {
    const acordes = segmentsOf([
      ventana(0, C),
      ventana(100, C),
      ventana(200, G, 0.75),
      ventana(300, C),
      ventana(400, C),
    ]);
    expect(acordes).toHaveLength(1);
    expect(acordes[0]).toMatchObject({ root: 0, at: 0, score: 0.9 });
  });

  it('un acorde corto entre dos iguales no los parte en dos', () => {
    // Separados por un silencio, la secuencia no puede tapar el hueco; el tramo
    // de una ventana se cae, y los dos Do seguidos se apuntan una vez.
    const acordes = segmentsOf([
      ventana(0, C),
      ventana(100, C),
      ventana(200, null),
      ventana(300, G),
      ventana(400, null),
      ventana(500, C),
      ventana(600, C),
    ]);
    expect(acordes.map((a) => a.root)).toEqual([0]);
  });

  it('dos acordes que duran salen los dos, el segundo en su instante', () => {
    const acordes = segmentsOf([
      ventana(0, C),
      ventana(100, C),
      ventana(200, C),
      ventana(300, G),
      ventana(400, G),
      ventana(500, G),
    ]);
    expect(acordes.map((a) => [a.root, a.at])).toEqual([
      [0, 0],
      [7, 300],
    ]);
  });
});
