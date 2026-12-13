import { describe, expect, it } from 'vitest';

import { COURSES, findUnit, UNIT_ORDER } from '../curriculum';
import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import { pitchClassFromName, type PitchClass } from '../notes';
import { CONTENIDOS_DE_UNIDAD } from '../presentaciones';
import { resolveDegree } from '../progressions';
import { resumenDe } from '../resumenes';
import { LECCIONES_DE_FORMA_Y_GUITARRA } from './forma-y-guitarra';

type Id = keyof typeof LECCIONES_DE_FORMA_Y_GUITARRA;
const IDS = Object.keys(LECCIONES_DE_FORMA_Y_GUITARRA) as Id[];
const MODOS = ['major', 'minor'] as const;
const C = pitchClassFromName('C');
const G = pitchClassFromName('G');
const A = pitchClassFromName('A');
const E = pitchClassFromName('E');

function todas(): Array<[PitchClass, KeyMode]> {
  return Array.from({ length: 12 }, (_, tonic) =>
    MODOS.map((mode) => [tonic as PitchClass, mode] as [PitchClass, KeyMode]),
  ).flat();
}

/** La lección tal como se escribe, con la buena delante: sin barajar. */
function leccion(id: Id, tonic: PitchClass, mode: KeyMode): LessonNotes {
  return LECCIONES_DE_FORMA_Y_GUITARRA[id](tonic, mode);
}

function buena(notes: LessonNotes, indice: number): string {
  return notes.exercises[indice]!.choices.find((choice) => choice.correct)!.text;
}

const LETRAS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

/** Qué tecla suena con un nombre escrito como `F##` o `Ebb`. */
function altura(nombre: string): number {
  const letra = LETRAS.indexOf(nombre[0]!);
  const sube = (nombre.match(/#/g) ?? []).length;
  const baja = (nombre.slice(1).match(/b/g) ?? []).length;
  return (((NATURAL[letra]! + sube - baja) % 12) + 12) % 12;
}

/** El traste que dice una opción: «Al aire…» es el 0. */
function traste(opcion: string): number {
  return opcion.startsWith('Al aire') ? 0 : Number(/traste (\d+)$/.exec(opcion)![1]);
}

describe('Las lecciones de forma y guitarra, en las veinticuatro tonalidades', () => {
  it('cada una explica de tres a cinco cosas y pregunta de cinco a seis', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of todas()) {
        const notes = leccion(id, tonic, mode);
        const donde = `${keyName(tonic, mode)} ${id}`;

        expect(notes.points.length, donde).toBeGreaterThanOrEqual(3);
        expect(notes.points.length, donde).toBeLessThanOrEqual(5);
        expect(notes.exercises.length, donde).toBeGreaterThanOrEqual(5);
        expect(notes.exercises.length, donde).toBeLessThanOrEqual(6);
      }
    }
  });

  it('cuatro opciones, una sola buena y delante, ninguna repetida y siempre un porqué', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of todas()) {
        for (const exercise of leccion(id, tonic, mode).exercises) {
          const donde = `${keyName(tonic, mode)} ${id}: ${exercise.prompt}`;

          expect(exercise.choices, donde).toHaveLength(4);
          expect(exercise.choices[0]!.correct, donde).toBe(true);
          expect(
            exercise.choices.filter((choice) => choice.correct),
            donde,
          ).toHaveLength(1);
          expect(new Set(exercise.choices.map((choice) => choice.text)).size, donde).toBe(4);
          expect(exercise.why.trim(), donde).not.toBe('');
        }
      }
    }
  });

  it('nada se queda sin rellenar', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of todas()) {
        const notes = leccion(id, tonic, mode);
        const texto = [
          ...notes.points,
          ...notes.exercises.flatMap((e) => [e.prompt, e.why, ...e.choices.map((c) => c.text)]),
        ].join(' ');

        expect(texto, `${keyName(tonic, mode)} ${id}`).not.toMatch(/undefined|NaN|\$\{|-1/);
      }
    }
  });
});

describe('Dinámica, articulación y agógica', () => {
  it('ordena la dinámica, y cada signo pide lo suyo', () => {
    const notes = leccion('expresion', C, 'major');
    expect(buena(notes, 0)).toBe('pp, p, mp, mf, f, ff');
    expect(buena(notes, 1)).toBe('Ir subiendo de volumen poco a poco');
    expect(buena(notes, 2)).toMatch(/^Legato/);
    expect(buena(notes, 3)).toMatch(/^Staccato/);
    expect(buena(notes, 4)).toMatch(/^Un acento/);
    expect(buena(notes, 5)).toContain('volver al tempo de antes');
  });

  it('no cambia con la tonalidad', () => {
    expect(leccion('expresion', A, 'minor')).toEqual(leccion('expresion', C, 'major'));
  });
});

