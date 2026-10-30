import { describe, expect, it } from 'vitest';

import {
  chromaOfWeights,
  hannLobe,
  logSpectrum,
  nnlsSolve,
  noteDictionary,
  projectOnDictionary,
  subtractBackground,
} from './nnls';

const REJILLA = { sampleRate: 48_000, fftSize: 16_384 } as const;

/** `AᵀA` y `Aᵀy` de una matriz pequeña escrita por filas. */
function normales(a: readonly (readonly number[])[], y: readonly number[]) {
  const columnas = a[0]!.length;
  const gram = Array.from({ length: columnas }, (_, i) =>
    Float64Array.from({ length: columnas }, (_, j) =>
      a.reduce((suma, fila) => suma + fila[i]! * fila[j]!, 0),
    ),
  );
  const aty = Float64Array.from({ length: columnas }, (_, i) =>
    a.reduce((suma, fila, k) => suma + fila[i]! * y[k]!, 0),
  );
  return { gram, aty };
}

describe('el lóbulo de la ventana de Hann', () => {
  it('vale uno encima, la mitad a una casilla y nada pasadas dos', () => {
    expect(hannLobe(0)).toBe(1);
    expect(hannLobe(1)).toBe(0.5);
    expect(hannLobe(-1)).toBe(0.5);
    expect(hannLobe(2.5)).toBe(0);
  });

  it('cae sin saltos entre medias', () => {
    expect(hannLobe(0.5)).toBeCloseTo(0.8488, 3);
    expect(hannLobe(0.999_999)).toBeCloseTo(0.5, 4);
    expect(hannLobe(1.5)).toBeLessThan(hannLobe(1));
  });
});

describe('el diccionario de notas', () => {
  const diccionario = noteDictionary(REJILLA);

  it('va del Mi grave al Mi 6, con tres casillas por semitono y uno de margen', () => {
    expect(diccionario.notes[0]).toBe(40);
    expect(diccionario.notes.at(-1)).toBe(88);
    expect(diccionario.binEdges).toHaveLength((88 - 40 + 2) * 3 + 1);
  });

  it('cada nota pesa uno en su fundamental y su octava pesa lo que cae el perfil', () => {
    // La casilla de la fundamental de la nota j está en (j + 1) · 3: un semitono de margen.
    const la = diccionario.notes.indexOf(57);
    const columna = new Map(diccionario.columns[la]);
    expect(columna.get((la + 1) * 3)).toBeCloseTo(1, 6);
    expect(columna.get((la + 1 + 12) * 3)).toBeCloseTo(0.8, 6);
  });

  it('el perfil lo decide quien llama', () => {
    const otro = noteDictionary({
      ...REJILLA,
      harmonicDecay: 0.5,
      lowestNote: 57,
      highestNote: 69,
    });
    const columna = new Map(otro.columns[0]);
    expect(columna.get(3 + 12 * 3)).toBeCloseTo(0.5, 6);
  });

  it('AᵀA es simétrica y su diagonal es la energía de cada perfil', () => {
    const { gram, columns } = diccionario;
    expect(gram[3]![10]).toBeCloseTo(gram[10]![3]!, 9);
    const energia = columns[5]!.reduce((suma, [, v]) => suma + v * v, 0);
    expect(gram[5]![5]).toBeCloseTo(energia, 9);
  });
});

describe('el espectro en la rejilla logarítmica', () => {
  const diccionario = noteDictionary(REJILLA);

  it('cada casilla se queda con lo más alto que cae dentro', () => {
    const espectro = new Float32Array(8192);
    // Un pico estrecho en mitad de una casilla ancha del agudo: la media lo perdería.
    const [desde, hasta] = diccionario.binEdges.at(-10)!;
    espectro[Math.round((desde + hasta) / 2)] = 1;
    const log = logSpectrum(espectro, diccionario);
    expect(log[diccionario.binEdges.length - 10]).toBe(1);
    expect(log[0]).toBe(0);
  });

  it('en el grave interpola entre casillas de la FFT', () => {
    const espectro = Array.from({ length: 8192 }, (_, i) => i);
    const log = logSpectrum(espectro, diccionario);
    // Una rampa: lo más alto de cada casilla es su borde de arriba.
    expect(log[0]).toBeCloseTo(diccionario.binEdges[0]![1], 9);
  });

  it('quitar el fondo deja los picos y pone a cero lo que está por debajo de la media', () => {
    const plano = new Float64Array(50).fill(1);
    plano[25] = 4;
    const limpio = subtractBackground(plano, 3);
    expect(limpio[25]).toBeCloseTo(4 - 10 / 7, 9);
    expect(limpio[24]).toBe(0);
    expect(limpio[0]).toBe(0);
  });
});

