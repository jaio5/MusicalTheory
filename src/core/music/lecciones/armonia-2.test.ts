import { describe, expect, it } from 'vitest';

import { COURSES, findUnit } from '../curriculum';
import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import { pitchClassFromName, type PitchClass } from '../notes';
import { CONTENIDOS_DE_UNIDAD } from '../presentaciones';
import { LECCIONES_DE_ARMONIA_2 } from './armonia-2';

const IDS = Object.keys(LECCIONES_DE_ARMONIA_2) as Array<keyof typeof LECCIONES_DE_ARMONIA_2>;
const MODOS = ['major', 'minor'] as const;
const C = pitchClassFromName('C');
const G = pitchClassFromName('G');
const A = pitchClassFromName('A');

function todas(): Array<[PitchClass, KeyMode]> {
  return Array.from({ length: 12 }, (_, tonic) =>
    MODOS.map((mode) => [tonic as PitchClass, mode] as [PitchClass, KeyMode]),
  ).flat();
}

/** La lección tal como se escribe, con la buena delante: sin barajar. */
function leccion(id: keyof typeof LECCIONES_DE_ARMONIA_2, tonic: PitchClass, mode: KeyMode) {
  return LECCIONES_DE_ARMONIA_2[id](tonic, mode);
}

function buena(notes: LessonNotes, indice: number): string {
  return notes.exercises[indice]!.choices.find((choice) => choice.correct)!.text;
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

/** La fundamental de un cifrado: `F#m7b5` → `F#`, `Bbdim` → `Bb`. */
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

describe('Las lecciones nuevas de Armonía, en las veinticuatro tonalidades', () => {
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
    for (const id of IDS.filter((id) => id !== 'menorYAndaluza')) {
      for (const [tonic, mode] of todas()) {
        const notes = leccion(id, tonic, mode);
        const texto = [...notes.points, ...notes.exercises.map((e) => e.prompt)].join(' ');

        expect(texto, `${keyName(tonic, mode)} ${id}`).toContain(tonica(tonic, mode));
      }
    }
  });
});

describe('Notas extrañas', () => {
  it('en Do mayor y en La menor, con sus notas', () => {
    const doMayor = leccion('notasExtranas', C, 'major');
    expect(doMayor.exercises[0]!.prompt).toBe('Sobre C, la melodía hace C–D–E. ¿Qué es D?');
    expect(buena(doMayor, 0)).toBe('Una nota de paso');
    expect(buena(doMayor, 1)).toBe('Una bordadura (floreo)');
    expect(doMayor.exercises[2]!.prompt).toContain('En F → C, una voz tiene F');
    expect(buena(doMayor, 2)).toBe('Un retardo');
    expect(buena(doMayor, 3)).toBe('Una apoyatura');
    expect(buena(doMayor, 4)).toBe('Una anticipación');
    expect(buena(doMayor, 5)).toBe('Una escapada');
    expect(doMayor.exercises[5]!.prompt).toBe(
      'En G → C, la melodía hace D–E sobre G y salta a C al llegar C. ¿Qué es E?',
    );

    const laMenor = leccion('notasExtranas', A, 'minor');
    expect(laMenor.exercises[2]!.prompt).toContain('En Dm → Am, una voz tiene D');
    // El V de la anticipación y la escapada es el de la armónica, con su sensible.
    expect(laMenor.exercises[4]!.why).toContain('(E–G#–B)');
  });

  it('la nota de paso une dos notas del acorde por grado conjunto, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const prompt = leccion('notasExtranas', tonic, mode).exercises[0]!.prompt;
      const [, uno, dos, tres] = /hace (\S+)–(\S+)–(\S+)\./.exec(prompt)!;

      expect(distancia(uno!, dos!).letras, prompt).toBe(1);
      expect(distancia(dos!, tres!).letras, prompt).toBe(1);
      // De la tónica a la tercera: mayor o menor según el modo.
      expect(distancia(uno!, tres!).semitonos, prompt).toBe(mode === 'major' ? 4 : 3);
    }
  });
});

