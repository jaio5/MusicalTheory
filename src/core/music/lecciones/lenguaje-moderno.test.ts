import { describe, expect, it } from 'vitest';

import { COURSES } from '../curriculum';
import { keyName, type KeyMode } from '../keys';
import { LESSONS, type Exercise } from '../lessons';
import { pitchClassFromName, type PitchClass } from '../notes';
import { CONTENIDOS_DE_UNIDAD } from '../presentaciones';
import {
  keyTonic,
  letterAt,
  parseSpelledName,
  scaleNoteNames,
  spellScaleOf,
  spelledName,
} from '../spelling';
import { LECCIONES_DE_LENGUAJE_MODERNO } from './lenguaje-moderno';

type Id = keyof typeof LECCIONES_DE_LENGUAJE_MODERNO;

const IDS = Object.keys(LECCIONES_DE_LENGUAJE_MODERNO) as Id[];
const pc = (name: Parameters<typeof pitchClassFromName>[0]) => pitchClassFromName(name);

function* tonalidades(): Generator<[PitchClass, KeyMode]> {
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const mode of ['major', 'minor'] as const) {
      yield [tonic as PitchClass, mode];
    }
  }
}

/** Sin barajar: aquí se leen las lecciones tal como se escriben, con la buena primero. */
function leccion(id: Id, tonic: PitchClass, mode: KeyMode = 'major') {
  return LECCIONES_DE_LENGUAJE_MODERNO[id](tonic, mode);
}

function buena(exercise: Exercise): string {
  return exercise.choices.find((choice) => choice.correct)!.text;
}

function malas(exercise: Exercise): string[] {
  return exercise.choices.filter((choice) => !choice.correct).map((choice) => choice.text);
}

describe('Las lecciones de lenguaje moderno', () => {
  it('en las veinticuatro tonalidades: teoría breve, cinco o seis preguntas de cuatro opciones y una sola buena', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of tonalidades()) {
        const notes = leccion(id, tonic, mode);
        const donde = `${keyName(tonic, mode)} ${id}`;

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
          expect(exercise.why.trim(), aqui).not.toBe('');
        }
      }
    }
  });

  it('ningún texto se queda a medias', () => {
    for (const id of IDS) {
      for (const [tonic, mode] of tonalidades()) {
        const notes = leccion(id, tonic, mode);
        const textos = [
          ...notes.points,
          ...notes.exercises.flatMap((exercise) => [
            exercise.prompt,
            exercise.why,
            ...exercise.choices.map((choice) => choice.text),
          ]),
        ];
        for (const texto of textos) {
          expect(texto, `${keyName(tonic, mode)} ${id}`).not.toMatch(/undefined|NaN|\[object/);
          expect(texto.trim(), `${keyName(tonic, mode)} ${id}`).not.toBe('');
        }
      }
    }
  });

  /**
   * Una opción con doble alteración se ve a la legua. Solo se admite en la
   * buena, cuando es la nota de verdad: la sensible de G# menor es F##.
   */
  it('las dobles alteraciones solo salen en la respuesta buena', () => {
    const dobles = /(?<![A-G])[A-G](##|bb)(?![#b])/;
    for (const id of IDS) {
      for (const [tonic, mode] of tonalidades()) {
        for (const exercise of leccion(id, tonic, mode).exercises) {
          for (const mala of malas(exercise)) {
            expect(mala, `${keyName(tonic, mode)} ${id}: ${exercise.prompt}`).not.toMatch(dobles);
          }
        }
      }
    }
  });
});

/**
 * Cada lección cuelga de una unidad del temario, y su presentación —que hace de
 * contrato con las preguntas (adr/0096)— no promete más puntos que preguntas
 * tiene la lección en ninguna tonalidad.
 */
describe('Su sitio en el temario', () => {
  const unidadDe = (id: Id) =>
    COURSES.flatMap((course) => course.units).find(
      (unit) => unit.kind === 'theory' && unit.lesson === id,
    );

  it('cada lección tiene su unidad, con un título que cabe y un resumen de una frase', () => {
    for (const id of IDS) {
      const unidad = unidadDe(id);
      expect(unidad, id).toBeDefined();
      expect(unidad!.title.length, id).toBeLessThanOrEqual(45);
      expect(LESSONS.find((lesson) => lesson.id === id)?.summary, id).toMatch(/^[^.]+\.$/);
    }
  });

  it('la presentación promete como mucho lo que pregunta la lección', () => {
    for (const id of IDS) {
      const contenidos = CONTENIDOS_DE_UNIDAD[unidadDe(id)!.id]!;
      expect(contenidos.length, id).toBeGreaterThanOrEqual(2);
      expect(contenidos.length, id).toBeLessThanOrEqual(4);
      for (const [tonic, mode] of tonalidades()) {
        expect(contenidos.length).toBeLessThanOrEqual(leccion(id, tonic, mode).exercises.length);
      }
    }
  });
});

