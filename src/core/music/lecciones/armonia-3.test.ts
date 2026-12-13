import { describe, expect, it } from 'vitest';

import { COURSES, findUnit, UNIT_ORDER } from '../curriculum';
import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import { pitchClassFromName, type PitchClass } from '../notes';
import { CONTENIDOS_DE_UNIDAD } from '../presentaciones';
import { resumenDe } from '../resumenes';
import { LECCIONES_DE_ARMONIA_3 } from './armonia-3';

const IDS = Object.keys(LECCIONES_DE_ARMONIA_3) as Array<keyof typeof LECCIONES_DE_ARMONIA_3>;
const MODOS = ['major', 'minor'] as const;
const C = pitchClassFromName('C');
const A = pitchClassFromName('A');

function todas(): Array<[PitchClass, KeyMode]> {
  return Array.from({ length: 12 }, (_, tonic) =>
    MODOS.map((mode) => [tonic as PitchClass, mode] as [PitchClass, KeyMode]),
  ).flat();
}

/** La lección tal como se escribe, con la buena delante: sin barajar. */
function leccion(id: keyof typeof LECCIONES_DE_ARMONIA_3, tonic: PitchClass, mode: KeyMode) {
  return LECCIONES_DE_ARMONIA_3[id](tonic, mode);
}

function buena(notes: LessonNotes, indice: number): string {
  return notes.exercises[indice]!.choices.find((choice) => choice.correct)!.text;
}

function malas(notes: LessonNotes, indice: number): string[] {
  return notes.exercises[indice]!.choices.filter((choice) => !choice.correct).map((c) => c.text);
}

const LETRAS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

