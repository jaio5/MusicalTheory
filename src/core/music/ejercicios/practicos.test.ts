import { describe, expect, it } from 'vitest';

import { earExercises, type EarExercise } from '../ear';
import { findUnit } from '../curriculum';
import { pasoEnElPentagrama } from '../pentagrama';

import { comprobar, loQuePide } from './en-la-leccion';
import { lessonNotes } from '../lessons';

import { leccionesDeLaUnidad } from './generar';
import {
  cantarLaMelodia,
  dictadoEscrito,
  golpesEsperados,
  juzgarLosPulsos,
  leerDeprisa,
  leerElRitmo,
  leerEnLaClave,
  marcaDeLaLectura,
  melodiaEscrita,
  msPorPulso,
  practicosDeLaUnidad,
  pulsosBien,
  toleranciaDelPulso,
} from './practicos';
import type { LeerRitmo, PasoDeEjercicio } from './tipos';

/** Un ritmo de cuatro negras a 80: los golpes caen cada 750 ms. */
const NEGRAS: LeerRitmo = {
  tipo: 'leer-ritmo',
  enunciado: 'Lee',
  ritmo: ['negra', 'negra', 'negra', 'negra'],
  compuesto: false,
  pulsosPorCompas: 4,
  bpm: 80,
  porque: '',
};

describe('leer un ritmo pulsando', () => {
  it('los golpes caen donde dicen sus figuras, y los silencios no se pulsan', () => {
    expect(golpesEsperados(NEGRAS)).toEqual([0, 750, 1500, 2250]);
    expect(golpesEsperados({ ...NEGRAS, ritmo: ['dosCorcheas', 'silencio', 'blanca'] })).toEqual([
      0, 375, 1500,
    ]);
    // En seis por ocho el pulso es la negra con puntillo: a 60, la corchea dura 333 ms.
    expect(
      golpesEsperados({ ...NEGRAS, compuesto: true, bpm: 60, ritmo: ['tresCorcheas'] }),
    ).toEqual([0, 333, 667]);
    expect(msPorPulso(NEGRAS)).toBe(750);
  });

  it('la tolerancia es el 11 % del pulso entre 60 y 120 ms, y no pisa el golpe de al lado', () => {
    expect(toleranciaDelPulso(NEGRAS)).toBe(83);
    expect(toleranciaDelPulso({ ...NEGRAS, bpm: 40 })).toBe(120);
    expect(toleranciaDelPulso({ ...NEGRAS, bpm: 160 })).toBe(60);
    // Corcheas con la negra a 240: 125 ms entre golpes, así que no más de 56.
    expect(toleranciaDelPulso({ ...NEGRAS, bpm: 120, ritmo: ['dosCorcheas'] })).toBe(60);
    expect(toleranciaDelPulso({ ...NEGRAS, bpm: 240, ritmo: ['dosCorcheas'] })).toBe(56);
    // Un golpe solo no tiene vecino.
    expect(toleranciaDelPulso({ ...NEGRAS, ritmo: ['blanca'] })).toBe(83);
  });

  it('a tiempo, pronto, tarde o que falta, golpe a golpe', () => {
    const juzgados = juzgarLosPulsos(NEGRAS, [-30, 850, 1400]);
    expect(juzgados.golpes.map((golpe) => golpe.juicio)).toEqual([
      'a-tiempo',
      'tarde',
      'pronto',
      'falta',
    ]);
    expect(juzgados.golpes.map((golpe) => golpe.desvio)).toEqual([-30, 100, -100, null]);
    expect(juzgados.sobran).toBe(0);
    expect(pulsosBien(juzgados)).toBe(false);
  });

  it('lo de la cuenta no cuenta, y lo pulsado lejos de todo golpe o dos veces sobra', () => {
    const juzgados = juzgarLosPulsos(NEGRAS, [-2000, -500, 0, 10, 750, 1500, 2250, 2700]);
    // −2000 y −500 son la cuenta: más de medio pulso antes del primero. 10 es un
    // doble del primero, y 2700 cae lejos del último.
    expect(juzgados.sobran).toBe(2);
    expect(juzgados.golpes.every((golpe) => golpe.juicio === 'a-tiempo')).toBe(true);
    expect(pulsosBien(juzgados)).toBe(false);
    // De dos en el mismo golpe se queda el más cercano.
    expect(juzgarLosPulsos(NEGRAS, [40, 5]).golpes[0]!.desvio).toBe(5);
    expect(juzgarLosPulsos(NEGRAS, [5, 40]).golpes[0]!.desvio).toBe(5);
  });

  it('vale con todos y ninguno de más, y uno de cada cuatro un poco fuera', () => {
    expect(pulsosBien(juzgarLosPulsos(NEGRAS, [0, 750, 1500, 2250]))).toBe(true);
    expect(pulsosBien(juzgarLosPulsos(NEGRAS, [0, 850, 1500, 2250]))).toBe(true);
    expect(pulsosBien(juzgarLosPulsos(NEGRAS, [0, 850, 1400, 2250]))).toBe(false);
    expect(comprobar(NEGRAS, { tipo: 'pulsos', instantes: [0, 750, 1500, 2250] })).toBe(true);
    expect(comprobar(NEGRAS, { tipo: 'opcion', texto: 'x' })).toBe(false);
  });

  it('sale de los dictados rítmicos de siempre, con un compás de entrada igual al suyo', () => {
    const ritmos = earExercises('rhythm', 0, 'major');
    const leido = leerElRitmo(ritmos[0]!)!;
    expect(leido.tipo).toBe('leer-ritmo');
    expect(leido.bpm).toBe(80);
    expect(leido.pulsosPorCompas).toBeGreaterThan(1);
    const compuesto = earExercises('syncopation', 0, 'major')
      .map(leerElRitmo)
      .find((ritmo) => ritmo?.compuesto)!;
    expect(compuesto.bpm).toBe(60);
    expect(compuesto.pulsosPorCompas).toBe(2);
    const sinRitmo = earExercises('melody', 0, 'major')[0]!;
    expect(leerElRitmo(sinRitmo)).toBeNull();
  });
});

