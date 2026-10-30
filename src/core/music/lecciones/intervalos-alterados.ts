/**
 * Intervalos aumentados y disminuidos, su inversión, su enarmonía y cómo se
 * amplían a compuestos.
 *
 * Curso: Elemental 3.º (aumentados, disminuidos e inversión); la ampliación y la
 * reducción, de 1.º de Profesional.
 * Asignatura: lenguaje. Destreza: teoria.
 * Fuente: Decreto 159/2007 de la Comunitat Valenciana (Elementales), en su
 * concreción del CPM de Elda (2024-25), y el test de teoría de la prueba de
 * acceso a 1.º de Profesional del CPM de Elche: «intervalos, incluidos
 * inversión, ampliación, reducción y enarmonía».
 *
 * `intervalosLesson` (lenguaje.ts) ya cuenta los justos, mayores y menores e
 * invierte una tercera; `compuestosLesson` (lenguaje moderno), las novenas y
 * oncenas. Aquí se pregunta lo que les falta: los alterados, por letra
 * (`spelling.ts`) y desde la tónica de quien estudia.
 */

import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import {
  intervalBetween,
  intervalName,
  intervalSemitones,
  invertInterval,
  keyScale,
  keyTonic,
  letterAt,
  noteAbove,
  spellAt,
  spelledName,
  spelledNote,
  type Interval,
  type SpelledNote,
} from '../spelling';
import { choices } from './comun';

const nombre = spelledName;

const I = (number: number, quality: Interval['quality']): Interval => ({ number, quality });

function mayuscula(texto: string): string {
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;
}

/** «Una cuarta aumentada»: como se contesta. */
function una(intervalo: Interval): string {
  return `Una ${intervalName(intervalo)}`;
}

/** Los alterados que se construyen desde la tónica, en el orden en que se rotan. */
const CONSTRUIDOS: readonly Interval[] = [
  I(4, 'augmented'),
  I(5, 'diminished'),
  I(2, 'augmented'),
  I(5, 'augmented'),
  I(7, 'diminished'),
];

/** Los que se invierten: cada uno con su número y su especie para darle la vuelta. */
const INVERTIDOS: readonly Interval[] = [
  I(4, 'augmented'),
  I(2, 'augmented'),
  I(5, 'diminished'),
  I(7, 'diminished'),
  I(6, 'augmented'),
  I(3, 'diminished'),
  I(5, 'augmented'),
];

/** Dos intervalos que suenan igual y abarcan otro número de letras, con sus malas. */
const ENARMONICOS: readonly {
  de: Interval;
  es: Interval;
  malas: readonly [Interval, Interval, Interval];
}[] = [
  {
    de: I(2, 'augmented'),
    es: I(3, 'minor'),
    malas: [I(3, 'major'), I(2, 'major'), I(7, 'diminished')],
  },
  {
    de: I(5, 'augmented'),
    es: I(6, 'minor'),
    malas: [I(6, 'major'), I(5, 'perfect'), I(4, 'augmented')],
  },
  {
    de: I(7, 'diminished'),
    es: I(6, 'major'),
    malas: [I(6, 'minor'), I(7, 'minor'), I(2, 'augmented')],
  },
  {
    de: I(4, 'augmented'),
    es: I(5, 'diminished'),
    malas: [I(5, 'perfect'), I(4, 'perfect'), I(3, 'major')],
  },
  {
    de: I(4, 'diminished'),
    es: I(3, 'major'),
    malas: [I(3, 'minor'), I(4, 'perfect'), I(5, 'diminished')],
  },
];

const COMPUESTOS: Readonly<Record<number, string>> = {
  2: 'novena',
  4: 'undécima',
  5: 'duodécima',
};

/** Los que se reducen: lo que queda al quitarle la octava, y lo que se confunde con ello. */
const REDUCIDOS: readonly { queda: Interval; malas: readonly [Interval, Interval, Interval] }[] = [
  { queda: I(4, 'augmented'), malas: [I(4, 'perfect'), I(5, 'augmented'), I(5, 'diminished')] },
  { queda: I(5, 'diminished'), malas: [I(5, 'perfect'), I(4, 'augmented'), I(6, 'diminished')] },
  { queda: I(2, 'augmented'), malas: [I(2, 'major'), I(3, 'minor'), I(3, 'augmented')] },
];