/** Qué suena y con qué letra se escribe un nombre como `F##` o `Ebb`. */
function leer(nombre: string): { letra: number; altura: number } {
  const letra = LETRAS.indexOf(nombre[0]!);
  const sube = (nombre.match(/#/g) ?? []).length;
  const baja = (nombre.slice(1).match(/b/g) ?? []).length;
  return { letra, altura: (((NATURAL[letra]! + sube - baja) % 12) + 12) % 12 };
}

function altura(nombre: string): number {
  return leer(nombre).altura;
}

/** La fundamental de un cifrado: `F#m7b5` → `F#`, `Bbdim7` → `Bb`. */
function fundamental(acorde: string): string {
  return /^[A-G](#+|b+)?/.exec(acorde)![0];
}

/** Semitonos y letras que sube `arriba` desde `abajo`, dentro de la octava. */
function distancia(abajo: string, arriba: string): { semitonos: number; letras: number } {
  const [x, y] = [leer(abajo), leer(arriba)];
  return { semitonos: (y.altura - x.altura + 12) % 12, letras: (y.letra - x.letra + 7) % 7 };
}

/** La tónica de la tonalidad, leída del nombre que le pone la aplicación. */
function tonica(tonic: PitchClass, mode: KeyMode): string {
  return keyName(tonic, mode).split(' ')[0]!;
}

/** Las alturas de una lista de notas, sin orden ni repeticiones. */
function conjunto(nombres: readonly string[]): string {
  return [...new Set(nombres.map(altura))].sort((a, b) => a - b).join(',');
}

/** Las alturas de la tonalidad: la mayor, o la menor natural. */
function deLaTonalidad(tonic: PitchClass, mode: KeyMode): Set<number> {
  const escala = mode === 'major' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
  return new Set(escala.map((s) => (tonic + s) % 12));
}

/*
  Los modos se comprueban con sus fórmulas escritas aquí, no con las de
  `scales.ts`: si la lección y el catálogo se equivocaran juntos, el test lo vería.
*/
const FORMULAS: Readonly<Record<string, readonly number[]>> = {
  jónico: [0, 2, 4, 5, 7, 9, 11],
  dórico: [0, 2, 3, 5, 7, 9, 10],
  frigio: [0, 1, 3, 5, 7, 8, 10],
  lidio: [0, 2, 4, 6, 7, 9, 11],
  mixolidio: [0, 2, 4, 5, 7, 9, 10],
  eólico: [0, 2, 3, 5, 7, 8, 10],
  locrio: [0, 1, 3, 5, 6, 8, 10],
};

/** Si «D dórico» —o «G mixolidio: …»— cabe entero en las notas de la tonalidad. */
function cabe(opcion: string, notas: Set<number>): boolean {
  const [, raiz, modo] = /^(\S+) ([^\s,:]+)/.exec(opcion)!;
  return FORMULAS[modo!]!.every((s) => notas.has((altura(raiz!) + s) % 12));
}

/** Las notas de un «B–D–F–Ab» o de un «Ab7 (Ab–C–Eb–Gb)». */
function notasDe(texto: string): string[] {
  return /([A-G][#b]*(?:–[A-G][#b]*)+)/.exec(texto)![1]!.split('–');
}

/** Las notas de una cuatríada por su cifrado, para los pocos que salen aquí. */
function notasDelAcorde(cifrado: string): number[] {
  const raiz = altura(fundamental(cifrado));
  const especie = cifrado.slice(fundamental(cifrado).length);
  const formula: Record<string, number[]> = {
    dim7: [0, 3, 6, 9],
    '7': [0, 4, 7, 10],
    m7: [0, 3, 7, 10],
    maj7: [0, 4, 7, 11],
    m7b5: [0, 3, 6, 10],
  };
  return formula[especie]!.map((s) => (raiz + s) % 12);
}

describe('Armonía avanzada y jazz, en las veinticuatro tonalidades', () => {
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

  it('cuatro opciones, una sola buena, ninguna repetida y siempre un porqué', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of todas()) {
        for (const exercise of leccion(id, tonic, mode).exercises) {
          const donde = `${keyName(tonic, mode)} ${id}: ${exercise.prompt}`;

          expect(exercise.choices, donde).toHaveLength(4);
          expect(
            exercise.choices.filter((choice) => choice.correct),
            donde,
          ).toHaveLength(1);
          expect(exercise.choices[0]!.correct, donde).toBe(true);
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

        expect(texto, `${keyName(tonic, mode)} ${id}`).not.toMatch(/undefined|NaN|\$\{|null/);
      }
    }
  });

  it('hablan de la tonalidad de quien estudia, con su nombre', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of todas()) {
        const notes = leccion(id, tonic, mode);
        const texto = [...notes.points, ...notes.exercises.map((e) => e.prompt)].join(' ');

        expect(texto, `${keyName(tonic, mode)} ${id}`).toContain(keyName(tonic, mode));
      }
    }
  });
});

describe('La escala de cada acorde', () => {
  it('en Do mayor, Dm7 es dórico y cada modo tiene su nota', () => {
    const doMayor = leccion('acordeEscala', C, 'major');
    expect(doMayor.points[0]).toContain(
      'Cmaj7 (jónico), Dm7 (dórico), Em7 (frigio), Fmaj7 (lidio), G7 (mixolidio), Am7 (eólico), Bm7b5 (locrio)',
    );
    expect(doMayor.exercises[0]!.prompt).toBe(
      'En C mayor, ¿qué escala va sobre Dm7, el ii7, sin salir de la tonalidad?',
    );
    expect(buena(doMayor, 0)).toBe('D dórico');
    expect(buena(doMayor, 1)).toBe('F lidio');
    expect(buena(doMayor, 2)).toBe('B, la sexta mayor');
    expect(buena(doMayor, 3)).toBe('E frigio, por la segunda menor, F');
    expect(buena(doMayor, 4)).toBe('G mixolidio: G–A–B–C–D–E–F');
    expect(buena(doMayor, 5)).toBe('B locrio');
    expect(doMayor.points[2]).toMatch(/^Todas esas notas son F o B/);
  });

  it('en La menor, los modos de la relativa y el frigio dominante sobre E7', () => {
    const laMenor = leccion('acordeEscala', A, 'minor');
    expect(laMenor.points[0]).toContain('Am7 (eólico), Bm7b5 (locrio), Cmaj7 (jónico)');
    expect(laMenor.exercises[0]!.prompt).toContain('Dm7, el iv7');
    expect(buena(laMenor, 4)).toBe('E frigio dominante: E–F–G#–A–B–C–D');
    expect(laMenor.points[4]).toContain('la b9, F, y la b13, C');
    // Fa# mayor: el VII es E#, y su locrio también.
    expect(buena(leccion('acordeEscala', pitchClassFromName('F#'), 'major'), 5)).toBe('E# locrio');
  });

  it('en las veinticuatro, solo la buena cabe en la tonalidad', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('acordeEscala', tonic, mode);
      const notas = deLaTonalidad(tonic, mode);
      // La 4 en menor es el V7 de la armónica, y se mira aparte.
      const indices = mode === 'major' ? [0, 1, 3, 4, 5] : [0, 1, 3, 5];
      for (const i of indices) {
        const donde = `${keyName(tonic, mode)}: ${notes.exercises[i]!.prompt}`;
        expect(cabe(buena(notes, i), notas), donde).toBe(true);
        for (const mala of malas(notes, i)) {
          expect(cabe(mala, notas), `${donde} ${mala}`).toBe(false);
        }
      }
    }
  });

  it('en las veinticuatro, el acorde de la pregunta es el del grado y la especie del modo', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('acordeEscala', tonic, mode);
      const notas = deLaTonalidad(tonic, mode);
      for (const i of [0, 1, 3, 5]) {
        const [, acorde] = /sobre (\S+),/.exec(notes.exercises[i]!.prompt)!;
        const donde = `${keyName(tonic, mode)}: ${acorde!}`;
        expect(
          notasDelAcorde(acorde!).every((n) => notas.has(n)),
          donde,
        ).toBe(true);
        expect(buena(notes, i).startsWith(`${fundamental(acorde!)} `), donde).toBe(true);
      }
    }
  });

  it('en las veinticuatro, la sexta del dórico y las notas del tritono', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('acordeEscala', tonic, mode);
      const [, raiz] = /el (\S+) dórico/.exec(notes.exercises[2]!.prompt)!;
      const [sexta] = buena(notes, 2).split(',');
      expect(distancia(raiz!, sexta!), keyName(tonic, mode)).toEqual({ semitonos: 9, letras: 5 });

      const [, x, y] = /son (\S+) o (\S+), las dos del tritono/.exec(notes.points[2]!)!;
      expect(distancia(x!, y!).semitonos, keyName(tonic, mode)).toBe(6);
      const caracteristicas = [...notes.points[1]!.matchAll(/\((\S+) sobre/g)].map((m) => m[1]!);
      expect(caracteristicas, keyName(tonic, mode)).toHaveLength(6);
      for (const nota of caracteristicas) {
        expect([x, y], `${keyName(tonic, mode)}: ${nota}`).toContain(nota);
      }
    }
  });

  it('en las doce menores, el V7 lleva el frigio dominante: la armónica desde el quinto grado', () => {
    for (const [tonic] of todas().filter(([, mode]) => mode === 'minor')) {
      const notes = leccion('acordeEscala', tonic, 'minor');
      const escala = notasDe(buena(notes, 4));
      const armonica = new Set([0, 2, 3, 5, 7, 8, 11].map((s) => (tonic + s) % 12));
      const donde = `${keyName(tonic, 'minor')}: ${buena(notes, 4)}`;

      expect(new Set(escala.map((n) => n[0])).size, donde).toBe(7);
      expect(
        escala.every((n) => armonica.has(altura(n))),
        donde,
      ).toBe(true);
      expect(distancia(tonica(tonic, 'minor'), escala[0]!), donde).toEqual({
        semitonos: 7,
        letras: 4,
      });
      for (const mala of malas(notes, 4)) {
        expect(
          notasDe(mala).every((n) => armonica.has(altura(n))),
          `${donde} ${mala}`,
        ).toBe(false);
      }
    }
  });
});

