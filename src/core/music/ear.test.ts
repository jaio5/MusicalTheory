import { describe, expect, it } from 'vitest';

import { COURSES } from './curriculum';
import {
  CELDAS,
  EAR_KINDS,
  earExercises,
  golpesDe,
  gradoDe,
  nombreDelIntervalo,
  programaDe,
  ritmoEscrito,
  sonidoDe,
  type Celda,
  type EarEscala,
  type EarExercise,
  type EarKind,
  type EarRitmo,
  type EarStep,
} from './ear';
import type { KeyMode } from './keys';
import { lessonNotes } from './lessons';
import { normalizePitchClass, pitchClassFromName, type PitchClass } from './notes';
import { CONTENIDOS_DE_UNIDAD } from './presentaciones';
import { scheduleProgression } from './playback';
import { degreesFor } from './progressions';
import { SCALES, scaleNotes, type ScaleId } from './scales';
import { keyTonic, parseSpelledName, spelledName } from './spelling';
import { msPerBeat } from './tempo';

const C = pitchClassFromName('C');
const Eb = pitchClassFromName('Eb');
const A = pitchClassFromName('A');

const CLASES = Object.keys(EAR_KINDS) as EarKind[];

/** Las veinticuatro tonalidades, que es donde se equivoca la teoría escrita a mano. */
const TONALIDADES = Array.from({ length: 12 }, (_, tonic) => tonic as PitchClass).flatMap((tonic) =>
  (['major', 'minor'] as const).map((mode) => [tonic, mode] as const),
);

function esNotas(paso: EarStep): paso is { readonly notes: readonly number[] } {
  return typeof paso === 'object' && 'notes' in paso;
}

function esEscala(paso: EarStep): paso is EarEscala {
  return typeof paso === 'object' && 'escala' in paso;
}

function esRitmo(paso: EarStep): paso is EarRitmo {
  return typeof paso === 'object' && 'ritmo' in paso;
}

/** La buena de una pregunta. */
function buena(ejercicio: EarExercise): string {
  return ejercicio.choices.find((choice) => choice.correct)!.text;
}

/** Las notas de un paso, como clases de altura sobre la tónica (0 a 11). */
function sobreLaTonica(paso: EarStep, tonic: PitchClass, mode: KeyMode): number[] {
  return sonidoDe(paso, tonic, mode).notes.map((nota) => normalizePitchClass(nota - tonic));
}

describe('una nota alzada sobre su grado', () => {
  it('suena medio tono arriba y se escribe con su alteración: la sensible de La menor', () => {
    const alzada = { notes: [7], alter: [1] };
    expect(sonidoDe(alzada, 9, 'minor')).toMatchObject({ notes: [8], symbol: 'G#' });
    expect(sonidoDe({ notes: [7] }, 9, 'minor')).toMatchObject({ notes: [7], symbol: 'G' });
    // En Do menor es Si becuadro; en Sol sostenido menor, Fa doble sostenido.
    expect(sonidoDe(alzada, 0, 'minor').symbol).toBe('B');
    expect(sonidoDe(alzada, 8, 'minor').symbol).toBe('F##');
  });
});

describe('los ejercicios de oído', () => {
  it.each(CLASES)('%s trae ejercicios con lo que suena y qué contestar', (kind) => {
    const ejercicios = earExercises(kind, C, 'major');

    expect(ejercicios.length).toBeGreaterThan(0);
    for (const ejercicio of ejercicios) {
      expect(ejercicio.degrees.length).toBeGreaterThan(0);
      expect(ejercicio.beats).toBeGreaterThan(0);
      expect(ejercicio.prompt).not.toBe('');
      expect(ejercicio.why).not.toBe('');
    }
  });

  // La misma regla que las preguntas de teoría: una y solo una es la buena, y
  // hay al menos otra con la que confundirse.
  it.each(CLASES)('%s tiene una respuesta buena y alguna mala', (kind) => {
    for (const ejercicio of earExercises(kind, C, 'major')) {
      expect(ejercicio.choices.filter((choice) => choice.correct)).toHaveLength(1);
      expect(ejercicio.choices.length).toBeGreaterThan(1);
    }
  });

  /**
   * Los grados tienen que existir en el modo, o `resolveDegree` lanza un
   * `RangeError` al ir a hacerlos sonar. Es el mismo filtro que se pusieron las
   * canciones, y por el mismo motivo: un error en el sitio equivocado.
   */
  it.each([
    ['major' as const, C],
    ['minor' as const, A],
  ])('en %s solo suenan grados que existen', (mode, tonic) => {
    const conocidos = new Set<string>(degreesFor(mode));
    for (const kind of CLASES) {
      for (const ejercicio of earExercises(kind, tonic, mode)) {
        for (const paso of ejercicio.degrees) {
          // Las notas sueltas no son grados de acorde: son de la escala, del 1 al 8.
          if (esNotas(paso)) {
            for (const nota of paso.notes) {
              expect(nota, `${kind}: nota ${nota}`).toBeGreaterThanOrEqual(1);
              expect(nota, `${kind}: nota ${nota}`).toBeLessThanOrEqual(8);
            }
            continue;
          }
          // Las escalas y los ritmos no son grados: tienen sus propias pruebas.
          if (esEscala(paso) || esRitmo(paso)) {
            continue;
          }
          const grado = gradoDe(paso);
          expect(conocidos.has(grado), `${kind}: ${grado} en ${mode}`).toBe(true);
        }
      }
    }
  });

  /**
   * Un acorde suelto no tiene grado: lo tiene dentro de una tonalidad. Por eso
   * las preguntas de grado hacen sonar la casa antes, y lo dicen.
   */
  it('preguntar por un grado hace sonar la tónica primero', () => {
    for (const ejercicio of earExercises('degree', C, 'major')) {
      expect(ejercicio.reference).toBe(1);
      expect(ejercicio.degrees[0]).toBe('I');
      expect(ejercicio.degrees.length).toBeGreaterThan(ejercicio.reference);
    }
  });

  it('lo demás se pregunta sin referencia', () => {
    for (const kind of ['interval', 'quality', 'cadence'] as const) {
      for (const ejercicio of earExercises(kind, C, 'major')) {
        expect(ejercicio.reference).toBe(0);
      }
    }
  });

  // Cambiar de tonalidad cambia lo que suena sin tocar el ejercicio, y quien
  // practica en Mi bemol oye sus acordes.
  it('el porqué habla de los acordes de tu tonalidad', () => {
    const enDo = earExercises('quality', C, 'major')[0]!;
    const enMib = earExercises('quality', Eb, 'major')[0]!;

    expect(enDo.why).toContain('C');
    expect(enMib.why).toContain('Eb');
    expect(enDo.degrees).toEqual(enMib.degrees);
  });

  // Sin reloj ni sorteo: el mismo tono da los mismos ejercicios, que es lo que
  // permite probarlos comparando estructuras.
  it('no hay azar', () => {
    expect(earExercises('degree', C, 'major')).toEqual(earExercises('degree', C, 'major'));
  });

  it('cada clase tiene su nombre', () => {
    for (const kind of CLASES) {
      expect(EAR_KINDS[kind].name).not.toBe('');
    }
  });
});

/**
 * **Un ejercicio de oído tiene que poder contestarse de oído.**
 *
 * La unidad de cuatríadas decía «el mismo acorde, y luego con una nota más» y
 * sus dos pasos eran el mismo grado a secas: `resolveDegree` devuelve tríadas,
 * así que sonaba dos veces lo mismo y la nota por la que preguntaba no llegaba
 * a oírse nunca. Se contestaba razonando el enunciado, que es justo lo
 * contrario de lo que esta unidad entrena.
 */
