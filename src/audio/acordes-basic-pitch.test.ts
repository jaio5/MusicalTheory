import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { noteName, type NotaOida } from '@core/music';

import {
  MUESTREO_DE_BASIC_PITCH,
  aMuestreoDeBasicPitch,
  acordesDeLasNotas,
  crearMotorBasicPitch,
  modeloEnMemoria,
} from './acordes-basic-pitch';
import { rasguear } from './guitarra-sintetica';

const nombres = (acordes: readonly { root: Parameters<typeof noteName>[0] }[]) =>
  acordes.map((acorde) => noteName(acorde.root));

function notas(midis: readonly number[], desde: number, hasta: number): NotaOida[] {
  return midis.map((midi) => ({ midi, desde, hasta, confianza: 0.8 }));
}

describe('de las notas a los acordes escritos', () => {
  it('una progresión sale en orden, con su principio y su final', () => {
    const acordes = acordesDeLasNotas(
      [...notas([48, 52, 55, 60], 0, 2), ...notas([43, 47, 50, 55], 2, 4)],
      4,
    );

    // En la ventana del cambio suenan los dos y sale un Do con una nota más:
    // es un tramo aparte, entre el Do y el Sol.
    const primero = acordes[0]!;
    const ultimo = acordes.at(-1)!;
    expect(nombres([primero, ultimo])).toEqual(['C', 'G']);
    expect(primero.at).toBe(171);
    expect(primero.hasta).toBeGreaterThan(1500);
    expect(primero.hasta).toBeLessThanOrEqual(acordes[1]!.at);
    expect(ultimo.score).toBeGreaterThan(0.9);
  });

  it('un silencio en medio corta el acorde, y no se rellena', () => {
    const acordes = acordesDeLasNotas(
      [...notas([45, 52, 57, 60], 0, 1.5), ...notas([45, 52, 57, 60], 3, 4.5)],
      4.5,
    );

    expect(nombres(acordes)).toEqual(['A', 'A']);
    expect(acordes[0]!.hasta).toBeLessThan(2000);
    // El centro de la primera ventana que lo roza: llega antes que el acorde.
    expect(acordes[1]!.at).toBeGreaterThan(2500);
  });

  it('un acorde partido por un tramo corto de otro sigue siendo uno', () => {
    // Un Fa de una décima cae en cinco ventanas de un tercio de segundo; con
    // seis como mínimo, ese tramo se tira y el La menor de los dos lados se pega.
    const acordes = acordesDeLasNotas(
      [
        ...notas([45, 52, 57, 60], 0, 1.5),
        ...notas([41, 48, 53, 57], 1.5, 1.6),
        ...notas([45, 52, 57, 60], 1.6, 3),
      ],
      3,
      { minFrames: 6 },
    );

    expect(nombres(acordes)).toEqual(['A']);
    expect(acordes[0]!.hasta).toBeGreaterThan(2800);
  });

  it('una nota sola no escribe nada', () => {
    expect(acordesDeLasNotas(notas([57], 0, 3), 3)).toEqual([]);
  });

  it('una grabación de una sola ventana no da para ningún tramo', () => {
    expect(acordesDeLasNotas(notas([48, 52, 55], 0, 0.4), 0.4)).toEqual([]);
  });
});

describe('bajar a 22 050 Hz', () => {
  it('a esa frecuencia ya, se devuelve tal cual', () => {
    const muestras = new Float32Array(10);
    expect(aMuestreoDeBasicPitch(muestras, MUESTREO_DE_BASIC_PITCH)).toBe(muestras);
  });

  it('de 48 kHz, un La de 440 Hz sigue siendo un La, y del largo que toca', () => {
    const muestras = Float32Array.from(
      { length: 48_000 },
      (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / 48_000),
    );

    const bajada = aMuestreoDeBasicPitch(muestras, 48_000);

    expect(bajada).toHaveLength(22_050);
    // Los pasos por cero hacia arriba en un segundo son la frecuencia.
    let cruces = 0;
    for (let i = 1; i < bajada.length; i += 1) {
      if (bajada[i - 1]! < 0 && bajada[i]! >= 0) {
        cruces += 1;
      }
    }
    expect(cruces).toBeGreaterThanOrEqual(439);
    expect(cruces).toBeLessThanOrEqual(441);
    // Y no se ha quedado por el camino: el paso bajo de 9 kHz no toca 440 Hz.
    expect(Math.max(...bajada.subarray(1000))).toBeGreaterThan(0.45);
  });

  it('de menos de 22 050, se sube sin filtrar', () => {
    const muestras = Float32Array.from({ length: 160 }, (_, i) => i);

    const subida = aMuestreoDeBasicPitch(muestras, 16_000);

    expect(subida).toHaveLength(220);
    expect(subida[1]).toBeCloseTo(16_000 / 22_050);
    expect(subida.at(-1)).toBeCloseTo(219 * (16_000 / 22_050), 3);
  });
});

describe('el motor entero, con el modelo de verdad', () => {
  const carpeta = fileURLToPath(
    new URL('../../node_modules/@spotify/basic-pitch/model/', import.meta.url),
  );
  const modelo = () => {
    const pesos = readFileSync(`${carpeta}group1-shard1of1.bin`);
    return modeloEnMemoria(
      JSON.parse(readFileSync(`${carpeta}model.json`, 'utf8')),
      pesos.buffer.slice(pesos.byteOffset, pesos.byteOffset + pesos.byteLength),
    );
  };

  it('una guitarra sintética tocando Do, Sol y La menor se escribe así', async () => {
    const motor = crearMotorBasicPitch(modelo());
    const toma = rasguear(
      [
        { start: 0, beats: 4, midis: [48, 52, 55, 60, 64] },
        { start: 4, beats: 4, midis: [43, 47, 50, 55, 59, 67] },
        { start: 8, beats: 4, midis: [45, 52, 57, 60, 64] },
      ],
      { bpm: 90, antes: 0.5, pulsos: 12 },
    );

    const acordes = await motor(toma, 48_000);

    // Las tríadas, en orden. Entre una y otra cabe un tramo corto del mismo
    // acorde con una nota de más: la cola del anterior que aún suena.
    const triadas = acordes.filter((acorde) => acorde.notes.length === 3);
    expect(nombres(triadas)).toEqual(['C', 'G', 'A']);
    expect(triadas.map((acorde) => acorde.notes.includes(0))).toEqual([true, false, true]);
  }, 60_000);

  it('menos de medio segundo no llega a la red', async () => {
    const motor = crearMotorBasicPitch(modelo(), { minFrames: 1 });

    expect(await motor(new Float32Array(1000), MUESTREO_DE_BASIC_PITCH)).toEqual([]);
    expect(
      await motor(new Float32Array(1000), MUESTREO_DE_BASIC_PITCH, {
        tonalidad: { tonic: 0, mode: 'major' },
      }),
    ).toEqual([]);
  });
});