describe('mínimos cuadrados no negativos', () => {
  it('recupera unos pesos positivos que explican el espectro entero', () => {
    const a = [
      [1, 0, 0],
      [0.5, 1, 0],
      [0.25, 0.5, 1],
      [0, 0.25, 0.5],
    ];
    const pesos = [2, 0, 1];
    const y = a.map((fila) => fila.reduce((suma, v, j) => suma + v * pesos[j]!, 0));
    const { gram, aty } = normales(a, y);
    const x = nnlsSolve(gram, aty, { tolerance: 1e-12, maxSweeps: 2000 });
    expect([...x].map((v) => Number(v.toFixed(6)))).toEqual([2, 0, 1]);
  });

  it('no pone pesos negativos aunque mínimos cuadrados a secas los pondría', () => {
    // Sin la condición, la solución exacta es x = (1, −1): la segunda columna
    // «resta» lo que la primera pone de más.
    const a = [
      [1, 0],
      [1, 1],
    ];
    const { gram, aty } = normales(a, [1, 0]);
    const x = nnlsSolve(gram, aty, { tolerance: 1e-12, maxSweeps: 1000 });
    expect(x[1]).toBe(0);
    expect(x[0]).toBeCloseTo(0.5, 9);
  });

  it('una columna vacía no se toca, y sin nada que explicar todo es cero', () => {
    const a = [
      [1, 0],
      [0, 0],
    ];
    const { gram, aty } = normales(a, [0, 0]);
    expect([...nnlsSolve(gram, aty)]).toEqual([0, 0]);
    const lleno = normales(a, [3, 0]);
    expect([...nnlsSolve(lleno.gram, lleno.aty)]).toEqual([3, 0]);
  });

  it('se para en las vueltas que se le digan aunque no haya convergido', () => {
    const a = [
      [1, 0.9],
      [0.9, 1],
    ];
    const { gram, aty } = normales(a, [1, 1]);
    const una = nnlsSolve(gram, aty, { maxSweeps: 1 });
    const muchas = nnlsSolve(gram, aty, { maxSweeps: 5000, tolerance: 1e-12 });
    expect(una[0]).not.toBeCloseTo(muchas[0]!, 3);
    expect(muchas[0]).toBeCloseTo(1 / 1.9, 6);
  });

  it('el espectro de una nota del diccionario se explica con esa nota sola', () => {
    const diccionario = noteDictionary(REJILLA);
    const la = diccionario.notes.indexOf(45);
    const espectro = new Float64Array(diccionario.binEdges.length);
    for (const [i, v] of diccionario.columns[la]!) {
      espectro[i] = 2 * v;
    }
    const x = nnlsSolve(diccionario.gram, projectOnDictionary(diccionario, espectro), {
      tolerance: 1e-9,
      maxSweeps: 2000,
    });
    expect(x[la]).toBeCloseTo(2, 3);
    expect(Math.max(...x.filter((_, j) => j !== la))).toBeLessThan(0.01);
  });
});

describe('de los pesos a los cromas', () => {
  const notas = [40, 48, 52, 55, 60, 64, 70, 75, 80];

  it('el croma suma por clase y el bajo es la nota más grave que pesa algo', () => {
    // Do con Mi abajo: el Do pesa más, pero el bajo es el Mi.
    const pesos = Float64Array.from([0.4, 1, 0.5, 0.6, 1, 0.5, 0, 0, 0]);
    const { chroma, bassChroma, bass } = chromaOfWeights(notas, pesos);
    expect(bass).toBe(4);
    expect(chroma[0]).toBe(1);
    expect(chroma[4]).toBeCloseTo(1.4 / 2, 9);
    // En el croma de bajo manda el Do, que suena dos veces: por eso el bajo no sale de ahí.
    expect(bassChroma[0]).toBe(1);
    expect(bassChroma[4]).toBeCloseTo(0.9 / (1 + 1 / 3), 9);
  });

  it('lo agudo cuenta cada vez menos y desde Sol 5 nada', () => {
    const pesos = Float64Array.from([0, 0, 0, 0, 1, 0, 0, 1, 1]);
    const { chroma } = chromaOfWeights(notas, pesos);
    expect(chroma[0]).toBe(1);
    // 75 es un Re sostenido: medio camino entre Si 4 y Sol 5.
    expect(chroma[3]).toBeCloseTo(0.5, 9);
    // 80 es un Sol sostenido 5: ya no vota.
    expect(chroma[8]).toBe(0);
  });

  it('una nota floja no es el bajo aunque sea la más grave', () => {
    const pesos = Float64Array.from([0.05, 1, 0, 0, 0, 0, 0, 0, 0]);
    expect(chromaOfWeights(notas, pesos).bass).toBe(0);
  });

  it('sin nada en el registro grave no hay bajo, y sin nada no hay croma', () => {
    const agudas = Float64Array.from([0, 0, 0, 0, 0, 0, 1, 0, 0]);
    const soloAgudas = chromaOfWeights(notas, agudas);
    expect(soloAgudas.bass).toBeNull();
    expect(soloAgudas.bassChroma.every((v) => v === 0)).toBe(true);

    const nada = chromaOfWeights(notas, new Float64Array(notas.length));
    expect(nada.bass).toBeNull();
    expect(nada.chroma.every((v) => v === 0)).toBe(true);
  });

  it('solo lo que está por encima del croma no cuenta para el bajo', () => {
    const soloArriba = chromaOfWeights(notas, Float64Array.from([0, 0, 0, 0, 0, 0, 0, 0, 1]));
    expect(soloArriba.bass).toBeNull();
  });
});
