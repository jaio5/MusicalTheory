import { describe, expect, it } from 'vitest';

import { noteName, type PitchClass } from '@core/music';

import {
  chordsOfRecording,
  confianzaDelTramo,
  costesDeCambiar,
  elegirLaSecuencia,
  ESPECIES_DEL_DIFERIDO,
  estadosDe,
  PARA_UNA_MEZCLA,
  pegarSubconjuntos,
} from './offline-chords';

const SAMPLE_RATE = 48_000;

/**
 * Una guitarra de mentira: las notas del acorde con sus tres primeros armónicos
 * y un decaimiento, que es lo que hace una cuerda pulsada.
 */
function rasguear(hz: readonly number[], segundos: number, ruido = 0.002): Float32Array {
  const n = Math.round(segundos * SAMPLE_RATE);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / SAMPLE_RATE;
    const decae = Math.exp(-t * 0.8);
    let v = 0;
    for (const f of hz) {
      v += Math.sin(2 * Math.PI * f * t);
      v += 0.4 * Math.sin(2 * Math.PI * 2 * f * t);
      v += 0.2 * Math.sin(2 * Math.PI * 3 * f * t);
    }
    // Ruido de sala, para que el suelo no sea exactamente cero.
    x[i] = (v / hz.length) * 0.3 * decae + (Math.random() - 0.5) * ruido;
  }
  return x;
}

function silencio(segundos: number, ruido = 0.002): Float32Array {
  const n = Math.round(segundos * SAMPLE_RATE);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    x[i] = (Math.random() - 0.5) * ruido;
  }
  return x;
}

function pegar(...trozos: readonly Float32Array[]): Float32Array {
  const total = trozos.reduce((n, t) => n + t.length, 0);
  const x = new Float32Array(total);
  let i = 0;
  for (const t of trozos) {
    x.set(t, i);
    i += t.length;
  }
  return x;
}

/** Las frecuencias de un acorde, en la octava en la que suena una guitarra. */
const Am = [220, 261.63, 329.63];
const F = [174.61, 220, 261.63];
const C = [130.81, 164.81, 196];
const G = [196, 246.94, 293.66];

const nombres = (acordes: readonly { root: PitchClass }[]) =>
  acordes.map((a) => noteName(a.root, 'sharp'));

describe('analizar una grabación entera', () => {
  it('una grabación demasiado corta no da nada', () => {
    expect(chordsOfRecording(new Float32Array(1000), { sampleRate: SAMPLE_RATE })).toEqual([]);
  });

  it('el silencio no inventa acordes', () => {
    expect(chordsOfRecording(silencio(3), { sampleRate: SAMPLE_RATE })).toEqual([]);
  });

  it('saca la fundamental de un acorde sostenido', () => {
    const acordes = chordsOfRecording(rasguear(Am, 2.5), { sampleRate: SAMPLE_RATE });

    expect(acordes.length).toBeGreaterThan(0);
    expect(noteName(acordes[0]!.root, 'sharp')).toBe('A');
  });

  it('una progresión sale en orden y sin repetir el mismo acorde', () => {
    const grabacion = pegar(rasguear(Am, 2), rasguear(F, 2), rasguear(C, 2), rasguear(G, 2));

    const acordes = chordsOfRecording(grabacion, {
      sampleRate: SAMPLE_RATE,
      key: { tonic: 9 as PitchClass, mode: 'minor' },
    });

    // Ventanas seguidas con el mismo acorde son un acorde: si esto fallara,
    // saldrían treinta.
    expect(acordes.length).toBeLessThanOrEqual(8);
    expect(nombres(acordes)).toContain('A');
    // Y en orden: el primero empieza antes que el último.
    expect(acordes[0]!.at).toBeLessThan(acordes[acordes.length - 1]!.at);
  });

  it('un silencio en medio corta, y no se arrastra el acorde de antes', () => {
    const grabacion = pegar(rasguear(Am, 2), silencio(1.5), rasguear(G, 2));

    const acordes = chordsOfRecording(grabacion, { sampleRate: SAMPLE_RATE });
    const dosSegundos = 2000;

    // Hay acordes a los dos lados del silencio, y ninguno justo en medio.
    expect(acordes.some((a) => a.at < dosSegundos)).toBe(true);
    expect(acordes.some((a) => a.at > 3400)).toBe(true);
  });

  it('el instante que devuelve cae dentro del acorde, no al principio de todo', () => {
    const grabacion = pegar(silencio(1), rasguear(Am, 2.5));

    const acordes = chordsOfRecording(grabacion, { sampleRate: SAMPLE_RATE });

    expect(acordes[0]!.at).toBeGreaterThan(700);
    expect(acordes[0]!.at).toBeLessThan(2500);
  });

  it('mide el ruido de la sala en vez de creerse un umbral fijo', () => {
    // La misma grabación con diez veces más ruido de fondo sigue dando el mismo
    // acorde. Con un umbral escrito en un fichero, o se cuela la sala o se pierde
    // la guitarra, según el ampli.
    const limpia = chordsOfRecording(pegar(silencio(1, 0.001), rasguear(Am, 2.5, 0.001)), {
      sampleRate: SAMPLE_RATE,
    });
    const sucia = chordsOfRecording(pegar(silencio(1, 0.01), rasguear(Am, 2.5, 0.01)), {
      sampleRate: SAMPLE_RATE,
    });

    expect(noteName(limpia[0]!.root, 'sharp')).toBe('A');
    expect(noteName(sucia[0]!.root, 'sharp')).toBe('A');
  });
});