describe('Las formas clásicas', () => {
  it('rondó ABACA, minueto y trío ternario y la AABA, ternaria', () => {
    const notes = leccion('formasClasicas', C, 'major');
    expect(buena(notes, 0)).toBe('A B A C A');
    expect(buena(notes, 1)).toBe('Ternaria, A B A');
    expect(buena(notes, 4)).toMatch(/^Al rondó/);
    expect(buena(notes, 5)).toMatch(/^Ternaria/);
  });

  it('la binaria va a la dominante en mayor y a la relativa en menor', () => {
    expect(buena(leccion('formasClasicas', C, 'major'), 3)).toBe(
      'A G mayor, la tonalidad de la dominante',
    );
    expect(buena(leccion('formasClasicas', A, 'minor'), 3)).toBe('A C mayor, la relativa mayor');
    expect(buena(leccion('formasClasicas', E, 'minor'), 3)).toBe('A G mayor, la relativa mayor');
  });
});

describe('Analizar una canción', () => {
  it('en Do mayor: C–Am–Dm–G | C–F–G–C, semicadencia y perfecta', () => {
    const notes = leccion('analisis', C, 'major');
    expect(notes.exercises[0]!.prompt).toContain('C–Am–Dm–G | C–F–G–C');
    expect(buena(notes, 0)).toBe('C mayor');
    expect(notes.exercises[0]!.choices.map((c) => c.text)).toContain('A menor, la relativa');
    expect(buena(notes, 1)).toBe('El vi');
    expect(notes.exercises[1]!.why).toContain('A, el sexto grado');
    expect(buena(notes, 2)).toMatch(/^Subdominante/);
    expect(buena(notes, 3)).toMatch(/^Semicadencia/);
    expect(buena(notes, 4)).toMatch(/^Cadencia perfecta/);
    expect(buena(notes, 5)).toMatch(/^Un periodo/);
  });

  it('en La menor el V es el mayor, del armónico', () => {
    const notes = leccion('analisis', A, 'minor');
    expect(notes.exercises[0]!.prompt).toContain('Am–F–Dm–E | Am–Dm–E–Am');
    expect(buena(notes, 0)).toBe('A menor');
    expect(buena(notes, 1)).toBe('El VI');
    expect(notes.exercises[3]!.choices.map((c) => c.text)).toContain(
      'Cadencia rota: el V va al VI',
    );
  });

  it('los acordes se escriben con su letra: Fa# mayor tiene B, no Cb', () => {
    const notes = leccion('analisis', pitchClassFromName('F#'), 'major');
    expect(notes.exercises[0]!.prompt).toContain('F#–D#m–G#m–C# | F#–B–C#–F#');
  });

  it('cada acorde de la progresión suena lo que dice resolveDegree, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const grados =
        mode === 'major'
          ? (['I', 'vi', 'ii', 'V', 'I', 'IV', 'V', 'I'] as const)
          : (['i', 'VI', 'iv', 'V', 'i', 'iv', 'V', 'i'] as const);
      const progresion = /^(.*): /.exec(leccion('analisis', tonic, mode).exercises[0]!.prompt)![1]!;
      const acordes = progresion.split(/–| \| /);
      acordes.forEach((acorde, indice) => {
        const motor = resolveDegree(tonic, mode, grados[indice]!);
        const donde = `${keyName(tonic, mode)} ${acorde}`;
        expect(altura(acorde.replace(/m$/, '')), donde).toBe(motor.root);
        expect(acorde.endsWith('m'), donde).toBe(motor.quality === 'minor');
      });
    }
  });
});