describe('Los acordes disminuidos', () => {
  it('en Do mayor: Bdim7 es G7b9 sin G, y los de paso', () => {
    const doMayor = leccion('disminuidos', C, 'major');
    expect(buena(doMayor, 0)).toBe('B–D–F–Ab');
    expect(buena(doMayor, 1)).toBe('G7b9 sin G');
    expect(doMayor.points[1]).toContain('G7b9 es G–B–D–F–Ab, y sin G quedan B–D–F–Ab');
    expect(doMayor.exercises[2]!.prompt).toBe('Entre C y Dm, ¿qué séptima disminuida va de paso?');
    expect(buena(doMayor, 2)).toBe('C#dim7');
    expect(doMayor.exercises[3]!.prompt).toBe('Entre F y C/G, ¿qué séptima disminuida va de paso?');
    expect(buena(doMayor, 3)).toBe('F#dim7');
    expect(buena(doMayor, 4)).toMatch(/^Tres/);
    expect(buena(doMayor, 5)).toBe('Baja medio tono a G');
  });

  it('en La menor, sobre la sensible de la armónica', () => {
    const laMenor = leccion('disminuidos', A, 'minor');
    expect(buena(laMenor, 0)).toBe('G#–B–D–F');
    expect(buena(laMenor, 1)).toBe('E7b9 sin E');
    expect(buena(laMenor, 2)).toBe('C#dim7');
    expect(buena(laMenor, 3)).toBe('D#dim7');
    expect(laMenor.exercises[3]!.prompt).toContain('Entre Dm y Am/E');
  });

  it('en las veinticuatro, tres terceras menores sobre la sensible, y es el V7b9 sin fundamental', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('disminuidos', tonic, mode);
      const acorde = buena(notes, 0).split('–');
      const donde = `${keyName(tonic, mode)}: ${acorde.join(' ')}`;

      expect(distancia(acorde[0]!, tonica(tonic, mode)), donde).toEqual({
        semitonos: 1,
        letras: 1,
      });
      for (let i = 1; i < 4; i++) {
        expect(distancia(acorde[i - 1]!, acorde[i]!), donde).toEqual({ semitonos: 3, letras: 2 });
      }

      const [, dominante] = /^(\S+)7b9 sin/.exec(buena(notes, 1))!;
      expect(distancia(tonica(tonic, mode), dominante!), donde).toEqual({
        semitonos: 7,
        letras: 4,
      });
      // La sensible es la tercera de la dominante, y la séptima del dim7 su b9.
      expect(distancia(dominante!, acorde[0]!), donde).toEqual({ semitonos: 4, letras: 2 });
      expect(distancia(dominante!, acorde[3]!), donde).toEqual({ semitonos: 1, letras: 1 });
      // Ninguna otra dominante, sin su fundamental, da las mismas notas.
      for (const mala of malas(notes, 1)) {
        const raiz = /^(\S+)7b9/.exec(mala)![1]!;
        expect(distancia(raiz, dominante!).semitonos % 3, `${donde} ${mala}`).not.toBe(0);
      }
    }
  });

  it('en las veinticuatro, el de paso está medio tono por debajo del acorde al que va', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('disminuidos', tonic, mode);
      for (const i of [2, 3]) {
        const [, desde, hacia] = /^Entre (\S+) y (\S+),/.exec(notes.exercises[i]!.prompt)!;
        const destino = hacia!.includes('/') ? hacia!.split('/')[1]! : fundamental(hacia!);
        const paso = fundamental(buena(notes, i));
        const donde = `${keyName(tonic, mode)}: ${desde!} – ${buena(notes, i)} – ${hacia!}`;

        expect(distancia(fundamental(desde!), paso), donde).toEqual({ semitonos: 1, letras: 0 });
        expect(distancia(paso, destino), donde).toEqual({ semitonos: 1, letras: 1 });
      }
    }
  });

  it('en las veinticuatro, las tres séptimas disminuidas tienen entre ellas las doce notas', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('disminuidos', tonic, mode);
      const acordes = /son (\S+dim7), (\S+dim7) y (\S+dim7)\.$/
        .exec(notes.exercises[4]!.why)!
        .slice(1);
      const todasLasNotas = acordes.flatMap(notasDelAcorde);

      expect(new Set(todasLasNotas).size, keyName(tonic, mode)).toBe(12);
    }
  });
});