/**
 * Las malas de «qué nota está a tal intervalo»: la enarmónica, la misma letra con
 * la otra alteración y las letras de al lado, con o sin alteración. Una doble alteración no la escribe
 * quien está aprendiendo, así que se descarta y entra la siguiente.
 */
function notasMalas(buena: SpelledNote, intervalo: Interval, desde: SpelledNote): string[] {
  const otraEspecie = intervalo.quality === 'augmented' ? -1 : 1;
  return [
    spellAt(buena, intervalo.quality === 'augmented' ? 1 : -1, 0),
    spelledNote(buena.letter, buena.alter + otraEspecie),
    spellAt(buena, intervalo.quality === 'augmented' ? -1 : 1, 0),
    spelledNote(buena.letter, buena.alter + 2 * otraEspecie),
    spellAt(desde, intervalo.number, intervalSemitones(intervalo)),
    spellAt(desde, intervalo.number - 2, intervalSemitones(intervalo)),
    spelledNote(letterAt(buena.letter, 1), buena.alter),
    spelledNote(letterAt(buena.letter, -1), buena.alter),
  ]
    .filter((nota) => Math.abs(nota.alter) <= 1)
    .map(nombre)
    .filter((texto, indice, todas) => texto !== nombre(buena) && todas.indexOf(texto) === indice)
    .slice(0, 3);
}

/*
  El construido es el primero de la lista, a partir de la tonalidad, cuya nota se
  escribe sin doble alteración: la quinta disminuida de Gb sería Dbb, y una
  pregunta de Elemental no se construye sobre ella. Siempre hay uno, porque la
  cuarta aumentada y la quinta disminuida, que suenan igual, no piden doble
  alteración a la vez.
*/
function construidoDe(tonica: SpelledNote, giro: number): Interval {
  const enOrden = CONSTRUIDOS.map((_, salto) => CONSTRUIDOS[(giro + salto) % CONSTRUIDOS.length]!);
  return enOrden.find((intervalo) => Math.abs(noteAbove(tonica, intervalo).alter) <= 1)!;
}