describe('El sistema CAGED', () => {
  it('G con forma de E en el traste 3 y con forma de A en el 10', () => {
    const notes = leccion('caged', G, 'major');
    expect(buena(notes, 0)).toBe('En el traste 3');
    expect(buena(notes, 1)).toBe('En el traste 10');
    // El IV, C, con forma de A en el mismo traste que G con forma de E.
    expect(notes.exercises[4]!.prompt).toContain('¿Dónde se toca C, el IV');
    expect(buena(notes, 4)).toBe('En el traste 3');
  });

  it('C con forma de A en el traste 3 y con forma de E en el 8', () => {
    const notes = leccion('caged', C, 'major');
    expect(buena(notes, 0)).toBe('En el traste 8');
    expect(buena(notes, 1)).toBe('En el traste 3');
  });

  it('Em y Am con su forma son los acordes abiertos', () => {
    expect(buena(leccion('caged', E, 'minor'), 0)).toMatch(/^Al aire/);
    expect(buena(leccion('caged', A, 'minor'), 1)).toMatch(/^Al aire/);
    expect(leccion('caged', A, 'minor').exercises[1]!.prompt).toContain('forma de Am');
    expect(leccion('caged', A, 'minor').points[0]).toContain('Em y Am');
  });

  it('el orden de las formas es C–A–G–E–D y las fundamentales, sexta y quinta', () => {
    const notes = leccion('caged', C, 'major');
    expect(buena(notes, 2)).toBe('En la sexta y en la quinta');
    expect(buena(notes, 3)).toBe('C–A–G–E–D, y vuelta a empezar');
  });

  it('el traste es la distancia desde la cuerda al aire, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('caged', tonic, mode);
      const donde = keyName(tonic, mode);
      // La sexta al aire es E (4) y la quinta, A (9).
      expect((traste(buena(notes, 0)) + 4) % 12, donde).toBe(tonic);
      expect((traste(buena(notes, 1)) + 9) % 12, donde).toBe(tonic);
      // Ninguna mala da el mismo acorde.
      for (const [indice, cuerda] of [
        [0, 4],
        [1, 9],
      ] as const) {
        for (const mala of notes.exercises[indice]!.choices.filter((c) => !c.correct)) {
          expect((traste(mala.text) + cuerda) % 12, `${donde} ${mala.text}`).not.toBe(tonic);
        }
      }
      // El IV con forma de A: su fundamental en la quinta cuerda, en ese traste.
      expect((traste(buena(notes, 4)) + 9) % 12, donde).toBe((tonic + 5) % 12);
    }
  });
});

describe('Su sitio en el temario', () => {
  const unidadDe = (id: Id) =>
    COURSES.flatMap((course) => course.units).find(
      (unit) => unit.kind === 'theory' && unit.lesson === id,
    );
  const puesto = (id: string) => UNIT_ORDER.indexOf(id);

  it('cada lección tiene su unidad, con un título que cabe y de dos a cuatro contenidos', () => {
    for (const id of IDS) {
      const unidad = unidadDe(id);
      expect(unidad, id).toBeDefined();
      expect(unidad!.title.length, id).toBeLessThanOrEqual(45);
      expect(resumenDe(unidad!.id).trim(), id).not.toBe('');
      const contenidos = CONTENIDOS_DE_UNIDAD[unidad!.id]!;
      expect(contenidos.length, id).toBeGreaterThanOrEqual(2);
      expect(contenidos.length, id).toBeLessThanOrEqual(4);
      // No promete más contenidos que preguntas tiene.
      expect(contenidos.length, id).toBeLessThanOrEqual(leccion(id, C, 'major').exercises.length);
    }
  });

  it('expresión, formas y CAGED van en el Elemental; el análisis, en el Profesional', () => {
    expect(findUnit(unidadDe('expresion')!.id)?.course.id).toBe('elemental-1');
    expect(findUnit(unidadDe('formasClasicas')!.id)?.course.grade).toBe('elemental');
    expect(findUnit(unidadDe('caged')!.id)?.course.id).toBe('elemental-4');
    expect(findUnit(unidadDe('analisis')!.id)?.course.grade).toBe('profesional');
  });

  it('cada una va detrás de lo que usa', () => {
    // Sus signos se escriben sobre figuras y compás.
    expect(puesto('e1-expresion')).toBeGreaterThan(puesto('e1-ritmo'));
    // La binaria va a la dominante o a la relativa mayor, y la forma parte del periodo.
    expect(puesto('e3-formas-clasicas')).toBeGreaterThan(puesto('e3-periodo-y-forma'));
    expect(puesto('e3-formas-clasicas')).toBeGreaterThan(puesto('e3-menores'));
    // Grados, funciones, cadencias y periodo, juntos.
    expect(puesto('p1-analisis')).toBeGreaterThan(puesto('p6-cadencias'));
    expect(puesto('p1-analisis')).toBeGreaterThan(puesto('p1-funciones'));
    // Mueve con la cejilla formas de acorde que ya se tienen.
    expect(puesto('e4-caged')).toBeGreaterThan(puesto('e4-transporte'));
    expect(puesto('e4-caged')).toBeGreaterThan(puesto('e2-calidades'));
  });
});