describe('Modulación cromática y enarmónica', () => {
  it('en Do mayor: Am → A7 → Dm, las cuatro resoluciones y la alemana', () => {
    const doMayor = leccion('modulacionCromatica', C, 'major');
    expect(buena(doMayor, 1)).toBe('C, la tercera de Am, que sube a C#');
    expect(doMayor.exercises[2]!.prompt).toContain('Bdim7, Ddim7, Fdim7 y G#dim7 suenan igual');
    expect(buena(doMayor, 2)).toBe('C, Eb, Gb y A');
    expect(buena(doMayor, 3)).toBe('Ab7 (Ab–C–Eb–Gb)');
    expect(buena(doMayor, 4)).toBe('Como alemana, a G; como Ab7, a Db');
    expect(doMayor.exercises[5]!.prompt).toContain('de C mayor a Db mayor');
  });

  it('en La menor, la alemana es F7 y lleva a Bb', () => {
    const laMenor = leccion('modulacionCromatica', A, 'minor');
    expect(laMenor.exercises[3]!.prompt).toContain('F–A–C–D#');
    expect(buena(laMenor, 3)).toBe('F7 (F–A–C–Eb)');
    expect(buena(laMenor, 4)).toBe('Como alemana, a E; como F7, a Bb');
    expect(buena(laMenor, 1)).toBe('C, la tercera de Am, que sube a C#');
  });

  it('en las veinticuatro, la nota que modula sube un semitono sin cambiar de letra', () => {
    for (const [tonic, mode] of todas()) {
      const texto = buena(leccion('modulacionCromatica', tonic, mode), 1);
      const [, menor, mayor] = /^(\S+), la tercera de .+, que sube a (\S+)$/.exec(texto)!;
      expect(distancia(menor!, mayor!), `${keyName(tonic, mode)}: ${texto}`).toEqual({
        semitonos: 1,
        letras: 0,
      });
    }
  });

  it('en las veinticuatro, la séptima disminuida suena igual leída de cuatro maneras y va a cuatro tónicas', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('modulacionCromatica', tonic, mode);
      const disminuidas = notes.exercises[2]!.prompt.split(' suenan igual')[0]!.split(/, | y /);
      const tonicas = buena(notes, 2).split(/, | y /);
      const donde = `${keyName(tonic, mode)}: ${disminuidas.join(' ')} → ${tonicas.join(' ')}`;

      expect(disminuidas, donde).toHaveLength(4);
      expect(new Set(disminuidas.map((d) => notasDelAcorde(d).sort().join(','))).size, donde).toBe(
        1,
      );
      expect(tonicas[0], donde).toBe(tonica(tonic, mode));
      tonicas.forEach((t, i) => {
        expect(distancia(fundamental(disminuidas[i]!), t), donde).toEqual({
          semitonos: 1,
          letras: 1,
        });
        if (i > 0) {
          expect(distancia(tonicas[i - 1]!, t).semitonos, donde).toBe(3);
        }
      });
    }
  });

  it('en las veinticuatro, la alemana y la dominante son las mismas teclas, y ningún otro acorde', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('modulacionCromatica', tonic, mode);
      const alemana = notasDe(notes.exercises[3]!.prompt);
      const donde = `${keyName(tonic, mode)}: ${alemana.join('–')}`;

      // b6, 1, b3 y #4 sobre la tónica de quien estudia.
      expect(alemana[1], donde).toBe(tonica(tonic, mode));
      expect(distancia(alemana[0]!, alemana[3]!), donde).toEqual({ semitonos: 10, letras: 5 });
      expect(conjunto(notasDe(buena(notes, 3))), donde).toBe(conjunto(alemana));
      for (const mala of malas(notes, 3)) {
        expect(conjunto(notasDe(mala)), `${donde} ${mala}`).not.toBe(conjunto(alemana));
      }
      // Como dominante cae una quinta: medio tono por encima de la tónica.
      const [, dominante, destino] = /como (\S+)7, a (\S+)$/.exec(buena(notes, 4))!;
      expect(distancia(dominante!, destino!).semitonos, donde).toBe(5);
      expect(distancia(tonica(tonic, mode), destino!).semitonos, donde).toBe(1);
    }
  });

  it('en las veinticuatro, la subida del pop es de medio tono', () => {
    for (const [tonic, mode] of todas()) {
      const prompt = leccion('modulacionCromatica', tonic, mode).exercises[5]!.prompt;
      const [, nueva] = / a (\S+) (?:mayor|menor) sin preparar/.exec(prompt)!;
      expect(distancia(tonica(tonic, mode), nueva!).semitonos, prompt).toBe(1);
    }
  });
});