/** El ajuste para grabaciones con más cosas que una guitarra (`PARA_UNA_MEZCLA`). */
describe('para una mezcla', () => {
  // Un Do con su séptima mayor sonando encima, como una voz que pasa por el Si.
  const doConUnaVozEncima = rasguear([...C, 493.88], 2);

  it('de serie, una nota de fuera encima del acorde lo escribe con séptima', () => {
    const [acorde] = chordsOfRecording(doConUnaVozEncima, { sampleRate: SAMPLE_RATE });
    expect(acorde!.notes).toHaveLength(4);
  });

  it('con el ajuste solo se elige entre mayores y menores: sale la tríada', () => {
    const [acorde] = chordsOfRecording(doConUnaVozEncima, {
      sampleRate: SAMPLE_RATE,
      ...PARA_UNA_MEZCLA,
    });
    expect(acorde!.root).toBe(0);
    expect([...acorde!.notes].sort((a, b) => a - b)).toEqual([0, 4, 7]);
  });
});

describe('lo que dura menos que el mínimo', () => {
  it('no se escribe', () => {
    const acordes = chordsOfRecording(rasguear(Am, 2.5), {
      sampleRate: SAMPLE_RATE,
      minFrames: 1000,
    });

    expect(acordes).toEqual([]);
  });
});

describe('la tonalidad ayuda a decidir', () => {
  /**
   * Lo que el motor en vivo no puede hacer: elegir la secuencia entera sabiendo
   * qué encadenados existen en esa tonalidad. Con el mismo audio, saber la
   * tonalidad no puede empeorar el resultado.
   */
  it('con tonalidad no salen más acordes que sin ella', () => {
    const grabacion = pegar(rasguear(Am, 1.5), rasguear(F, 1.5), rasguear(C, 1.5));

    const sinTono = chordsOfRecording(grabacion, { sampleRate: SAMPLE_RATE });
    const conTono = chordsOfRecording(grabacion, {
      sampleRate: SAMPLE_RATE,
      key: { tonic: 9 as PitchClass, mode: 'minor' },
    });

    // Menos o igual: los pesos del grafo pegan los trozos que el espectro parte,
    // nunca al revés.
    expect(conTono.length).toBeLessThanOrEqual(sinTono.length);
  });
});