export function intervalosAlteradosLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const clave = keyName(tonic, mode);
  const tonica = keyTonic(tonic, mode);
  const T = nombre(tonica);
  const escala = keyScale(tonic, mode);
  const mayor = mode === 'major';
  const giro = tonic + (mayor ? 0 : 2);

  const cuartaAumentada = noteAbove(tonica, I(4, 'augmented'));
  const quintaDisminuida = noteAbove(tonica, I(5, 'diminished'));

  const construido = construidoDe(tonica, giro);
  const notaConstruida = noteAbove(tonica, construido);

  /*
    El intervalo alterado que da la propia tonalidad. En mayor, el tritono entre
    el cuarto y el séptimo grado. En menor, el de la armónica: del sexto grado a
    la sensible, una segunda aumentada.
  */
  const sensible = spelledNote(escala[6]!.letter, escala[6]!.alter + 1);
  const [abajo, arriba] = mayor
    ? tonic % 2 === 0
      ? [escala[3]!, escala[6]!]
      : [escala[6]!, escala[3]!]
    : tonic % 2 === 0
      ? [escala[5]!, sensible]
      : [sensible, escala[5]!];
  const deLaTonalidad = intervalBetween(abajo, arriba);
  const malasDeLaTonalidad: Readonly<Record<string, readonly Interval[]>> = {
    '4augmented': [I(5, 'diminished'), I(4, 'perfect'), I(5, 'perfect')],
    '5diminished': [I(4, 'augmented'), I(5, 'perfect'), I(4, 'perfect')],
    '2augmented': [I(3, 'minor'), I(2, 'major'), I(2, 'minor')],
    '7diminished': [I(6, 'major'), I(7, 'minor'), I(6, 'minor')],
  };

  const invertido = INVERTIDOS[giro % INVERTIDOS.length]!;
  const inversion = invertInterval(invertido);
  const ejemploArriba = noteAbove(tonica, invertido);

  const medido = INVERTIDOS[(giro + 3) % INVERTIDOS.length]!;
  const semitonos = intervalSemitones(medido);

  const enarmonico = ENARMONICOS[giro % ENARMONICOS.length]!;
  const { queda: reducido, malas: malasReducidas } = REDUCIDOS[giro % REDUCIDOS.length]!;
  const compuesto = `${COMPUESTOS[reducido.number]!} ${intervalName(reducido).split(' ')[1]!}`;

  return {
    points: [
      'Un intervalo aumentado tiene un semitono más que el justo o el mayor del mismo número; uno disminuido, un semitono menos que el justo o el menor. Las letras no cambian: cambia la alteración.',
      `En ${clave}, desde ${T}: la cuarta aumentada es ${nombre(cuartaAumentada)} y la quinta disminuida, ${nombre(quintaDisminuida)}. Las dos miden seis semitonos —tres tonos, el tritono— y suenan igual: son intervalos enarmónicos, con otro número de letras.`,
      'Al invertir, los números suman nueve y la especie se da la vuelta: el aumentado pasa a disminuido y el disminuido a aumentado. Una cuarta aumentada invertida es una quinta disminuida.',
      mayor
        ? `La escala mayor tiene su intervalo aumentado: del cuarto grado al séptimo, de ${nombre(escala[3]!)} a ${nombre(escala[6]!)}, hay una cuarta aumentada.`
        : `La menor armónica tiene el suyo: del sexto grado a la sensible, de ${nombre(escala[5]!)} a ${nombre(sensible)}, hay una segunda aumentada, tres semitonos.`,
      'Un alterado se amplía a compuesto como los demás: se suma siete al número y la especie se queda. Una cuarta aumentada más una octava es una undécima aumentada; al reducirla, se resta siete.',
    ],
    exercises: [
      {
        prompt: `¿Qué nota está una ${intervalName(construido)} por encima de ${T}?`,
        choices: choices(nombre(notaConstruida), notasMalas(notaConstruida, construido, tonica)),
        why: `El número da la letra: ${construido.number} letras desde ${T} llevan a ${notaConstruida.letter}. Los semitonos dan la alteración: ${intervalSemitones(construido)} desde ${T} es ${nombre(notaConstruida)}.`,
      },
      {
        prompt: `En ${clave}, ¿qué intervalo hay de ${nombre(abajo)} a ${nombre(arriba)}, subiendo?`,
        choices: choices(
          una(deLaTonalidad),
          malasDeLaTonalidad[`${deLaTonalidad.number}${deLaTonalidad.quality}`]!.map(una),
        ),
        why: `De ${nombre(abajo)} a ${nombre(arriba)} hay ${deLaTonalidad.number} letras y ${intervalSemitones(deLaTonalidad)} semitonos: una ${intervalName(deLaTonalidad)}. Con los mismos semitonos y otro número de letras tendría otro nombre.`,
      },
      {
        prompt: `Si se invierte una ${intervalName(invertido)}, ¿qué intervalo queda?`,
        choices: choices(una(inversion), [
          una(I(inversion.number, invertido.quality)),
          una(I(invertido.number, inversion.quality)),
          una(I(inversion.number, [4, 5].includes(inversion.number) ? 'perfect' : 'minor')),
        ]),
        why: `Los números suman nueve —${invertido.number} y ${inversion.number}— y la especie se da la vuelta. De ${T} a ${nombre(ejemploArriba)} hay una ${intervalName(invertido)}; de ${nombre(ejemploArriba)} a ${T}, una ${intervalName(inversion)}.`,
      },
      {
        prompt: `¿Cuántos semitonos mide una ${intervalName(medido)}?`,
        choices: choices(
          String(semitonos),
          [semitonos - 1, semitonos + 1, semitonos + 2].map(String),
        ),
        why: `${mayuscula(intervalName(medido))}: ${medido.quality === 'augmented' ? 'un semitono más que la mayor o la justa' : 'un semitono menos que la menor o la justa'} de su número. Son ${semitonos}.`,
      },
      {
        prompt: `¿Qué intervalo suena igual que una ${intervalName(enarmonico.de)}, pero abarca otro número de letras?`,
        choices: choices(una(enarmonico.es), enarmonico.malas.map(una)),
        why: `Los dos miden ${intervalSemitones(enarmonico.de)} semitonos: desde ${T}, ${nombre(noteAbove(tonica, enarmonico.de))} y ${nombre(noteAbove(tonica, enarmonico.es))}. Son la misma tecla con otra letra, y por eso otro intervalo.`,
      },
      {
        prompt: `Al reducir una ${compuesto}, ¿qué queda?`,
        choices: choices(una(reducido), malasReducidas.map(una)),
        why: `Se le resta siete al número —${reducido.number + 7} menos 7 son ${reducido.number}— y la especie se queda como estaba: ${intervalName(reducido)}.`,
      },
    ],
  };
}