describe('El jazz', () => {
  it('en Do mayor: turnarounds, ii–V relacionado, dominantes extendidas y blues', () => {
    const doMayor = leccion('jazz', C, 'major');
    expect(buena(doMayor, 0)).toBe('Cmaj7 – Am7 – Dm7 – G7');
    expect(doMayor.exercises[1]!.prompt).toBe('En Em7 – Am7 – Dm7 – G7, ¿qué hace el bajo?');
    expect(buena(doMayor, 1)).toBe('Cae por quintas: E–A–D–G');
    expect(buena(doMayor, 2)).toBe('Am7');
    expect(buena(doMayor, 3)).toBe('E7 – A7 – D7 – G7 – C');
    expect(buena(doMayor, 4)).toBe('Dm7 – G7');
    expect(doMayor.points[3]).toContain(
      'C7 | F7 | C7 | C7 | F7 | F7 | C7 | A7 | Dm7 | G7 | C7 A7 | Dm7 G7',
    );
  });

  it('en La menor, con el V de la armónica y el blues menor', () => {
    const laMenor = leccion('jazz', A, 'minor');
    expect(buena(laMenor, 0)).toBe('Am7 – Fmaj7 – Bm7b5 – E7');
    expect(buena(laMenor, 2)).toBe('F#m7');
    expect(buena(laMenor, 3)).toBe('C#7 – F#7 – B7 – E7 – Am');
    expect(buena(laMenor, 4)).toBe('F7 – E7');
  });

  it('en las veinticuatro, cada dominante extendida cae una quinta hasta la tónica', () => {
    for (const [tonic, mode] of todas()) {
      const cadena = buena(leccion('jazz', tonic, mode), 3).split(' – ');
      const raices = cadena.map(fundamental);
      const donde = `${keyName(tonic, mode)}: ${cadena.join(' ')}`;

      expect(
        cadena.slice(0, 4).every((acorde) => acorde.endsWith('7') && !acorde.endsWith('m7')),
        donde,
      ).toBe(true);
      expect(raices[4], donde).toBe(tonica(tonic, mode));
      for (let i = 1; i < 5; i++) {
        expect(distancia(raices[i - 1]!, raices[i]!), donde).toEqual({ semitonos: 5, letras: 3 });
      }
    }
  });

  it('en las veinticuatro, el turnaround y el ii relacionado', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('jazz', tonic, mode);
      const vuelta = buena(notes, 0).split(' – ');
      const donde = `${keyName(tonic, mode)}: ${vuelta.join(' ')}`;

      expect(fundamental(vuelta[0]!), donde).toBe(tonica(tonic, mode));
      expect(vuelta[3], donde).toMatch(/^[A-G](#+|b+)?7$/);
      expect(distancia(tonica(tonic, mode), fundamental(vuelta[3]!)).semitonos, donde).toBe(7);
      // Del VI (o vi) al ii y del ii al V, por quintas: en menor, la del VI al
      // iiø es la disminuida de la tonalidad.
      expect(distancia(fundamental(vuelta[1]!), fundamental(vuelta[2]!)), donde).toEqual({
        semitonos: mode === 'major' ? 5 : 6,
        letras: 3,
      });
      expect(distancia(fundamental(vuelta[2]!), fundamental(vuelta[3]!)), donde).toEqual({
        semitonos: 5,
        letras: 3,
      });

      const [, dominante] = /, (\S+)7 va a/.exec(notes.exercises[2]!.prompt)!;
      expect(distancia(dominante!, fundamental(buena(notes, 2))), donde).toEqual({
        semitonos: 7,
        letras: 4,
      });

      const bajo = buena(notes, 1).split(': ')[1]!.split('–');
      for (let i = 1; i < 4; i++) {
        expect(distancia(bajo[i - 1]!, bajo[i]!).letras, donde).toBe(3);
      }
    }
  });
});