describe('El cifrado americano', () => {
  it('lo que suena en la escala se cifra con su especie: Dm en C mayor, Am en A menor', () => {
    const c = leccion('cifrado', pc('C')).exercises[0]!;
    expect(c.prompt).toContain('D, F y A');
    expect(buena(c)).toBe('Dm');
    expect(buena(leccion('cifrado', pc('A'), 'minor').exercises[0]!)).toBe('Am');
  });

  it('7 lleva la séptima menor y maj7 la mayor: Bb y B sobre C', () => {
    const septimas = leccion('cifrado', pc('C')).exercises[1]!;
    expect(buena(septimas)).toBe('La séptima: menor en C7 y mayor en Cmaj7');
    expect(septimas.why).toContain('C7 lleva Bb');
    expect(septimas.why).toContain('Cmaj7 lleva B');
    // En menor se pregunta sobre el III, que es el mayor con la séptima mayor dentro.
    expect(leccion('cifrado', pc('A'), 'minor').exercises[1]!.prompt).toContain('C7 y Cmaj7');
  });

  it('la barra pone el bajo: C/E es C con su tercera abajo', () => {
    expect(buena(leccion('cifrado', pc('C')).exercises[2]!)).toBe('C con E en el bajo');
    expect(buena(leccion('cifrado', pc('E'), 'minor').exercises[2]!)).toBe('Em con G en el bajo');
  });

  it('la hoja se lee por grados: G D Em C en G mayor es I V vi IV', () => {
    const hoja = leccion('cifrado', pc('G')).exercises[3]!;
    expect(hoja.prompt).toContain('G – D – Em – C');
    expect(buena(hoja)).toBe('I – V – vi – IV');
    const menor = leccion('cifrado', pc('A'), 'minor').exercises[3]!;
    expect(menor.prompt).toContain('Am – F – C – G');
    expect(buena(menor)).toBe('i – VI – III – VII');
  });

  it('el disminuido sale del VII en mayor y del II en menor, con su letra', () => {
    expect(buena(leccion('cifrado', pc('C')).exercises[4]!)).toBe('Bdim');
    // En F# mayor el séptimo grado es E#, no F.
    expect(buena(leccion('cifrado', pc('F#')).exercises[4]!)).toBe('E#dim');
    expect(buena(leccion('cifrado', pc('A'), 'minor').exercises[4]!)).toBe('Bdim');
  });

  it('el V con séptima es de dominante también en menor: E7 en A menor', () => {
    expect(buena(leccion('cifrado', pc('C')).exercises[5]!)).toBe('G7');
    const menor = leccion('cifrado', pc('A'), 'minor').exercises[5]!;
    expect(buena(menor)).toBe('E7');
    expect(malas(menor)).toContain('Em7');
    expect(menor.why).toContain('G#');
  });
});

describe('Síncopa, contratiempo y anacrusa', () => {
  it('cada definición con su nombre, en cualquier tonalidad', () => {
    for (const [tonic, mode] of tonalidades()) {
      const [sincopa, contratiempo, anacrusa, caja, rasgueo] = leccion(
        'sincopa',
        tonic,
        mode,
      ).exercises;
      expect(buena(sincopa!)).toBe('Una síncopa');
      expect(buena(contratiempo!)).toBe('Un contratiempo');
      expect(buena(anacrusa!)).toBe('Anacrusa');
      expect(buena(caja!)).toBe('En la 2 y la 4, las partes débiles');
      expect(buena(rasgueo!)).toContain('síncopa');
    }
  });

  it('la síncopa se liga a la parte siguiente, que existe en 4/4', () => {
    for (const [tonic, mode] of tonalidades()) {
      const prompt = leccion('sincopa', tonic, mode).exercises[0]!.prompt;
      const [, desde, hasta] = /«y» del (\d) .* del (\d)/.exec(prompt)!;
      expect(Number(hasta)).toBe(Number(desde) + 1);
      expect(Number(hasta)).toBeLessThanOrEqual(4);
    }
  });

  it('el ejemplo cambia con la tonalidad', () => {
    expect(leccion('sincopa', pc('C')).exercises[0]!.prompt).not.toBe(
      leccion('sincopa', pc('C#')).exercises[0]!.prompt,
    );
  });
});