describe('lo que se pregunta es lo que suena', () => {
  it('cuando la pregunta dice «una nota más», hay una nota más', () => {
    const [primero] = earExercises('sevenths', C, 'major');
    const [tríada, cuatríada] = primero!.degrees;

    const suenaLaTríada = sonidoDe(tríada!, C, 'major');
    const suenaLaCuatríada = sonidoDe(cuatríada!, C, 'major');

    expect(suenaLaTríada.notes).toHaveLength(3);
    expect(suenaLaCuatríada.notes).toHaveLength(4);
    // La misma fundamental, y las tres de antes dentro: lo único que cambia es
    // la de más, que es lo que hay que oír.
    expect(suenaLaCuatríada.root).toBe(suenaLaTríada.root);
    for (const nota of suenaLaTríada.notes) {
      expect(suenaLaCuatríada.notes).toContain(nota);
    }
  });

  it('ningun ejercicio de septimas suena dos veces igual seguidas', () => {
    for (const mode of ['major', 'minor'] as const) {
      for (const ejercicio of earExercises('sevenths', C, mode)) {
        const sonidos = ejercicio.degrees.map((paso) => sonidoDe(paso, C, mode));
        for (let i = 1; i < sonidos.length; i += 1) {
          expect(
            sonidos[i]!.notes,
            `${mode}: «${ejercicio.prompt}» repite ${sonidos[i]!.symbol}`,
          ).not.toEqual(sonidos[i - 1]!.notes);
        }
      }
    }
  });

  /**
   * El cifrado de una cuatríada se escribía pegándole el sufijo al de la tríada,
   * y en las doce tonalidades menores salía «Ammaj7».
   */
  it('el cifrado de una cuatriada no se pega al de la triada', () => {
    const enMenor = earExercises('sevenths', A, 'minor');
    for (const ejercicio of enMenor) {
      expect(ejercicio.why).not.toMatch(/[A-G][#b]?mm/);
      expect(ejercicio.why).not.toContain('mmaj7');
    }
    // En La menor el primer grado con séptima es Am7, no «Ammaj7».
    expect(sonidoDe({ degree: 'i', especie: 'minor7' }, A, 'minor').symbol).toBe('Am7');
  });

  it('una séptima sobre un grado bemol se escribe con bemol, como su tríada', () => {
    // Con la grafía de la armadura salía A#7 en Do mayor: la de Do es de sostenidos.
    expect(sonidoDe({ degree: 'bVII', especie: 'dominant7' }, C, 'major').symbol).toBe('Bb7');
  });

  it('una cuatríada lleva la letra de su grado, como la lección: E#m7b5 en Fa# mayor', () => {
    // Con doce nombres salía Fm7b5, y la pantalla lo enseñaba.
    const fSostenido = pitchClassFromName('F#');
    expect(
      sonidoDe({ degree: 'vii°', especie: 'halfDiminished7' }, fSostenido, 'major').symbol,
    ).toBe('E#m7b5');
    expect(sonidoDe({ degree: 'V', especie: 'dominant7' }, fSostenido, 'major').symbol).toBe('C#7');
    // En Db mayor el bVII7 es Cb7, como en el intercambio modal, y no B7.
    expect(
      sonidoDe({ degree: 'bVII', especie: 'dominant7' }, pitchClassFromName('Db'), 'major').symbol,
    ).toBe('Cb7');
  });

  it('el sustituto tritonal se nombra como en la lección de sustituciones: D7 en Db mayor', () => {
    // Por la letra sería Ebb7; la lección lo llama D7, y el oído dice lo mismo.
    const tritonal = { degree: 'bII', especie: 'dominant7' } as const;
    expect(sonidoDe(tritonal, pitchClassFromName('Db'), 'major').symbol).toBe('D7');
    expect(sonidoDe(tritonal, C, 'major').symbol).toBe('Db7');
  });
});

/**
 * La unidad de sustituciones afirma algo comprobable, y por eso se comprueba: que
 * las dos dominantes **llevan el mismo tritono**. Es lo único que justifica poner
 * una donde iba la otra, y con las tríadas a secas sería falso —un `bII` sin
 * séptima no tiene tritono ninguno—.
 */
describe('el sustituto tritonal lleva el tritono', () => {
  /** El par de notas separadas por seis semitonos, si lo hay. */
  function tritonoDe(notes: readonly number[]): string | null {
    for (const a of notes) {
      for (const b of notes) {
        if ((b - a + 12) % 12 === 6) {
          return [a, b].sort((x, y) => x - y).join('-');
        }
      }
    }
    return null;
  }

  it('las dos dominantes comparten el mismo par de notas', () => {
    for (const mode of ['major', 'minor'] as const) {
      // La tercera: las de después se añadieron detrás y no la movieron.
      const último = earExercises('substitutions', C, mode)[2]!;
      const [dominante, , tritonal] = último.degrees;

      const unaSuena = sonidoDe(dominante!, C, mode);
      const otraSuena = sonidoDe(tritonal!, C, mode);

      // Fundamentales distintas, y a un tritono la una de la otra.
      expect(otraSuena.root).not.toBe(unaSuena.root);
      expect((otraSuena.root - unaSuena.root + 12) % 12).toBe(6);

      // Y el mismo tritono dentro, que es lo que el ejercicio dice que se oye.
      const suyo = tritonoDe(unaSuena.notes);
      expect(suyo, `${mode}: ${unaSuena.symbol} no lleva tritono`).not.toBeNull();
      expect(tritonoDe(otraSuena.notes), `${mode}: ${otraSuena.symbol}`).toBe(suyo);
    }
  });
});

/**
 * La unidad de la rueda afirma dos cosas comprobables, y si alguna fuera falsa el
 * ejercicio enseñaría lo contrario de lo que dice: que la relativa **no trae
 * ninguna nota de fuera**, y que la dominante de la vecina **sí trae una**.
 */
describe('la relativa se queda en casa y la vecina no', () => {
  it('lo que suena en cada pregunta es lo que la pregunta dice', () => {
    for (const mode of ['major', 'minor'] as const) {
      const escala = new Set(scaleNotes(C, mode === 'major' ? 'major' : 'naturalMinor'));
      const [relativa, vecina] = earExercises('circle', C, mode);

      const deLaRelativa = sonidoDe(relativa!.degrees[1]!, C, mode).notes;
      expect(
        deLaRelativa.every((nota) => escala.has(nota)),
        `${mode}: la relativa trae notas de fuera`,
      ).toBe(true);

      const deLaVecina = sonidoDe(vecina!.degrees[1]!, C, mode).notes;
      expect(
        deLaVecina.some((nota) => !escala.has(nota)),
        `${mode}: la vecina no trae ninguna nota de fuera`,
      ).toBe(true);
    }
  });
});

/**
 * La buena salía siempre la primera: `opciones` la escribe delante y nadie la
 * movía, así que una unidad de oído se aprobaba pulsando a la izquierda sin
 * escuchar. Se mira en las veinticuatro tonalidades y en todas las clases.
 */
describe('las opciones de oído salen repartidas', () => {
  it('la buena no cae siempre en el mismo sitio', () => {
    const sitios = new Map<number, number>();
    let total = 0;

    for (const kind of CLASES) {
      for (const [tonic, mode] of TONALIDADES) {
        for (const ejercicio of earExercises(kind, tonic, mode)) {
          const donde = ejercicio.choices.findIndex((choice) => choice.correct);
          sitios.set(donde, (sitios.get(donde) ?? 0) + 1);
          total += 1;
        }
      }
    }

    // Las de cuatro opciones —especies de séptima, esquemas, dictado— también
    // llegan al cuarto sitio.
    expect([...sitios.keys()].sort()).toEqual(expect.arrayContaining([0, 1, 2, 3]));
    // Con dos opciones en casi todas, la primera rondaría la mitad; lo que no
    // puede es quedarse con casi todas, que es lo que pasaba.
    expect(sitios.get(0)!).toBeLessThan(total * 0.65);
  });

  /**
   * Y dentro de una misma unidad: con dos opciones y tres preguntas, la unidad de
   * modos salía «la primera, la primera, la primera» en las veinticuatro
   * tonalidades aun barajando, porque sus textos no cambian con la tonalidad.
   */
  it('en ninguna unidad y ninguna tonalidad la buena cae siempre en el mismo sitio', () => {
    for (const kind of CLASES) {
      for (const [tonic, mode] of TONALIDADES) {
        const sitios = new Set(
          earExercises(kind, tonic, mode).map((ejercicio) =>
            ejercicio.choices.findIndex((choice) => choice.correct),
          ),
        );
        expect(sitios.size, `${kind} en ${tonic} ${mode}`).toBeGreaterThan(1);
      }
    }
  });

  it('el reparto es el mismo cada vez que se pide la misma unidad', () => {
    for (const kind of CLASES) {
      const textos = () =>
        earExercises(kind, Eb, 'major').map((ejercicio) =>
          ejercicio.choices.map((choice) => choice.text),
        );
      expect(textos(), kind).toEqual(textos());
    }
  });
});

/**
 * Lo que vale para todas las preguntas de oído en las veinticuatro tonalidades:
 * una buena, y ninguna opción repetida. Una opción repetida es una pregunta con
 * dos botones iguales, y si uno es el bueno, otra que se acierta por casualidad.
 */
describe('en las veinticuatro tonalidades', () => {
  it('cada pregunta tiene una sola buena y ninguna opción repetida', () => {
    for (const kind of CLASES) {
      for (const [tonic, mode] of TONALIDADES) {
        for (const ejercicio of earExercises(kind, tonic, mode)) {
          const donde = `${kind} en ${tonic} ${mode}: «${ejercicio.prompt}»`;
          const textos = ejercicio.choices.map((choice) => choice.text);
          expect(
            ejercicio.choices.filter((choice) => choice.correct),
            donde,
          ).toHaveLength(1);
          expect(new Set(textos).size, `${donde} repite ${textos.join(' / ')}`).toBe(textos.length);
        }
      }
    }
  });

  /**
   * `programaDe` existe por los intervalos, y las demás clases no pueden notarlo:
   * lo que suena tiene que ser exactamente lo que sonaba cuando la pantalla
   * pasaba cada paso por `scheduleProgression`.
   */
  it('los acordes suenan igual que antes de que existiera programaDe', () => {
    // Los intervalos y el dictado suenan con notas sueltas, y las inversiones
    // cambian a propósito la nota de abajo: tienen sus propias pruebas.
    // Las escalas y los ritmos hacen sonar muchas notas por paso.
    const conNotasOBajo: readonly EarKind[] = [
      'interval',
      'melody',
      'inversions',
      'rhythm',
      'syncopation',
      'scales',
      'modeScales',
    ];
    for (const kind of CLASES.filter((clase) => !conNotasOBajo.includes(clase))) {
      for (const [tonic, mode] of TONALIDADES) {
        for (const ejercicio of earExercises(kind, tonic, mode)) {
          const antes = scheduleProgression(
            ejercicio.degrees.map((paso) => ({
              ...sonidoDe(paso, tonic, mode),
              beats: ejercicio.beats,
            })),
            100,
          );
          expect(programaDe(ejercicio, tonic, mode, 100), `${kind} en ${tonic} ${mode}`).toEqual(
            antes,
          );
        }
      }
    }
  });
});

describe('el dictado de intervalos', () => {
  /** Lo que se pregunta, en orden. Es lo mismo en las veinticuatro tonalidades. */
  const PREGUNTADOS = (mode: KeyMode) => [
    'Segunda mayor',
    'Segunda menor',
    'Tercera mayor',
    'Tercera menor',
    'Cuarta justa',
    'Quinta justa',
    'Sexta mayor',
    'Octava justa',
    'Quinta justa',
    // La armónica es de la tónica a la mediante: la que decide el modo.
    mode === 'major' ? 'Tercera mayor' : 'Tercera menor',
  ];

  /** Semitonos de cada intervalo, escritos aparte para no medir con la misma regla. */
  const SEMITONOS: Readonly<Record<string, number>> = {
    'Segunda menor': 1,
    'Segunda mayor': 2,
    'Tercera menor': 3,
    'Tercera mayor': 4,
    'Cuarta justa': 5,
    'Quinta justa': 7,
    'Sexta mayor': 9,
    'Octava justa': 12,
  };

  it('en Do mayor, de C a E es una tercera mayor y suena C4 y luego E4', () => {
    const ejercicios = earExercises('interval', C, 'major');
    const tercera = ejercicios.find(
      (ejercicio) =>
        ejercicio.degrees.length === 2 &&
        ejercicio.degrees.map((paso) => sonidoDe(paso, C, 'major').symbol).join('-') === 'C-E',
    )!;

    expect(buena(tercera)).toBe('Tercera mayor');
    expect(tercera.why).toContain('De C a E hay 3 nombres —C, D, E— y 4 semitonos');
    expect(programaDe(tercera, C, 'major', 120).map((paso) => paso.midis)).toEqual([[60], [64]]);
  });

  it('en La menor, de A a C es una tercera menor', () => {
    const tercera = earExercises('interval', A, 'minor').find(
      (ejercicio) =>
        ejercicio.degrees.map((paso) => sonidoDe(paso, A, 'minor').symbol).join('-') === 'A-C',
    )!;
    expect(buena(tercera)).toBe('Tercera menor');
  });

  it('pregunta lo mismo en las veinticuatro tonalidades, y lo que suena mide eso', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const ejercicios = earExercises('interval', tonic, mode);
      expect(ejercicios.map(buena), `${tonic} ${mode}`).toEqual(PREGUNTADOS(mode));

      for (const ejercicio of ejercicios) {
        const alturas = programaDe(ejercicio, tonic, mode, 100).flatMap((paso) => paso.midis);
        expect(alturas, `${tonic} ${mode}: «${ejercicio.prompt}»`).toHaveLength(2);
        const [primera, segunda] = alturas as [number, number];
        expect(Math.abs(segunda - primera), `${tonic} ${mode}: «${ejercicio.prompt}»`).toBe(
          SEMITONOS[buena(ejercicio)],
        );
      }
    }
  });

  /**
   * Las notas salen de la escala de la tonalidad, no de una lista de semitonos
   * sobre la tónica: quien practica en Mi bemol oye notas de Mi bemol, y en menor
   * las de la menor natural, que es la de la armadura.
   */
  it('todas las notas son de la escala de la tonalidad', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const escala = new Set(scaleNotes(tonic, mode === 'major' ? 'major' : 'naturalMinor'));
      for (const ejercicio of earExercises('interval', tonic, mode)) {
        for (const paso of ejercicio.degrees) {
          for (const nota of sonidoDe(paso, tonic, mode).notes) {
            expect(escala.has(nota), `${tonic} ${mode}: «${ejercicio.prompt}»`).toBe(true);
          }
        }
      }
    }
  });

  it('suena una nota detrás de otra, menos la última, que las da a la vez', () => {
    const ejercicios = earExercises('interval', C, 'major');
    const programas = ejercicios.map((ejercicio) => programaDe(ejercicio, C, 'major', 100));

    for (const programa of programas.slice(0, -1)) {
      expect(programa.map((paso) => paso.midis.length)).toEqual([1, 1]);
      expect(programa[1]!.startMs).toBe(programa[0]!.durationMs);
    }
    expect(programas.at(-1)!.map((paso) => paso.midis)).toEqual([[60, 64]]);
  });

  // La octava son dos clases de altura iguales: colocadas en la misma octava,
  // como se colocan los acordes, sonaba una nota sola.
  it('la octava suena a doce semitonos, no como una nota sola', () => {
    const octava = earExercises('interval', C, 'major').find(
      (ejercicio) => buena(ejercicio) === 'Octava justa',
    )!;
    expect(programaDe(octava, C, 'major', 100).map((paso) => paso.midis)).toEqual([[60], [72]]);
  });

  // Colocadas en una octava fija, de A a F# —una sexta mayor subiendo— caía el
  // F# por debajo y sonaba una tercera menor bajando.
  it('la sexta de La sube, aunque su nota esté por debajo en la octava de los acordes', () => {
    const sexta = earExercises('interval', A, 'major').find(
      (ejercicio) => buena(ejercicio) === 'Sexta mayor',
    )!;
    expect(programaDe(sexta, A, 'major', 100).map((paso) => paso.midis)).toEqual([[69], [78]]);
  });

  it('la que baja, baja, y se cuenta desde la primera nota', () => {
    const bajando = earExercises('interval', C, 'major').find((ejercicio) =>
      ejercicio.prompt.includes('bajando'),
    )!;
    expect(programaDe(bajando, C, 'major', 100).map((paso) => paso.midis)).toEqual([[67], [60]]);
    expect(buena(bajando)).toBe('Quinta justa');
    expect(bajando.why).toContain('De G a C hay 5 nombres —G, F, E, D, C—');
  });

  /**
   * Un intervalo se cuenta por nombres, así que las notas se escriben con su
   * letra: en Fa sostenido mayor la sensible es Mi sostenido, y con los doce
   * nombres de siempre salía «F», que es otra letra y por tanto otro intervalo.
   */
  it('cada nota se escribe con la letra que le toca en su tonalidad', () => {
    const segunda = earExercises('interval', pitchClassFromName('F#'), 'major').find(
      (ejercicio) => buena(ejercicio) === 'Segunda menor',
    )!;
    expect(segunda.why).toContain('De E# a F# hay 2 nombres —E#, F#— y un semitono');

    const enMib = earExercises('interval', Eb, 'major')[0]!;
    expect(enMib.why).toContain('De Eb a F');
  });

  it('una nota suelta se escribe con su nombre, y dos a la vez con los dos', () => {
    expect(sonidoDe({ notes: [1, 3] }, C, 'major')).toEqual({
      root: C,
      notes: [0, 4],
      symbol: 'C y E',
    });
    expect(sonidoDe({ notes: [8] }, C, 'major').symbol).toBe('C');
  });
});