describe('la sensible, escrita con la armadura puesta', () => {
  const conSensible: EarExercise = {
    degrees: ['i', { notes: [1] }, { notes: [5] }, { notes: [7], alter: [1] }, { notes: [8] }],
    beats: 1,
    reference: 1,
    prompt: '',
    choices: [],
    why: '',
  };
  /** Una melodía en menor natural, sin ninguna alzada. */
  const melodias = earExercises('melody', 9, 'minor');
  const septima = (tonic: number) => {
    const { notas, alturas } = melodiaEscrita(conSensible, tonic as 0, 'minor');
    return { ...notas[2]!, sube: alturas[3]! - alturas[2]! };
  };

  it('es un sostenido, un becuadro o un doble sostenido, según lo que ponga la armadura', () => {
    // La menor: Sol sostenido. Re menor: Do sostenido.
    expect(septima(9)).toMatchObject({ letter: 'G', alter: 1, sube: 1 });
    expect(septima(2)).toMatchObject({ letter: 'C', alter: 1, sube: 1 });
    // Do menor: la armadura trae Si bemol, y la sensible es Si becuadro.
    expect(septima(0)).toMatchObject({ letter: 'B', alter: 0, sube: 1 });
    // Sol sostenido menor: Fa ya es sostenido, y la sensible es Fa doble sostenido.
    expect(septima(8)).toMatchObject({ letter: 'F', alter: 2, sube: 1 });
  });

  it('el dictado y el canto avisan de ella solo si se les pide y la melodía la lleva', () => {
    expect(dictadoEscrito(conSensible, 9, 'minor', true).enunciado).toMatch(
      /Lleva la sensible, G#: la armadura no la pone/,
    );
    expect(dictadoEscrito(conSensible, 9, 'minor').enunciado).not.toMatch(/sensible/);
    expect(dictadoEscrito(melodias[0]!, 9, 'minor', true).enunciado).not.toMatch(/sensible/);
    expect(cantarLaMelodia(conSensible, 9, 'minor', true).enunciado).toMatch(/cántala pegada/);
    expect(cantarLaMelodia(conSensible, 9, 'minor').enunciado).not.toMatch(/sensible/);
    expect(cantarLaMelodia(melodias[0]!, 9, 'minor', true).enunciado).not.toMatch(/sensible/);
    // Lo que se canta es la altura alzada.
    const { alturas } = cantarLaMelodia(conSensible, 9, 'minor');
    expect(alturas).toEqual([69, 76, 80, 81]);
  });

  it('la menor melódica alza también el sexto, y el dictado dice las dos', () => {
    const melodica: EarExercise = {
      ...conSensible,
      degrees: [
        'i',
        { notes: [1] },
        { notes: [5] },
        { notes: [6], alter: [1] },
        { notes: [7], alter: [1] },
        { notes: [8] },
      ],
    };
    // La menor: Mi, Fa sostenido, Sol sostenido, La, a tono, tono y semitono.
    const enLa = melodiaEscrita(melodica, 9, 'minor');
    expect(enLa.notas.slice(2, 4)).toMatchObject([
      { letter: 'F', alter: 1 },
      { letter: 'G', alter: 1 },
    ]);
    expect(enLa.alturas).toEqual([69, 76, 78, 80, 81]);
    // Re menor: la armadura trae Si bemol, y el sexto alzado es Si becuadro.
    expect(melodiaEscrita(melodica, 2, 'minor').notas[2]).toMatchObject({ letter: 'B', alter: 0 });
    expect(dictadoEscrito(melodica, 9, 'minor', true).enunciado).toMatch(
      /Sube por la menor melódica, con F# y G#: la armadura no los pone/,
    );
    expect(dictadoEscrito(melodica, 9, 'minor').enunciado).not.toMatch(/melódica/);
    // Sol menor: Mi y Fa sostenido, y el Mi es un becuadro sobre el bemol de la armadura.
    expect(dictadoEscrito(melodica, 7, 'minor', true).enunciado).toMatch(
      /con E becuadro y F#: la armadura no los pone/,
    );
    expect(dictadoEscrito(conSensible, 0, 'minor', true).enunciado).toMatch(
      /Lleva la sensible, B becuadro:/,
    );
  });

  it('escrita sin su alteración, el dictado no se acierta', () => {
    const dictado = dictadoEscrito(conSensible, 9, 'minor', true);
    expect(comprobar(dictado, { tipo: 'notas', notas: dictado.notas })).toBe(true);
    const sinAlzar = dictado.notas.map((nota) => ({ ...nota, alter: 0 }));
    expect(comprobar(dictado, { tipo: 'notas', notas: sinAlzar })).toBe(false);
  });
});

