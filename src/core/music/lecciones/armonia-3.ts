/**
 * Armonía avanzada y jazz: lo que viene detrás de los modos, las dominantes
 * secundarias y las sextas aumentadas.
 *
 * Mismas reglas que `armonia.ts` y `armonia-2.ts`: todo **con la letra de cada
 * grado** (`spelling.ts`), calculado en la tonalidad de quien estudia y verdad en
 * las veinticuatro. En menor los acordes salen de la natural **menos el V**, que
 * se trae de la armónica porque es el que tiene sensible.
 *
 * Vive en su fichero, como `armonia-2.ts`, para escribirse sin tocar lo que usan
 * las demás unidades: `lessons.ts` las cablea, y su sitio en el temario está en
 * `curriculum.ts`.
 */

import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import { noteName, type PitchClass } from '../notes';
import { SCALES, type HeptatonicScaleId } from '../scales';
import {
  keyTonic,
  parseSpelledName,
  spellAbove,
  spellScale,
  spelledName,
  type SpelledNote,
} from '../spelling';
import { choices, scaleOf, up } from './comun';

type DeArmonia3 = 'acordeEscala' | 'disminuidos' | 'modulacionCromatica' | 'jazz';

/*
  Las cuatríadas con las notas de la armadura, como en `armonia-2.ts`. En menor
  el V se cambia aparte por el de la armónica, porque la lección que lo use tiene
  que decirlo.
*/
const CUATRIADAS: Readonly<Record<KeyMode, readonly string[]>> = {
  major: ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'],
  minor: ['m7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7', '7'],
};

/** La tonalidad de quien estudia, con una letra por grado. */
function tonalidad(tonic: PitchClass, mode: KeyMode) {
  const menor = mode === 'minor';
  const tonica = keyTonic(tonic, mode);
  const escala = spellScale(tonica, SCALES[scaleOf(mode)].intervals);
  const grado = (numero: number, alteracion = 0): SpelledNote =>
    spellAbove(escala[numero - 1]!, alteracion, 0);
  const nota = (numero: number, alteracion = 0) => spelledName(grado(numero, alteracion));
  const cuatriada = (numero: number) => `${nota(numero)}${CUATRIADAS[mode][numero - 1]!}`;
  return {
    nombre: keyName(tonic, mode),
    menor,
    tonica,
    escala,
    grado,
    nota,
    cuatriada,
    // La sensible de la armónica en menor: el séptimo grado subido sin cambiarle
    // la letra (F## en Sol# menor, no G).
    sensible: grado(7, menor ? 1 : 0),
    /** La tríada de tónica tal como se cifra: C o Am. */
    I: `${nota(1)}${menor ? 'm' : ''}`,
  };
}

/** La nota a tantos semitonos y tantas letras de otra, ya escrita. */
function sobre(raiz: SpelledNote, semitonos: number, letras: number): string {
  return spelledName(spellAbove(raiz, semitonos, letras));
}

/** «Am7 – D7 – G7»: una progresión como se lee. */
function seguidos(acordes: readonly string[]): string {
  return acordes.join(' – ');
}

/** «B–D–F–Ab»: las notas de un acorde o una escala, pegadas. */
function notas(lista: readonly SpelledNote[]): string {
  return lista.map(spelledName).join('–');
}