describe('el nombre de un intervalo', () => {
  it.each([
    [2, 1, 'Segunda menor'],
    [3, 4, 'Tercera mayor'],
    [4, 5, 'Cuarta justa'],
    [4, 6, 'Cuarta aumentada'],
    [5, 6, 'Quinta disminuida'],
    [6, 8, 'Sexta menor'],
    [7, 10, 'Séptima menor'],
    [7, 9, 'Séptima disminuida'],
    [8, 12, 'Octava justa'],
  ])('%i nombres y %i semitonos es una %s', (numero, semitonos, nombre) => {
    expect(nombreDelIntervalo(numero, semitonos)).toBe(nombre);
  });

  // Los justos no tienen mayor ni menor, y un número que no es simple no tiene nombre aquí.
  it('no inventa intervalos que no existen', () => {
    expect(() => nombreDelIntervalo(4, 3)).toThrow(RangeError);
    expect(() => nombreDelIntervalo(3, 7)).toThrow(RangeError);
    expect(() => nombreDelIntervalo(1, 0)).toThrow(RangeError);
    expect(() => nombreDelIntervalo(9, 14)).toThrow(RangeError);
  });
});

/**
 * Lo que los porqués afirman, comprobado en lo que suena. Casi todo lo que estaba
 * mal estaba mal **solo en menor**: se escribió pensando en Do mayor y la
 * tonalidad menor heredaba frases que en ella eran falsas.
 */