describe('un acorde partido por un silencio', () => {
  /**
   * Dos tramos del mismo acorde separados solo por uno que se ha caído son el
   * mismo acorde: se pegan en vez de salir dos veces. Pasa al rasguear el mismo
   * acorde dos veces seguidas, que es la mitad de lo que hace una guitarra.
   */
  it('se pega en vez de salir dos veces', () => {
    const audio = pegar(rasguear(Am, 2), silencio(1), rasguear(Am, 2));

    const acordes = chordsOfRecording(audio, { sampleRate: SAMPLE_RATE });

    expect(nombres(acordes)).toEqual(['A']);
  });
});

/**
 * **Lo que sale de una grabación tiene que llevar su duda, como lo que se oye en
 * vivo.** No la llevaba: este camino usaba `bestChord`, que contesta el acorde a
 * secas, y todo lo analizado en diferido llegaba al lienzo como una certeza. Se
 * notaba tocando: analizar un trozo lo escribía sin un solo «?».
 */
describe('lo analizado en diferido llega con su duda', () => {
  it('cada acorde trae lo que se parecia y lo que le saco al segundo', () => {
    const acordes = chordsOfRecording(rasguear(Am, 2.5), { sampleRate: SAMPLE_RATE });

    expect(acordes.length).toBeGreaterThan(0);
    for (const acorde of acordes) {
      expect(acorde.score).toBeGreaterThan(0);
      expect(acorde.margin).toBeGreaterThanOrEqual(0);
    }
  });

  /**
   * Un acorde que se sostiene pasa por muchas ventanas, y la del tramo que peor
   * lo tuvo es la que manda: quedarse con la mejor esconde la duda donde hay que
   * preguntar.
   */
  it('la confianza del tramo no es mejor que la de su peor ventana', () => {
    const grabacion = pegar(rasguear(Am, 2), rasguear(F, 2), rasguear(C, 2), rasguear(G, 2));
    const acordes = chordsOfRecording(grabacion, { sampleRate: SAMPLE_RATE });

    // Ninguno puede salir con un parecido perfecto: una guitarra de verdad —y
    // esta de mentira, con sus armónicos— nunca da un croma calcado.
    for (const acorde of acordes) {
      expect(acorde.score).toBeLessThan(1);
    }
  });
});

/**
 * La regla de qué ventanas cuentan, probada a mano.
 *
 * Con audio no se puede provocar a voluntad el caso que importa —un tramo que la
 * programación dinámica extiende por encima de ventanas que oyeron otra cosa—,
 * así que las ventanas se escriben aquí.
 */
describe('qué ventanas cuentan para la confianza de un tramo', () => {
  const laM = { root: 9 as PitchClass, notes: [9, 1, 4] as PitchClass[] };
  const doM = { root: 0 as PitchClass, notes: [0, 4, 7] as PitchClass[] };

  it('solo las que oyeron ese acorde por su cuenta, y la peor de ellas', () => {
    const ventanas = [
      { at: 0, chord: laM, score: 0.95, margin: 0.4 },
      // Esta oyó otra cosa: su puntuación habla de *ese otro* acorde, así que
      // meterla en la cuenta sería medir con la regla de otro.
      { at: 100, chord: doM, score: 0.99, margin: 0.9 },
      { at: 200, chord: laM, score: 0.82, margin: 0.05 },
    ];

    expect(confianzaDelTramo(ventanas, { chord: laM, from: 0, largo: 3 })).toEqual({
      score: 0.82,
      margin: 0.05,
    });
  });

  /**
   * Un tramo que ninguna ventana oyó lo puso la vecindad y no el sonido. Es la
   * duda máxima, y sale marcado con «?» en el lienzo: que es lo que es.
   */
  it('un tramo que nadie oyo se apunta con la duda maxima', () => {
    const ventanas = [
      { at: 0, chord: doM, score: 0.9, margin: 0.3 },
      { at: 100, chord: null, score: 0, margin: 0 },
    ];

    expect(confianzaDelTramo(ventanas, { chord: laM, from: 0, largo: 2 })).toEqual({
      score: 0,
      margin: 0,
    });
  });
});

/**
 * El pegado de un acorde leído a ratos con una nota de más o de menos, con los
 * acordes escritos a mano: con audio no se elige qué ventana pierde la tercera.
 */