describe('El modo menor y la cadencia andaluza', () => {
  it('la andaluza de La menor es Am–G–F–E', () => {
    expect(buena(leccion('menorYAndaluza', A, 'minor'), 0)).toBe('Am – G – F – E');
    expect(buena(leccion('menorYAndaluza', A, 'minor'), 1)).toBe(
      'Baja por grado conjunto: A–G–F–E',
    );
  });

  it('en mayor se trabaja en la relativa, con sus mismas letras', () => {
    const doMayor = leccion('menorYAndaluza', C, 'major');
    expect(doMayor.points[0]).toMatch(
      /^C mayor tiene las mismas notas que su relativa, A menor, y aquí se trabaja en ella\./,
    );
    expect(buena(doMayor, 0)).toBe('Am – G – F – E');
    // Fa# mayor: la relativa es Re# menor, no Mib menor, y su VII es C#.
    expect(buena(leccion('menorYAndaluza', pitchClassFromName('F#'), 'major'), 0)).toBe(
      'D#m – C# – B – A#',
    );
    // Sol# menor: la sensible es F##.
    expect(leccion('menorYAndaluza', pitchClassFromName('G#'), 'minor').points[1]).toContain(
      'de F# a F##',
    );
  });

  it('la frigia es el iv en primera inversión que baja medio tono a la dominante', () => {
    const laMenor = leccion('menorYAndaluza', A, 'minor');
    expect(laMenor.exercises[4]!.prompt).toBe('¿Qué cadencia es Dm/F → E?');
    expect(buena(laMenor, 5)).toBe('Baja medio tono, de F a E');
    expect(buena(laMenor, 3)).toBe('G');
  });

  it('el modo de mi se llama así por su forma tipo, y en cada tonalidad reposa en su V, en las veinticuatro', () => {
    // En Re# menor decía «reposo en A#» y, en la misma frase, «su final es Mi».
    for (const [tonic, mode] of todas()) {
      const notes = leccion('menorYAndaluza', tonic, mode);
      const punto = notes.points[2]!;
      const V = buena(notes, 0).split(' – ')[3]!;
      const donde = `${keyName(tonic, mode)}: ${punto}`;
      expect(punto, donde).toContain(
        'se llama modo de mi porque en su forma tipo, la de La menor (Am – G – F – E), reposa en Mi',
      );
      expect(punto, donde).not.toContain('su final es Mi');
      expect(punto, donde).toContain('La andaluza es su cadencia típica');
      if (V === 'E') {
        expect(punto, donde).not.toContain('su V');
      } else {
        expect(punto, donde).toContain(`reposa en ${V}, su V`);
      }
    }
  });

  it('en menor, la plagal se cifra iv–i y la perfecta V–i, en las veinticuatro', () => {
    for (const [tonic, mode] of todas()) {
      const why = leccion('menorYAndaluza', tonic, mode).exercises[4]!.why;
      expect(why, keyName(tonic, mode)).toContain(
        'La plagal va del iv al i, y la perfecta del V al i.',
      );
    }
  });

  it('en las veinticuatro, el bajo de la andaluza baja por letras y acaba en un semitono hacia el V mayor', () => {
    for (const [tonic, mode] of todas()) {
      const andaluza = buena(leccion('menorYAndaluza', tonic, mode), 0).split(' – ');
      const raices = andaluza.map(fundamental);
      const donde = `${keyName(tonic, mode)}: ${andaluza.join(' ')}`;

      expect(andaluza[0], donde).toMatch(/m$/);
      expect(
        andaluza.slice(1).every((acorde) => acorde === fundamental(acorde)),
        donde,
      ).toBe(true);
      for (let i = 1; i < 4; i++) {
        expect(distancia(raices[i]!, raices[i - 1]!).letras, donde).toBe(1);
      }
      expect(distancia(raices[3]!, raices[2]!).semitonos, donde).toBe(1);
      // El V está una quinta justa por encima de la tónica.
      expect(distancia(raices[0]!, raices[3]!), donde).toEqual({ semitonos: 7, letras: 4 });
    }
  });
});