describe('Tresillo, swing y compás compuesto', () => {
  it('las partes de un compuesto son el numerador entre tres', () => {
    for (const [tonic, mode] of tonalidades()) {
      const ejercicio = leccion('compuesto', tonic, mode).exercises[0]!;
      const [, corcheas] = /compás de (\d+)\/8/.exec(ejercicio.prompt)!;
      const palabra = { 6: 'Dos', 9: 'Tres', 12: 'Cuatro' }[Number(corcheas) as 6 | 9 | 12];
      expect(buena(ejercicio)).toBe(`${palabra} partes de negra con puntillo`);
    }
  });

  /**
   * El 6/8 se preguntaba en 1.º y el compuesto es de 2.º (adr/0176): ahora entra
   * aquí, en una de cada tres tónicas. En Do mayor siguen el 9/8 y el 12/8, que es
   * lo que guarda el repaso.
   */
  it('las dos primeras preguntan dos compuestos distintos, y entre las doce tónicas salen los tres', () => {
    const vistos = new Set<string>();
    for (const [tonic, mode] of tonalidades()) {
      const [partes, figura] = leccion('compuesto', tonic, mode).exercises;
      const compases = [partes!.prompt, figura!.prompt].map(
        (prompt) => /(\d+)\/8/.exec(prompt)![1]!,
      );
      expect(new Set(compases).size, keyName(tonic, mode)).toBe(2);
      compases.forEach((compas) => vistos.add(compas));
    }
    expect([...vistos].sort()).toEqual(['12', '6', '9']);
    const enDo = leccion('compuesto', pc('C')).exercises;
    expect([enDo[0]!.prompt, enDo[1]!.prompt]).toEqual([
      '¿Cuántas partes tiene un compás de 9/8?',
      'En 12/8, ¿qué figura ocupa una parte?',
    ]);
  });

  it('el tresillo de corcheas ocupa una negra, y 4/4 con tresillos es 12/8', () => {
    const notes = leccion('compuesto', pc('C'));
    expect(buena(notes.exercises[1]!)).toBe('La negra con puntillo');
    expect(buena(notes.exercises[2]!)).toBe('Lo mismo que una negra');
    expect(buena(notes.exercises[3]!)).toBe('12/8');
  });

  it('el swing es largo-corto y el shuffle se escribe en 12/8', () => {
    const notes = leccion('compuesto', pc('E'), 'minor');
    expect(buena(notes.exercises[4]!)).toBe('La primera larga y la segunda corta');
    expect(notes.exercises[5]!.prompt).toContain('sobre E');
    expect(buena(notes.exercises[5]!)).toBe('En 12/8, con negra y corchea en cada parte');
  });
});