describe('Su sitio en el temario', () => {
  const unidadDe = (id: (typeof IDS)[number]) =>
    COURSES.flatMap((course) => course.units).find(
      (unit) => unit.kind === 'theory' && unit.lesson === id,
    );
  const puesto = (id: string) => UNIT_ORDER.indexOf(id);

  it('cada lección tiene su unidad del Profesional, con un título que cabe y de dos a cuatro contenidos', () => {
    for (const id of IDS) {
      const unidad = unidadDe(id);
      expect(unidad, id).toBeDefined();
      expect(unidad!.title.length, id).toBeLessThanOrEqual(45);
      expect(findUnit(unidad!.id)?.course.grade, id).toBe('profesional');
      expect(resumenDe(unidad!.id).trim(), id).not.toBe('');
      const contenidos = CONTENIDOS_DE_UNIDAD[unidad!.id]!;
      expect(contenidos.length, id).toBeGreaterThanOrEqual(2);
      expect(contenidos.length, id).toBeLessThanOrEqual(4);
      // No promete más contenidos que preguntas tiene.
      expect(contenidos.length, id).toBeLessThanOrEqual(leccion(id, C, 'major').exercises.length);
    }
  });

  it('cada una va detrás de lo que usa', () => {
    // La séptima disminuida se lee como un V7b9 sin fundamental: pide la séptima de
    // dominante. La novena menor la explica la propia lección, con sus notas, porque
    // las tensiones son de Guitarra y van después (adr/0160).
    expect(puesto('p5-disminuidos')).toBeGreaterThan(puesto('p2-cifrado'));
    expect(puesto('p5-disminuidos')).toBeGreaterThan(puesto('p4-secundarias'));
    // Las cuatro tónicas de la séptima disminuida y la sexta alemana.
    expect(puesto('p5-modulacion-cromatica')).toBeGreaterThan(puesto('p5-disminuidos'));
    expect(puesto('p5-modulacion-cromatica')).toBeGreaterThan(puesto('p5-napolitana'));
    // Pone un modo sobre cada cuatríada: los siete, y tocados.
    expect(puesto('p6-acorde-escala')).toBeGreaterThan(puesto('p6-locrio'));
    expect(puesto('p6-acorde-escala')).toBeGreaterThan(puesto('p3-cuatriadas-diatonicas'));
    // El ii–V, las secundarias y la escala de cada acorde.
    expect(puesto('p6-jazz')).toBeGreaterThan(puesto('p6-acorde-escala'));
    expect(puesto('p6-jazz')).toBeGreaterThan(puesto('p4-secundarias'));
  });
});