describe('la teoría de las unidades de oído es verdad en los dos modos', () => {
  const TRIADA_DE_LA_TONICA = (mode: KeyMode) => (mode === 'major' ? [0, 4, 7] : [0, 3, 7]);
  const comunes = (a: readonly number[], b: readonly number[]) =>
    a.filter((nota) => b.includes(nota)).length;

  it('la última de especies es una tríada disminuida', () => {
    for (const [tonic, mode] of TONALIDADES) {
      // La cuarta: la que se añadió detrás no la movió.
      const ultima = earExercises('quality', tonic, mode)[3]!;
      const { root, notes } = sonidoDe(ultima.degrees[0]!, tonic, mode);
      const desdeLaFundamental = notes.map((nota) => normalizePitchClass(nota - root)).sort();
      expect(desdeLaFundamental, `${tonic} ${mode}`).toEqual([0, 3, 6]);
      expect(buena(ultima)).toBe('Disminuido');
    }
  });

  it('el acorde de la relativa es el de la relativa', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [, , relativa] = earExercises('degree', tonic, mode);
      const { root } = sonidoDe(relativa!.degrees[1]!, tonic, mode);
      // La relativa menor está una sexta mayor arriba; la mayor, una tercera menor.
      expect(normalizePitchClass(root - tonic), `${tonic} ${mode}`).toBe(mode === 'major' ? 9 : 3);
    }
  });

  it('la cadencia rota cae en un acorde que comparte dos notas con la tónica', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const rota = earExercises('cadence', tonic, mode)[3]!;
      const ultimo = sobreLaTonica(rota.degrees.at(-1)!, tonic, mode);
      expect(comunes(ultimo, TRIADA_DE_LA_TONICA(mode)), `${tonic} ${mode}`).toBe(2);
      expect(rota.degrees.at(-2)).toBe('V');
    }
  });

  it('la séptima del primer grado está a medio tono en mayor y a un tono en menor', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [primero] = earExercises('sevenths', tonic, mode);
      const notas = sobreLaTonica(primero!.degrees[1]!, tonic, mode);
      const septima = mode === 'major' ? 11 : 10;
      expect(notas, `${tonic} ${mode}`).toContain(septima);
      expect(primero!.why).toContain(mode === 'major' ? 'medio tono' : 'un tono');
    }
  });

  it('lo que es de casa es de la escala, y lo que viene de fuera trae una nota que no está', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const escala = new Set(scaleNotes(tonic, mode === 'major' ? 'major' : 'naturalMinor'));
      const [deCasa, deFuera, delParalelo] = earExercises('borrowed', tonic, mode);
      const fuera = (ejercicio: EarExercise) =>
        sonidoDe(ejercicio.degrees[1]!, tonic, mode).notes.filter((nota) => !escala.has(nota));

      expect(fuera(deCasa!), `${tonic} ${mode}`).toEqual([]);
      expect(fuera(deFuera!), `${tonic} ${mode}`).toHaveLength(1);
      expect(fuera(delParalelo!).length, `${tonic} ${mode}`).toBeGreaterThan(0);
    }
  });

  /**
   * Del paralelo se trae la tercera contraria: en mayor la menor, que oscurece; en
   * menor la mayor, que aclara. La respuesta tiene que seguir a lo que suena.
   */
  it('lo traído del paralelo aclara u oscurece según lo que le pasa a la tercera', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const delParalelo = earExercises('borrowed', tonic, mode)[2]!;
      const notas = sobreLaTonica(delParalelo.degrees[1]!, tonic, mode);
      const aclara = notas.includes(4) && mode === 'minor';
      const oscurece = notas.includes(3) && mode === 'major';
      expect(aclara || oscurece, `${tonic} ${mode}`).toBe(true);
      expect(buena(delParalelo)).toBe(aclara ? 'Aclara' : 'Oscurece');
    }
  });

  it('con sensible es con sensible, y sin ella es sin ella', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [conSensible, sinSensible, plagal] = earExercises('modes', tonic, mode);
      const lleva = (ejercicio: EarExercise) =>
        sobreLaTonica(ejercicio.degrees[1]!, tonic, mode).includes(11);

      expect(lleva(conSensible!), `${tonic} ${mode}`).toBe(true);
      expect(lleva(sinSensible!), `${tonic} ${mode}`).toBe(false);
      expect(lleva(plagal!), `${tonic} ${mode}`).toBe(false);
      // Cada modo se nombra a sí mismo, no al de otro.
      expect(conSensible!.why).not.toContain(mode === 'major' ? 'armónico' : 'jónico');
      expect(sinSensible!.why).toContain(mode === 'major' ? 'mixolidio' : 'eólico');
    }
  });

  it('la dominante que «contiene el tritono» lo contiene', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const tensa = earExercises('functions', tonic, mode)[1]!;
      const notas = sobreLaTonica(tensa.degrees[1]!, tonic, mode);
      expect(tensa.why).toContain('tritono');
      // La sensible y el cuarto grado: seis semitonos.
      expect(notas, `${tonic} ${mode}`).toEqual(expect.arrayContaining([11, 5]));
    }
  });

  it('el sexto grado reposa, y el enunciado dice bien cómo suena', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const sexto = earExercises('functions', tonic, mode)[2]!;
      const { root, notes } = sonidoDe(sexto.degrees[1]!, tonic, mode);
      const esMenor = notes.includes(normalizePitchClass(root + 3));
      expect(sexto.prompt, `${tonic} ${mode}`).toContain(esMenor ? 'triste' : 'alegre');
      expect(
        comunes(sobreLaTonica(sexto.degrees[1]!, tonic, mode), TRIADA_DE_LA_TONICA(mode)),
      ).toBe(2);
    }
  });

  it('el sustituto de la tónica llega del V y comparte dos notas con ella', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const sustituto = earExercises('substitutions', tonic, mode)[1]!;
      const ultimo = sobreLaTonica(sustituto.degrees.at(-1)!, tonic, mode);
      expect(comunes(ultimo, TRIADA_DE_LA_TONICA(mode)), `${tonic} ${mode}`).toBe(2);
      // Del V al VI: el sexto grado, mayor o menor según el modo.
      const { root } = sonidoDe(sustituto.degrees.at(-1)!, tonic, mode);
      expect(normalizePitchClass(root - tonic), `${tonic} ${mode}`).toBe(mode === 'major' ? 9 : 8);
      expect(sustituto.degrees.at(-2)).toBe('V');
    }
  });

  it('el plagal nombra el cuarto grado como se escribe en su modo', () => {
    const plagal = earExercises('cadence', A, 'minor')[2]!;
    expect(buena(plagal)).toBe('Con el iv, Dm');
  });
});

/**
 * El oído dice los acordes como los dicen las lecciones de teoría: con la letra
 * de su grado. Con los doce nombres de `resolveDegree`, el vii° de F# mayor era
 * «Fdim» aquí y «E#dim» en la unidad de los grados, y el bVII de Db mayor, «B»
 * aquí y «Cb» en la de intercambio modal.
 */
describe('cada acorde con la letra de su grado', () => {
  const nombre = (name: Parameters<typeof pitchClassFromName>[0]) => pitchClassFromName(name);
  const simbolo = (kind: EarKind, indice: number, paso: number, tonic: PitchClass, mode: KeyMode) =>
    sonidoDe(earExercises(kind, tonic, mode)[indice]!.degrees[paso]!, tonic, mode).symbol;

  it('el disminuido, el prestado, el napolitano y la dominante de la dominante', () => {
    expect(simbolo('quality', 3, 0, nombre('F#'), 'major')).toBe('E#dim');
    expect(simbolo('quality', 3, 0, nombre('D#'), 'minor')).toBe('E#dim');
    expect(simbolo('borrowed', 1, 1, nombre('Db'), 'major')).toBe('Cb');
    expect(simbolo('borrowed', 2, 1, nombre('Db'), 'major')).toBe('Bbb');
    expect(simbolo('borrowed', 1, 1, nombre('Bb'), 'minor')).toBe('Cb');
    expect(simbolo('circle', 1, 1, nombre('D#'), 'minor')).toBe('E#');
    // Lo de siempre no cambia.
    expect(simbolo('quality', 3, 0, C, 'major')).toBe('Bdim');
    expect(simbolo('borrowed', 1, 1, C, 'major')).toBe('Bb');
    expect(simbolo('circle', 1, 1, A, 'minor')).toBe('B');
  });

  it('en las veinticuatro, el disminuido de oído es el de la lista de grados', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const disminuido = simbolo('quality', 3, 0, tonic, mode);
      expect(lessonNotes('degrees', tonic, mode).points[0], `${tonic} ${mode}`).toContain(
        ` ${disminuido}`,
      );
    }
  });

  it('el sustituto tritonal se queda con el nombre que le da la lección de sustituciones', () => {
    // En Db mayor sería en rigor Ebb7, y la lección lo escribe D7: el oído también.
    expect(simbolo('substitutions', 2, 2, nombre('Db'), 'major')).toBe('D7');
  });
});

/** Los porqués que decían algo que no es verdad, o que no se ha explicado todavía. */
describe('lo que explican los porqués', () => {
  it('el mayor y el menor no comparten la quinta: comparten que es justa', () => {
    expect(earExercises('quality', C, 'major')[1]!.why).toContain('la quinta es justa en los dos');
  });

  it('la relativa y la vecina se explican sin dominantes secundarias, que son de Profesional', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [, , paseo] = earExercises('circle', tonic, mode);
      expect(paseo!.why, `${tonic} ${mode}`).not.toContain('secundaria');
    }
    expect(earExercises('circle', C, 'major')[2]!.why).toContain('su tercera es la sensible de G');
  });

  it('el napolitano se anuncia en el oído, que va un curso antes que su lección', () => {
    expect(earExercises('borrowed', A, 'minor')[1]!.why).toContain(
      'En el curso que viene se estudia como napolitana',
    );
  });
});

/** Las notas de un paso desde su fundamental, ordenadas: la especie, sin la tonalidad. */
function especieQueSuena(paso: EarStep, tonic: PitchClass, mode: KeyMode): number[] {
  const { root, notes } = sonidoDe(paso, tonic, mode);
  return notes.map((nota) => normalizePitchClass(nota - root)).sort((a, b) => a - b);
}

/** Si entre las notas hay dos a seis semitonos: un tritono. */
function llevaTritono(notes: readonly number[]): boolean {
  return notes.some((a) => notes.some((b) => normalizePitchClass(b - a) === 6));
}

function escalaDe(tonic: PitchClass, mode: KeyMode): Set<number> {
  return new Set(scaleNotes(tonic, mode === 'major' ? 'major' : 'naturalMinor'));
}

function fueraDeLaEscala(paso: EarStep, tonic: PitchClass, mode: KeyMode): number[] {
  const escala = escalaDe(tonic, mode);
  return sonidoDe(paso, tonic, mode).notes.filter((nota) => !escala.has(nota));
}