describe('Transporte y cejilla', () => {
  it('para sonar en A con la forma de G, cejilla en el 2', () => {
    const traste = leccion('transporte', pc('A')).exercises[0]!;
    expect(traste.prompt).toContain('suene A tocando la forma de G');
    expect(buena(traste)).toBe('En el traste 2');
  });

  it('con la cejilla en el 2, las formas G C D suenan A D E', () => {
    const suena = leccion('transporte', pc('A')).exercises[1]!;
    expect(suena.prompt).toContain('G · C · D');
    expect(buena(suena)).toBe('A · D · E');
    expect(malas(suena)).toContain('G · C · D');
  });

  it('en menor se usan las formas de Am, Em y Dm', () => {
    // B menor: forma de Am con cejilla en el 2.
    const traste = leccion('transporte', pc('B'), 'minor').exercises[0]!;
    expect(traste.prompt).toContain('suene Bm tocando la forma de Am');
    expect(buena(traste)).toBe('En el traste 2');
    expect(buena(leccion('transporte', pc('B'), 'minor').exercises[1]!)).toBe('Bm · Em · A');
  });

  it('la cejilla nunca pide más de cinco trastes, y lo que suena es la tónica', () => {
    for (const [tonic, mode] of tonalidades()) {
      const ejercicio = leccion('transporte', tonic, mode).exercises[0]!;
      const traste = Number(/(\d+)$/.exec(buena(ejercicio))![1]);
      expect(traste).toBeGreaterThanOrEqual(1);
      expect(traste).toBeLessThanOrEqual(5);
    }
  });

  it('transportar un tono escribe la tonalidad de llegada con su armadura', () => {
    expect(buena(leccion('transporte', pc('C')).exercises[2]!)).toBe('D · G · A');
    // F# mayor un tono arriba es Ab mayor, no G# mayor.
    expect(buena(leccion('transporte', pc('F#')).exercises[2]!)).toBe('Ab · Db · Eb');
  });

  it('la cejilla en el 1 sube un semitono, y bajar tres semitonos de C da A', () => {
    const uno = leccion('transporte', pc('F')).exercises[3]!;
    expect(buena(uno)).toBe('Un semitono');
    expect(malas(uno)).toContain('Un tono');
    expect(malas(leccion('transporte', pc('F')).exercises[0]!)).toContain('Sin cejilla');
    expect(buena(leccion('transporte', pc('C')).exercises[5]!)).toBe('A mayor');
    expect(buena(leccion('transporte', pc('E'), 'minor').exercises[5]!)).toBe('C# menor');
  });

  it('al transportar se conservan los grados, y en menor se dice sin «el I»', () => {
    expect(buena(leccion('transporte', pc('D')).exercises[4]!)).toContain('Los grados');
    const menor = buena(leccion('transporte', pc('D'), 'minor').exercises[4]!);
    expect(menor).toContain('la tónica sigue siendo la tónica');
    expect(menor).not.toContain('el I');
  });
});