describe('Lo que corrigió la segunda medida a ciegas', () => {
  it('en menor, la caída del VI al iiø se dice disminuida, y el turnaround vuelve al i, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('jazz', tonic, mode);
      const donde = keyName(tonic, mode);
      const vuelta = buena(notes, 5);
      if (mode === 'minor') {
        // Ab–D en Do menor es un tritono: «por quintas» a secas era enseñar mal.
        expect(notes.points[0], donde).toContain('cae por quintas, la del VI al iiø disminuida.');
        expect(notes.exercises[0]!.why, donde).toContain('la del VI al iiø disminuida');
        expect(buena(notes, 1), donde).toMatch(/^Cae por quintas, la del VI al iiø disminuida: /);
        expect(notes.exercises[1]!.why, donde).toContain('que es disminuida');
        expect(vuelta, donde).toMatch(/otra vez al i$/);
      } else {
        expect(buena(notes, 1), donde).toMatch(/^Cae por quintas: /);
        expect(notes.points[0], donde).not.toContain('disminuida');
        expect(vuelta, donde).toMatch(/otra vez al I$/);
      }
    }
  });

  it('cada disminuido de paso está sobre la sensible del bajo al que va, en las veinticuatro', () => {
    expect(leccion('disminuidos', C, 'major').points[2]).toContain(
      'sobre la sensible del bajo al que va: C# lo es de D y F#, de G, que es el bajo de C/G.',
    );
    for (const [tonic, mode] of todas()) {
      const punto = leccion('disminuidos', tonic, mode).points[2]!;
      const donde = `${keyName(tonic, mode)}: ${punto}`;
      expect(punto, donde).not.toContain('del acorde al que va');
      const [, s1, b1, s2, b2] = /: (\S+) lo es de (\S+) y (\S+), de (\S+), que es el bajo/.exec(
        punto,
      )!;
      expect(distancia(s1!, b1!), donde).toEqual({ semitonos: 1, letras: 1 });
      expect(distancia(s2!, b2!), donde).toEqual({ semitonos: 1, letras: 1 });
    }
  });

  it('la alemana y la dominante que suena igual comparten fundamental y solo cambian una letra, en las veinticuatro', () => {
    // Sib mayor: la alemana es Gb–Bb–Db–E y la dominante, Gb7, no F#7.
    const sib = leccion('modulacionCromatica', pitchClassFromName('Bb'), 'major');
    expect(buena(sib, 3)).toBe('Gb7 (Gb–Bb–Db–Fb)');
    expect(sib.points[2]).toContain('E y Fb, que son la misma tecla');
    expect(sib.points[2]).toContain(
      'dominante de Cb mayor, que en la práctica se escribe B mayor.',
    );
    expect(buena(sib, 4)).toBe('Como alemana, a F; como Gb7, a Cb');
    expect(leccion('modulacionCromatica', C, 'major').points[2]).toMatch(
      /dominante de Db mayor\.$/,
    );

    for (const [tonic, mode] of todas()) {
      const notes = leccion('modulacionCromatica', tonic, mode);
      const alemana = notasDe(notes.exercises[3]!.prompt);
      const dominante = notasDe(buena(notes, 3));
      const donde = `${keyName(tonic, mode)}: ${alemana.join('–')} / ${dominante.join('–')}`;
      expect(dominante.slice(0, 3), donde).toEqual(alemana.slice(0, 3));
      expect(distancia(alemana[3]!, dominante[3]!), donde).toEqual({ semitonos: 0, letras: 1 });
      expect(fundamental(buena(notes, 3)), donde).toBe(alemana[0]);
      // Todo lo que se nombra en la explicación sale de la misma grafía.
      for (const texto of [notes.points[2]!, notes.exercises[3]!.why, notes.exercises[4]!.why]) {
        expect(texto, donde).toContain(`${alemana[0]!}7`);
      }
      // La napolitana, con la letra de la segunda.
      const [, destino] = /como \S+7, a (\S+)$/.exec(buena(notes, 4))!;
      expect(distancia(tonica(tonic, mode), destino!), donde).toEqual({ semitonos: 1, letras: 1 });
    }
  });
});