describe('Las cuatríadas de la tonalidad y el ii–V–I', () => {
  it('las siete de Do mayor y de La menor', () => {
    expect(leccion('cuatriadasDiatonicas', C, 'major').points[0]).toBe(
      'Con una tercera más sobre cada grado salen las siete cuatríadas de C mayor: Cmaj7, Dm7, Em7, Fmaj7, G7, Am7, Bm7b5.',
    );
    expect(leccion('cuatriadasDiatonicas', A, 'minor').points[0]).toContain(
      'Am7, Bm7b5, Cmaj7, Dm7, Em7, Fmaj7, G7',
    );
  });

  it('el ii7 de Do es Dm7, y el viiø7 de Sol, F#m7b5', () => {
    expect(buena(leccion('cuatriadasDiatonicas', C, 'major'), 0)).toBe('Dm7');
    expect(buena(leccion('cuatriadasDiatonicas', G, 'major'), 1)).toBe('F#m7b5');
    expect(buena(leccion('cuatriadasDiatonicas', A, 'minor'), 0)).toBe('Bm7b5');
    expect(buena(leccion('cuatriadasDiatonicas', A, 'minor'), 1)).toBe('G7');
    // Fa# mayor: el VII es E#, no F.
    expect(buena(leccion('cuatriadasDiatonicas', pitchClassFromName('F#'), 'major'), 1)).toBe(
      'E#m7b5',
    );
  });

  it('la séptima mayor, el ii–V–I y la cuatríada del V', () => {
    expect(buena(leccion('cuatriadasDiatonicas', C, 'major'), 2)).toBe('El I y el IV');
    expect(buena(leccion('cuatriadasDiatonicas', A, 'minor'), 2)).toBe('El III y el VI');
    expect(buena(leccion('cuatriadasDiatonicas', C, 'major'), 3)).toBe('Dm7 – G7 – Cmaj7');
    expect(buena(leccion('cuatriadasDiatonicas', A, 'minor'), 3)).toBe('Bm7b5 – E7 – Am');
    expect(buena(leccion('cuatriadasDiatonicas', C, 'major'), 5)).toBe('G7');
    // Con la armadura, el V de la menor es menor: la dominante es de la armónica.
    expect(buena(leccion('cuatriadasDiatonicas', A, 'minor'), 5)).toBe('Em7');
  });

  it('las que en menor dependen de qué escala se use dicen que es con la armadura', () => {
    // Con la melódica, el ii de La menor sería Bm7; con la armónica, el III es maj7 aumentado.
    for (const indice of [0, 1, 2, 5]) {
      expect(
        leccion('cuatriadasDiatonicas', A, 'minor').exercises[indice]!.prompt,
        String(indice),
      ).toMatch(/^Con las notas de la armadura, /);
    }
  });

  it('la séptima del ii baja medio tono a la sensible, en las veinticuatro', () => {
    expect(buena(leccion('cuatriadasDiatonicas', C, 'major'), 4)).toBe(
      'Baja a B, la tercera de G7',
    );
    for (const [tonic, mode] of todas()) {
      const ejercicio = leccion('cuatriadasDiatonicas', tonic, mode).exercises[4]!;
      const [, septima] = /adónde va (\S+),/.exec(ejercicio.prompt)!;
      const [, sensible] = /^Baja a (\S+),/.exec(buena({ points: [], exercises: [ejercicio] }, 0))!;

      expect(septima, ejercicio.prompt).toBe(tonica(tonic, mode));
      expect(distancia(sensible!, septima!), ejercicio.prompt).toEqual({ semitonos: 1, letras: 1 });
    }
  });
});