describe('pegar un acorde que se lee a ratos con otra cifra', () => {
  const acorde = (root: number, notes: readonly number[], at: number, score = 0.9) => ({
    root: root as PitchClass,
    notes: notes as PitchClass[],
    at,
    score,
    margin: score / 10,
  });
  const cifras = (acordes: readonly { root: PitchClass; notes: readonly PitchClass[] }[]) =>
    acordes.map((a) => `${noteName(a.root, 'sharp')}:${a.notes.join(',')}`);

  it('C# y C#5 son el mismo acorde, y queda la cifra que más dura', () => {
    // C# 4 s, C#5 1 s, C# 3 s: el C# suma 7 y gana.
    const pegados = pegarSubconjuntos(
      [
        acorde(1, [1, 5, 8], 0, 0.9),
        acorde(1, [1, 8], 4000, 0.8),
        acorde(1, [1, 5, 8], 5000, 0.85),
      ],
      8000,
    );

    expect(cifras(pegados)).toEqual(['C#:1,5,8']);
    // Empieza donde el primero y lleva la duda de la última vez que sonó el C#.
    expect(pegados[0]).toMatchObject({ at: 0, score: 0.85 });
    expect(pegados[0]!.margin).toBeCloseTo(0.085);
  });

  it('C y Cmaj7 también, y si el Cmaj7 dura más se escribe Cmaj7', () => {
    const pegados = pegarSubconjuntos(
      [acorde(0, [0, 4, 7], 0), acorde(0, [0, 4, 7, 11], 1000)],
      6000,
    );

    expect(cifras(pegados)).toEqual(['C:0,4,7,11']);
    expect(pegados[0]!.at).toBe(0);
  });

  it('C y Am no: comparten dos notas, pero es un cambio de acorde', () => {
    const pegados = pegarSubconjuntos([acorde(0, [0, 4, 7], 0), acorde(9, [9, 0, 4], 2000)], 4000);

    expect(cifras(pegados)).toEqual(['C:0,4,7', 'A:9,0,4']);
  });

  it('ni dos con la misma fundamental si ninguno cabe en el otro', () => {
    // C y Csus4: el Mi de uno no está en el otro.
    const pegados = pegarSubconjuntos([acorde(0, [0, 4, 7], 0), acorde(0, [0, 5, 7], 2000)], 4000);

    expect(cifras(pegados)).toHaveLength(2);
  });

  it('en un empate de tiempo gana la cifra con más notas, que dice más', () => {
    const pegados = pegarSubconjuntos([acorde(7, [7, 2], 0), acorde(7, [7, 11, 2], 2000)], 4000);

    expect(cifras(pegados)).toEqual(['G:7,11,2']);
  });

  it('solo pega vecinos: lo de después de otro acorde empieza grupo nuevo', () => {
    const pegados = pegarSubconjuntos(
      [acorde(0, [0, 4, 7], 0), acorde(9, [9, 0, 4], 2000), acorde(0, [0, 7], 4000)],
      6000,
    );

    expect(cifras(pegados)).toEqual(['C:0,4,7', 'A:9,0,4', 'C:0,7']);
  });

  it('sin acordes no hay nada que pegar', () => {
    expect(pegarSubconjuntos([], 1000)).toEqual([]);
  });
});

/**
 * La secuencia se elige entre todos los acordes a la vez, con lo que se parece
 * cada ventana a cada uno: el Viterbi de manual, probado con parecidos escritos a
 * mano porque con audio no se elige qué ventana tiembla.
 */