/**
 * Las clases flojas tenían tres preguntas, y una unidad de tres se aprueba casi
 * por eliminación. Ninguna baja de cinco, y cada modo pregunta las mismas: el
 * repaso guarda las preguntas por su posición y la posición vale en los dos.
 */
describe('cuántas preguntas tiene cada clase', () => {
  it('ninguna baja de cinco, y mayor y menor tienen las mismas', () => {
    for (const kind of CLASES) {
      for (const [tonic, mode] of TONALIDADES) {
        expect(earExercises(kind, tonic, mode).length, `${kind}`).toBeGreaterThanOrEqual(5);
      }
      expect(earExercises(kind, C, 'major').length, kind).toBe(
        earExercises(kind, A, 'minor').length,
      );
    }
  });

  // El repaso guarda la posición: las de antes siguen en su sitio.
  it('las preguntas que había siguen en su sitio', () => {
    expect(buena(earExercises('degree', C, 'major')[0]!)).toBe('G (V)');
    expect(earExercises('functions', C, 'major')[2]!.degrees).toEqual(['I', 'vi']);
    expect(earExercises('borrowed', C, 'major')[1]!.degrees).toEqual(['I', 'bVII']);
    expect(earExercises('modes', C, 'major')[2]!.degrees).toEqual(['I', 'IV', 'I']);
    expect(earExercises('circle', C, 'major')[2]!.degrees).toEqual(['I', 'V/V', 'V', 'I']);
    expect(buena(earExercises('sevenths', C, 'major')[2]!)).toBe('El segundo');
  });
});

describe('las preguntas añadidas a las clases que había', () => {
  it('dos grados seguidos: la buena dice los que suenan, en su orden', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [, , , ida, vuelta] = earExercises('degree', tonic, mode);
      for (const ejercicio of [ida!, vuelta!]) {
        const [, primero, segundo] = ejercicio.degrees.map(
          (paso) => sonidoDe(paso, tonic, mode).symbol,
        );
        expect(buena(ejercicio), `${tonic} ${mode}`).toMatch(
          new RegExp(`^${primero} \\(.+\\) y luego ${segundo} \\(`),
        );
      }
    }
  });

  it('en la frase entera, tensa la dominante y reposa el sexto grado', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [, , , tensa, reposa] = earExercises('functions', tonic, mode);
      expect(buena(tensa!)).toBe('El tercero');
      expect(llevaTritono(sonidoDe(tensa!.degrees[2]!, tonic, mode).notes)).toBe(true);
      expect(buena(reposa!)).toBe('El segundo');
      const sexto = sobreLaTonica(reposa!.degrees[1]!, tonic, mode);
      const tonica = mode === 'major' ? [0, 4, 7] : [0, 3, 7];
      expect(
        sexto.filter((nota) => tonica.includes(nota)),
        `${tonic} ${mode}`,
      ).toHaveLength(2);
    }
  });

  it('la séptima del cuarto grado no forma tritono, y al revés pide seguir la primera', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [, , , cuarto, alReves] = earExercises('sevenths', tonic, mode);
      const [triada, cuatriada] = cuarto!.degrees.map((paso) => sonidoDe(paso, tonic, mode));
      expect(cuatriada!.notes).toHaveLength(4);
      expect(cuatriada!.root).toBe(triada!.root);
      expect(llevaTritono(cuatriada!.notes), `${tonic} ${mode}`).toBe(false);
      expect(buena(cuarto!)).toBe('Suave, casi dulce');

      expect(buena(alReves!)).toBe('El primero');
      expect(llevaTritono(sonidoDe(alReves!.degrees[0]!, tonic, mode).notes)).toBe(true);
      expect(llevaTritono(sonidoDe(alReves!.degrees[1]!, tonic, mode).notes)).toBe(false);
    }
  });

  it('de fuera es de fuera, y lo que oscurece baja alguna nota', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [, , , cuarta, quinta] = earExercises('borrowed', tonic, mode);
      const fuera = fueraDeLaEscala(cuarta!.degrees[1]!, tonic, mode);
      expect(buena(cuarta!), `${tonic} ${mode}`).toBe(
        fuera.length > 0 ? 'De fuera' : 'De la tonalidad',
      );
      expect(buena(quinta!)).toBe('Oscurece');
      // Lo que trae de fuera está medio tono por debajo de una nota de la escala.
      const escala = escalaDe(tonic, mode);
      const traidas = fueraDeLaEscala(quinta!.degrees[1]!, tonic, mode);
      expect(traidas.length, `${tonic} ${mode}`).toBeGreaterThan(0);
      for (const nota of traidas) {
        expect(escala.has(normalizePitchClass(nota + 1)), `${tonic} ${mode}`).toBe(true);
      }
    }
  });

  /**
   * Cada modo por su nota: la que trae el acorde de en medio y la escala de la
   * tonalidad no tiene. Se mide sobre la tónica para no fiarse del texto.
   */
  it('la nota característica de cada modo es la que suena', () => {
    const NOTA: Readonly<Record<string, number>> = {
      'Lidio: la cuarta aumentada': 6,
      'Mixolidio: la séptima menor': 10,
      'Dórico: la sexta mayor': 9,
      'Frigio: la segunda menor': 1,
    };
    for (const [tonic, mode] of TONALIDADES) {
      const nuevas = earExercises('modes', tonic, mode).slice(3);
      expect(nuevas.map(buena)).toEqual(
        mode === 'major'
          ? ['Lidio: la cuarta aumentada', 'Mixolidio: la séptima menor']
          : ['Dórico: la sexta mayor', 'Frigio: la segunda menor'],
      );
      for (const ejercicio of nuevas) {
        const paso = ejercicio.degrees[1]!;
        const caracteristica = normalizePitchClass(tonic + NOTA[buena(ejercicio)]!);
        expect(fueraDeLaEscala(paso, tonic, mode), `${tonic} ${mode}`).toEqual([caracteristica]);
      }
    }
    expect(earExercises('modes', C, 'major')[3]!.why).toContain('trae F#');
    expect(earExercises('modes', A, 'minor')[3]!.why).toContain('D7 trae F#');
    expect(earExercises('modes', A, 'minor')[4]!.why).toContain('Bb trae Bb');
  });

  it('el acorde de la vecina de abajo es de casa, y su puerta trae una nota', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [, , , suAcorde, suPuerta] = earExercises('circle', tonic, mode);
      expect(fueraDeLaEscala(suAcorde!.degrees[1]!, tonic, mode)).toEqual([]);
      expect(buena(suAcorde!)).toBe('Sigue en casa');
      // En mayor, la séptima rebajada; en menor, la sensible del iv.
      const nueva = normalizePitchClass(tonic + (mode === 'major' ? 10 : 4));
      expect(fueraDeLaEscala(suPuerta!.degrees[1]!, tonic, mode), `${tonic} ${mode}`).toEqual([
        nueva,
      ]);
      expect(buena(suPuerta!)).toBe('Trae una nota que aquí no está');
    }
    expect(earExercises('circle', C, 'major')[4]!.why).toContain('trae Bb');
    expect(earExercises('circle', A, 'minor')[4]!.why).toContain('trae C#');
    expect(earExercises('circle', A, 'minor')[4]!.why).toContain('sensible de Dm');
  });

  it('el II hace de IV, y la dominante y su sustituto se reconocen sueltos', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const [, , , segundo, tritonal, dominante] = earExercises('substitutions', tonic, mode);
      const delII = sonidoDe(segundo!.degrees[1]!, tonic, mode).notes;
      const delIV = sonidoDe(mode === 'major' ? 'IV' : 'iv', tonic, mode).notes;
      expect(
        delII.filter((nota) => delIV.includes(nota)),
        `${tonic} ${mode}`,
      ).toHaveLength(2);
      expect(buena(segundo!)).toBe('Otro que hace su papel');

      const sustituto = sonidoDe(tritonal!.degrees[2]!, tonic, mode);
      expect(normalizePitchClass(sustituto.root - tonic)).toBe(1);
      expect(buena(tritonal!)).toBe('Otro que hace su papel');

      const laDeVerdad = sonidoDe(dominante!.degrees[2]!, tonic, mode);
      expect(normalizePitchClass(laDeVerdad.root - tonic)).toBe(7);
      expect(buena(dominante!)).toBe('La dominante');
    }
  });
});