describe('Progresiones por quintas y secuencias', () => {
  it('el círculo diatónico de Do mayor y de La menor', () => {
    expect(buena(leccion('quintas', C, 'major'), 4)).toBe('C – F – Bdim – Em – Am – Dm – G – C');
    expect(buena(leccion('quintas', A, 'minor'), 4)).toBe('Am – Dm – G – C – F – Bdim – E – Am');
  });

  it('el porqué del círculo cuenta los grados con los romanos de la tonalidad', () => {
    expect(leccion('quintas', C, 'major').exercises[4]!.why).toContain(
      'I, IV, vii°, iii, vi, ii, V y vuelta al I',
    );
    const menor = leccion('quintas', A, 'minor').exercises[4]!.why;
    expect(menor).toContain('i, iv, VII, III, VI, ii°, V y vuelta al i');
    expect(menor).toContain('El V es el mayor de la armónica, el que lleva la sensible G#');
  });

  it('vi–ii–V–I y iii–vi–ii–V–I', () => {
    expect(buena(leccion('quintas', C, 'major'), 0)).toBe('G');
    expect(buena(leccion('quintas', C, 'major'), 1)).toBe('Em – Am – Dm – G – C');
    expect(buena(leccion('quintas', A, 'minor'), 1)).toBe('C – F – Bdim – E – Am');
  });

  it('la quinta disminuida cae del IV al vii° en mayor y del VI al ii° en menor', () => {
    expect(buena(leccion('quintas', C, 'major'), 2)).toBe('F → Bdim');
    expect(buena(leccion('quintas', A, 'minor'), 2)).toBe('F → Bdim');
    expect(buena(leccion('quintas', C, 'major'), 3)).toContain('es Bb, que no está en C mayor');
    expect(buena(leccion('quintas', A, 'minor'), 5)).toBe('Una secuencia');
  });

  it('en las veinticuatro, el bajo cae siempre una quinta, y solo una es disminuida', () => {
    for (const [tonic, mode] of todas()) {
      const raices = buena(leccion('quintas', tonic, mode), 4)
        .split(' – ')
        .map(fundamental);
      const donde = `${keyName(tonic, mode)}: ${raices.join(' ')}`;
      const caidas = raices.slice(1).map((raiz, i) => distancia(raiz, raices[i]!));

      expect(raices[0], donde).toBe(tonica(tonic, mode));
      expect(new Set(raices.slice(0, 7)).size, donde).toBe(7);
      expect(
        caidas.every((caida) => caida.letras === 4),
        donde,
      ).toBe(true);
      expect(
        caidas.filter((caida) => caida.semitonos === 6),
        donde,
      ).toHaveLength(1);
      expect(
        caidas.filter((caida) => caida.semitonos === 7),
        donde,
      ).toHaveLength(6);
    }
  });
});

describe('Nota pedal y acordes con barra', () => {
  it('en Do mayor y en La menor', () => {
    const doMayor = leccion('pedal', C, 'major');
    expect(buena(doMayor, 1)).toBe('C');
    expect(doMayor.exercises[2]!.prompt).toBe('G/C: ¿es una inversión de G?');
    expect(buena(doMayor, 3)).toBe('F en segunda inversión: C es su quinta');
    expect(buena(doMayor, 4)).toBe('F/G');
    expect(buena(leccion('pedal', A, 'minor'), 4)).toBe('Dm/E');
    expect(leccion('pedal', A, 'minor').exercises[2]!.prompt).toBe('E/A: ¿es una inversión de E?');
  });

  it('en las veinticuatro, el bajo ajeno no está en el acorde y la tónica es la quinta del IV', () => {
    for (const [tonic, mode] of todas()) {
      const notes = leccion('pedal', tonic, mode);
      const [acorde, bajo] = buena(notes, 4).split('/');
      const raiz = fundamental(acorde!);
      const subida = distancia(raiz, bajo!);
      const donde = `${keyName(tonic, mode)}: ${buena(notes, 4)}`;

      // Ni fundamental, ni tercera, ni quinta del acorde.
      expect([0, 3, 4, 7], donde).not.toContain(subida.semitonos);
      expect(distancia(raiz, tonica(tonic, mode)), donde).toEqual({ semitonos: 7, letras: 4 });
    }
  });

  it('en las veinticuatro, las otras tres opciones también tienen la dominante en el bajo, y es suya', () => {
    for (const [tonic, mode] of todas()) {
      const ejercicio = leccion('pedal', tonic, mode).exercises[4]!;
      const dominante = fundamental(buena(leccion('pedal', tonic, mode), 4).split('/')[1]!);
      for (const { text, correct } of ejercicio.choices.filter((choice) => !choice.correct)) {
        const [acorde, bajo = fundamental(text)] = text.split('/');
        const subida = distancia(fundamental(acorde!), bajo);
        const donde = `${keyName(tonic, mode)}: ${text} (${String(correct)})`;

        expect(bajo, donde).toBe(dominante);
        expect([0, 3, 4, 7], donde).toContain(subida.semitonos);
      }
    }
  });

  it('el punto de la barra no cuenta las dominantes secundarias antes de tiempo', () => {
    expect(leccion('pedal', C, 'major').points.join(' ')).not.toContain('V/V');
  });
});