describe('elegir la secuencia entre todos los acordes', () => {
  // Tres estados y «ninguno», con el coste de cambiar de serie.
  const estados = [
    { root: 0 as PitchClass, notes: [0, 4, 7] as PitchClass[] },
    { root: 9 as PitchClass, notes: [9, 0, 4] as PitchClass[] },
    { root: 7 as PitchClass, notes: [7, 11, 2] as PitchClass[] },
  ];
  const costes = costesDeCambiar(estados, undefined);
  const ventana = (...parecidos: number[]) => Float64Array.from(parecidos);

  it('una ventana que tiembla no parte un acorde', () => {
    // La tercera ventana se parece un pelo más a La menor: sigue siendo Do.
    const elegidos = elegirLaSecuencia(
      [
        ventana(0.95, 0.8, 0.5, 0.7),
        ventana(0.95, 0.8, 0.5, 0.7),
        ventana(0.85, 0.88, 0.5, 0.7),
        ventana(0.95, 0.8, 0.5, 0.7),
      ],
      costes,
    );

    expect(elegidos).toEqual([0, 0, 0, 0]);
  });

  it('un cambio que se sostiene sí entra', () => {
    const elegidos = elegirLaSecuencia(
      [
        ventana(0.95, 0.8, 0.5, 0.7),
        ventana(0.95, 0.8, 0.5, 0.7),
        ventana(0.5, 0.6, 0.95, 0.7),
        ventana(0.5, 0.6, 0.95, 0.7),
        ventana(0.5, 0.6, 0.95, 0.7),
      ],
      costes,
    );

    expect(elegidos).toEqual([0, 0, 2, 2, 2]);
  });

  it('lo que no se parece a nada se queda sin acorde, y el silencio corta', () => {
    const elegidos = elegirLaSecuencia(
      [
        ventana(0.95, 0.8, 0.5, 0.7),
        null,
        ventana(0.3, 0.2, 0.1, 0.7),
        ventana(0.3, 0.2, 0.1, 0.7),
      ],
      costes,
    );

    expect(elegidos).toEqual([0, -1, -1, -1]);
  });

  it('cambiar cuesta lo mismo de cualquiera a cualquiera, y quedarse nada', () => {
    const n = estados.length + 1;
    for (let de = 0; de < n; de += 1) {
      for (let a = 0; a < n; a += 1) {
        expect(costes[de * n + a]).toBe(de === a ? 0 : 0.3);
      }
    }
  });

  /**
   * Con la tonalidad, el grafo del dominio abarata los cambios que conoce y
   * encarece los que no; lo que no es de la tonalidad, y «ninguno», ni una cosa
   * ni la otra.
   */
  it('con tonalidad, el grafo del dominio pesa en lo que cuesta cambiar', () => {
    const enDo = [
      { root: 0 as PitchClass, notes: [0, 4, 7] as PitchClass[] }, // I
      { root: 7 as PitchClass, notes: [7, 11, 2] as PitchClass[] }, // V
      { root: 2 as PitchClass, notes: [2, 5, 9] as PitchClass[] }, // ii
      { root: 4 as PitchClass, notes: [4, 7, 11] as PitchClass[] }, // iii
      { root: 0 as PitchClass, notes: [0, 7] as PitchClass[] }, // sin tríada, sin grado
    ];
    const conTono = costesDeCambiar(enDo, { tonic: 0 as PitchClass, mode: 'major' });
    const n = enDo.length + 1;
    const coste = (de: number, a: number) => conTono[de * n + a]!;

    // I → V, que el grafo conoce: menos de lo de serie.
    expect(coste(0, 1)).toBeLessThan(0.3);
    // ii → iii, que no conoce: más.
    expect(coste(2, 3)).toBeGreaterThan(0.3);
    // Hacia lo que no tiene grado —una quinta sola—, y desde «ninguno», lo de serie.
    expect(coste(0, 4)).toBeCloseTo(0.3);
    expect(coste(n - 1, 0)).toBeCloseTo(0.3);
  });

  it('los estados son las doce fundamentales por cada especie del diferido', () => {
    const todos = estadosDe(ESPECIES_DEL_DIFERIDO);

    expect(todos).toHaveLength(12 * ESPECIES_DEL_DIFERIDO.length);
    expect(todos[0]).toEqual({ root: 0, notes: [0, 4, 7] });
    // Sin la sexta: `C6` y `Am7` son las mismas notas, y el diferido no la busca.
    expect(ESPECIES_DEL_DIFERIDO).not.toContain('6');
  });
});
