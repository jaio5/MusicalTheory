import { describe, expect, it } from 'vitest';

import { keyName, type KeyMode } from '../keys';
import type { Exercise, LessonNotes } from '../lessons';
import { enNotacion } from '../notacion';
import { pitchClassFromName, normalizePitchClass, type PitchClass } from '../notes';
import { notaDelPaso, pasoEnElPentagrama } from '../pentagrama';
import { SCALES } from '../scales';
import { keyTonic, parseSpelledName, spellScale, spelledName } from '../spelling';
import { clavesYTransporteLesson } from './claves-y-transporte';

function* tonalidades(): Generator<[PitchClass, KeyMode]> {
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const mode of ['major', 'minor'] as const) {
      yield [tonic as PitchClass, mode];
    }
  }
}

const pc = (name: Parameters<typeof pitchClassFromName>[0]) => pitchClassFromName(name);
const buena = (exercise: Exercise) => exercise.choices.find((choice) => choice.correct)!.text;
const malas = (exercise: Exercise) =>
  exercise.choices.filter((choice) => !choice.correct).map((choice) => choice.text);

function comprobarLaForma(notes: LessonNotes, donde: string) {
  expect(notes.points.length, donde).toBeGreaterThanOrEqual(3);
  expect(notes.points.length, donde).toBeLessThanOrEqual(5);
  expect(notes.exercises.length, donde).toBeGreaterThanOrEqual(5);
  expect(notes.exercises.length, donde).toBeLessThanOrEqual(6);
  for (const exercise of notes.exercises) {
    const aqui = `${donde}: ${exercise.prompt}`;
    expect(exercise.choices, aqui).toHaveLength(4);
    expect(
      exercise.choices.filter((choice) => choice.correct),
      aqui,
    ).toHaveLength(1);
    expect(new Set(exercise.choices.map((choice) => choice.text)).size, aqui).toBe(4);
    for (const texto of [exercise.prompt, exercise.why, ...exercise.choices.map((c) => c.text)]) {
      expect(texto.trim(), aqui).not.toBe('');
      expect(texto, aqui).not.toMatch(/undefined|NaN|\[object/);
    }
  }
}

/** La tónica escrita de «D mayor», «Bb menor»: la letra con sus alteraciones. */
function tonicaDe(tonalidad: string) {
  return parseSpelledName(tonalidad.split(' ')[0]!);
}

/** Si la tonalidad se escribe sin dobles alteraciones. */
function seEscribe(tonalidad: string, mode: KeyMode) {
  const escala = spellScale(
    tonicaDe(tonalidad),
    SCALES[mode === 'major' ? 'major' : 'naturalMinor'].intervals,
  );
  return escala.every((nota) => Math.abs(nota.alter) <= 1);
}

/** Los semitonos que sube, de 0 a 11, de una nota escrita a otra. */
function subida(de: string, a: string) {
  return normalizePitchClass(parseSpelledName(a).pitch - parseSpelledName(de).pitch);
}

const LETRAS = 'CDEFGAB';
/** Las letras que sube, de 0 a 6. */
function letrasQueSube(de: string, a: string) {
  return (LETRAS.indexOf(a[0]!) - LETRAS.indexOf(de[0]!) + 7) % 7;
}

describe('Las claves que faltan y el transporte', () => {
  it('en las veinticuatro tonalidades: de tres a cinco puntos, cinco o seis preguntas de cuatro opciones y una sola buena', () => {
    for (const [tonic, mode] of tonalidades()) {
      comprobarLaForma(clavesYTransporteLesson(tonic, mode), keyName(tonic, mode));
    }
  });

  it('leer en las tres nuevas: lo que da su primera línea, contando con pentagrama.ts', () => {
    const PRIMERA: Readonly<Record<string, string>> = {
      'do en 1.ª': 'C',
      'do en 2.ª': 'A',
      'fa en 3.ª': 'B',
    };
    const vistas = new Set<string>();
    for (const [tonic, mode] of tonalidades()) {
      const [leer] = clavesYTransporteLesson(tonic, mode).exercises;
      const [, enSol, clave] = /es (\w) en clave de sol\. ¿Qué nota es en clave de (.+)\?/.exec(
        leer!.prompt,
      )!;
      vistas.add(clave!);
      // La nota de sol en ese sitio, con pentagrama.ts, y la letra que la nueva
      // pone en el mismo sitio, contando desde su primera línea.
      const paso = pasoEnElPentagrama({ letter: enSol as 'C', alter: 0, octave: 4 }, 'sol') % 7;
      const letra = LETRAS[(LETRAS.indexOf(PRIMERA[clave!]!) + ((paso + 7) % 7)) % 7]!;
      expect(buena(leer!), keyName(tonic, mode)).toBe(letra);
      expect(buena(leer!)).toBe(keyTonic(tonic, mode).letter);
      expect(malas(leer!)).toContain(enSol);
    }
    expect([...vistas].sort()).toEqual(['do en 1.ª', 'do en 2.ª', 'fa en 3.ª']);
    // Y la cuenta de sol es la del pentagrama: la primera línea es E.
    expect(notaDelPaso(0, 'sol').letter).toBe('E');
  });

  it('cambiar de clave transporta lo que va de E a su primera línea', () => {
    const PRIMERA: Readonly<Record<string, string>> = {
      'do en 1.ª': 'C',
      'do en 2.ª': 'A',
      'do en 3.ª': 'F',
      'do en 4.ª': 'D',
      'fa en 3.ª': 'B',
      'fa en 4.ª': 'G',
    };
    const NUMERO: Readonly<Record<string, number>> = { segunda: 1, tercera: 2, cuarta: 3 };
    const vistas = new Set<string>();
    for (const [tonic, mode] of tonalidades()) {
      const pregunta = clavesYTransporteLesson(tonic, mode).exercises[1]!;
      const [, numero, sentido] = /tocar una (\w+) más (alta|baja)/.exec(pregunta.prompt)!;
      const clave = buena(pregunta).replace('Clave de ', '');
      vistas.add(clave);
      const sube = letrasQueSube('E', PRIMERA[clave]!);
      expect(sentido === 'alta' ? sube : 7 - sube, pregunta.prompt).toBe(NUMERO[numero!]);
    }
    expect(vistas.size).toBe(6);
    expect(buena(clavesYTransporteLesson(pc('C'), 'major').exercises[1]!)).toBe(
      'Clave de do en 1.ª',
    );
  });

  it('el transporte escrito llega a la tonalidad del intervalo, escrita sin dobles alteraciones', () => {
    const INTERVALO: Readonly<Record<string, [number, number]>> = {
      'segunda mayor': [1, 2],
      'tercera menor': [2, 3],
      'tercera mayor': [2, 4],
      'cuarta justa': [3, 5],
    };
    for (const [tonic, mode] of tonalidades()) {
      const pregunta = clavesYTransporteLesson(tonic, mode).exercises[2]!;
      const [, nombre, sentido] = /una (\w+ \w+) más (alta|baja)\./.exec(pregunta.prompt)!;
      const [letras, semitonos] = INTERVALO[nombre!]!;
      const partida = spelledName(keyTonic(tonic, mode));
      const llegada = buena(pregunta).split(' ')[0]!;
      const arriba = sentido === 'alta';
      expect(letrasQueSube(partida, llegada), pregunta.prompt).toBe(arriba ? letras : 7 - letras);
      expect(subida(partida, llegada), pregunta.prompt).toBe(arriba ? semitonos : 12 - semitonos);
      expect(seEscribe(buena(pregunta), mode), buena(pregunta)).toBe(true);
      for (const mala of malas(pregunta)) {
        expect(seEscribe(mala, mode), mala).toBe(true);
      }
    }
    expect(buena(clavesYTransporteLesson(pc('C'), 'major').exercises[2]!)).toBe('D mayor');
  });

  it('la alteración accidental se transporta como las demás, y la armadura sola es una mala', () => {
    for (const [tonic, mode] of tonalidades()) {
      const pregunta = clavesYTransporteLesson(tonic, mode).exercises[3]!;
      const [, nota, llegada] =
        /aparece ([A-G][#b]*)(?: con becuadro)?,.* a ([A-G][#b]*) (?:mayor|menor),/.exec(
          pregunta.prompt,
        )!;
      // La nota y la tónica de llegada se mueven lo mismo, letra y semitonos.
      const deTonica = spelledName(keyTonic(tonic, mode));
      expect(subida(nota!, buena(pregunta))).toBe(subida(deTonica, llegada!));
      expect(letrasQueSube(nota!, buena(pregunta))).toBe(letrasQueSube(deTonica, llegada!));
      // Y la de la armadura sola, un semitono por debajo con la misma letra.
      const transportada = parseSpelledName(buena(pregunta));
      const sinAlterar = spelledName({ ...transportada, alter: transportada.alter - 1 });
      expect(malas(pregunta), pregunta.prompt).toContain(sinAlterar);
    }
    const enDo = clavesYTransporteLesson(pc('C'), 'major').exercises[3]!;
    expect(enDo.prompt).toContain('aparece F#, el IV subido');
    const enLa = clavesYTransporteLesson(pc('A'), 'minor').exercises[3]!;
    expect(enLa.prompt).toContain('aparece G#, la sensible');
    // En Db mayor el IV subido es G natural, y se dice que lleva becuadro.
    const enReBemol = clavesYTransporteLesson(pc('C#'), 'major').exercises[3]!;
    expect(enReBemol.prompt).toContain('aparece G con becuadro, el IV subido');
  });

  it('a un transpositor se le escribe más agudo lo que suena más grave', () => {
    const INTERVALO: Readonly<Record<string, [number, number]>> = {
      'si bemol': [1, 2],
      fa: [4, 7],
      la: [2, 3],
      'mi bemol': [5, 9],
    };
    const vistos = new Set<string>();
    for (const [tonic, mode] of tonalidades()) {
      const pregunta = clavesYTransporteLesson(tonic, mode).exercises[4]!;
      const [, instrumento] = / en (si bemol|fa|la|mi bemol) suena/.exec(pregunta.prompt)!;
      vistos.add(instrumento!);
      const [letras, semitonos] = INTERVALO[instrumento!]!;
      const deSuena = spelledName(keyTonic(tonic, mode));
      const escrita = buena(pregunta).split(' ')[0]!;
      expect(letrasQueSube(deSuena, escrita), pregunta.prompt).toBe(letras);
      expect(subida(deSuena, escrita), pregunta.prompt).toBe(semitonos);
      expect(seEscribe(buena(pregunta), mode)).toBe(true);
      // Lo que suena es una mala: es lo que no se escribe.
      expect(malas(pregunta)).toContain(`${deSuena} ${mode === 'major' ? 'mayor' : 'menor'}`);
    }
    expect(vistos.size).toBe(4);
    expect(buena(clavesYTransporteLesson(pc('C'), 'major').exercises[4]!)).toBe('D mayor');
  });

  it('las diferencias son lo que cambia la armadura de una tonalidad a otra', () => {
    expect(buena(clavesYTransporteLesson(pc('C'), 'major').exercises[5]!)).toBe('2');
    // Db mayor, cinco bemoles, a Cb mayor, siete: dos diferencias, y en plural bien.
    const deReBemol = clavesYTransporteLesson(pc('C#'), 'major').exercises[5]!;
    expect(deReBemol.why).toContain('lleva cinco bemoles');
    for (const [tonic, mode] of tonalidades()) {
      const [, , , , , diferencias] = clavesYTransporteLesson(tonic, mode).exercises;
      const transporte = clavesYTransporteLesson(tonic, mode).exercises[2]!;
      expect(diferencias!.prompt).toContain(buena(transporte));
      const numero = Number(buena(diferencias!));
      // Con estos intervalos la armadura cambia una, dos, tres o cuatro.
      expect([1, 2, 3, 4], diferencias!.prompt).toContain(numero);
      for (const mala of malas(diferencias!)) {
        expect(Number(mala)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('el texto sobrevive a Do-Re-Mi y escribe la octava en subíndice', () => {
    const notes = clavesYTransporteLesson(pc('C'), 'major');
    const latina = enNotacion(notes.points[0]!, 'latina');
    expect(latina).toContain('Do central (Do₄)');
    expect(latina).toContain('(Fa₃)');
    expect(enNotacion(notes.points[4]!, 'latina')).toContain('clarinete en la');
  });
});