describe('Escala cromática, de tonos y enarmonía', () => {
  it('la cromática sube con sostenidos y baja con bemoles, y la tónica guarda su letra', () => {
    const notes = leccion('cromatica', pc('Bb'));
    expect(buena(notes.exercises[0]!)).toBe(
      'Bb · B · C · C# · D · D# · E · F · F# · G · G# · A · Bb',
    );
    expect(notes.points[1]).toContain('Bb · A · Ab · G · Gb · F · E · Eb · D · Db · C · B · Bb');
  });

  it('bajando, la nota de en medio lleva bemol', () => {
    const bajando = leccion('cromatica', pc('C')).exercises[1]!;
    expect(bajando.prompt).toContain('entre B y A');
    expect(buena(bajando)).toBe('Bb');
    expect(malas(bajando)).toContain('A#');
  });

  it('la escala de tonos va de tono en tono y con la armadura de la tonalidad', () => {
    // Con tónica natural, sostenidos: la escala sube.
    expect(buena(leccion('cromatica', pc('C')).exercises[2]!)).toBe('C · D · E · F# · G# · A#');
    expect(buena(leccion('cromatica', pc('F')).exercises[2]!)).toBe('F · G · A · B · C# · D#');
    // Re# menor: sin saltar la E que sigue a la tónica.
    expect(buena(leccion('cromatica', pc('D#'), 'minor').exercises[2]!)).toBe(
      'D# · E# · G · A · B · C#',
    );
    expect(buena(leccion('cromatica', pc('C')).exercises[4]!)).toBe('Dos');
    // El punto dice la regla con la que se escribe, no una que no se cumple.
    expect(leccion('cromatica', pc('C')).points[2]).toContain(
      'el de la tónica, y sostenidos si la tónica es natural, porque la escala sube',
    );
  });

  it('la lección escribe la escala de tonos igual que la unidad de tocarla, en las veinticuatro', () => {
    for (const [tonic, mode] of tonalidades()) {
      const ejercicio = leccion('cromatica', tonic, mode).exercises[2]!;
      const tonica = keyTonic(tonic, mode);
      const donde = keyName(tonic, mode);
      expect(buena(ejercicio), donde).toBe(
        spellScaleOf(tonica, 'wholeTone').map(spelledName).join(' · '),
      );
      // Y la misma que escribe el mástil cuando sabe el modo: misma tónica escrita.
      expect(buena(ejercicio), donde).toBe(scaleNoteNames(tonic, 'wholeTone', mode).join(' · '));
      // La segunda nota lleva la letra que sigue a la de la tónica.
      const [, segunda] = buena(ejercicio).split(' · ');
      expect(segunda![0], donde).toBe(letterAt(tonica.letter, 1));
      // Cada mala tiene un semitono en algún sitio, y ninguna lleva doble alteración.
      for (const mala of malas(ejercicio)) {
        const alturas = mala.split(' · ').map((nota) => parseSpelledName(nota).pitch);
        const pasos = alturas.slice(1).map((altura, i) => (altura - alturas[i]! + 12) % 12);
        expect(pasos, `${donde}: ${mala}`).toContain(1);
        expect(mala, `${donde}: ${mala}`).not.toMatch(/##|bb/);
      }
    }
  });

  it('la sensible de G# menor es F##, y la de A menor, G#', () => {
    const sol = leccion('cromatica', pc('G#'), 'minor').exercises[5]!;
    expect(buena(sol)).toBe('F##');
    expect(malas(sol)).toContain('G');
    expect(sol.why).toContain('doble sostenido');
    expect(buena(leccion('cromatica', pc('A'), 'minor').exercises[5]!)).toBe('G#');
    // En mayor se pregunta por la relativa: B mayor tiene G# menor.
    const si = leccion('cromatica', pc('B')).exercises[5]!;
    expect(si.prompt).toContain('G# menor');
    expect(buena(si)).toBe('F##');
  });

  it('una sensible natural no pone de trampa su enarmónica con doble bemol', () => {
    // Bb menor: la sensible es A, y su enarmónica sería Bbb.
    const sib = leccion('cromatica', pc('Bb'), 'minor').exercises[5]!;
    expect(buena(sib)).toBe('A');
    expect(malas(sib)).toContain('A#');
    expect(sib.why).toContain('Bbb suena igual');
  });
});

describe('Los intervalos compuestos', () => {
  it('la novena mayor de C es D, y la de G# menor, A#', () => {
    expect(buena(leccion('compuestos', pc('C')).exercises[0]!)).toBe('D');
    expect(buena(leccion('compuestos', pc('G#'), 'minor').exercises[0]!)).toBe('A#');
  });

  it('los semitonos son los del simple más doce', () => {
    const medidas: Record<string, string> = {
      'novena mayor': '14',
      'undécima justa': '17',
      'decimotercera mayor': '21',
    };
    for (const [tonic, mode] of tonalidades()) {
      const ejercicio = leccion('compuestos', tonic, mode).exercises[1]!;
      const [, intervalo] = /mide una (.+)\?/.exec(ejercicio.prompt)!;
      expect(buena(ejercicio)).toBe(medidas[intervalo!]);
    }
  });

  it('quitar la octava deja el simple de la misma especie', () => {
    const simples: Record<string, string> = {
      'novena mayor': 'Una segunda mayor',
      'undécima justa': 'Una cuarta justa',
      'decimotercera mayor': 'Una sexta mayor',
    };
    for (const [tonic, mode] of tonalidades()) {
      const ejercicio = leccion('compuestos', tonic, mode).exercises[2]!;
      const [, intervalo] = /Una (.+) es una octava/.exec(ejercicio.prompt)!;
      expect(buena(ejercicio)).toBe(simples[intervalo!]);
    }
  });

  it('la 9 de G9 en C mayor es A, y la de Am9 en A menor, B', () => {
    const mayor = leccion('compuestos', pc('C')).exercises[3]!;
    expect(mayor.prompt).toContain('G9');
    expect(buena(mayor)).toBe('A');
    expect(mayor.why).toContain('G · B · D · F · A');
    const menor = leccion('compuestos', pc('A'), 'minor').exercises[3]!;
    expect(menor.prompt).toContain('Am9');
    expect(buena(menor)).toBe('B');
  });

  it('add9 conserva la tercera y sus2 la quita', () => {
    expect(buena(leccion('compuestos', pc('C')).exercises[4]!)).toBe(
      'Cadd9 conserva la tercera, E, y suma D; Csus2 la quita y pone D en su sitio',
    );
    expect(buena(leccion('compuestos', pc('C'), 'minor').exercises[4]!)).toContain(
      'Cmadd9 conserva la tercera, Eb',
    );
  });

  it('la teoría da la especie de cada tensión en la tonalidad: en menor la 13 es menor', () => {
    expect(leccion('compuestos', pc('C')).points[2]).toContain('A (decimotercera mayor)');
    expect(leccion('compuestos', pc('A'), 'minor').points[2]).toContain('F (decimotercera menor)');
    expect(leccion('compuestos', pc('F#')).points[2]).toContain('B (undécima justa)');
  });
});