describe('qué nota va en el bajo', () => {
  /** Lo que el bajo es respecto a la fundamental, según la respuesta. */
  const SOBRE_LA_FUNDAMENTAL: Readonly<Record<string, readonly number[]>> = {
    'La fundamental: estado fundamental': [0],
    'La tercera: primera inversión (6)': [3, 4],
    'La quinta: segunda inversión (6/4)': [7],
  };
  /** Cuál de los pasos es el que se pregunta. */
  const PREGUNTADO = [1, 1, 1, 1, 0, 0];

  it('la nota más grave es la que dice la buena, en las veinticuatro', () => {
    for (const [tonic, mode] of TONALIDADES) {
      earExercises('inversions', tonic, mode).forEach((ejercicio, indice) => {
        const cual = PREGUNTADO[indice]!;
        const paso = ejercicio.degrees[cual]!;
        const midis = programaDe(ejercicio, tonic, mode, 100)[cual]!.midis;
        const grave = Math.min(...midis);
        const { root, notes } = sonidoDe(paso, tonic, mode);
        // Las tres notas del acorde, y la de abajo es la que se dice.
        expect(new Set(midis.map((midi) => normalizePitchClass(midi)))).toEqual(new Set(notes));
        expect(
          SOBRE_LA_FUNDAMENTAL[buena(ejercicio)],
          `${tonic} ${mode}: «${ejercicio.prompt}»`,
        ).toContain(normalizePitchClass(grave - root));
      });
    }
  });

  it('en Do mayor, C/E suena E3, G3 y C4', () => {
    const [primera] = earExercises('inversions', C, 'major');
    expect(sonidoDe(primera!.degrees[1]!, C, 'major').symbol).toBe('C/E');
    expect(programaDe(primera!, C, 'major', 100)[1]!.midis).toEqual([52, 55, 60]);
    expect(primera!.why).toContain('con la tercera, E, abajo');
  });

  it('el bajo de una inversión se escribe con la letra que le toca', () => {
    // La tercera de B en Fa sostenido mayor... el V de F# es C#, y su tercera es E#, no F.
    const cuarta = earExercises('inversions', pitchClassFromName('F#'), 'major')[3]!;
    expect(sonidoDe(cuarta.degrees[1]!, pitchClassFromName('F#'), 'major').symbol).toBe('C#/E#');
    const menor = earExercises('inversions', A, 'minor')[3]!;
    expect(sonidoDe(menor.degrees[1]!, A, 'minor').symbol).toBe('E/G#');
  });

  it('en el 6/4 de floreo y en el cadencial el bajo no se mueve', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const ejercicios = earExercises('inversions', tonic, mode);
      const bajos = (indice: number) =>
        programaDe(ejercicios[indice]!, tonic, mode, 100).map((paso) => Math.min(...paso.midis));
      const [antes, floreo, despues] = bajos(2);
      expect(floreo, `${tonic} ${mode}`).toBe(antes);
      expect(despues).toBe(antes);
      const [cadencial, dominante] = bajos(4);
      expect(cadencial, `${tonic} ${mode}`).toBe(dominante);
    }
  });

  it('la sensible del bajo sube medio tono a la tónica, en las veinticuatro', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const conLaSensible = earExercises('inversions', tonic, mode)[3]!;
      const [antes, sensible, llegada] = programaDe(conLaSensible, tonic, mode, 100).map((paso) =>
        Math.min(...paso.midis),
      );
      // C3 – B2 – C3 en Do: la sensible, un semitono por debajo de las dos tónicas.
      expect(llegada! - sensible!, `${tonic} ${mode}`).toBe(1);
      expect(antes, `${tonic} ${mode}`).toBe(llegada);
    }
    expect(
      programaDe(earExercises('inversions', C, 'major')[3]!, C, 'major', 100).map(
        (paso) => paso.midis,
      ),
    ).toEqual([
      [48, 52, 55],
      [47, 50, 55],
      [48, 52, 55],
    ]);
  });

  it('la dominante en primera inversión lleva la sensible abajo', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const conLaSensible = earExercises('inversions', tonic, mode)[3]!;
      const grave = Math.min(...programaDe(conLaSensible, tonic, mode, 100)[1]!.midis);
      expect(normalizePitchClass(grave - tonic), `${tonic} ${mode}`).toBe(11);
    }
  });
});

describe('las cuatro especies de séptima', () => {
  const FORMA: Readonly<Record<string, readonly number[]>> = {
    'Séptima mayor (maj7)': [0, 4, 7, 11],
    'Séptima de dominante (7)': [0, 4, 7, 10],
    'Menor con séptima (m7)': [0, 3, 7, 10],
    'Semidisminuido (m7b5)': [0, 3, 6, 10],
  };

  it('lo que suena es la especie que dice la buena, en las veinticuatro', () => {
    for (const [tonic, mode] of TONALIDADES) {
      for (const ejercicio of earExercises('seventhKinds', tonic, mode)) {
        const preguntado = ejercicio.degrees.at(-1)!;
        expect(especieQueSuena(preguntado, tonic, mode), `${tonic} ${mode}`).toEqual(
          FORMA[buena(ejercicio)],
        );
      }
    }
  });

  it('las cuatro sueltas son de la escala, y salen las cuatro', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const sueltas = earExercises('seventhKinds', tonic, mode).slice(0, 4);
      expect(new Set(sueltas.map(buena)).size).toBe(4);
      for (const ejercicio of sueltas) {
        // La dominante en menor es la del armónico: su sensible es la única de fuera.
        const fuera = fueraDeLaEscala(ejercicio.degrees[0]!, tonic, mode);
        expect(fuera, `${tonic} ${mode}: ${buena(ejercicio)}`).toEqual(
          mode === 'minor' && buena(ejercicio) === 'Séptima de dominante (7)'
            ? [normalizePitchClass(tonic + 11)]
            : [],
        );
      }
    }
  });

  it('el semidisminuido suena con la quinta disminuida', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const ejercicio = earExercises('seventhKinds', tonic, mode).find(
        (uno) => buena(uno) === 'Semidisminuido (m7b5)' && uno.degrees.length === 1,
      )!;
      expect(especieQueSuena(ejercicio.degrees[0]!, tonic, mode)).toContain(6);
    }
  });

  it('cada pareja es la misma fundamental, y cambia una sola nota', () => {
    for (const [tonic, mode] of TONALIDADES) {
      for (const pareja of earExercises('seventhKinds', tonic, mode).slice(4)) {
        const [una, otra] = pareja.degrees.map((paso) => sonidoDe(paso, tonic, mode));
        expect(otra!.root).toBe(una!.root);
        expect(otra!.notes.filter((nota) => !una!.notes.includes(nota))).toHaveLength(1);
      }
    }
  });

  it('los porqués escriben la fundamental con la letra de su grado', () => {
    const semidisminuido = earExercises('seventhKinds', pitchClassFromName('F#'), 'major')[3]!;
    expect(semidisminuido.why).toContain('E#m7b5');
    expect(earExercises('seventhKinds', C, 'major')[0]!.why).toContain('Cmaj7');
    expect(earExercises('seventhKinds', A, 'minor')[3]!.why).toContain('Bm7b5');
  });
});

describe('las dominantes secundarias', () => {
  it('la secundaria trae la sensible del que viene, y la de casa no trae nada', () => {
    for (const [tonic, mode] of TONALIDADES) {
      for (const ejercicio of earExercises('secondary', tonic, mode)) {
        const [, cual, destino] = ejercicio.degrees;
        const sensible = normalizePitchClass(sonidoDe(destino!, tonic, mode).root - 1);
        const fuera = fueraDeLaEscala(cual!, tonic, mode);
        const notas = sonidoDe(cual!, tonic, mode).notes;
        const donde = `${tonic} ${mode}: ${gradoDe(cual as never)}`;
        if (buena(ejercicio) === 'La dominante del tercero') {
          expect(fuera, donde).toContain(sensible);
          expect(especieQueSuena(cual!, tonic, mode), donde).toEqual([0, 4, 7]);
        } else {
          expect(fuera, donde).toEqual([]);
          expect(notas, donde).not.toContain(sensible);
        }
      }
    }
  });

  it('cada secundaria se compara con un acorde de casa sobre su misma fundamental', () => {
    const fundamentales = (mode: KeyMode, tonic: PitchClass) =>
      earExercises('secondary', tonic, mode).map(
        (ejercicio) => sonidoDe(ejercicio.degrees[1]!, tonic, mode).root,
      );
    // En mayor van por parejas: V/V y ii, V/vi y iii, V/ii y vi.
    const enDo = fundamentales('major', C);
    expect(enDo[0]).toBe(enDo[1]);
    expect(enDo[2]).toBe(enDo[3]);
    expect(enDo[4]).toBe(enDo[5]);
  });

  it('la tercera que trae se escribe con su letra', () => {
    expect(earExercises('secondary', C, 'major')[1]!.why).toContain('cuya tercera, F#,');
    expect(earExercises('secondary', A, 'minor')[1]!.why).toContain('cuya tercera, D#,');
  });
});

describe('los esquemas de siempre', () => {
  it('la buena es lo que suena, escrito en grados', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const ejercicios = earExercises('progressions', tonic, mode);
      for (const ejercicio of ejercicios.slice(0, 4)) {
        expect(buena(ejercicio)).toBe(ejercicio.degrees.join('–'));
        expect(ejercicio.choices).toHaveLength(4);
      }
      const [desdeElCuatro, desdeElCinco] = ejercicios.slice(4);
      expect(buena(desdeElCuatro!)).toContain(`${desdeElCuatro!.degrees.at(-2)}–`);
      expect(desdeElCinco!.degrees.at(-2)).toBe('V');
      expect(buena(desdeElCinco!)).toContain('V–');
    }
  });

  it('en mayor son los cuatro del pop, y en menor los suyos', () => {
    expect(earExercises('progressions', C, 'major').slice(0, 4).map(buena)).toEqual([
      'I–V–vi–IV',
      'I–IV–V–IV',
      'vi–IV–I–V',
      'I–vi–IV–V',
    ]);
    expect(earExercises('progressions', A, 'minor').slice(0, 4).map(buena)).toEqual([
      'i–VI–III–VII',
      'i–iv–V–iv',
      'i–VII–VI–V',
      'i–VI–iv–V',
    ]);
  });

  it('en menor, la dominante es el único de sus cuatro acordes con una nota de fuera', () => {
    // «De los cuatro» se leía como los cuatro esquemas, y la andaluza también lleva el V.
    const segundo = earExercises('progressions', A, 'minor')[1]!;
    expect(segundo.why).toContain('el único de sus cuatro acordes que trae una nota de fuera');
  });

  // El bucle en menor «son los mismos acordes que el vi–IV–I–V de la relativa»: se comprueba.
  it('el bucle en menor son los mismos acordes que el vi–IV–I–V de su relativa', () => {
    for (const [tonic, mode] of TONALIDADES.filter(([, modo]) => modo === 'minor')) {
      const bucle = earExercises('progressions', tonic, mode)[0]!;
      const relativa = normalizePitchClass(tonic + 3);
      const delMayor = earExercises('progressions', relativa as PitchClass, 'major')[2]!;
      expect(
        bucle.degrees.map((paso) => sonidoDe(paso, tonic, mode).notes),
        `${tonic}`,
      ).toEqual(
        delMayor.degrees.map((paso) => sonidoDe(paso, relativa as PitchClass, 'major').notes),
      );
    }
  });
});

