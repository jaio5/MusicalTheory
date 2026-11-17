/**
 * Las lecciones de lenguaje musical moderno: lo que se necesita para tocar
 * canciones y que el conservatorio cuenta tarde o no cuenta.
 *
 * El cifrado en letra, la síncopa del rasgueo, el swing, la cejilla, la escala
 * cromática y las novenas no salen en el temario de Lenguaje Musical tal cual,
 * pero son lo primero que encuentra quien abre una hoja de acordes. Siguen la
 * misma regla que `lenguaje.ts`: **cada nota con la letra de su grado**
 * (`spelling.ts`) y, lo que depende de la tonalidad, calculado en la de quien
 * estudia. Lo que no depende —el ritmo— cambia de ejemplo con ella, para que
 * repetir la unidad en otro tono no sea repetir la misma pantalla.
 *
 * Las convenciones que no son reglas se dicen como convenciones: la cromática
 * con sostenidos al subir es una costumbre, y la proporción del swing cambia
 * con el tempo. Una aplicación que enseña no puede dar una costumbre por ley.
 */

import { relativeMinor } from '../circle-of-fifths';
import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import { noteName, type PitchClass } from '../notes';
import {
  intervalBetween,
  intervalName,
  keyScale,
  keyTonic,
  scaleTonic,
  spellAt,
  spellScaleOf,
  spelledName,
  spelledNote,
  type SpelledNote,
} from '../spelling';
import { choices, up } from './comun';

type DeLenguajeModerno =
  'cifrado' | 'sincopa' | 'compuesto' | 'transporte' | 'cromatica' | 'compuestos';

const nombre = spelledName;

function serie(notas: readonly SpelledNote[]): string {
  return notas.map(spelledName).join(' · ');
}

/** «1 semitono» suena a máquina: uno se dice en palabra. */
function semitonos(cuantos: number): string {
  return cuantos === 1 ? 'un semitono' : `${cuantos} semitonos`;
}

function tonos(cuantos: number): string {
  return cuantos === 1 ? 'un tono' : `${cuantos} tonos`;
}

/** Semitonos subiendo de una nota a otra, dentro de la octava. */
function distancia(desde: SpelledNote, hasta: SpelledNote): number {
  return (hasta.pitch - desde.pitch + 12) % 12;
}

/*
  La tríada de cada grado, con su cifrado en letra. Solo hacen falta tres
  especies: la escala mayor y la menor natural no dan ninguna aumentada —esa
  sale del III de la armónica—, así que preguntar por ella aquí sería una rama
  que no se da nunca.
*/
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;

interface Triada {
  readonly fundamental: SpelledNote;
  readonly notas: readonly [SpelledNote, SpelledNote, SpelledNote];
  /** '' mayor, 'm' menor, 'dim' disminuida: lo que se escribe detrás de la letra. */
  readonly sufijo: '' | 'm' | 'dim';
  readonly cifrado: string;
  readonly grado: string;
}

function triadaDe(escala: readonly SpelledNote[], indice: number): Triada {
  const fundamental = escala[indice % 7]!;
  const tercera = escala[(indice + 2) % 7]!;
  const quinta = escala[(indice + 4) % 7]!;
  const sufijo =
    distancia(fundamental, tercera) === 4 ? '' : distancia(fundamental, quinta) === 6 ? 'dim' : 'm';
  const romano = ROMANOS[indice % 7]!;
  return {
    fundamental,
    notas: [fundamental, tercera, quinta],
    sufijo,
    cifrado: `${nombre(fundamental)}${sufijo}`,
    grado: sufijo === '' ? romano : `${romano.toLowerCase()}${sufijo === 'dim' ? '°' : ''}`,
  };
}

/** Las tres notas por su nombre, con la tupla intacta: `map` la convierte en lista. */
function nombresDe(triada: Triada): [string, string, string] {
  const [fundamental, tercera, quinta] = triada.notas;
  return [nombre(fundamental), nombre(tercera), nombre(quinta)];
}

function triadasDe(tonic: PitchClass, mode: KeyMode): Triada[] {
  const escala = keyScale(tonic, mode);
  return escala.map((_, indice) => triadaDe(escala, indice));
}

/** Los acordes de esos grados en esa tonalidad, escritos con su armadura. */
function acordesEn(tonic: PitchClass, mode: KeyMode, grados: readonly number[]): string {
  const triadas = triadasDe(tonic, mode);
  return grados.map((grado) => triadas[grado]!.cifrado).join(' · ');
}

// ---------------------------------------------------------------------------
// 1. El cifrado americano y la hoja de acordes
// ---------------------------------------------------------------------------

function cifradoLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const clave = keyName(tonic, mode);
  const escala = keyScale(tonic, mode);
  const triadas = triadasDe(tonic, mode);
  const tonica = triadas[0]!;
  const T = nombre(escala[0]!);
  const mayor = mode === 'major';

  // La menor y la disminuida que da la escala: ii y vii° en mayor, i y ii° en menor.
  const menor = triadas[mayor ? 1 : 0]!;
  const disminuida = triadas[mayor ? 6 : 1]!;
  const [m0, m1, m2] = nombresDe(menor);
  const [d0, d1, d2] = nombresDe(disminuida);

  /*
    La de las dos séptimas va sobre el acorde mayor que tiene la séptima mayor
    dentro de la escala: el I en mayor y el III en menor. Así la séptima mayor es
    una nota de la tonalidad y la menor, esa misma bajada, y ninguna de las dos
    pide doble alteración en las veinticuatro.
  */
  const conSeptima = triadas[mayor ? 0 : 2]!;
  const R = nombre(conSeptima.fundamental);
  const septimaMayor = spellAt(conSeptima.fundamental, 6, 11);
  const septimaMenor = spellAt(conSeptima.fundamental, 6, 10);

  // La hoja de siempre: I-V-vi-IV en mayor, y i-VI-III-VII en menor.
  const progresion = (mayor ? [0, 4, 5, 3] : [0, 5, 2, 6]).map((grado) => triadas[grado]!);
  const grados = progresion.map((triada) => triada.grado);
  const [a, b, c, d] = grados as [string, string, string, string];

  // La dominante con séptima. En menor el V se toma mayor, de la armónica.
  const V = nombre(escala[4]!);
  const IV = nombre(escala[3]!);
  const sensible = spellAt(escala[0]!, 6, 11);

  return {
    points: [
      `El cifrado americano nombra el acorde por su fundamental, en letra. Sin nada detrás es mayor: «${T}». Con una m es menor —«${T}m»— y con dim, disminuido —«${T}dim»—.`,
      `Con séptima: «${T}7» es mayor con la séptima menor, la de la dominante; «${T}maj7», mayor con la séptima mayor; y «${T}m7», menor con la séptima menor.`,
      `La barra dice qué nota va en el bajo: «${tonica.cifrado}/${nombre(tonica.notas[1])}» es ${tonica.cifrado} con su tercera, ${nombre(tonica.notas[1])}, abajo, en primera inversión. Lo de detrás de la barra no es otro acorde.`,
      `La hoja de acordes pone el cifrado encima de la letra, en la sílaba donde cambia. Leída por grados vale en cualquier tonalidad: en ${clave} son ${triadas.map((triada) => `${triada.grado} ${triada.cifrado}`).join(', ')}.`,
    ],
    exercises: [
      {
        prompt: `Suenan ${m0}, ${m1} y ${m2}. ¿Cómo se cifra?`,
        choices: choices(`${m0}m`, [m0, `${m0}dim`, `${m0}m7`]),
        why: `De ${m0} a ${m1} hay una tercera menor, tres semitonos, y de ${m0} a ${m2} una quinta justa: es menor, «${m0}m». Sin la m sería mayor; dim pediría la quinta disminuida, y m7, una cuarta nota.`,
      },
      {
        prompt: `¿Qué diferencia hay entre ${R}7 y ${R}maj7?`,
        choices: choices(`La séptima: menor en ${R}7 y mayor en ${R}maj7`, [
          `La séptima: mayor en ${R}7 y menor en ${R}maj7`,
          `La tercera: menor en ${R}7 y mayor en ${R}maj7`,
          'Ninguna: maj7 es otra forma de escribir 7',
        ]),
        why: `Los dos son ${R} mayor con una séptima encima. ${R}7 lleva ${nombre(septimaMenor)}, a diez semitonos; ${R}maj7 lleva ${nombre(septimaMayor)}, a once, medio tono por debajo de la octava. En ${clave}, ${R}maj7 es el ${conSeptima.grado}maj7.`,
      },
      {
        prompt: `En la hoja pone ${tonica.cifrado}/${nombre(tonica.notas[1])}. ¿Qué se toca?`,
        choices: choices(`${tonica.cifrado} con ${nombre(tonica.notas[1])} en el bajo`, [
          `${tonica.cifrado} y después ${nombre(tonica.notas[1])}`,
          `${nombre(tonica.notas[1])} con ${T} en el bajo`,
          `Dos acordes a la vez: ${tonica.cifrado} y ${nombre(tonica.notas[1])}`,
        ]),
        why: `Lo de detrás de la barra es la nota más grave. ${nombre(tonica.notas[1])} es la tercera de ${tonica.cifrado}, así que ${tonica.cifrado}/${nombre(tonica.notas[1])} es ${tonica.cifrado} en primera inversión.`,
      },
      {
        prompt: `Una canción en ${clave} lleva esta hoja: «${progresion.map((triada) => triada.cifrado).join(' – ')}». ¿Qué grados son?`,
        choices: choices(`${a} – ${b} – ${c} – ${d}`, [
          `${a} – ${d} – ${c} – ${b}`,
          `${a} – ${c} – ${b} – ${d}`,
          `${a} – ${b} – ${d} – ${c}`,
        ]),
        why: `Se cuenta desde ${T}: ${progresion.map((triada) => `${triada.cifrado} es el ${triada.grado}`).join(', ')}. Escrita así, la misma hoja vale en cualquier tonalidad.`,
      },
      {
        prompt: `En ${clave}, sobre el ${mayor ? 'séptimo' : 'segundo'} grado se forma ${d0}, ${d1} y ${d2}. ¿Cómo se cifra?`,
        choices: choices(`${d0}dim`, [`${d0}m`, d0, `${d0}7`]),
        why: `De ${d0} a ${d1} hay una tercera menor y de ${d0} a ${d2} una quinta disminuida, seis semitonos: es disminuido, «${d0}dim». En grados se escribe ${disminuida.grado}.`,
      },
      {
        prompt: `En ${clave}, ¿cómo se cifra el acorde de séptima del V, el que tira hacia ${tonica.cifrado}?`,
        choices: choices(`${V}7`, [`${V}maj7`, `${V}m7`, `${IV}7`]),
        why: mayor
          ? `Sobre el quinto grado la escala da ${V} mayor, y su séptima, ${IV}, es menor: ${V}7, la séptima de dominante. ${V}maj7 pediría ${nombre(spellAt(escala[4]!, 6, 11))}, que no es de ${clave}.`
          : `En menor el V se toma de la armónica, con la sensible ${nombre(sensible)}: ${V} mayor con la séptima menor, ${IV}. Eso es ${V}7. El ${V}m7 de la escala natural no tiene sensible y tira mucho menos.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. Síncopa, contratiempo y anacrusa
// ---------------------------------------------------------------------------

function sincopaLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  // El ritmo no depende de la tonalidad; el ejemplo sí cambia con ella.
  const parte = (tonic % 3) + 1;
  const otraParte = ((tonic + 1) % 4) + 1;
  const compas = ['2/4', '3/4', '4/4'][(tonic + (mode === 'major' ? 0 : 1)) % 3]!;

  return {
    points: [
      'El pulso se cuenta por partes, y no todas pesan igual: en 4/4 la 1 es fuerte, la 3 semifuerte y la 2 y la 4 débiles. Dentro de cada parte pasa lo mismo: la mitad que cae en el número es la fuerte, y la otra —la «y»— la débil.',
      'Síncopa: un sonido que empieza en una parte, o en una mitad de parte, débil y se alarga por encima de la fuerte que viene. El acento cae donde no se esperaba.',
      'Contratiempo: un sonido que empieza en parte débil, o en la «y», después de un silencio en la fuerte. No se alarga sobre nada: la fuerte se queda callada.',
      'Anacrusa: las notas que van antes de la primera parte fuerte, delante de la primera barra de compás. La melodía entra antes del «uno».',
      'En el pop la caja de la batería marca la 2 y la 4, las débiles. Y el rasgueo de toda la vida —abajo, abajo-arriba, arriba-abajo-arriba— no da el golpe del 3: el arriba de la «y» del 2 se queda sonando encima. Es una síncopa.',
    ],
    exercises: [
      {
        prompt: `En 4/4, una nota empieza en la «y» del ${parte} y sigue sonando, ligada, por encima del ${parte + 1}. ¿Qué es?`,
        // Sin «tresillo» entre las malas: es de 2.º, y esta lección, de 1.º (adr/0176).
        choices: choices('Una síncopa', ['Un contratiempo', 'Una anacrusa', 'Un calderón']),
        why: 'Empieza en la mitad débil de la parte y se alarga sobre la fuerte que viene: eso es una síncopa. Si en lugar de alargarse hubiera un silencio en la fuerte, sería un contratiempo.',
      },
      {
        prompt: `En la parte ${otraParte} hay un silencio de corchea y la nota entra en la «y», sin ligarse a lo que viene. ¿Qué es?`,
        choices: choices('Un contratiempo', ['Una síncopa', 'Una anacrusa', 'Una nota a tiempo']),
        why: 'La mitad fuerte de la parte está callada y el sonido entra en la débil: un contratiempo. Para ser síncopa tendría que alargarse sobre la fuerte siguiente.',
      },
      {
        prompt: `Una canción en ${compas} empieza con una corchea antes de la primera barra de compás. ¿Cómo se llama esa nota?`,
        choices: choices('Anacrusa', ['Síncopa', 'Contratiempo', 'Calderón']),
        why: 'Lo que suena antes de la primera parte fuerte es la anacrusa. El calderón es otra cosa: alarga una nota a gusto de quien toca.',
      },
      {
        prompt: 'En una canción pop en 4/4, ¿dónde suele sonar la caja de la batería?',
        choices: choices('En la 2 y la 4, las partes débiles', [
          'En la 1 y la 3, las partes fuertes',
          'Solo en la 1',
          'En todas las «y»',
        ]),
        why: 'El bombo suele ir a la 1 y la 3, y la caja contesta en la 2 y la 4. Acentuar las débiles es lo que da al pop y al rock su empuje.',
      },
      {
        prompt:
          'Rasgueas en 4/4 por corcheas: abajo, abajo-arriba, arriba-abajo-arriba. En el 3 la mano baja sin tocar. ¿Qué pasa con el arriba de la «y» del 2?',
        choices: choices('Se queda sonando sobre el 3: es una síncopa', [
          'Se corta en el 3: es un contratiempo',
          'Va antes de la barra: es una anacrusa',
          'Cae en parte fuerte: no cambia nada',
        ]),
        why: 'Empieza en la «y» del 2, una mitad débil, y nadie lo corta en el 3: se alarga sobre una parte fuerte. Por eso ese rasgueo suena a pop y no a marcha.',
      },
      {
        prompt: '¿Qué diferencia un contratiempo de una síncopa?',
        choices: choices(
          'En el contratiempo la parte fuerte calla; en la síncopa, la nota se alarga sobre ella',
          [
            'La síncopa empieza en parte fuerte y el contratiempo en la débil',
            'Son lo mismo con dos nombres',
            'El contratiempo solo existe en el 4/4',
          ],
        ),
        why: 'Los dos empiezan en parte débil. Lo que los separa es lo que pasa en la fuerte que sigue o que precede: silencio en el contratiempo, la misma nota sonando en la síncopa.',
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Tresillo, swing y compás compuesto
// ---------------------------------------------------------------------------

const EN_PALABRA: Readonly<Record<number, string>> = {
  2: 'Dos',
  3: 'Tres',
  4: 'Cuatro',
  6: 'Seis',
  9: 'Nueve',
  12: 'Doce',
};

function compuestoLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const T = nombre(keyTonic(tonic, mode));
  /*
    Las dos primeras preguntan dos de los tres compuestos —6/8, 9/8 y 12/8—,
    distintos y cambiando con la tonalidad. El 6/8 se preguntaba en 1.º
    (`e1-ritmo`), y desde que el compuesto es de 2.º, como en Elda (adr/0176),
    se pregunta aquí. En Do mayor siguen siendo el 9/8 y el 12/8, que es lo que
    guarda el repaso (adr/0173).
  */
  const giro = tonic % 3;
  const partes = ([3, 4, 2] as const)[giro]!;
  const corcheas = partes * 3;
  const otroCompas = ([12, 6, 9] as const)[giro]!;

  return {
    points: [
      'En los compases simples la parte se divide en dos; en los compuestos, en tres. Por eso la parte de un compuesto es una figura con puntillo: en 6/8, 9/8 y 12/8 la parte es una negra con puntillo, tres corcheas.',
      'Se cuentan las partes, no las corcheas: 6/8 tiene dos partes, 9/8 tres y 12/8 cuatro. Es el número de arriba dividido entre tres.',
      'El tresillo mete tres figuras donde normalmente van dos iguales: un tresillo de corcheas ocupa una negra. Un 4/4 con tresillos de corchea en todas sus partes suena igual que un 12/8.',
      'El swing toca desiguales las corcheas que se escriben iguales: la primera larga y la segunda corta, más o menos como las dos primeras corcheas de un tresillo ligadas y la tercera. La proporción exacta cambia con el tempo y con quien toca.',
      `El shuffle es ese largo-corto llevado al acompañamiento, el del blues y el rock and roll. Un blues sobre ${T} en shuffle se escribe en 4/4 pidiendo swing, o en 12/8 con negra y corchea en cada parte.`,
    ],
    exercises: [
      {
        prompt: `¿Cuántas partes tiene un compás de ${corcheas}/8?`,
        choices: choices(`${EN_PALABRA[partes]} partes de negra con puntillo`, [
          `${EN_PALABRA[corcheas]} partes de negra`,
          ...[2, 3, 4]
            .filter((otras) => otras !== partes)
            .map((otras) => `${EN_PALABRA[otras]} partes de negra con puntillo`),
        ]),
        why: `Las corcheas van de tres en tres, y cada grupo es una parte de negra con puntillo: ${corcheas} entre 3 son ${partes}.`,
      },
      {
        prompt: `En ${otroCompas}/8, ¿qué figura ocupa una parte?`,
        choices: choices('La negra con puntillo', ['La negra', 'La corchea', 'La blanca']),
        why: `La parte de un compuesto son tres corcheas, también en ${otroCompas}/8, y lo que dura tres corcheas es la negra con puntillo: la negra vale dos y el puntillo suma la mitad.`,
      },
      {
        prompt: 'Un tresillo de corcheas, ¿cuánto ocupa?',
        choices: choices('Lo mismo que una negra', [
          'Lo mismo que tres corcheas normales',
          'Lo mismo que una negra con puntillo',
          'Lo mismo que una blanca',
        ]),
        why: 'El tresillo mete tres corcheas en el sitio de dos, y dos corcheas son una negra. Tres corcheas normales serían una negra con puntillo.',
      },
      {
        prompt: 'Un 4/4 con tresillos de corchea en todas las partes, ¿a qué compás suena igual?',
        choices: choices('12/8', ['6/8', '3/4', '2/4']),
        why: 'Son cuatro partes divididas en tres: doce corcheas por compás, agrupadas de tres en tres. Eso es el 12/8. El 6/8 tiene solo dos partes.',
      },
      {
        prompt: 'En una partitura que pide swing, ¿cómo se tocan dos corcheas escritas iguales?',
        choices: choices('La primera larga y la segunda corta', [
          'Exactamente iguales, como se escriben',
          'La primera corta y la segunda larga',
          'Como tres corcheas iguales de tresillo',
        ]),
        why: 'Swing es justo eso: se escriben iguales para leer más fácil y se tocan largo-corto, cerca de dos tercios y un tercio de la parte. Corto-largo sería otro ritmo.',
      },
      {
        prompt: `Un blues sobre ${T} en shuffle. ¿Cómo se escribe sin tener que pedir swing?`,
        choices: choices('En 12/8, con negra y corchea en cada parte', [
          'En 4/4, con corcheas iguales',
          'En 6/8, con tres corcheas iguales por parte',
          'En 3/4, con negras',
        ]),
        why: 'El shuffle son cuatro partes con un largo-corto dentro de cada una: en 12/8, la negra ocupa dos corcheas del grupo y la corchea la tercera. En 4/4 con corcheas iguales sonaría recto.',
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. Transporte y cejilla
// ---------------------------------------------------------------------------

/*
  Las formas abiertas que se tocan con la cejilla puesta. Son las que se
  aprenden primero y las que suenan con cuerdas al aire, que es para lo que se
  pone una cejilla: tocar en otra tonalidad sin hacer cejas con el dedo.
*/
const FORMAS: Readonly<Record<KeyMode, readonly (readonly [string, PitchClass])[]>> = {
  major: [
    ['C', 0],
    ['A', 9],
    ['G', 7],
    ['E', 4],
    ['D', 2],
  ],
  minor: [
    ['Am', 9],
    ['Em', 4],
    ['Dm', 2],
  ],
};

/** La forma abierta que pide menos traste para sonar en esa tónica. */
function formaMasCercana(tonic: PitchClass, mode: KeyMode) {
  return FORMAS[mode]
    .map(([forma, altura]) => ({ forma, altura, traste: (tonic - altura + 12) % 12 || 12 }))
    .reduce((mejor, otra) => (otra.traste < mejor.traste ? otra : mejor));
}

function transporteLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const clave = keyName(tonic, mode);
  const mayor = mode === 'major';
  const acorde = `${nombre(keyTonic(tonic, mode))}${mayor ? '' : 'm'}`;
  // I-IV-V en mayor; en menor i-iv-VII, que es lo que se toca con formas abiertas.
  const grados = mayor ? [0, 3, 4] : [0, 3, 6];
  const { forma, altura, traste } = formaMasCercana(tonic, mode);
  const masUnTono = up(tonic, 2);
  const tresAbajo = up(tonic, -3);

  return {
    points: [
      `Transportar es mover toda la canción la misma distancia. Cada acorde cambia de nombre pero conserva su especie y su grado: en ${clave}, ${acordesEn(tonic, mode, grados)}; un tono más arriba, en ${keyName(masUnTono, mode)}, ${acordesEn(masUnTono, mode, grados)}.`,
      'La distancia se cuenta en semitonos, y la tonalidad de llegada se escribe con su armadura de siempre: F# mayor un tono más arriba se escribe Ab mayor, porque G# mayor llevaría ocho sostenidos.',
      'La cejilla —el capo— hace de ceja fija: puesta en el traste n, todo suena n semitonos más agudo. Las formas se siguen llamando por cómo se tocan: la mano hace una y suena otra.',
      `Para saber dónde ponerla se cuentan los semitonos desde la forma que se sabe hasta lo que tiene que sonar: para ${acorde} con la forma de ${forma}, cejilla en el ${traste}. Las formas abiertas más cómodas son C, A, G, E y D en mayor, y Am, Em y Dm en menor.`,
    ],
    exercises: [
      {
        prompt: `Quieres que suene ${acorde} tocando la forma de ${forma}. ¿En qué traste pones la cejilla?`,
        choices: choices(`En el traste ${traste}`, [
          traste === 1 ? 'Sin cejilla' : `En el traste ${traste - 1}`,
          `En el traste ${traste + 1}`,
          `En el traste ${12 - traste}`,
        ]),
        why: `De ${forma} a ${acorde} hay ${semitonos(traste)} subiendo, y cada traste sube uno: cejilla en el ${traste}.`,
      },
      {
        prompt: `Con la cejilla en el ${traste} tocas las formas ${acordesEn(altura, mode, grados)}. ¿Qué acordes suenan?`,
        choices: choices(acordesEn(tonic, mode, grados), [
          acordesEn(altura, mode, grados),
          acordesEn(up(tonic, 1), mode, grados),
          acordesEn(up(altura, -traste), mode, grados),
        ]),
        why: `Todo sube ${semitonos(traste)}: las formas de ${keyName(altura, mode)} suenan en ${clave}, y los grados no cambian.`,
      },
      {
        prompt: `Una canción en ${clave} lleva ${acordesEn(tonic, mode, grados)}. La subes un tono, dos semitonos. ¿Qué acordes quedan?`,
        choices: choices(acordesEn(masUnTono, mode, grados), [
          acordesEn(up(tonic, -2), mode, grados),
          acordesEn(up(tonic, 1), mode, grados),
          acordesEn(up(tonic, 3), mode, grados),
        ]),
        why: `Cada acorde sube dos semitonos y conserva su especie: la canción pasa a ${keyName(masUnTono, mode)}.`,
      },
      {
        prompt: `Pones la cejilla en el traste ${traste}. ¿Cuánto sube todo lo que suena?`,
        choices: choices(mayusculaInicial(semitonos(traste)), [
          mayusculaInicial(tonos(traste)),
          mayusculaInicial(semitonos(traste + 1)),
          'Nada: solo cambia el timbre de las cuerdas',
        ]),
        why: `Entre traste y traste hay un semitono, y la cejilla acorta todas las cuerdas a la vez: en el ${traste}, ${semitonos(traste)} más agudo.`,
      },
      {
        prompt: `Pasas a otra tonalidad una canción de ${clave}. ¿Qué se conserva?`,
        choices: choices(
          mayor
            ? 'Los grados: el I sigue siendo el I y el V, el V'
            : 'Los grados: la tónica sigue siendo la tónica y la dominante, la dominante',
          ['Los nombres de los acordes', 'La armadura', 'Las formas que hace la mano, sin cejilla'],
        ),
        why: 'Al transportar cambian los nombres y la armadura, pero cada acorde sigue en el mismo grado con la misma especie. Por eso una canción se reconoce en cualquier tono.',
      },
      {
        prompt: `Para cantar más grave bajas una canción de ${clave} tres semitonos. ¿En qué tonalidad queda?`,
        choices: choices(keyName(tresAbajo, mode), [
          keyName(up(tonic, 3), mode),
          keyName(up(tonic, -4), mode),
          keyName(up(tonic, -2), mode),
        ]),
        why: `Tres semitonos por debajo de ${nombre(keyTonic(tonic, mode))} está ${nombre(keyTonic(tresAbajo, mode))}: la canción pasa a ${keyName(tresAbajo, mode)}, con el mismo modo.`,
      },
    ],
  };
}

function mayusculaInicial(texto: string): string {
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;
}

// ---------------------------------------------------------------------------
// 5. Escala cromática, de tonos y enarmonía práctica
// ---------------------------------------------------------------------------

function cromaticaLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const tonica = keyTonic(tonic, mode);
  const T = nombre(tonica);
  const enmedio = Array.from({ length: 11 }, (_, salto) => salto + 1);
  // La tónica se queda con la letra de su tonalidad; lo de en medio, según hacia dónde va.
  const subiendo = [T, ...enmedio.map((salto) => noteName(up(tonic, salto), 'sharp')), T];
  const bajando = [T, ...enmedio.map((salto) => noteName(up(tonic, -salto), 'flat')), T];
  const sinUna = (indice: number) => subiendo.filter((_, i) => i !== indice).join(' · ');

  // La primera tecla negra bajando desde la tónica: entre dos blancas, siempre.
  const negra = enmedio
    .map((salto) => up(tonic, -salto))
    .find((altura) => noteName(altura).length > 1)!;

  /*
    La escala de tonos, escrita con `spellScaleOf` sobre `scaleTonic` con el
    modo, que es la tónica de la tonalidad: la misma regla y la misma tónica que
    la unidad de tocarla, para que la lección y el mástil no digan dos escalas
    distintas. Antes partía de `keyTonic` y el mástil de la rueda de las mayores,
    y en Re# menor eran D# E# G A B C# contra Eb F G A B Db.
    Las malas bajan una nota medio tono; se escribe con su letra si eso no pide
    la alteración contraria ni una doble, y si no, con la letra de abajo: Gb baja
    a F y no a Gbb.
  */
  const deTonosEscrita = spellScaleOf(scaleTonic(tonic, 'wholeTone', mode), 'wholeTone');
  const sube = deTonosEscrita.some((nota) => nota.alter > 0);
  const medioTonoMenos = (nota: SpelledNote) => {
    const conSuLetra = spellAt(nota, 0, -1);
    const vale = sube ? conSuLetra.alter >= 0 : conSuLetra.alter >= -1;
    return vale ? conSuLetra : spellAt(nota, -1, -1);
  };
  const deTonos = (bajada: number) =>
    serie(deTonosEscrita.map((nota, i) => (i === bajada ? medioTonoMenos(nota) : nota)));

  /*
    La sensible de la menor armónica, que es donde de verdad hace falta la doble
    alteración: en G# menor la séptima natural ya es F#, y subirla sin cambiar de
    letra da F##. En mayor se pregunta por la relativa, que comparte armadura.
  */
  const menorPc = mode === 'minor' ? tonic : relativeMinor(tonic);
  const tonicaMenor = keyTonic(menorPc, 'minor');
  const menor = `${nombre(tonicaMenor)} menor`;
  const septima = keyScale(menorPc, 'minor')[6]!;
  const sensible = spellAt(tonicaMenor, 6, 11);
  const enarmonica = spellAt(sensible, 1, 0);
  // Una nota natural solo tiene enarmónicas con doble alteración, y esa opción
  // mala se vería a la legua; entonces la trampa es pasarse medio tono.
  const trampa =
    Math.abs(enarmonica.alter) <= 1 ? enarmonica : spelledNote(sensible.letter, sensible.alter + 1);

  return {
    points: [
      `La escala cromática recorre los doce semitonos de la octava, uno detrás de otro. Desde ${T}, subiendo: ${subiendo.join(' · ')}.`,
      `La costumbre es escribirla con sostenidos al subir y con bemoles al bajar, porque así la alteración apunta hacia donde va la nota. Bajando desde ${T}: ${bajando.join(' · ')}.`,
      'La escala de tonos tiene seis notas, todas a un tono de la siguiente. Solo hay dos distintas: la que empieza en C y la que empieza en C#; cualquier otra repite las notas de una de las dos. Como son seis notas para siete letras, una letra se salta, y hay más de una manera aceptada de escribirla. Aquí, con un solo tipo de alteración: el de la tónica, y sostenidos si la tónica es natural, porque la escala sube. Sin saltar la letra que sigue a la tónica, que está a un tono. Y, entre lo que queda, con las menos alteraciones.',
      'Enarmonía práctica: dos nombres para un mismo sonido, y el que se escribe lo decide el contexto. En una escala cada grado lleva su letra, y por eso a veces hace falta una doble alteración: la sensible de G# menor es F##, porque la séptima natural ya es F# y escrita G repetiría la letra de la tónica.',
    ],
    exercises: [
      {
        prompt: `¿Cuál es la escala cromática de ${T}, subiendo?`,
        choices: choices(subiendo.join(' · '), [sinUna(2), sinUna(6), sinUna(9)]),
        why: `Son los doce semitonos seguidos y la octava: ${subiendo.length - 1} pasos de medio tono. A las otras les falta uno, y donde falta hay un tono entero.`,
      },
      {
        prompt: `Bajando por semitonos desde ${T}, entre ${noteName(up(negra, 1))} y ${noteName(up(negra, -1))} hay una nota. ¿Cómo se suele escribir?`,
        choices: choices(noteName(negra, 'flat'), [
          noteName(negra, 'sharp'),
          noteName(up(negra, 1)),
          noteName(up(negra, -1)),
        ]),
        why: `Al bajar se suele escribir con bemol, ${noteName(negra, 'flat')}: el bemol apunta hacia abajo, hacia ${noteName(up(negra, -1))}. ${noteName(negra, 'sharp')} suena igual, y es como se escribe subiendo.`,
      },
      {
        prompt: `¿Cuál es la escala de tonos que empieza en ${T}?`,
        choices: choices(deTonos(-1), [deTonos(3), deTonos(4), deTonos(5)]),
        why: `${deTonos(-1)}: seis notas, cada una a dos semitonos de la anterior. Las otras tienen un semitono en algún sitio.`,
      },
      {
        prompt: 'En la escala de tonos, ¿qué distancia hay de cada nota a la siguiente?',
        choices: choices('Un tono, siempre', [
          'Un semitono, siempre',
          'Tono y semitono, alternados',
          'Un tono y medio',
        ]),
        why: 'Por eso se llama de tonos: seis tonos enteros completan la octava. Sin semitonos no hay sensible: ninguna nota tira hacia otra, y por eso suena sin un centro claro.',
      },
      {
        prompt: '¿Cuántas escalas de tonos distintas hay?',
        choices: choices('Dos', ['Una', 'Seis', 'Doce']),
        why: `La que empieza en ${T} tiene seis de las doce notas, y la que empieza medio tono más arriba tiene las otras seis. Empezar en cualquier otra nota repite las de una de las dos.`,
      },
      {
        prompt: `${mode === 'major' ? `${keyName(tonic, mode)} tiene por relativa ${menor}. ` : ''}La menor armónica de ${menor} sube la séptima, ${nombre(septima)}, medio tono. ¿Cómo se escribe esa nota?`,
        choices: choices(nombre(sensible), [
          nombre(trampa),
          nombre(septima),
          'Da igual: suenan igual',
        ]),
        why: `Se sube sin cambiar de letra: ${nombre(septima)} pasa a ${nombre(sensible)}${sensible.alter === 2 ? `, con doble sostenido porque ${nombre(septima)} ya era sostenido` : ''}. ${nombre(enarmonica)} suena igual, pero repetiría la letra de la tónica, ${nombre(tonicaMenor)}, y en una escala cada letra sale una vez.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 6. Intervalos compuestos
// ---------------------------------------------------------------------------

/*
  Los tres que dan nombre a las tensiones. Las especies son las de la escala
  mayor: la novena mayor, la undécima justa y la decimotercera mayor son las que
  se suman a un acorde sin decir nada más.
*/
const COMPUESTOS = [
  {
    nombre: 'novena mayor',
    semitonos: 14,
    simple: 'Una segunda mayor',
    simpleSemitonos: 2,
    numero: 9,
    malas: ['Una segunda menor', 'Una tercera mayor', 'Una séptima mayor'],
  },
  {
    nombre: 'undécima justa',
    semitonos: 17,
    simple: 'Una cuarta justa',
    simpleSemitonos: 5,
    numero: 11,
    malas: ['Una cuarta aumentada', 'Una tercera mayor', 'Una quinta justa'],
  },
  {
    nombre: 'decimotercera mayor',
    semitonos: 21,
    simple: 'Una sexta mayor',
    simpleSemitonos: 9,
    numero: 13,
    malas: ['Una sexta menor', 'Una quinta justa', 'Una séptima menor'],
  },
] as const;

const NOMBRE_COMPUESTO: Readonly<Record<number, string>> = {
  2: 'novena',
  4: 'undécima',
  6: 'decimotercera',
};

/** «novena mayor»: el simple de la tónica a esa nota, una octava más arriba. */
function compuestoDesde(tonica: SpelledNote, nota: SpelledNote): string {
  const simple = intervalBetween(tonica, nota);
  const especie = intervalName(simple).split(' ')[1]!;
  return `${NOMBRE_COMPUESTO[simple.number]!} ${especie}`;
}

function compuestosLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const clave = keyName(tonic, mode);
  const escala = keyScale(tonic, mode);
  const tonica = escala[0]!;
  const T = nombre(tonica);
  const mayor = mode === 'major';
  const medir = COMPUESTOS[tonic % 3]!;
  const descomponer = COMPUESTOS[(tonic + 1) % 3]!;

  // La novena en un acorde de la tonalidad: el V9 en mayor, el im9 en menor.
  const raiz = mayor ? 4 : 0;
  const deNovena = [0, 2, 4, 6, 8].map((salto) => escala[(raiz + salto) % 7]!);
  const [f, tercera, quinta, septima, novena] = deNovena as [
    SpelledNote,
    SpelledNote,
    SpelledNote,
    SpelledNote,
    SpelledNote,
  ];
  const conNovena = mayor ? `${nombre(f)}9` : `${T}m9`;

  // Sobre la tónica, para la de add9 y sus2 y la de por qué se cuenta 9.
  const add9 = mayor ? `${T}add9` : `${T}madd9`;
  const sus2 = `${T}sus2`;
  const segunda = escala[1]!;
  const terceraDeT = escala[2]!;
  const apilado = [0, 2, 4, 6, 1].map((grado) => escala[grado]!);
  const tensa = mayor ? `${T}maj9` : `${T}m9`;

  return {
    points: [
      'Un intervalo compuesto pasa de la octava: es uno simple más una octava. Se nombra sumando siete al número: la segunda pasa a novena, la tercera a décima, la cuarta a undécima, la quinta a duodécima y la sexta a decimotercera.',
      'La especie no cambia al sumar la octava: una novena mayor es una segunda mayor más doce semitonos, catorce; una undécima justa, una cuarta justa más doce, diecisiete.',
      `En ${clave}, desde ${T}: la novena es ${nombre(escala[1]!)} (${compuestoDesde(tonica, escala[1]!)}), la undécima ${nombre(escala[3]!)} (${compuestoDesde(tonica, escala[3]!)}) y la decimotercera ${nombre(escala[5]!)} (${compuestoDesde(tonica, escala[5]!)}).`,
      'Los acordes se construyen apilando terceras: 1, 3, 5, 7 y, si se sigue, 9, 11 y 13. Por eso las notas que se ponen encima de la séptima —las tensiones— se nombran con su número compuesto, aunque lleven la misma letra que la 2, la 4 y la 6.',
      `Por lo mismo se distinguen add9 y sus2: ${add9} conserva la tercera y le suma la novena; ${sus2} quita la tercera y pone la segunda en su sitio.`,
    ],
    exercises: [
      {
        prompt: `En ${clave}, ¿qué nota queda una novena mayor por encima de ${T}?`,
        choices: choices(nombre(segunda), [
          nombre(escala[2]!),
          nombre(escala[3]!),
          nombre(escala[6]!),
        ]),
        why: `Una novena es una segunda una octava más arriba: la misma letra que el segundo grado, ${nombre(segunda)}, a catorce semitonos de ${T}.`,
      },
      {
        prompt: `¿Cuántos semitonos mide una ${medir.nombre}?`,
        choices: choices(String(medir.semitonos), [
          String(medir.simpleSemitonos),
          String(medir.numero),
          String(medir.semitonos - 1),
        ]),
        why: `Es ${medir.simple.toLowerCase()} (${medir.simpleSemitonos}) más una octava (12): ${medir.semitonos}. El número del intervalo cuenta letras, no semitonos.`,
      },
      {
        prompt: `Una ${descomponer.nombre} es una octava más...`,
        choices: choices(descomponer.simple, descomponer.malas),
        why: `Se le quita la octava restando siete al número —${descomponer.numero} menos 7 son ${descomponer.numero - 7}— y la especie se queda como estaba: ${descomponer.simple.toLowerCase()}.`,
      },
      {
        prompt: `En ${clave}, ¿qué nota pone la 9 en ${conNovena}?`,
        choices: choices(nombre(novena), [nombre(septima), nombre(tercera), nombre(quinta)]),
        why: `${conNovena} apila terceras desde ${nombre(f)}: ${serie(deNovena)}. Después de la séptima, ${nombre(septima)}, viene la novena, ${nombre(novena)}.`,
      },
      {
        prompt: `¿Qué diferencia hay entre ${add9} y ${sus2}?`,
        choices: choices(
          `${add9} conserva la tercera, ${nombre(terceraDeT)}, y suma ${nombre(segunda)}; ${sus2} la quita y pone ${nombre(segunda)} en su sitio`,
          [
            'Ninguna: la 9 y la 2 son la misma nota con el mismo papel',
            `${sus2} conserva la tercera, ${nombre(terceraDeT)}, y ${add9} la quita`,
            `${add9} lleva además la séptima, ${nombre(escala[6]!)}`,
          ],
        ),
        why: `add significa que se suma: ${add9} tiene ${nombre(tonica)}, ${nombre(terceraDeT)} y ${nombre(escala[4]!)}, más ${nombre(segunda)}. sus significa que la tercera se queda suspendida: ${sus2} es ${nombre(tonica)}, ${nombre(segunda)} y ${nombre(escala[4]!)}, sin tercera.`,
      },
      {
        prompt: `${tensa} apila ${serie(apilado)}. ¿Por qué ${nombre(segunda)} se cuenta como novena y no como segunda?`,
        choices: choices(
          'Porque el acorde se apila por terceras, y después de la séptima viene la novena',
          [
            'Porque la novena suena más grave que la segunda',
            'Porque la novena es otra nota, distinta de la segunda',
            'Porque en un acorde nunca suena una segunda',
          ],
        ),
        why: `Tercera a tercera, desde ${T}: 1, 3, 5, 7 y 9. ${nombre(segunda)} tiene la letra de la segunda, pero en ${tensa} va encima de la séptima, una octava más arriba: es la novena.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Lo que se exporta
// ---------------------------------------------------------------------------

export const LECCIONES_DE_LENGUAJE_MODERNO: Readonly<
  Record<DeLenguajeModerno, (tonic: PitchClass, mode: KeyMode) => LessonNotes>
> = {
  cifrado: cifradoLesson,
  sincopa: sincopaLesson,
  compuesto: compuestoLesson,
  transporte: transporteLesson,
  cromatica: cromaticaLesson,
  compuestos: compuestosLesson,
};