describe('Lo que corrigió la segunda medida a ciegas', () => {
  /** Letras y semitonos que sube la tónica de una opción como «C# mayor…» desde `desde`. */
  function salto(desde: string, opcion: string): { semitonos: number; letras: number } {
    const [, nota] = /^(?:A )?([A-G][#b]*) (?:mayor|menor)/.exec(opcion)!;
    return {
      semitonos: (altura(nota!) - altura(desde) + 12) % 12,
      letras: (LETRAS.indexOf(nota![0]!) - LETRAS.indexOf(desde[0]!) + 7) % 7,
    };
  }
  /*
    Cuántas letras lleva cada tonalidad vecina según los semitonos: la
    dominante, cuatro; la relativa mayor, dos; la relativa menor, cinco; la
    subdominante, tres. La homónima y la propia, ninguna.
  */
  const LETRAS_POR_SALTO: Readonly<Record<number, number>> = { 0: 0, 3: 2, 5: 3, 7: 4, 9: 5 };

  it('las vecinas se escriben desde la tónica con su letra, en las veinticuatro', () => {
    // Fa# mayor iba a «Db mayor»; Re# menor ponía «Bb menor» entre las malas.
    expect(buena(leccion('formasClasicas', pitchClassFromName('F#'), 'major'), 3)).toBe(
      'A C# mayor, la tonalidad de la dominante',
    );
    const reSostenido = leccion('analisis', pitchClassFromName('D#'), 'minor').exercises[0]!;
    expect(reSostenido.choices.map((c) => c.text)).toContain('A# menor');
    expect(reSostenido.choices.map((c) => c.text)).toContain('F# mayor, la relativa');
    const faSostenido = leccion('analisis', pitchClassFromName('F#'), 'major').exercises[0]!;
    expect(faSostenido.choices.map((c) => c.text)).toContain('C# mayor');

    for (const [tonic, mode] of todas()) {
      const desde = keyName(tonic, mode).split(' ')[0]!;
      const donde = keyName(tonic, mode);
      const formas = leccion('formasClasicas', tonic, mode).exercises[3]!;
      // La de medio tono no es pariente de nada: se escribe como la rueda.
      const parientes = formas.choices.filter((c) => !c.text.includes('medio tono'));
      for (const { text } of [
        ...parientes,
        ...leccion('analisis', tonic, mode).exercises[0]!.choices,
      ]) {
        const { semitonos, letras } = salto(desde, text);
        expect(LETRAS_POR_SALTO[semitonos], `${donde}: ${text}`).toBe(letras);
      }
    }
  });

  it('el inciso de la binaria dice que irse a otra tonalidad es modular, del Profesional', () => {
    for (const [tonic, mode] of todas()) {
      expect(leccion('formasClasicas', tonic, mode).points[0], keyName(tonic, mode)).toContain(
        'es una modulación, y se estudia en el Grado Profesional',
      );
    }
  });

  it('en menor, la plagal de las malas y el atajo del CAGED van con iv e i, en las doce', () => {
    for (const [tonic, mode] of todas()) {
      const analisis = leccion('analisis', tonic, mode);
      const caged = leccion('caged', tonic, mode).points[4]!;
      const donde = keyName(tonic, mode);
      const menor = mode === 'minor';
      expect(
        analisis.exercises[3]!.choices.map((c) => c.text),
        donde,
      ).toContain(`Cadencia plagal: ${menor ? 'iv–i' : 'IV–I'}`);
      expect(
        analisis.exercises[4]!.choices.map((c) => c.text),
        donde,
      ).toContain(`Cadencia plagal: del ${menor ? 'iv' : 'IV'} a la tónica`);
      expect(caged, donde).toContain(menor ? 'como el iv sobre el i.' : 'como el IV sobre el I.');
    }
  });

  it('un semitono es uno, en singular, y ninguna frase dice «1 semitonos», en las veinticuatro', () => {
    // Fa con forma de E: la sexta al aire es E, y de ahí a F hay un semitono.
    expect(leccion('caged', pitchClassFromName('F'), 'major').exercises[0]!.why).toContain(
      'de ahí a F hay un semitono, un traste.',
    );
    for (const [tonic, mode] of todas()) {
      const notes = leccion('caged', tonic, mode);
      const texto = [...notes.points, ...notes.exercises.map((e) => e.why)].join(' ');
      expect(texto, keyName(tonic, mode)).not.toMatch(/\b1 semitonos/);
    }
  });

  it('ninguna mala de las cuerdas es la buena con el orden cambiado', () => {
    const cuerdas = (texto: string) =>
      [...texto.matchAll(/(sexta|quinta|cuarta)/g)]
        .map((m) => m[1])
        .sort()
        .join();
    for (const mode of MODOS) {
      const ejercicio = leccion('caged', C, mode).exercises[2]!;
      const buenas = cuerdas(ejercicio.choices.find((c) => c.correct)!.text);
      for (const mala of ejercicio.choices.filter((c) => !c.correct)) {
        expect(cuerdas(mala.text), mala.text).not.toBe(buenas);
      }
    }
  });

  it('ff es muy fuerte para la obra, no lo más fuerte', () => {
    const punto = leccion('expresion', C, 'major').points[0]!;
    expect(punto).toContain(
      'ff es muy fuerte para esa obra; hay fff y más, y no es un volumen fijo',
    );
    expect(punto).not.toContain('lo más fuerte');
  });
});