describe('la melodía escrita', () => {
  const melodias = earExercises('melody', 0, 'major');

  it('se escribe con la letra de la tonalidad y su octava, y suena donde suena el oído', () => {
    const { notas, alturas } = melodiaEscrita(melodias[0]!, 0, 'major');
    expect(notas).toEqual([
      { letter: 'C', alter: 0, octave: 4 },
      { letter: 'D', alter: 0, octave: 4 },
      { letter: 'E', alter: 0, octave: 4 },
    ]);
    expect(alturas).toEqual([60, 62, 64]);
  });

  it('en Si bemol mayor la tónica es Bb4 y la octava sube de número al pasar del Si', () => {
    const conOctava: EarExercise = {
      ...melodias[0]!,
      degrees: ['I', { notes: [1] }, { notes: [2] }, { notes: [8] }],
    };
    const { notas, alturas } = melodiaEscrita(conOctava, 10, 'major');
    expect(notas).toEqual([
      { letter: 'B', alter: -1, octave: 4 },
      { letter: 'C', alter: 0, octave: 5 },
      { letter: 'B', alter: -1, octave: 5 },
    ]);
    expect(alturas).toEqual([70, 72, 82]);
  });

  it('en La menor, con la natural', () => {
    const { notas } = melodiaEscrita(melodias[0]!, 9, 'minor');
    expect(notas.map((nota) => `${nota.letter}${nota.octave}`)).toEqual(['A4', 'B4', 'C5']);
  });

  it('el dictado escrito se acierta nota a nota, con la octava y la alteración', () => {
    const dictado = dictadoEscrito(melodias[0]!, 7, 'major');
    expect(dictado.armadura?.letters).toEqual(['F']);
    expect(dictado.dadas).toBe(1);
    expect(comprobar(dictado, { tipo: 'notas', notas: dictado.notas })).toBe(true);
    const otraOctava = dictado.notas.map((nota) => ({ ...nota, octave: nota.octave + 1 }));
    expect(comprobar(dictado, { tipo: 'notas', notas: otraOctava })).toBe(false);
    expect(comprobar(dictado, { tipo: 'notas', notas: [...dictado.notas.slice(1), null] })).toBe(
      false,
    );
    expect(comprobar(dictado, { tipo: 'notas', notas: dictado.notas.slice(1) })).toBe(false);
    expect(comprobar(dictado, { tipo: 'del-micro', acierto: true })).toBe(false);
    expect(loQuePide({ clase: 'ejercicio', id: 'd', origen: null, ejercicio: dictado })).toBe(
      'sonido',
    );
  });

  it('cantarla lleva la cadencia y la primera nota delante, y la juzga el micro', () => {
    const cantar = cantarLaMelodia(melodias[1]!, 0, 'major');
    expect(cantar.referencia.degrees.slice(0, 4)).toEqual(['I', 'IV', 'V', 'I']);
    expect(cantar.referencia.degrees[4]).toEqual({ notes: [1] });
    expect(cantar.nombres).toEqual(['C', 'E', 'G']);
    expect(cantar.alturas).toEqual([60, 64, 67]);
    expect(cantarLaMelodia(melodias[1]!, 9, 'minor').referencia.degrees.slice(0, 3)).toEqual([
      'i',
      'iv',
      'V',
    ]);
    expect(comprobar(cantar, { tipo: 'del-micro', acierto: true })).toBe(true);
    expect(loQuePide({ clase: 'ejercicio', id: 'c', origen: null, ejercicio: cantar })).toBe(
      'micro',
    );
  });
});