/** «C, Eb, Gb y A». */
function enumerar(nombres: readonly string[]): string {
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]!}`;
}

/** Las cuatro notas de una séptima disminuida, desde su fundamental. */
function septimaDisminuida(raiz: SpelledNote): SpelledNote[] {
  return [raiz, spellAbove(raiz, 3, 2), spellAbove(raiz, 6, 4), spellAbove(raiz, 9, 6)];
}

/** Las de un acorde de séptima de dominante. */
function deDominante(raiz: SpelledNote): SpelledNote[] {
  return [raiz, spellAbove(raiz, 4, 2), spellAbove(raiz, 7, 4), spellAbove(raiz, 10, 6)];
}

/*
  Una tónica fuera de la tonalidad, escrita con bemol si es tecla negra.

  Las cuatro tónicas de una séptima disminuida, o la del II rebajado, no tienen
  armadura de la que tomar la letra. Con bemol, su sensible —medio tono por
  debajo, con la letra anterior— sale siempre con una alteración o ninguna: Gb
  tiene F, y F# tendría E#; Eb tiene D, y D# tendría C##.
*/
function conBemol(pitch: PitchClass): SpelledNote {
  return parseSpelledName(noteName(pitch, 'flat'));
}

/** La sensible de una tónica: medio tono por debajo, con la letra anterior. */
function sensibleDe(tonica: SpelledNote): SpelledNote {
  return spellAbove(tonica, -1, -1);
}

// ---------------------------------------------------------------------------
// La escala de cada acorde.
// ---------------------------------------------------------------------------

interface Modo {
  readonly nombre: string;
  readonly escala: HeptatonicScaleId;
  readonly especie: string;
  /** La nota que lo separa de la mayor o de la menor natural, sobre la fundamental. */
  readonly caracteristica: { semitonos: number; letras: number; cual: string };
}

/*
  En el orden de los grados de la mayor: el jónico sale del I, el dórico del ii…
  El jónico no tiene nota que lo distinga —es la propia mayor—, y su sitio en la
  tabla lo ocupa la cuarta, que es la que se evita encima de un maj7.
*/
const MODOS: readonly Modo[] = [
  {
    nombre: 'jónico',
    escala: 'major',
    especie: 'maj7',
    caracteristica: { semitonos: 5, letras: 3, cual: 'la cuarta justa' },
  },
  {
    nombre: 'dórico',
    escala: 'dorian',
    especie: 'm7',
    caracteristica: { semitonos: 9, letras: 5, cual: 'la sexta mayor' },
  },
  {
    nombre: 'frigio',
    escala: 'phrygian',
    especie: 'm7',
    caracteristica: { semitonos: 1, letras: 1, cual: 'la segunda menor' },
  },
  {
    nombre: 'lidio',
    escala: 'lydian',
    especie: 'maj7',
    caracteristica: { semitonos: 6, letras: 3, cual: 'la cuarta aumentada' },
  },
  {
    nombre: 'mixolidio',
    escala: 'mixolydian',
    especie: '7',
    caracteristica: { semitonos: 10, letras: 6, cual: 'la séptima menor' },
  },
  {
    nombre: 'eólico',
    escala: 'naturalMinor',
    especie: 'm7',
    caracteristica: { semitonos: 8, letras: 5, cual: 'la sexta menor' },
  },
  {
    nombre: 'locrio',
    escala: 'locrian',
    especie: 'm7b5',
    caracteristica: { semitonos: 6, letras: 4, cual: 'la quinta disminuida' },
  },
];

const [JONICO, DORICO, FRIGIO, LIDIO, MIXOLIDIO, EOLICO, LOCRIO] = [0, 1, 2, 3, 4, 5, 6];

/** El número de cada cuatríada, en el orden de los grados de la tonalidad. */
const CIFRAS: Readonly<Record<KeyMode, readonly string[]>> = {
  major: ['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'viiø7'],
  minor: ['i7', 'iiø7', 'IIImaj7', 'iv7', 'v7', 'VImaj7', 'VII7'],
};

function acordeEscala(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  // La menor natural es el sexto modo de su relativa: su i es el eólico.
  const desplazamiento = t.menor ? EOLICO : JONICO;
  const sobreModo = (indice: number) => {
    const modo = MODOS[indice]!;
    const numero = ((indice - desplazamiento + 7) % 7) + 1;
    const raiz = t.grado(numero);
    const escala = spellScale(raiz, SCALES[modo.escala].intervals);
    const { semitonos, letras } = modo.caracteristica;
    return {
      modo,
      raiz: spelledName(raiz),
      acorde: `${spelledName(raiz)}${modo.especie}`,
      cifra: CIFRAS[mode][numero - 1]!,
      escala,
      notas: notas(escala),
      caracteristica: sobre(raiz, semitonos, letras),
    };
  };
  const conOtroModo = (raiz: string, escala: HeptatonicScaleId, nombre: string) =>
    `${raiz} ${nombre}: ${notas(spellScale(parseSpelledName(raiz), SCALES[escala].intervals))}`;

  const porGrados = [1, 2, 3, 4, 5, 6, 7].map((numero) => {
    const indice = (numero - 1 + desplazamiento) % 7;
    return `${t.cuatriada(numero)} (${MODOS[indice]!.nombre})`;
  });
  const jonico = sobreModo(JONICO);
  const dorico = sobreModo(DORICO);
  const frigio = sobreModo(FRIGIO);
  const lidio = sobreModo(LIDIO);
  const mixolidio = sobreModo(MIXOLIDIO);
  const locrio = sobreModo(LOCRIO);
  const conSuNota = [DORICO, FRIGIO, LIDIO, MIXOLIDIO, EOLICO, LOCRIO].map((indice) => {
    const s = sobreModo(indice);
    return `el ${s.modo.nombre} por ${s.modo.caracteristica.cual} (${s.caracteristica} sobre ${s.acorde})`;
  });
  // Las dos notas del tritono de la armadura: la cuarta y la séptima del jónico.
  const tritono = [jonico.escala[3]!, jonico.escala[6]!].map(spelledName);

  /*
    El V7 de la menor no es de la armadura: se trae de la armónica, y su escala
    también. Es el quinto modo de la menor armónica, el frigio dominante, con la
    tercera mayor del acorde y la b9 y la b13 de la tonalidad.
  */
  const armonica = spellScale(t.tonica, SCALES.harmonicMinor.intervals);
  const frigioDominante = [...armonica.slice(4), ...armonica.slice(0, 4)];
  const quinto = spelledName(frigioDominante[0]!);

  return {
    points: [
      `Cada acorde de ${t.nombre} tiene su escala: las notas de la tonalidad empezando por su fundamental. Así cada cuatríada tiene su modo: ${porGrados.join(', ')}.`,
      `Cada modo se reconoce por una nota: ${enumerar(conSuNota)}.`,
      `Todas esas notas son ${tritono[0]!} o ${tritono[1]!}, las dos del tritono de la armadura: el modo cambia según dónde caen respecto a la fundamental. El jónico, sobre ${jonico.acorde}, es la escala mayor; su cuarta, ${jonico.caracteristica}, queda medio tono por encima de la tercera del acorde y en notas largas se evita.`,
      `La escala la decide la tonalidad, no el acorde: el mismo ${dorico.acorde} es dórico como ii de una mayor, frigio si es el iii y eólico si es el vi.`,
      ...(t.menor
        ? [
            `El V7 de ${t.nombre} se trae de la armónica, y su escala también: el quinto modo de la menor armónica, ${notas(frigioDominante)}, que se llama frigio dominante. Sobre ${quinto}7 lleva la b9, ${spelledName(frigioDominante[1]!)}, y la b13, ${spelledName(frigioDominante[5]!)}.`,
          ]
        : []),
    ],
    exercises: [
      {
        prompt: `En ${t.nombre}, ¿qué escala va sobre ${dorico.acorde}, el ${dorico.cifra}, sin salir de la tonalidad?`,
        choices: choices(`${dorico.raiz} dórico`, [
          `${dorico.raiz} eólico`,
          `${dorico.raiz} frigio`,
          `${dorico.raiz} locrio`,
        ]),
        why: `Las notas de ${t.nombre} desde ${dorico.raiz} son ${dorico.notas}: tercera menor y sexta mayor, ${dorico.caracteristica}. Eso es el dórico; el eólico tendría la sexta menor.`,
      },
      {
        prompt: `En ${t.nombre}, ¿qué escala va sobre ${lidio.acorde}, el ${lidio.cifra}?`,
        choices: choices(`${lidio.raiz} lidio`, [
          `${lidio.raiz} jónico`,
          `${lidio.raiz} mixolidio`,
          `${lidio.raiz} eólico`,
        ]),
        why: `Desde ${lidio.raiz}, las notas de ${t.nombre} son ${lidio.notas}: la cuarta, ${lidio.caracteristica}, es aumentada. Eso es el lidio; el jónico tendría la cuarta justa.`,
      },
      {
        prompt: `¿Qué nota tiene el ${dorico.raiz} dórico que no tiene el ${dorico.raiz} eólico?`,
        choices: choices(`${dorico.caracteristica}, la sexta mayor`, [
          `${spelledName(dorico.escala[1]!)}, la segunda mayor`,
          `${spelledName(dorico.escala[2]!)}, la tercera menor`,
          `${spelledName(dorico.escala[6]!)}, la séptima menor`,
        ]),
        why: `Los dos son menores con la séptima menor y comparten la segunda, la tercera y la séptima. Solo cambia la sexta: mayor en el dórico, ${dorico.caracteristica}, y menor en el eólico, ${sobre(parseSpelledName(dorico.raiz), 8, 5)}.`,
      },
      {
        prompt: `En ${t.nombre}, ¿qué escala va sobre ${frigio.acorde}, el ${frigio.cifra}, y qué nota la distingue?`,
        choices: choices(`${frigio.raiz} frigio, por la segunda menor, ${frigio.caracteristica}`, [
          `${frigio.raiz} dórico, por la sexta mayor, ${sobre(parseSpelledName(frigio.raiz), 9, 5)}`,
          `${frigio.raiz} eólico, por la sexta menor, ${sobre(parseSpelledName(frigio.raiz), 8, 5)}`,
          `${frigio.raiz} locrio, por la quinta disminuida, ${sobre(parseSpelledName(frigio.raiz), 6, 4)}`,
        ]),
        why: `Desde ${frigio.raiz}, las notas de ${t.nombre} son ${frigio.notas}: la segunda está a medio tono, ${frigio.caracteristica}, y eso es el frigio. El eólico tendría la segunda mayor.`,
      },
      t.menor
        ? {
            prompt: `${quinto}7 es el V7 de ${t.nombre}, traído de la armónica. ¿Qué escala va encima?`,
            choices: choices(`${quinto} frigio dominante: ${notas(frigioDominante)}`, [
              conOtroModo(quinto, 'mixolydian', 'mixolidio'),
              conOtroModo(quinto, 'phrygian', 'frigio'),
              conOtroModo(quinto, 'major', 'jónico'),
            ]),
            why: `Son las notas de la menor armónica desde su quinto grado: ${notas(frigioDominante)}. Tiene la tercera mayor del acorde, ${spelledName(t.sensible)}, y las demás de ${t.nombre}. El frigio no tendría la sensible, y el mixolidio se saldría de la tonalidad.`,
          }
        : {
            prompt: `En ${t.nombre}, ¿qué escala va sobre ${mixolidio.acorde}, el ${mixolidio.cifra}?`,
            choices: choices(`${mixolidio.raiz} mixolidio: ${mixolidio.notas}`, [
              conOtroModo(mixolidio.raiz, 'major', 'jónico'),
              conOtroModo(mixolidio.raiz, 'lydian', 'lidio'),
              conOtroModo(mixolidio.raiz, 'dorian', 'dórico'),
            ]),
            why: `Desde ${mixolidio.raiz}, las notas de ${t.nombre} dan una escala mayor con la séptima menor, ${mixolidio.caracteristica}, que es la del propio acorde: el mixolidio. El jónico tendría la séptima mayor y chocaría con ella.`,
          },
      {
        prompt: `En ${t.nombre}, ¿qué escala va sobre ${locrio.acorde}, el ${locrio.cifra}?`,
        choices: choices(`${locrio.raiz} locrio`, [
          `${locrio.raiz} frigio`,
          `${locrio.raiz} eólico`,
          `${locrio.raiz} dórico`,
        ]),
        why: `Desde ${locrio.raiz}, las notas de ${t.nombre} son ${locrio.notas}: segunda menor y quinta disminuida, ${locrio.caracteristica}, la del propio acorde. Es el locrio; el frigio tendría la quinta justa y chocaría con el b5.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Los acordes disminuidos.