describe('el dictado melódico', () => {
  it('lo que suena es lo que dice la buena, nota a nota y a su altura', () => {
    for (const [tonic, mode] of TONALIDADES) {
      const escala = scaleNotes(tonic, mode === 'major' ? 'major' : 'naturalMinor');
      for (const ejercicio of earExercises('melody', tonic, mode)) {
        const [casa, ...notas] = ejercicio.degrees;
        expect(ejercicio.reference).toBe(1);
        expect(sonidoDe(casa!, tonic, mode).root).toBe(tonic);
        // La buena, escrita con los nombres de lo que suena.
        expect(buena(ejercicio), `${tonic} ${mode}`).toBe(
          notas.map((paso) => sonidoDe(paso, tonic, mode).symbol).join(' – '),
        );
        expect(notas.length).toBeGreaterThanOrEqual(3);
        expect(notas.length).toBeLessThanOrEqual(5);

        const alturas = programaDe(ejercicio, tonic, mode, 100)
          .slice(1)
          .map((paso) => paso.midis);
        // Una nota cada vez, empezando por la tónica en el Do central y de la escala.
        expect(alturas.every((midis) => midis.length === 1)).toBe(true);
        expect(alturas[0]).toEqual([60 + tonic]);
        for (const [midi] of alturas) {
          expect(escala).toContain(normalizePitchClass(midi!));
        }
      }
    }
  });

  it('en Do mayor, el arpegio sube hasta la octava', () => {
    const arpegio = earExercises('melody', C, 'major').at(-1)!;
    expect(buena(arpegio)).toBe('C – E – G – C');
    expect(
      programaDe(arpegio, C, 'major', 100)
        .slice(1)
        .map((paso) => paso.midis[0]),
    ).toEqual([60, 64, 67, 72]);
  });
});

/**
 * Las clases que llegaron con el temario ampliado tienen cada una su unidad, con
 * un id de oído y una presentación corta: los contenidos hacen de contrato con lo
 * que suena (adr/0096).
 */
describe('las clases nuevas en el temario', () => {
  it('cada una tiene su unidad de oído, con su título y de dos a cuatro contenidos', () => {
    for (const clase of [
      'inversions',
      'melody',
      'progressions',
      'secondary',
      'seventhKinds',
      'rhythm',
      'syncopation',
      'scales',
      'modeScales',
    ]) {
      const unidad = COURSES.flatMap((curso) => curso.units).find(
        (unit) => unit.kind === 'ear' && unit.ear === clase,
      );
      expect(unidad, clase).toBeDefined();
      expect(CLASES, clase).toContain(clase);
      expect(unidad!.id, clase).toMatch(/^[ep]\d-oido-[a-z-]+$/);
      expect(unidad!.title.length, clase).toBeLessThanOrEqual(45);
      expect(CONTENIDOS_DE_UNIDAD[unidad!.id]!.length, clase).toBeGreaterThanOrEqual(2);
      expect(CONTENIDOS_DE_UNIDAD[unidad!.id]!.length, clase).toBeLessThanOrEqual(4);
    }
  });
});

/** Las celdas de un ritmo escrito en una opción, leídas por su nombre. */
function celdasDe(texto: string): Celda[] {
  return texto.split(' · ').map((nombre) => {
    const celda = (Object.keys(CELDAS) as Celda[]).find((id) => CELDAS[id].nombre === nombre);
    expect(celda, `«${nombre}» no es una celda`).toBeDefined();
    return celda!;
  });
}

/** Cuándo entra cada golpe que suena y lo que dura, en negras: lo que se oye de un ritmo. */
function huella(celdas: readonly Celda[]): string {
  let en = 0;
  const suenan: string[] = [];
  for (const golpe of golpesDe(celdas)) {
    if (golpe.suena) suenan.push(`${en.toFixed(3)}+${golpe.negras.toFixed(3)}`);
    en += golpe.negras;
  }
  return suenan.join(' ');
}

const negrasDe = (celdas: readonly Celda[]) =>
  golpesDe(celdas).reduce((total, golpe) => total + golpe.negras, 0);

/**
 * El dictado rítmico: lo único de oído en el que la altura no importa y lo que se
 * pregunta es **cuándo** entra cada golpe. Lo que tiene que cumplir es que la
 * buena sea lo que suena y que ninguna mala suene igual que ella.
 */
describe('el dictado rítmico', () => {
  const RITMICAS = ['rhythm', 'syncopation'] as const;

  it('la buena es lo que suena, y cada opción es un compás que se distingue de oído', () => {
    for (const kind of RITMICAS) {
      for (const [tonic, mode] of TONALIDADES) {
        for (const ejercicio of earExercises(kind, tonic, mode)) {
          expect(ejercicio.degrees).toHaveLength(1);
          const paso = ejercicio.degrees[0]!;
          expect(esRitmo(paso), kind).toBe(true);
          const { ritmo } = paso as EarRitmo;
          expect(buena(ejercicio)).toBe(ritmoEscrito(ritmo));
          expect(sonidoDe(paso, tonic, mode).symbol).toBe(ritmoEscrito(ritmo));

          const opciones = ejercicio.choices.map((choice) => celdasDe(choice.text));
          // Todas llenan el mismo compás que la buena: una opción con una parte de
          // más se descartaría contando, no oyendo.
          for (const opcion of opciones) {
            expect(negrasDe(opcion), ejercicio.prompt).toBeCloseTo(negrasDe(ritmo));
          }
          // Y ninguna suena igual que otra: mismos golpes en el mismo sitio con la
          // misma duración serían dos respuestas buenas.
          const huellas = opciones.map(huella);
          expect(new Set(huellas).size, ejercicio.prompt).toBe(huellas.length);
          expect(opciones.length).toBe(4);
        }
      }
    }
  });

  /*
    En el ritmo simple, lo que distingue las opciones es dónde entran los golpes:
    una negra con su silencio y una blanca empiezan en el mismo sitio, y en un
    altavoz pequeño se oyen igual.
  */
  it('en el ritmo simple, las opciones se distinguen por dónde caen los ataques', () => {
    const ataques = (celdas: readonly Celda[]) => {
      let enNegras = 0;
      const donde: number[] = [];
      for (const golpe of golpesDe(celdas)) {
        if (golpe.suena) donde.push(enNegras);
        enNegras += golpe.negras;
      }
      return donde.join(',');
    };
    for (const ejercicio of earExercises('rhythm', C, 'major')) {
      const huellas = ejercicio.choices.map((choice) => ataques(celdasDe(choice.text)));
      expect(new Set(huellas).size, ejercicio.prompt).toBe(huellas.length);
    }
  });

  it('el ritmo simple solo usa las figuras de su lección, y el otro trae lo que se sale del pulso', () => {
    const celdas = (kind: EarKind) =>
      new Set(
        earExercises(kind, C, 'major').flatMap((ejercicio) =>
          ejercicio.choices.flatMap((choice) => celdasDe(choice.text)),
        ),
      );
    expect([...celdas('rhythm')].sort()).toEqual(
      ['blanca', 'dosCorcheas', 'negra', 'puntillo', 'silencio'].sort(),
    );
    for (const nueva of ['sincopa', 'contratiempo', 'tresillo', 'negraYCorchea'] as const) {
      expect(celdas('syncopation')).toContain(nueva);
    }
  });

  it('primero un compás de pulso, y luego el ritmo con el pulso debajo', () => {
    const porPulso = msPerBeat(100);
    // Negra · negra · dos corcheas · negra, a pulso y medio la negra.
    const ejercicio = earExercises('rhythm', C, 'major').find(
      (candidato) => buena(candidato) === 'negra · negra · dos corcheas · negra',
    )!;
    const programa = programaDe(ejercicio, C, 'major', 100);
    const pulso = programa.filter((paso) => paso.midis[0] === 84);
    const ritmo = programa.filter((paso) => paso.midis[0] === 60);

    expect(pulso.map((paso) => paso.startMs / porPulso)).toEqual([0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5]);
    expect(ritmo.map((paso) => paso.startMs / porPulso)).toEqual([6, 7.5, 9, 9.75, 10.5]);
    expect(ritmo.map((paso) => paso.durationMs / porPulso)).toEqual([1.5, 1.5, 0.75, 0.75, 1.5]);
    // Todo suena a una sola altura: el pulso arriba y el ritmo en el Do central.
    expect(programa.every((paso) => paso.midis.length === 1)).toBe(true);
  });

  it('los silencios no suenan, y una blanca dura lo que dos negras', () => {
    const porPulso = msPerBeat(100);
    const delRitmo = (texto: string) => {
      const ejercicio = earExercises('rhythm', A, 'minor').find(
        (candidato) => buena(candidato) === texto,
      )!;
      return programaDe(ejercicio, A, 'minor', 100).filter((paso) => paso.midis[0] === 60 + A);
    };
    const conSilencios = delRitmo('negra · silencio de negra · negra · silencio de negra');
    expect(conSilencios.map((paso) => paso.startMs / porPulso)).toEqual([6, 9]);
    expect(delRitmo('blanca · negra · negra')[0]!.durationMs / porPulso).toBe(3);
  });

  it('el seis por ocho marca el pulso cada negra con puntillo', () => {
    const porPulso = msPerBeat(100);
    for (const ejercicio of earExercises('syncopation', C, 'major')) {
      const paso = ejercicio.degrees[0] as EarRitmo;
      const pulso = programaDe(ejercicio, C, 'major', 100).filter(
        (evento) => evento.midis[0] === 84,
      );
      const entre = (pulso[1]!.startMs - pulso[0]!.startMs) / porPulso;
      // La negra dura pulso y medio: en el compuesto el pulso es negra y media.
      expect(entre, ejercicio.prompt).toBeCloseTo(paso.compuesto === true ? 2.25 : 1.5);
      // Un compás de entrada y uno de ritmo, con los mismos pulsos.
      const pulsos = negrasDe(paso.ritmo) / (paso.compuesto === true ? 1.5 : 1);
      expect(pulso).toHaveLength(2 * pulsos);
    }
  });

  it('ningún golpe se monta encima del siguiente, ni en el tresillo', () => {
    for (const kind of RITMICAS) {
      for (const ejercicio of earExercises(kind, C, 'major')) {
        const ritmo = programaDe(ejercicio, C, 'major', 100).filter((paso) => paso.midis[0] === 60);
        for (let i = 1; i < ritmo.length; i += 1) {
          const anterior = ritmo[i - 1]!;
          expect(anterior.startMs + anterior.durationMs, ejercicio.prompt).toBeLessThanOrEqual(
            ritmo[i]!.startMs + 0.001,
          );
        }
      }
    }
  });
});