describe('leer deprisa', () => {
  it('ocho notas naturales en el pentagrama, sin repetir la de antes, siempre las mismas', () => {
    const lectura = leerDeprisa('do3', 'una');
    expect(lectura.notas).toHaveLength(8);
    expect(lectura.segundos).toBe(24);
    expect(lectura.paraPasar).toBe(7);
    expect(lectura.enunciado).toMatch(/clave de do en tercera/);
    lectura.notas.forEach((nota, indice) => {
      expect(nota.alter).toBe(0);
      const paso = pasoEnElPentagrama(nota, 'do3');
      expect(paso).toBeGreaterThanOrEqual(-2);
      expect(paso).toBeLessThanOrEqual(10);
      expect(nota.letter).not.toBe(lectura.notas[indice - 1]?.letter);
    });
    expect(leerDeprisa('do3', 'una')).toEqual(lectura);
    // Más notas que sitios: se baraja otra ronda.
    expect(leerDeprisa('sol', 'otra', 20).notas).toHaveLength(20);
  });

  it('la marca cuenta las buenas y el tiempo; vale con una mal como mucho y a tiempo', () => {
    const lectura = leerDeprisa('sol', 'x', 4);
    const letras = lectura.notas.map((nota) => nota.letter);
    expect(marcaDeLaLectura(lectura, letras, 9000)).toEqual({
      aciertos: 4,
      segundos: 9,
      aTiempo: true,
    });
    const unaMal = [letras[0]!, letras[0]!, ...letras.slice(2)];
    expect(comprobar(lectura, { tipo: 'lectura', letras: unaMal, ms: 12_000 })).toBe(true);
    expect(comprobar(lectura, { tipo: 'lectura', letras, ms: 12_001 })).toBe(false);
    expect(comprobar(lectura, { tipo: 'lectura', letras: [], ms: 1 })).toBe(false);
    expect(comprobar(lectura, { tipo: 'opcion', texto: 'C' })).toBe(false);
    expect(loQuePide({ clase: 'ejercicio', id: 'l', origen: null, ejercicio: lectura })).toBe(
      'nada',
    );
  });

  it('leer en la clave da cuatro letras, una buena, y cuenta desde el Do de la clave', () => {
    const leer = leerEnLaClave({ letter: 'A', alter: 0, octave: 3 }, 'do4');
    expect(leer.opciones).toHaveLength(4);
    expect(leer.opciones.filter((opcion) => opcion.correct)).toEqual([
      { text: 'A', correct: true },
    ]);
    expect(leer.porque).toMatch(/2 pasos por debajo: es A/);
    expect(leerEnLaClave({ letter: 'D', alter: 0, octave: 4 }, 'do3').porque).toMatch(
      /1 paso por encima: es D/,
    );
  });
});

describe('los pasos de ejemplo', () => {
  const tipos = (pasos: readonly PasoDeEjercicio[]) => pasos.map((paso) => paso.ejercicio.tipo);

  it('van en su unidad, sin origen, y al final de su Úsalo', () => {
    expect(tipos(practicosDeLaUnidad('e1-ritmo', 0, 'major'))).toEqual([
      'leer-ritmo',
      'leer-ritmo',
    ]);
    expect(tipos(practicosDeLaUnidad('e2-oido-melodia', 0, 'major'))).toEqual([
      'dictado-melodico',
      'cantar-melodia',
    ]);
    expect(tipos(practicosDeLaUnidad('e1-claves', 0, 'major'))).toEqual([
      'leer-pentagrama',
      'leer-pentagrama',
      'lectura-rapida',
    ]);
    expect(practicosDeLaUnidad('e1-notas', 0, 'major')).toEqual([]);

    for (const id of ['e1-ritmo', 'e2-oido-melodia', 'e1-claves']) {
      const practicos = practicosDeLaUnidad(id, 2, 'minor');
      const usalo = leccionesDeLaUnidad(findUnit(id)!.unit, 2, 'minor', lessonNotes)[2].pasos;
      expect(usalo.slice(-practicos.length)).toEqual(practicos);
      expect(practicos.every((paso) => paso.origen === null)).toBe(true);
      expect(new Set(usalo.map((paso) => paso.id)).size).toBe(usalo.length);
    }
  });
});