describe('Tensiones y notas añadidas', () => {
  it('add9, 6 y m6 sobre la tónica', () => {
    expect(buena(leccion('tensiones', C, 'major'), 0)).toBe('D');
    expect(buena(leccion('tensiones', C, 'major'), 1)).toBe('A');
    expect(leccion('tensiones', A, 'minor').exercises[1]!.prompt).toBe('¿Qué nota añade Am6?');
    // La sexta del m6 es mayor aunque la armadura lleve F.
    expect(buena(leccion('tensiones', A, 'minor'), 1)).toBe('F#');
    expect(buena(leccion('tensiones', C, 'major'), 2)).toBe(
      'C–F–G: la cuarta en lugar de la tercera',
    );
  });

  it('9, 11 y 13 sobre la dominante', () => {
    expect(buena(leccion('tensiones', C, 'major'), 3)).toBe(
      'G9 lleva también la séptima, F; Gadd9 no',
    );
    expect(buena(leccion('tensiones', C, 'major'), 4)).toBe('E');
    expect(buena(leccion('tensiones', A, 'minor'), 4)).toBe('C#');
    expect(buena(leccion('tensiones', C, 'major'), 5)).toBe(
      'Porque la 11.ª, C, queda medio tono por encima de ella y choca',
    );
    expect(leccion('tensiones', A, 'minor').points[2]).toContain('E7b9 y E7b13');
  });

  it('en las veinticuatro, la 11.ª queda medio tono por encima de la tercera de la dominante', () => {
    for (const [tonic, mode] of todas()) {
      const ejercicio = leccion('tensiones', tonic, mode).exercises[5]!;
      const [, tercera] = /la tercera, (\S+)\?/.exec(ejercicio.prompt)!;
      const [, oncena] = /la 11\.ª, (\S+),/.exec(ejercicio.choices[0]!.text)!;

      expect(distancia(tercera!, oncena!), ejercicio.prompt).toEqual({ semitonos: 1, letras: 1 });
    }
  });
});

describe('Su sitio en el temario', () => {
  it('cada lección tiene su unidad del Profesional, con un título que cabe y de dos a cuatro contenidos', () => {
    for (const id of IDS) {
      const unidad = COURSES.flatMap((course) => course.units).find(
        (unit) => unit.kind === 'theory' && unit.lesson === id,
      );
      expect(unidad, id).toBeDefined();
      expect(unidad!.title.length, id).toBeLessThanOrEqual(45);
      expect(findUnit(unidad!.id)?.course.grade, id).toBe('profesional');
      expect(CONTENIDOS_DE_UNIDAD[unidad!.id]!.length, id).toBeGreaterThanOrEqual(2);
      expect(CONTENIDOS_DE_UNIDAD[unidad!.id]!.length, id).toBeLessThanOrEqual(4);
    }
  });
});