// ---------------------------------------------------------------------------

function disminuidos(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  const sensible = spelledName(t.sensible);
  const sobreLaSensible = septimaDisminuida(t.sensible);
  const [, tercera, quinta, septima] = sobreLaSensible.map(spelledName);
  const cinco = t.grado(5);
  const V = spelledName(cinco);
  const V7b9 = [...deDominante(cinco), spellAbove(cinco, 1, 1)];

  /*
    Los dos disminuidos de paso son el vii°7 del acorde al que van: su
    fundamental sube medio tono, sin cambiar de letra, desde el acorde de antes.
    En mayor el primero va del I al ii; en menor el ii es disminuido, y se usa el
    mismo camino desde el III al iv, que son las notas del I y el ii de su relativa.
  */
  const desde = t.grado(t.menor ? 3 : 1);
  const hacia = `${t.nota(t.menor ? 4 : 2)}m`;
  const dePaso = spellAbove(desde, 1, 0);
  const cuatro = t.grado(4);
  const IV = `${spelledName(cuatro)}${t.menor ? 'm' : ''}`;
  const cuartoSubido = spellAbove(cuatro, 1, 0);
  const cadencial = `${t.I}/${V}`;

  const especie = (raiz: SpelledNote, semitonos: readonly number[]) =>
    semitonos.map((s, i) => sobre(raiz, s, i * 2)).join('–');
  const sinFundamental = (raiz: SpelledNote) => `${spelledName(raiz)}7b9 sin ${spelledName(raiz)}`;

  return {
    points: [
      `La séptima disminuida apila tres terceras menores. En ${t.nombre} se forma sobre la sensible: ${sensible}dim7, ${notas(sobreLaSensible)}. ${t.menor ? 'Sale de la armónica, con su sensible.' : `Su séptima, ${septima!}, no es de la tonalidad: se toma de la homónima menor.`} Resuelve a ${t.I}: ${sensible} sube a ${t.nota(1)} y ${septima!} baja a ${V}.`,
      `Hace de dominante porque es un V7b9 sin la fundamental: ${V}7b9 es ${notas(V7b9)}, y sin ${V} quedan ${notas(sobreLaSensible)}, que es ${sensible}dim7.`,
      `De paso: ${seguidos([spelledName(desde), `${spelledName(dePaso)}dim7`, hacia])}, con el bajo subiendo por semitonos, y ${seguidos([IV, `${spelledName(cuartoSubido)}dim7`, cadencial])}. Cada uno es la séptima disminuida sobre la sensible del bajo al que va: ${spelledName(dePaso)} lo es de ${t.nota(t.menor ? 4 : 2)} y ${spelledName(cuartoSubido)}, de ${V}, que es el bajo de ${cadencial}.`,
      `Solo hay tres séptimas disminuidas distintas. Sus notas parten la octava en cuatro terceras menores, así que empezar por cualquiera de ellas da las mismas cuatro: ${sensible}dim7, ${spelledName(dePaso)}dim7 y ${spelledName(cuartoSubido)}dim7 son las tres, y entre ellas tienen las doce notas.`,
    ],
    exercises: [
      {
        prompt: `¿Qué notas tiene ${sensible}dim7, la séptima disminuida sobre la sensible de ${t.nombre}?`,
        choices: choices(notas(sobreLaSensible), [
          especie(t.sensible, [0, 3, 6, 10]),
          especie(t.sensible, [0, 4, 7, 10]),
          especie(t.sensible, [0, 3, 7, 10]),
        ]),
        why: `Tres terceras menores desde ${sensible}: ${notas(sobreLaSensible)}. Con ${sobre(t.sensible, 10, 6)} sería ${sensible}m7b5, el semidisminuido, cuya séptima es menor.`,
      },
      {
        prompt: `${sensible}dim7 hace de dominante en ${t.nombre}. ¿Qué acorde es, sin su fundamental?`,
        choices: choices(sinFundamental(cinco), [
          sinFundamental(t.grado(2)),
          sinFundamental(t.tonica),
          sinFundamental(t.grado(6)),
        ]),
        why: `${V}7b9 es ${notas(V7b9)}. Quitando ${V} quedan ${sensible}, ${tercera!}, ${quinta!} y ${septima!}: ${sensible}dim7. Por eso resuelve igual que ${V}7.`,
      },
      {
        prompt: `Entre ${spelledName(desde)} y ${hacia}, ¿qué séptima disminuida va de paso?`,
        choices: choices(`${spelledName(dePaso)}dim7`, [
          `${spelledName(desde)}dim7`,
          `${t.nota(t.menor ? 4 : 2)}dim7`,
          `${sensible}dim7`,
        ]),
        why: `${spelledName(dePaso)}dim7 se forma sobre la sensible de ${hacia}: el bajo sube ${spelledName(desde)}–${spelledName(dePaso)}–${t.nota(t.menor ? 4 : 2)}, de semitono en semitono.`,
      },
      {
        prompt: `Entre ${IV} y ${cadencial}, ¿qué séptima disminuida va de paso?`,
        choices: choices(`${spelledName(cuartoSubido)}dim7`, [
          `${spelledName(cuatro)}dim7`,
          `${V}dim7`,
          `${sensible}dim7`,
        ]),
        why: `${spelledName(cuartoSubido)} es la sensible de ${V}: el bajo sube ${spelledName(cuatro)}–${spelledName(cuartoSubido)}–${V}, y ${cadencial} lleva ${V} en el bajo. Es el vii°7 de la dominante.`,
      },
      {
        prompt: '¿Cuántas séptimas disminuidas distintas hay?',
        choices: choices('Tres: cada una se repite al subir una tercera menor', [
          'Doce, una sobre cada nota',
          'Cuatro, una por cada nota del acorde',
          'Seis, una por cada tritono',
        ]),
        why: `${sensible}dim7 es ${notas(sobreLaSensible)}; empezando por ${tercera!} salen las mismas cuatro notas, y lo mismo por ${quinta!} y por ${septima!}. Doce notas entre cuatro: tres acordes. En ${t.nombre} son ${sensible}dim7, ${spelledName(dePaso)}dim7 y ${spelledName(cuartoSubido)}dim7.`,
      },
      {
        prompt: `Cuando ${sensible}dim7 resuelve a ${t.I}, ¿qué hace ${septima!}, su séptima?`,
        choices: choices(`Baja medio tono a ${V}`, [
          `Sube medio tono a ${sobre(sobreLaSensible[3]!, 1, 0)}`,
          `Se queda en ${septima!}`,
          `Baja a ${sobre(cinco, -2, -1)}`,
        ]),
        why: `${septima!}, la séptima de ${sensible}dim7, es la b9 de ${V}7b9: una disonancia que resuelve bajando por grado conjunto, a ${V}, la quinta de ${t.I}. ${sensible}, la sensible, sube a ${t.nota(1)}.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Modulación cromática y enarmónica.
// ---------------------------------------------------------------------------

function modulacionCromatica(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  const modo = t.menor ? 'menor' : 'mayor';

  /*
    La cromática: un acorde menor de la tonalidad sube su tercera sin cambiarle
    la letra y pasa a ser la dominante de otra. En mayor, el vi va al ii; en
    menor, el i va al iv: en las dos, Am → A7 → Dm.
  */
  const raiz = t.grado(t.menor ? 1 : 6);
  const r = spelledName(raiz);
  const terceraMenor = sobre(raiz, 3, 2);
  const terceraMayor = sobre(raiz, 4, 2);
  const destino = t.nota(t.menor ? 4 : 2);

  /*
    La enarmónica de la séptima disminuida: cualquiera de sus cuatro notas puede
    ser la sensible, así que resuelve a cuatro tónicas a una tercera menor. La
    primera es la de quien estudia, con su letra; las otras, con `conBemol`.
  */
  const tonicas = [t.tonica, ...[3, 6, 9].map((s) => conBemol(up(tonic, s)))];
  const disminuidas = tonicas.map((tonica) => `${spelledName(sensibleDe(tonica))}dim7`);
  const nombres = (semitonos: readonly number[]) =>
    enumerar(semitonos.map((s) => spelledName(s === 0 ? t.tonica : conBemol(up(tonic, s)))));

  /*
    La alemana se escribe desde la tónica —b6, 1, b3 y #4— y la dominante que
    suena igual, **sobre la misma fundamental y con sus letras**: b6, 1, b3 y b5,
    que es la séptima menor del b6. Así solo cambia una nota, el #4 de la alemana
    contra el b5 de la dominante —E y Fb en Sib mayor—, y eso es justo la
    enarmonía. Antes la dominante se escribía desde la tonalidad a la que lleva,
    con bemol si era tecla negra, y en Sib mayor salía F#7 al lado de
    Gb–Bb–Db–E: dos grafías mezcladas en la misma frase.

    La tonalidad a la que lleva es la del II rebajado, la napolitana, escrita con
    la letra de la segunda: Cb en Sib mayor. Cuando la rueda la escribe de otra
    forma —B mayor—, se dice al lado.
  */
  const alemana = [
    spellAbove(t.tonica, 8, 5),
    t.tonica,
    spellAbove(t.tonica, 3, 2),
    spellAbove(t.tonica, 6, 3),
  ];
  const dominante = alemana[0]!;
  const D = spelledName(dominante);
  const comoDominante = deDominante(dominante);
  const napolitana = spellAbove(t.tonica, 1, 1);
  const enLaRueda = keyName(up(tonic, 1), 'major');
  const aLaNapolitana = `${spelledName(napolitana)} mayor${
    enLaRueda === `${spelledName(napolitana)} mayor`
      ? ''
      : `, que en la práctica se escribe ${enLaRueda}`
  }`;
  // La nota que cambia de letra: el #4 de la alemana es el b5 de la tónica.
  const sextaAumentada = `${spelledName(alemana[0]!)}–${spelledName(alemana[3]!)}`;
  const cambio = `${spelledName(alemana[3]!)} y ${spelledName(comoDominante[3]!)}`;
  const V = t.nota(5);
  const conSusNotas = (raiz: SpelledNote, especie: string, semitonos: readonly number[]) =>
    `${spelledName(raiz)}${especie} (${semitonos.map((s, i) => sobre(raiz, s, i * 2)).join('–')})`;

  // La del pop se nombra como la rueda escribe esas tonalidades: es una
  // tonalidad nueva, no un grado alterado de la vieja.
  const medioTono = spelledName(keyTonic(up(tonic, 1), mode));
  const unTono = keyTonic(up(tonic, 2), mode);

  return {
    points: [
      `Una modulación cromática cambia de tonalidad por una nota alterada en una voz, sin cambiarle la letra. En ${t.nombre}, ${r}m pasa a ${r}7: su tercera, ${terceraMenor}, sube a ${terceraMayor}, y ${r}7 es la dominante de ${destino} menor. Si la música se queda en ${destino}m, ha modulado.`,
      `Una séptima disminuida parte la octava en cuatro terceras menores, así que cualquiera de sus notas puede ser la sensible. ${enumerar(disminuidas)} suenan igual y resuelven a ${enumerar(tonicas.map(spelledName))}: cuatro tónicas a una tercera menor una de otra. Leerla con otra fundamental es una modulación enarmónica.`,
      `La sexta aumentada alemana de ${t.nombre}, ${notas(alemana)}, suena igual que ${D}7, ${notas(comoDominante)}: tres notas son las mismas y la cuarta se escribe con otra letra, ${cambio}, que son la misma tecla. Como alemana va a ${V}; leída como ${D}7, es la dominante de ${aLaNapolitana}.`,
      `En el pop, la más oída es la subida del último estribillo —en inglés, el «truck driver's gear change», el cambio de marcha del camionero—: todo medio tono o un tono más arriba, de ${t.nombre} a ${medioTono} ${modo} o a ${spelledName(unTono)} ${modo}, de golpe y sin acorde pivote. A veces se anuncia con la dominante de la nueva, ${sobre(unTono, 7, 4)}7.`,
    ],
    exercises: [
      {
        prompt: '¿Qué distingue a una modulación cromática?',
        choices: choices(
          'Una voz altera una nota sin cambiarle la letra, y el acorde nuevo lleva a la otra tonalidad',
          [
            'Un acorde común a las dos tonalidades hace de puente',
            'Un acorde se reescribe con otras notas que suenan igual',
            'Se cambia de tonalidad de golpe, sin preparar nada',
          ],
        ),
        why: 'La cromática se reconoce por el semitono cromático en una voz, como de C a C#. La del acorde común es la diatónica, por acorde pivote; la que reescribe un acorde es la enarmónica, y la que salta sin preparar es directa.',
      },
      {
        prompt: `En ${t.nombre} suena ${r}m, luego ${r}7 y luego ${destino}m, y la música se queda en ${destino} menor. ¿Qué nota hace la modulación?`,
        choices: choices(`${terceraMenor}, la tercera de ${r}m, que sube a ${terceraMayor}`, [
          `${r}, la fundamental, que se queda`,
          `${sobre(raiz, 7, 4)}, la quinta, que se queda`,
          `${sobre(raiz, 10, 6)}, la séptima, que se añade`,
        ]),
        why: `${terceraMenor} y ${terceraMayor} tienen la misma letra: es un semitono cromático en la misma voz. Con ${terceraMayor}, ${r}7 es la dominante de ${destino}m, y ${terceraMayor} es su sensible. ${sobre(raiz, 10, 6)} ya era de la tonalidad.`,
      },
      {
        prompt: `${enumerar(disminuidas)} suenan igual. ¿A qué cuatro tónicas puede resolver ese acorde?`,
        choices: choices(enumerar(tonicas.map(spelledName)), [
          enumerar(tonicas.map((tonica) => spelledName(sensibleDe(tonica)))),
          nombres([0, 7, 2, 9]),
          nombres([0, 5, 10, 3]),
        ]),
        why: `Cada nota del acorde puede ser la sensible: ${enumerar(tonicas.map((tonica) => `${spelledName(sensibleDe(tonica))} sube a ${spelledName(tonica)}`))}. Son cuatro tónicas a una tercera menor; las notas del acorde son de donde sale, no adonde va.`,
      },
      {
        prompt: `En ${t.nombre}, la sexta aumentada alemana es ${notas(alemana)}. ¿Qué acorde suena igual?`,
        choices: choices(conSusNotas(dominante, '7', [0, 4, 7, 10]), [
          conSusNotas(spellAbove(t.tonica, 2, 1), '7', [0, 4, 7, 10]),
          conSusNotas(t.grado(5), '7', [0, 4, 7, 10]),
          conSusNotas(t.tonica, 'm7', [0, 3, 7, 10]),
        ]),
        why: `${D}7 es ${notas(comoDominante)}: las mismas cuatro teclas que ${notas(alemana)}, con una sola nota escrita de otra forma, ${cambio}. Por eso la sexta aumentada, ${sextaAumentada}, suena como la séptima menor de ${D}7, ${D}–${spelledName(comoDominante[3]!)}.`,
      },
      {
        prompt: `¿Adónde va ${notas(alemana)} como sexta alemana, y adónde leída como ${D}7?`,
        choices: choices(`Como alemana, a ${V}; como ${D}7, a ${spelledName(napolitana)}`, [
          `Como alemana, a ${spelledName(napolitana)}; como ${D}7, a ${V}`,
          `Las dos a ${V}`,
          `Las dos a ${t.nota(1)}`,
        ]),
        why: `La alemana abre su sexta aumentada, ${sextaAumentada}, hasta la octava de ${V}, la dominante, a menudo pasando por ${t.I}/${V}. Como ${D}7 es una dominante y cae una quinta, a ${aLaNapolitana}: por ahí se modula medio tono arriba.`,
      },
      {
        prompt: `En el último estribillo, la canción salta de ${t.nombre} a ${medioTono} ${modo} sin preparar nada. ¿Qué es?`,
        choices: choices('La subida del pop: todo medio tono más arriba, de golpe', [
          'Una modulación cromática, por una nota alterada en una voz',
          'Una modulación enarmónica, reescribiendo un acorde',
          'Una modulación a un tono vecino por acorde pivote',
        ]),
        why: `No hay acorde pivote ni nota que se altere en una voz: todo sube medio tono a la vez. ${medioTono} ${modo} no es vecina de ${t.nombre}, y el salto se nota a propósito, para que el final suene más arriba.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// El lenguaje del jazz.
// ---------------------------------------------------------------------------

function jazz(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  // La cuatríada de cada grado, con el V de dominante también en menor.
  const c = (numero: number) => (numero === 5 ? `${t.nota(5)}7` : t.cuatriada(numero));
  const T = spelledName(t.tonica);
  const V = t.nota(5);
  const vuelta = seguidos([1, 6, 2, 5].map(c));
  const desdeElTres = [3, 6, 2, 5];
  const cifraDeVuelta = t.menor ? 'i–VI–iiø–V' : 'I–vi–ii–V';
  const cifraDesdeElTres = t.menor ? 'III–VI–iiø–V' : 'iii–vi–ii–V';
  /*
    En mayor todas las caídas del bajo son quintas justas. En menor no: del VI al
    iiø hay una quinta disminuida, el tritono de la escala —Ab–D en Do menor—, y
    decir «por quintas» a secas enseña que Ab–D es una quinta justa. Se dice como
    en la lección del círculo de quintas.
  */
  const porQuintas = t.menor ? `por quintas, la del VI al iiø disminuida` : 'por quintas';

  // La cadena de dominantes que cae por quintas hasta la tónica: V/V/V/V, V/V/V, V/V y V.
  const [mi, la, re] = [sobre(t.tonica, 4, 2), sobre(t.tonica, 9, 5), sobre(t.tonica, 2, 1)];
  const cadena = seguidos([`${mi}7`, `${la}7`, `${re}7`, `${V}7`, t.I]);
  const IV = sobre(t.tonica, 5, 3);
  const bVI = t.nota(6);

  return {
    points: [
      `Un turnaround es la vuelta del final de una forma, que lleva otra vez al principio. En ${t.nombre}, ${vuelta} (${cifraDeVuelta}) o ${seguidos(desdeElTres.map(c))} (${cifraDesdeElTres}), donde el ${t.menor ? 'III' : 'iii'} ocupa el sitio del ${t.menor ? 'i' : 'I'} y el bajo cae ${porQuintas}.`,
      `Cada dominante puede llevar delante su ii relacionado, la cuatríada menor una quinta por encima de ella: ${la}m7 – ${re}7 va hacia ${V}7 igual que ${c(2)} – ${V}7 va hacia ${t.I}.`,
      `Dominantes extendidas: cada dominante resuelve en otra dominante, por quintas, y solo la última llega a reposar: ${cadena}.`,
      t.menor
        ? `El blues menor de jazz en ${T}, en una forma muy tocada: ${T}m7 los cuatro primeros compases, ${IV}m7 en el 5 y el 6, ${T}m7 en el 7 y el 8, ${bVI}7 – ${V}7 en el 9 y el 10 y ${T}m7 en el 11 y el 12. También se ve ${c(2)} – ${V}7 en el 9 y el 10.`
        : `El blues de jazz en ${T}, en una forma muy habitual: ${T}7 | ${IV}7 | ${T}7 | ${T}7 | ${IV}7 | ${IV}7 | ${T}7 | ${la}7 | ${re}m7 | ${V}7 | ${T}7 ${la}7 | ${re}m7 ${V}7. El I y el IV llevan séptima de dominante, y donde el blues de tres acordes pone ${V}7 – ${IV}7, el de jazz pone el ii–V, ${re}m7 – ${V}7, y acaba con un turnaround.`,
    ],
    exercises: [
      {
        prompt: `¿Cuál es el turnaround ${cifraDeVuelta} de ${t.nombre}?`,
        choices: choices(vuelta, [
          seguidos([1, 4, 5, 1].map(c)),
          seguidos([1, 3, 4, 5].map(c)),
          seguidos([1, 5, 6, 4].map(c)),
        ]),
        why: `${cifraDeVuelta}: ${vuelta}. Desde el ${t.menor ? 'VI' : 'vi'} el bajo cae ${porQuintas} hasta la dominante, que devuelve a ${t.I}.`,
      },
      {
        prompt: `En ${seguidos(desdeElTres.map(c))}, ¿qué hace el bajo?`,
        choices: choices(`Cae ${porQuintas}: ${desdeElTres.map((n) => t.nota(n)).join('–')}`, [
          'Sube por grado conjunto',
          'Baja por grado conjunto',
          `Se queda en ${t.nota(3)}`,
        ]),
        why: `Las fundamentales son ${desdeElTres.map((n) => t.nota(n)).join(', ')}: cada una una quinta por encima de la siguiente${t.menor ? `, justa menos la de ${t.nota(6)} a ${t.nota(2)}, que es disminuida porque esas dos notas forman el tritono de la escala` : ''}: el mismo movimiento que el V–I, encadenado hacia atrás.`,
      },
      {
        prompt: `En ${t.nombre}, ${re}7 va a ${V}7. ¿Qué cuatríada forma con ${re}7 su ii–V relacionado?`,
        choices: choices(`${la}m7`, [`${re}m7`, `${V}m7`, `${T}m7`]),
        why: `El ii relacionado está una quinta por encima de la dominante: ${la}m7 – ${re}7 es el ii–V de ${V}, metido dentro de ${t.nombre} sin dejar de ir a ${V}7.`,
      },
      {
        prompt: `En ${t.nombre}, ¿qué cadena de dominantes extendidas llega a ${t.I}?`,
        choices: choices(cadena, [
          seguidos([`${V}7`, `${re}7`, `${la}7`, `${mi}7`, t.I]),
          seguidos([`${mi}m7`, `${la}m7`, `${re}m7`, `${V}7`, t.I]),
          seguidos([
            `${T}7`,
            `${IV}7`,
            `${sobre(t.tonica, 10, 6)}7`,
            `${sobre(t.tonica, 3, 2)}7`,
            t.I,
          ]),
        ]),
        why: `${mi}7 resuelve en ${la}7, ${la}7 en ${re}7, ${re}7 en ${V}7 y ${V}7 en ${t.I}: cada fundamental cae una quinta, y cada acorde es la dominante del siguiente. Con m7 no serían dominantes.`,
      },
      t.menor
        ? {
            prompt: `En el blues menor de jazz en ${T}, tal como se ha visto, ¿qué va en los compases 9 y 10?`,
            choices: choices(`${bVI}7 – ${V}7`, [
              `${V}7 – ${IV}m7`,
              `${T}m7 – ${T}m7`,
              `${IV}m7 – ${IV}m7`,
            ]),
            why: `${bVI}7 – ${V}7: el bVI7 baja medio tono a la dominante, y la dominante devuelve a ${T}m7. El ${V}7 – ${IV}m7 es el del blues de tres acordes.`,
          }
        : {
            prompt: `En el blues de jazz en ${T}, tal como se ha visto, ¿qué va en los compases 9 y 10?`,
            choices: choices(`${re}m7 – ${V}7`, [
              `${V}7 – ${IV}7`,
              `${T}7 – ${T}7`,
              `${IV}7 – ${IV}7`,
            ]),
            why: `${re}m7 – ${V}7, un ii–V hacia ${T}7. ${V}7 – ${IV}7 es lo que pone ahí el blues de tres acordes, y el de jazz lo cambia por el ii–V.`,
          },
      {
        prompt: '¿Para qué sirve un turnaround?',
        choices: choices(
          `Para volver al principio: llena el final de la forma y lleva otra vez al ${t.menor ? 'i' : 'I'}`,
          [
            'Para modular a la dominante',
            'Para terminar la pieza en la subdominante',
            'Para cambiar de compás',
          ],
        ),
        why: `Al acabar una vuelta de la forma, el turnaround —${vuelta} en ${t.nombre}— mantiene el movimiento y desemboca en la tónica, donde empieza la siguiente.`,
      },
    ],
  };
}

export const LECCIONES_DE_ARMONIA_3: Readonly<
  Record<DeArmonia3, (tonic: PitchClass, mode: KeyMode) => LessonNotes>
> = {
  acordeEscala,
  disminuidos,
  modulacionCromatica,
  jazz,
};