/** Cómo se llama cada escala en las opciones, para leerlas de vuelta. */
function escalaDelTexto(texto: string): ScaleId {
  if (texto === 'Jónico, el mayor') return 'major';
  if (texto === 'Eólico, el menor natural') return 'naturalMinor';
  const escala = (Object.keys(SCALES) as ScaleId[]).find((id) => SCALES[id].name === texto);
  expect(escala, `«${texto}» no es una escala`).toBeDefined();
  return escala!;
}

/**
 * Qué escala ha sonado: la buena es su nombre, y lo que suena son sus notas a su
 * altura, desde la tónica hasta la octava.
 */
describe('las escalas enteras, de oído', () => {
  const DE_ESCALAS = ['scales', 'modeScales'] as const;

  it('suena la escala que dice la buena, nota a nota y a su altura, en las veinticuatro', () => {
    for (const kind of DE_ESCALAS) {
      for (const [tonic, mode] of TONALIDADES) {
        for (const ejercicio of earExercises(kind, tonic, mode)) {
          const paso = ejercicio.degrees[0]!;
          expect(ejercicio.degrees).toHaveLength(1);
          expect(esEscala(paso)).toBe(true);
          const { escala, bajando } = paso as EarEscala;
          expect(escalaDelTexto(buena(ejercicio)), `${kind} en ${tonic} ${mode}`).toBe(escala);

          const subiendo = [...SCALES[escala].intervals, 12].map((s) => 60 + tonic + s);
          const alturas = programaDe(ejercicio, tonic, mode, 100).map((nota) => nota.midis);
          expect(alturas).toEqual(
            (bajando === true ? [...subiendo].reverse() : subiendo).map((midi) => [midi]),
          );
        }
      }
    }
  });

  it('ninguna mala tiene las mismas notas que la buena', () => {
    for (const kind of DE_ESCALAS) {
      for (const ejercicio of earExercises(kind, C, 'major')) {
        const notas = ejercicio.choices.map((choice) =>
          scaleNotes(C, escalaDelTexto(choice.text)).join(','),
        );
        expect(new Set(notas).size, ejercicio.prompt).toBe(notas.length);
      }
    }
  });

  it('cada nota lleva la letra de su grado: una letra por nota en las veinticuatro', () => {
    for (const kind of DE_ESCALAS) {
      for (const [tonic, mode] of TONALIDADES) {
        for (const ejercicio of earExercises(kind, tonic, mode)) {
          const nombres = sonidoDe(ejercicio.degrees[0]!, tonic, mode).symbol.split(' ');
          // Sin la octava, que repite la tónica. La de blues no cuenta: su nota de
          // paso comparte letra con la quinta a propósito (`bluesNote`).
          const letras = nombres.slice(0, -1).map((nombre) => nombre.charAt(0));
          if ((ejercicio.degrees[0] as EarEscala).escala !== 'blues') {
            expect(new Set(letras).size, nombres.join(' ')).toBe(letras.length);
          }
          expect(nombres[0]).toBe(nombres.at(-1));
          expect(ejercicio.why).toContain(nombres.join(' '));
        }
      }
    }
  });

  it('en Do, la armónica sube con su sensible, y en Sol# menor la sensible es F##', () => {
    const armonica = (tonic: PitchClass, mode: KeyMode) =>
      earExercises('scales', tonic, mode).find(
        (ejercicio) =>
          buena(ejercicio) === 'Menor armónica' &&
          (ejercicio.degrees[0] as EarEscala).bajando !== true,
      )!;
    expect(sonidoDe(armonica(C, 'major').degrees[0]!, C, 'major').symbol).toBe('C D Eb F G Ab B C');
    const Gs = pitchClassFromName('G#');
    expect(sonidoDe(armonica(Gs, 'minor').degrees[0]!, Gs, 'minor').symbol).toBe(
      'G# A# B C# D# E F## G#',
    );
  });

  /*
    Una escala de otro modo sobre la tónica de quien estudia puede pedir dobles
    alteraciones —Db menor lleva Bbb—, y entonces se escribe sobre la enarmónica.
    Las únicas dobles que quedan son las sensibles de la propia tonalidad menor.
  */
  it('ninguna escala lleva dobles alteraciones, salvo la sensible de la propia menor', () => {
    const PROPIAS: readonly ScaleId[] = ['naturalMinor', 'harmonicMinor', 'melodicMinor'];
    for (const kind of DE_ESCALAS) {
      for (const [tonic, mode] of TONALIDADES) {
        for (const ejercicio of earExercises(kind, tonic, mode)) {
          const paso = ejercicio.degrees[0] as EarEscala;
          const nombres = sonidoDe(paso, tonic, mode).symbol.split(' ');
          const conDobles = nombres.some((nombre) => /##|bb/.test(nombre));
          const donde = `${paso.escala} en ${tonic} ${mode}`;
          if (mode === 'minor' && PROPIAS.includes(paso.escala)) {
            // La tónica es la de la tonalidad, aunque la sensible pida una doble.
            expect(nombres[0], donde).toBe(spelledName(keyTonic(tonic, mode)));
          } else {
            expect(conDobles, `${donde}: ${nombres.join(' ')}`).toBe(false);
          }
          // Lo que suena no cambia: la tónica escrita es la misma tecla.
          expect(parseSpelledName(nombres[0]!).pitch, donde).toBe(tonic);
        }
      }
    }
  });

  it('en Re bemol mayor la menor se escribe desde C#, y en Re# menor la mayor desde Eb', () => {
    const escrita = (kind: EarKind, tonic: PitchClass, mode: KeyMode, escala: ScaleId) => {
      const ejercicio = earExercises(kind, tonic, mode).find(
        (candidato) => (candidato.degrees[0] as EarEscala).escala === escala,
      )!;
      return { ejercicio, symbol: sonidoDe(ejercicio.degrees[0]!, tonic, mode).symbol };
    };
    const Db = pitchClassFromName('Db');
    const Ds = pitchClassFromName('D#');

    const menor = escrita('scales', Db, 'major', 'naturalMinor');
    expect(menor.symbol).toBe('C# D# E F# G# A B C#');
    // El porqué nombra las notas con la misma tónica que el símbolo.
    expect(menor.ejercicio.why).toContain('la tercera, E,');

    expect(escrita('scales', Ds, 'minor', 'major').symbol).toBe('Eb F G Ab Bb C D Eb');
    expect(escrita('modeScales', Ds, 'minor', 'lydian').symbol).toBe('Eb F G A Bb C D Eb');
    // La armónica de su propia tonalidad no se toca: su sensible es C##.
    expect(escrita('scales', Ds, 'minor', 'harmonicMinor').symbol).toBe('D# E# F# G# A# B C## D#');
  });

  it('la melódica no se pregunta bajando, que el conservatorio la baja natural', () => {
    for (const kind of DE_ESCALAS) {
      for (const ejercicio of earExercises(kind, C, 'major')) {
        const { bajando } = ejercicio.degrees[0] as EarEscala;
        if (bajando === true) {
          expect(ejercicio.choices.map((choice) => choice.text)).not.toContain('Menor melódica');
        }
      }
    }
  });

  it('cada unidad pregunta lo que ya enseña el temario en ese punto', () => {
    const preguntadas = (kind: EarKind) =>
      new Set(
        earExercises(kind, C, 'major').flatMap((ejercicio) =>
          ejercicio.choices.map((choice) => escalaDelTexto(choice.text)),
        ),
      );
    expect([...preguntadas('scales')].sort()).toEqual(
      [
        'major',
        'naturalMinor',
        'harmonicMinor',
        'melodicMinor',
        'majorPentatonic',
        'minorPentatonic',
        'blues',
      ].sort(),
    );
    expect([...preguntadas('modeScales')].sort()).toEqual(
      ['major', 'naturalMinor', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'].sort(),
    );
  });
});
