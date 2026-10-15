/**
 * Las lecciones de Armonía del pop y de composición: lo que hace falta para
 * escribir una canción y que no da el conservatorio.
 *
 * Quien abre esta aplicación toca de oído y quiere componer. El temario de
 * Lenguaje y de Armonía le explica de dónde salen los acordes; estas lecciones
 * le dicen qué se hace con ellos en una canción: los esquemas que suenan en
 * todas partes, la plagal del rock, cómo se arma una melodía con un motivo,
 * cómo se ordenan las secciones y cómo se le pone —o se le cambia— el acorde a
 * una melodía que ya existe.
 *
 * Todo sale en la tonalidad de quien estudia y con la letra de cada grado
 * (`spelling.ts`): el bVII de Fa# mayor es Mi, no Fa bemol ni «el séptimo
 * rebajado». Cada acorde lo decide `resolveDegree` —el mismo que usa el resto
 * de la aplicación para proponer acordes—, y aquí solo se le pone la letra.
 */

import type { KeyMode } from '../keys';
import { keyName } from '../keys';
import type { LessonNotes } from '../lessons';
import { normalizePitchClass, type PitchClass } from '../notes';
import { resolveDegree, type DegreeSymbol } from '../progressions';
import {
  keyDegree,
  keyTonic,
  spellAbove,
  spellAt,
  spelledName,
  type SpelledNote,
} from '../spelling';
import { choices, homonima } from './comun';

type DeComposicion =
  'esquemasPop' | 'plagalRock' | 'motivoYFrase' | 'periodoYForma' | 'armonizar' | 'rearmonizar';

// ---------------------------------------------------------------------------
// Los acordes, con su letra.
// ---------------------------------------------------------------------------

/*
  Solo hacen falta tres especies: los grados que se usan aquí —los de la escala,
  los prestados de rigor y las dominantes secundarias— son mayores, menores o
  disminuidos. El aumentado no sale en ninguno.
*/
type Especie = 'major' | 'minor' | 'diminished';

const TERCERA_Y_QUINTA: Readonly<Record<Especie, readonly [number, number]>> = {
  major: [4, 7],
  minor: [3, 7],
  diminished: [3, 6],
};

const SUFIJO: Readonly<Record<Especie, string>> = { major: '', minor: 'm', diminished: 'dim' };

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/**
 * Cuántas letras hay de la tónica a la fundamental del grado.
 *
 * Es lo que `resolveDegree` no dice —da la tecla, no la letra— y lo que decide
 * cómo se escribe: el bVII está seis letras por encima de la tónica, así que en
 * Fa# mayor es Mi y no Fa bemol. Una dominante secundaria cae una quinta —cuatro
 * letras— por encima del grado al que va.
 */
function pasos(grado: string): number {
  const [propio, destino] = grado.split('/');
  if (destino !== undefined) {
    return (pasos(destino) + 4) % 7;
  }
  return ROMANOS.indexOf(propio!.replace(/^b/, '').replace('°', '').toUpperCase());
}

interface Acorde {
  readonly nombre: string;
  readonly notas: readonly string[];
}

/**
 * Un grado hecho acorde, escrito desde `tonica`.
 *
 * La tónica se pasa aparte de la tecla porque **la homónima se escribe con la
 * letra de la tónica** (`homonima` en `comun.ts`): el bVII de Re# mayor, que es
 * la homónima de Re# menor, es Do#; escrito desde Mib mayor saldría Reb.
 */
function acordeSobre(
  tonica: SpelledNote,
  tonic: PitchClass,
  modo: KeyMode,
  grado: DegreeSymbol,
): Acorde {
  const resuelto = resolveDegree(tonic, modo, grado);
  const especie = resuelto.quality as Especie;
  const raiz = spellAt(tonica, pasos(grado), normalizePitchClass(resuelto.root - tonic));
  const [tercera, quinta] = TERCERA_Y_QUINTA[especie];
  return {
    nombre: `${spelledName(raiz)}${SUFIJO[especie]}`,
    notas: [raiz, spellAbove(raiz, tercera, 2), spellAbove(raiz, quinta, 4)].map(spelledName),
  };
}

/*
  Los siete acordes de la tonalidad. En menor, los de la natural **menos el V**,
  que se toma del armónico: es el que hace cadencia, y el que usa la andaluza.
  Son los mismos que da la lección de funciones.
*/
const DE_LA_ESCALA: Readonly<Record<KeyMode, readonly DegreeSymbol[]>> = {
  major: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'],
  minor: ['i', 'ii°', 'III', 'iv', 'V', 'VI', 'VII'],
};

/** Lo que todas las lecciones preguntan de la tonalidad, ya escrito. */
function tono(tonic: PitchClass, mode: KeyMode) {
  const tonica = keyTonic(tonic, mode);
  const acorde = (grado: DegreeSymbol) => acordeSobre(tonica, tonic, mode, grado);
  const escala = DE_LA_ESCALA[mode].map(acorde);
  return {
    nombre: keyName(tonic, mode),
    menor: mode === 'minor',
    nota: (numero: number, alteracion = 0) =>
      spelledName(keyDegree(tonic, mode, numero, alteracion)),
    g: (grado: DegreeSymbol) => acorde(grado).nombre,
    notasDe: (grado: DegreeSymbol) => acorde(grado).notas,
    /** El acorde del grado `numero` de la escala (1 a 7). */
    escala: (numero: number) => escala[numero - 1]!,
    /** Los acordes de la escala que tienen esa nota, en el orden de los grados. */
    con: (nota: string) => escala.filter((a) => a.notas.includes(nota)).map((a) => a.nombre),
  };
}

/** «C–G–Am–F»: una progresión escrita como se lee. */
function serie(...acordes: readonly string[]): string {
  return acordes.join('–');
}

/** «C, Em y G»: una lista corta dicha como se habla. */
function enumerar(cosas: readonly string[]): string {
  return `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)!}`;
}

// ---------------------------------------------------------------------------
// 1. Los esquemas del pop.
// ---------------------------------------------------------------------------

function esquemasPop(tonic: PitchClass, mode: KeyMode): LessonNotes {
  return mode === 'major' ? esquemasEnMayor(tonic) : esquemasEnMenor(tonic);
}

function esquemasEnMayor(tonic: PitchClass): LessonNotes {
  const t = tono(tonic, 'major');
  const [I, ii, iii, IV, V, vi] = (['I', 'ii', 'iii', 'IV', 'V', 'vi'] as const).map(t.g);
  const cuatro = serie(I!, V!, vi!, IV!);
  const rotado = serie(vi!, IV!, I!, V!);
  const doowop = serie(I!, vi!, IV!, V!);

  return {
    points: [
      `Uno de los esquemas más usados del pop es I–V–vi–IV: en ${t.nombre}, ${cuatro}. Se repite en bucle durante toda una sección, o toda la canción.`,
      `Como es un bucle, empezar por otro de sus acordes da los mismos cuatro en el mismo orden circular. vi–IV–I–V (${rotado}) arranca en la relativa menor y suena más oscuro; IV–I–V–vi (${serie(IV!, I!, V!, vi!)}) arranca fuera de casa.`,
      `I–vi–IV–V (${doowop}) es la progresión del doo-wop, la de las baladas de los cincuenta. Tiene los mismos acordes que I–V–vi–IV en otro orden: el V va al final y empuja a volver al I.`,
      `Con tres acordes, I–IV–V (${enumerar([I!, IV!, V!])}), se toca medio rock and roll. Y el blues de doce compases los ordena así: cuatro compases de ${I!}, dos de ${IV!}, dos de ${I!}, y luego ${V!}, ${IV!}, ${I!} y ${I!} —o ${V!} en el último, para volver a empezar—.`,
    ],
    exercises: [
      {
        prompt: `¿Cómo suena I–V–vi–IV en ${t.nombre}?`,
        choices: choices(cuatro, [
          doowop,
          serie(I!, V!, t.g('V/vi'), IV!),
          serie(I!, V!, vi!, t.g('iv')),
        ]),
        why: `I es ${I!}, V es ${V!}, vi es ${vi!} —menor— y IV es ${IV!}. ${doowop} tiene los mismos acordes en el orden del doo-wop.`,
      },
      {
        prompt: `${rotado}, en ${t.nombre}: ¿qué es?`,
        choices: choices('I–V–vi–IV empezando por el vi: el mismo bucle', [
          'Un esquema distinto, sin acordes en común con I–V–vi–IV',
          'El doo-wop al revés',
          'El blues de doce compases',
        ]),
        why: `${rotado} y ${cuatro} son los mismos cuatro acordes en el mismo orden circular: solo cambia por dónde se entra. Empezar en ${vi!} hace que el bucle suene en menor.`,
      },
      {
        prompt: `¿Cuál es la progresión del doo-wop, I–vi–IV–V, en ${t.nombre}?`,
        choices: choices(doowop, [cuatro, rotado, serie(I!, IV!, V!, IV!)]),
        why: `I–vi–IV–V: ${I!}, ${vi!}, ${IV!} y ${V!}. ${cuatro} es I–V–vi–IV, el otro gran bucle del pop.`,
      },
      {
        prompt: `En el blues de doce compases en ${t.nombre}, ¿qué acorde entra en el compás 5?`,
        choices: choices(`${IV!}, el IV`, [`${I!}, el I`, `${V!}, el V`, `${vi!}, el vi`]),
        why: `Los cuatro primeros compases son de ${I!}; en el quinto llega ${IV!}, que dura dos, y luego se vuelve a ${I!}.`,
      },
      {
        prompt: `¿Y en el compás 9?`,
        choices: choices(`${V!}, el V`, [`${IV!}, el IV`, `${I!}, el I`, `${ii!}, el ii`]),
        why: `La tercera línea del blues empieza en la dominante: ${V!} en el 9, ${IV!} en el 10 y ${I!} en el 11.`,
      },
      {
        prompt: `¿Cuáles son el I, el IV y el V de ${t.nombre}?`,
        choices: choices(enumerar([I!, IV!, V!]), [
          enumerar([I!, ii!, V!]),
          enumerar([I!, IV!, iii!]),
          enumerar([I!, vi!, IV!]),
        ]),
        why: `Sobre la tónica, la cuarta y la quinta de la escala salen los tres acordes mayores de la tonalidad: ${enumerar([I!, IV!, V!])}.`,
      },
    ],
  };
}

function esquemasEnMenor(tonic: PitchClass): LessonNotes {
  const t = tono(tonic, 'minor');
  const [i, iv, v, V, VI, III, VII] = (['i', 'iv', 'v', 'V', 'VI', 'III', 'VII'] as const).map(t.g);
  const bucle = serie(i!, VI!, III!, VII!);
  const andaluza = serie(i!, VII!, VI!, V!);
  // La relativa mayor se escribe con la letra del tercer grado: la de Re#
  // menor es Fa# mayor, no Solb.
  const relativa = `${t.nota(3)} mayor`;
  const sensible = t.nota(7, 1);

  return {
    points: [
      `En menor, el bucle más usado es i–VI–III–VII: en ${t.nombre}, ${bucle}. Son los mismos cuatro acordes que I–V–vi–IV en ${relativa}, la relativa, empezando por su vi.`,
      `Dos bajadas: i–VII–VI–VII (${serie(i!, VII!, VI!, VII!)}) y la cadencia andaluza, i–VII–VI–V (${andaluza}). En la andaluza el último acorde es ${V!}, mayor, tomado del menor armónico: su tercera, ${sensible}, es la sensible y empuja a volver a ${i!}.`,
      `El equivalente de I–IV–V son i, iv y v: ${enumerar([i!, iv!, v!])}. Para cerrar con más fuerza, el v se cambia por ${V!}, el del armónico.`,
      `El blues menor sigue el plano del de doce compases: cuatro de ${i!}, dos de ${iv!}, dos de ${i!} y la última línea, en su forma más sencilla, ${V!}, ${iv!}, ${i!} y ${i!}.`,
    ],
    exercises: [
      {
        prompt: `¿Cómo suena i–VI–III–VII en ${t.nombre}?`,
        choices: choices(bucle, [
          andaluza,
          serie(t.nota(1), VI!, III!, VII!),
          serie(i!, iv!, v!, i!),
        ]),
        why: `i es ${i!}, VI es ${VI!}, III es ${III!} y VII es ${VII!}: los tres últimos, mayores. ${andaluza} es la andaluza.`,
      },
      {
        prompt: `${bucle} lleva los mismos acordes que un esquema de ${relativa}. ¿Cuál?`,
        choices: choices(`I–V–vi–IV, empezando por el vi`, [
          'I–IV–V, el de tres acordes',
          'Ninguno: en mayor no están esos acordes',
          'El blues de doce compases',
        ]),
        why: `En ${relativa}, I–V–vi–IV es ${serie(III!, VII!, i!, VI!)}. Empezando por el vi queda ${bucle}: la relativa tiene las mismas notas, así que comparte los acordes.`,
      },
      {
        prompt: `¿Cuál es la cadencia andaluza en ${t.nombre}?`,
        choices: choices(andaluza, [serie(i!, VII!, VI!, VII!), serie(i!, VII!, VI!, v!), bucle]),
        why: `i–VII–VI–V: el bajo baja ${enumerar([t.nota(1), t.nota(7), t.nota(6), t.nota(5)])} y el último acorde es ${V!}, mayor. Con ${v!} sería la misma bajada sin sensible.`,
      },
      {
        prompt: `En la andaluza de ${t.nombre}, ¿por qué el último acorde es ${V!} y no ${v!}?`,
        choices: choices(
          `Porque se toma del menor armónico: ${sensible} es la sensible y empuja a ${i!}`,
          [
            `Porque ${V!} es el que da la menor natural`,
            `Porque ${v!} no se puede tocar en esa tonalidad`,
            `Porque la canción ha cambiado a la tonalidad mayor`,
          ],
        ),
        why: `La menor natural da ${v!}, con ${t.nota(7)}. El armónico sube esa nota a ${sensible}, a medio tono de la tónica, y el acorde sale mayor: ${V!}, que pide volver a ${i!}.`,
      },
      {
        prompt: `En un blues menor en ${t.nombre}, ¿qué acorde entra en el compás 5?`,
        choices: choices(`${iv!}, el iv`, [`${i!}, el i`, `${V!}, el V`, `${VI!}, el VI`]),
        why: `Igual que en mayor: cuatro compases de ${i!} y en el quinto llega la subdominante, ${iv!}, que dura dos.`,
      },
      {
        prompt: `¿Qué tres acordes de la menor natural de ${t.nombre} son el i, el iv y el v, los que hacen el papel del I–IV–V?`,
        choices: choices(enumerar([i!, iv!, v!]), [
          enumerar([III!, VI!, VII!]),
          enumerar([i!, iv!, VI!]),
          enumerar([t.nota(1), t.nota(4), t.nota(5)]),
        ]),
        why: `Sobre la tónica, la cuarta y la quinta de la menor natural salen ${enumerar([i!, iv!, v!])}, los tres menores. ${enumerar([III!, VI!, VII!])} son los de la relativa mayor.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. IV–I y el rock.
// ---------------------------------------------------------------------------

/*
  El dato del corpus se cuenta solo hasta donde llega: en las canciones de rock
  que analizaron De Clercq y Temperley, IV–I sale tanto o más que V–I. No se dan
  cifras ni se dice cuántas canciones eran, porque una lección que inventa un
  porcentaje enseña a creérselo. Y se cuenta pero no se pregunta: quién lo midió
  es un dato de biblioteca, y una pregunta de teoría tiene que poder razonarse.
*/
const CORPUS =
  'En el rock la plagal es tan común como la perfecta: en el corpus de canciones de rock que analizaron Trevor de Clercq y David Temperley, IV–I aparece tanto o más que V–I.';

function plagalRock(tonic: PitchClass, mode: KeyMode): LessonNotes {
  return mode === 'major' ? plagalEnMayor(tonic) : plagalEnMenor(tonic);
}

function plagalEnMayor(tonic: PitchClass): LessonNotes {
  const t = tono(tonic, 'major');
  const [I, IV, V, bVII] = (['I', 'IV', 'V', 'bVII'] as const).map(t.g);
  const doble = serie(bVII!, IV!, I!);
  const septima = t.nota(7, -1);
  /*
    El bVII se cuenta como préstamo del menor paralelo, que es lo que ya se sabe
    a estas alturas; el mixolidio, que llega con los modos, solo le pone nombre
    al giro.
  */
  const homo = homonima(tonic, 'major');

  return {
    points: [
      `IV–I es la cadencia plagal: en ${t.nombre}, ${serie(IV!, I!)}. No lleva sensible: ${IV!} no tiene ninguna nota a medio tono por debajo de la tónica, y cierra sin la prisa de V–I.`,
      CORPUS,
      `El bVII es un acorde mayor un tono por debajo de la tónica: en ${t.nombre}, ${bVII!}. No es de la escala mayor —su fundamental, ${septima}, es el séptimo grado rebajado— y vuelve a ${I!} sin sensible.`,
      `bVII–IV–I (${doble}) es el doble plagal: cada acorde es el IV del siguiente. ${bVII!} es el IV de ${IV!}, y ${IV!} el IV de ${I!}: dos plagales seguidas.`,
      `I–bVII–IV (${serie(I!, bVII!, IV!)}) es el giro mixolidio. ${bVII!} se toma prestado de ${homo.nombre}, el menor paralelo, donde es el VII. La escala mayor con la séptima rebajada —${septima} en lugar de ${t.nota(7)}— se llama mixolidio, y de ahí el nombre del giro.${homo.aclaracion}`,
    ],
    exercises: [
      {
        prompt: `¿Cuál es la cadencia plagal en ${t.nombre}?`,
        choices: choices(serie(IV!, I!), [serie(V!, I!), serie(I!, IV!), serie(IV!, V!)]),
        why: `La plagal va del IV al I: ${serie(IV!, I!)}. ${serie(V!, I!)} es la perfecta, y ${serie(I!, IV!)} sale de casa en vez de volver.`,
      },
      {
        prompt: `En ${t.nombre}, ¿qué acorde mayor va a ${IV!} con una plagal, igual que ${IV!} va a ${I!}?`,
        choices: choices(bVII!, [V!, t.g('ii'), t.g('iii')]),
        why: `La plagal baja la fundamental una cuarta, de ${t.nota(4)} a ${t.nota(1)}. Una cuarta por encima de ${t.nota(4)} está ${septima}, y sobre ella, mayor, ${bVII!}: el IV de ${IV!}. Seguidas, ${doble} son dos plagales: el doble plagal.`,
      },
      {
        prompt: `¿Cuál es el bVII de ${t.nombre}?`,
        choices: choices(bVII!, [t.g('vii°'), t.nota(7), V!]),
        why: `El bVII se levanta sobre el séptimo grado rebajado, ${septima}, y es mayor: ${bVII!}. ${t.g('vii°')} es el VII de la escala, disminuido; ${t.nota(7)}, mayor, está a medio tono de la tónica, no a uno; y ${V!} es la dominante.`,
      },
      {
        prompt: `¿Cuál es el doble plagal en ${t.nombre}?`,
        choices: choices(doble, [serie(IV!, bVII!, I!), serie(V!, IV!, I!), serie(bVII!, V!, I!)]),
        why: `bVII–IV–I: ${doble}. Cada paso es un IV–I: la fundamental baja una cuarta, de ${t.nota(7, -1)} a ${t.nota(4)} y de ${t.nota(4)} a ${t.nota(1)}.`,
      },
      {
        prompt: '¿Por qué se llama doble plagal bVII–IV–I?',
        choices: choices('Porque son dos IV–I seguidos: el bVII es el IV del IV', [
          'Porque repite dos veces el mismo acorde',
          'Porque lleva dos dominantes',
          'Porque dura el doble que una plagal',
        ]),
        why: `${bVII!} está una cuarta por encima de ${IV!}, como ${IV!} lo está de ${I!}: ${serie(bVII!, IV!)} es una plagal hacia ${IV!}, y ${serie(IV!, I!)} otra hacia casa.`,
      },
      {
        prompt: `En ${serie(I!, bVII!, IV!)}, ${bVII!} no es de ${t.nombre}. ¿De dónde se toma?`,
        choices: choices(`Del menor paralelo, ${homo.nombre}, donde es el VII`, [
          'Del menor armónico, que sube el séptimo grado',
          `De la escala mayor de ${t.nombre}, tal cual`,
          'De la pentatónica mayor',
        ]),
        why: `En ${t.nombre} el séptimo grado es ${t.nota(7)}, y sobre él sale ${t.g('vii°')}. En ${homo.nombre}, con la misma tónica, es ${septima}, y sobre ${septima} sale ${bVII!}, mayor: se toma prestado de allí. El armónico sube ese grado en vez de bajarlo.${homo.aclaracion}`,
      },
    ],
  };
}

function plagalEnMenor(tonic: PitchClass): LessonNotes {
  const t = tono(tonic, 'minor');
  const [i, iv, V, VI, VII] = (['i', 'iv', 'V', 'VI', 'VII'] as const).map(t.g);
  const doble = serie(VII!, iv!, i!);
  const eolio = serie(VI!, VII!, i!);
  /*
    El mixolidio no tiene sitio en menor: su VII ya es de la escala. Lo que se
    enseña es el puente con la homónima mayor, que es de donde el rock lo toma:
    el VII de La menor es el bVII de La mayor. Se escribe con la letra de la
    tónica (`homonima`): la homónima de Re# menor es Re# mayor.
  */
  const tonica = keyTonic(tonic, 'minor');
  const enMayor = (grado: DegreeSymbol) => acordeSobre(tonica, tonic, 'major', grado).nombre;
  const homo = homonima(tonic, 'minor');
  const mixolidio = serie(enMayor('I'), enMayor('bVII'), enMayor('IV'));

  return {
    points: [
      `En menor la plagal es iv–i: en ${t.nombre}, ${serie(iv!, i!)}. No lleva sensible, y cierra sin la prisa de ${serie(V!, i!)}.`,
      CORPUS,
      `En menor el VII ya es de la escala: ${VII!}, mayor, un tono por debajo de la tónica. ${serie(VII!, i!)} vuelve a casa sin sensible, y ${eolio} es un cierre muy del rock en menor.`,
      `El doble plagal baja la fundamental de cuarta en cuarta hasta la tónica: en menor, VII–iv–i, ${doble}: de ${t.nota(7)} a ${t.nota(4)} y de ${t.nota(4)} a ${t.nota(1)}, dos movimientos de plagal seguidos.`,
      `En ${homo.nombre}, la homónima, ${VII!} no es de la escala —su séptimo grado es ${t.nota(7, 1)}— y se toma prestado como bVII: ${mixolidio} es el giro mixolidio.${homo.aclaracion}`,
    ],
    exercises: [
      {
        prompt: `¿Cuál es la cadencia plagal en ${t.nombre}?`,
        choices: choices(serie(iv!, i!), [serie(V!, i!), serie(i!, iv!), serie(VI!, V!)]),
        why: `En menor la plagal va del iv al i: ${serie(iv!, i!)}. ${serie(V!, i!)} es la perfecta, con la sensible.`,
      },
      {
        prompt: `En ${t.nombre}, ¿qué acorde de la escala va a ${iv!} con el paso de la plagal, la fundamental una cuarta abajo?`,
        choices: choices(VII!, [V!, VI!, t.g('III')]),
        why: `De ${iv!} a ${i!} la fundamental baja una cuarta, de ${t.nota(4)} a ${t.nota(1)}. Una cuarta por encima de ${t.nota(4)} está ${t.nota(7)}, y sobre ella ${VII!}: ${doble} encadena dos movimientos de plagal.`,
      },
      {
        prompt: `¿Qué acorde mayor está un tono por debajo de la tónica en ${t.nombre}?`,
        choices: choices(VII!, [VI!, V!, `${t.nota(7, 1)}dim`]),
        why: `${VII!} se levanta sobre ${t.nota(7)}, el séptimo grado de la menor natural, a un tono de ${t.nota(1)}. ${V!} es la dominante, y ${t.nota(7, 1)}dim, el acorde de la sensible del armónico.`,
      },
      {
        prompt: `En ${t.nombre}, ¿qué camino baja la fundamental de cuarta en cuarta hasta la tónica?`,
        choices: choices(doble, [serie(iv!, VII!, i!), eolio, serie(V!, iv!, i!)]),
        why: `De ${t.nota(7)} la fundamental baja una cuarta a ${t.nota(4)}, y de ${t.nota(4)} otra a ${t.nota(1)}: dos plagales seguidas. VII–iv–i es el doble plagal en menor.`,
      },
      {
        prompt: `¿Cuál de estos cierres llega a ${i!} sin pasar por la sensible?`,
        choices: choices(eolio, [
          serie(iv!, V!, i!),
          serie(t.g('ii°'), V!, i!),
          serie(VI!, V!, i!),
        ]),
        why: `${V!} lleva ${t.nota(7, 1)}, la sensible. ${eolio} llega desde ${VII!}, que en lugar de la sensible tiene ${t.nota(7)}, a un tono de la tónica.`,
      },
      {
        prompt: `¿Cómo suena el giro mixolidio I–bVII–IV en ${homo.nombre}, la homónima de ${t.nombre}?`,
        choices: choices(mixolidio, [
          serie(enMayor('I'), enMayor('bVII'), enMayor('iv')),
          serie(i!, enMayor('bVII'), enMayor('IV')),
          serie(enMayor('I'), t.nota(7, 1), enMayor('IV')),
        ]),
        why: `${enMayor('bVII')} es el VII de ${t.nombre} y el bVII de ${homo.nombre}, donde se toma prestado: la escala mayor lleva ${t.nota(7, 1)}, y el mixolidio lo baja a ${t.nota(7)}.${homo.aclaracion}`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Motivo y frase.
// ---------------------------------------------------------------------------

/*
  Se explica con notas de la escala y no con acordes, a propósito: va en 2º de
  Elemental, cuando ya se sabe qué es una escala y un compás pero todavía no
  qué es un acorde. «Abierta» y «cerrada» se dicen por la nota en la que se
  para la frase, que es como se oyen cantando.
*/
function motivoYFrase(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tono(tonic, mode);
  const [uno, dos, tres, cuatro, cinco] = [1, 2, 3, 4, 5].map((n) => t.nota(n));
  const motivo = serie(uno!, dos!, tres!);
  const variado = serie(dos!, tres!, cuatro!);

  return {
    points: [
      `Un motivo es la idea más pequeña que se reconoce: unas pocas notas con su ritmo, de uno o dos compases. En ${t.nombre}, ${motivo} con un ritmo propio ya puede serlo.`,
      `Se repite para que se recuerde y se varía para que no canse: tal cual, con otro ritmo, o empezando en otra nota con el mismo dibujo, como ${variado}, que se llama progresión (o secuencia) melódica.`,
      'Una frase junta motivos hasta algo que se canta de un aliento. Lo más corriente es que dure cuatro compases.',
      `Una frase acaba abierta o cerrada. Abierta, si se para en una nota que pide seguir, como ${dos!} o ${cinco!}, la dominante; cerrada, si llega a la tónica, ${uno!}.`,
      'Pregunta y respuesta: una frase que acaba abierta y otra que empieza parecido y cierra. Es una de las maneras más corrientes de armar una melodía.',
    ],
    exercises: [
      {
        prompt: '¿Cuánto suele durar un motivo?',
        choices: choices('Uno o dos compases', [
          'Ocho compases',
          'Una canción entera',
          'Una sola nota, sin ritmo',
        ]),
        why: 'El motivo es lo más pequeño que se reconoce: unas pocas notas con su ritmo. Varios motivos hacen una frase.',
      },
      {
        prompt: `Un motivo ${motivo} vuelve empezando en ${dos!}: ${variado}. ¿Qué se ha hecho?`,
        choices: choices('Una progresión (o secuencia) melódica: el mismo dibujo a otra altura', [
          'Repetirlo tal cual',
          'Cambiar de tonalidad',
          'Inventar un motivo nuevo, sin relación con el primero',
        ]),
        why: `${variado} sube por grados igual que ${motivo}, un escalón más arriba. Es una progresión (o secuencia) melódica: se reconoce el motivo y a la vez es otra cosa.`,
      },
      {
        prompt: '¿Cuántos compases dura, lo más a menudo, una frase?',
        choices: choices('Cuatro', ['Uno', 'Doce', 'Treinta y dos']),
        why: 'Cuatro compases es lo más corriente: lo que se canta de un aliento. Dos frases de cuatro hacen ocho, y así se arman las secciones de una canción.',
      },
      {
        prompt: `Una frase en ${t.nombre} se para en ${cinco!}. ¿Cómo acaba?`,
        choices: choices('Abierta: pide que venga otra', [
          'Cerrada: ya ha terminado',
          `Cerrada, porque ${cinco!} es de la escala`,
          'Ni abierta ni cerrada: una frase no acaba en ninguna nota',
        ]),
        why: `${cinco!} es la dominante: está en la escala, pero no es la tónica, y el oído espera que la melodía siga hasta ${uno!}.`,
      },
      {
        prompt: `¿En qué nota cierra del todo una respuesta en ${t.nombre}?`,
        choices: choices(uno!, [dos!, cuatro!, cinco!]),
        why: `Cerrar es llegar a la tónica, ${uno!}. ${dos!} y ${cinco!} dejan la frase abierta, y ${cuatro!} tampoco es la tónica: se queda a medio camino.`,
      },
      {
        prompt: '¿Qué es pregunta y respuesta en una melodía?',
        choices: choices('Una frase abierta y otra que empieza parecido y cierra en la tónica', [
          'Dos frases idénticas, una detrás de otra',
          'Una frase cantada y otra hablada',
          'Una frase que solo usa dos notas',
        ]),
        why: 'La primera frase deja algo en el aire y la segunda lo contesta: empieza como ella, para que se oiga que van juntas, y termina en casa.',
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. Periodo y forma de canción.
// ---------------------------------------------------------------------------

/*
  Va en 2.º de Elemental, antes de los acordes, así que el final del
  antecedente se dice por su nota —la dominante o el segundo grado— y no por la
  semicadencia, que llega en Profesional. Es lo mismo visto desde la melodía.
*/
function periodoYForma(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tono(tonic, mode);
  const [uno, dos, tres, cinco] = [1, 2, 3, 5].map((n) => t.nota(n));

  return {
    points: [
      `Un periodo son dos frases de cuatro compases, ocho en total. La primera, el antecedente, acaba abierta —en ${t.nombre}, a menudo en ${cinco!} o en ${dos!}—, y la segunda, el consecuente, cierra en la tónica, ${uno!}.`,
      'Si el consecuente empieza como el antecedente, el periodo es paralelo; si empieza con otra cosa, es contrastante. En los dos, el final cierra.',
      'Una canción se arma por secciones: la intro abre; la estrofa cuenta, con música que se repite y letra que avanza; el pre-estribillo sube la tensión; el estribillo es el gancho y vuelve con la misma letra; el puente trae algo que no ha sonado, normalmente una vez; y la outro cierra.',
      'Dos formas clásicas: la estrófica, la misma música para todas las estrofas (AAA), y la AABA, dos estrofas, un puente que contrasta y la estrofa otra vez, a menudo de ocho compases cada una.',
    ],
    exercises: [
      {
        prompt: `En un periodo en ${t.nombre}, ¿en qué nota puede acabar el antecedente?`,
        choices: choices(`En ${cinco!}: lo deja abierto`, [
          `En ${uno!}: lo cierra`,
          'En ninguna: el antecedente no acaba, se corta',
          'En la nota más aguda de la frase, sea cual sea',
        ]),
        why: `El antecedente pregunta: se para fuera de la tónica, a menudo en la dominante, ${cinco!}, y deja el cierre en ${uno!} para el consecuente.`,
      },
      {
        prompt: `¿Dónde acaba el consecuente de un periodo en ${t.nombre}?`,
        choices: choices(`En la tónica, ${uno!}: cierra el periodo`, [
          `En ${cinco!}: lo deja abierto`,
          `En ${tres!}, la tercera`,
          'Donde empezó el antecedente, sea la nota que sea',
        ]),
        why: `El consecuente contesta al antecedente, y contestar es cerrar: llega a ${uno!}.`,
      },
      {
        prompt: 'Antecedente y consecuente empiezan con el mismo motivo. ¿Qué periodo es?',
        choices: choices('Paralelo', [
          'Contrastante',
          'Ninguno: un periodo tiene que empezar distinto',
          'Una forma AABA',
        ]),
        why: 'Paralelo es que las dos frases empiezan igual —o casi— y se separan al final. Contrastante sería que el consecuente empezara con otra cosa.',
      },
      {
        prompt: '¿Qué sección vuelve con la misma letra cada vez?',
        choices: choices('El estribillo', ['La estrofa', 'El puente', 'La intro']),
        why: 'El estribillo es el gancho: música y letra se repiten para que se quede. La estrofa repite la música, pero la letra avanza.',
      },
      {
        prompt: '¿Qué hace el puente?',
        choices: choices('Trae algo que no ha sonado, normalmente una vez, antes de volver', [
          'Repite el estribillo con otra letra',
          'Sube la tensión justo antes de cada estribillo',
          'Abre la canción antes de que entre la voz',
        ]),
        why: 'El puente es el contraste: aparece una vez, hacia el final, para que lo conocido vuelva fresco. Lo que sube la tensión antes de cada estribillo es el pre-estribillo, y lo que abre, la intro.',
      },
      {
        prompt: 'En la forma AABA, ¿qué es la B?',
        choices: choices('El puente: una sección que contrasta, y luego vuelve la A', [
          'La misma estrofa con otra letra',
          'La intro',
          'Un final que no vuelve a la A',
        ]),
        why: 'A es la estrofa, que suena dos veces; B es el puente, que contrasta; y la última A devuelve la estrofa. La estrófica, en cambio, es todo A.',
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 5. Armonizar una melodía.
// ---------------------------------------------------------------------------

function armonizar(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tono(tonic, mode);
  const [uno, dos, tres, cinco] = [1, 2, 3, 5].map((n) => t.nota(n));
  const acorde = (grado: number) => t.escala(grado).nombre;
  const I = acorde(1);
  const IV = acorde(4);
  const V = acorde(5);
  const VI = acorde(6);
  /*
    Qué acordes tienen una nota se calcula mirando sus notas, no contando
    grados: en menor el V es mayor, del armónico, y no tiene el séptimo grado de
    la natural. Las preguntas usan la tónica, la tercera y la quinta, que están
    en tres acordes de la escala en los dos modos.
  */
  const conLaTonica = t.con(uno!);
  const conLaQuinta = t.con(cinco!);
  // Tres tríos que no son el bueno: ninguno tiene la quinta en los tres acordes.
  const otrosTrios = [
    [1, 4, 5],
    [2, 4, 6],
    [3, 5, 7],
  ].map((trio) => enumerar(trio.map(acorde)));

  return {
    points: [
      'Armonizar es elegir el acorde que va debajo de cada trozo de melodía. La regla de partida: en los tiempos fuertes, la nota de la melodía es del acorde.',
      `Cada nota de la escala está en tres acordes de la tonalidad: como fundamental, como tercera o como quinta. En ${t.nombre}, ${uno!} está en ${enumerar(conLaTonica)}, y ${cinco!}, en ${enumerar(conLaQuinta)}.`,
      `En un tiempo débil puede pasar una nota que no es del acorde, si va por grado conjunto de una nota del acorde a otra: es una nota de paso, y no pide cambiar de acorde. En ${uno!}–${dos!}–${tres!} sobre ${I}, ${dos!} es de paso.`,
      `Entre los tres candidatos se elige por lo que se quiere contar. Si la frase acaba en ${uno!}, ${I} la cierra; ${IV} y ${VI}, con la misma nota arriba, la dejan menos cerrada.`,
    ],
    exercises: [
      {
        prompt: `En el tiempo fuerte la melodía canta ${uno!}. ¿Cuál de estos acordes de ${t.nombre} la tiene?`,
        choices: choices(IV, [V, acorde(2), acorde(3)]),
        why: `${IV} (${t.escala(4).notas.join('–')}) tiene ${uno!} como quinta. ${V}, ${acorde(2)} y ${acorde(3)} no la tienen: chocarían con la melodía.`,
      },
      {
        prompt: `¿Qué tres acordes de ${t.nombre} tienen ${cinco!}?`,
        choices: choices(enumerar(conLaQuinta), otrosTrios),
        why: `${cinco!} es la quinta de ${acorde(1)}, la tercera de ${acorde(3)} y la fundamental de ${acorde(5)}. Una nota está en el acorde que la tiene de fundamental, en el de una tercera más abajo y en el de una quinta más abajo.`,
      },
      {
        prompt: `Sobre ${I}, la melodía hace ${uno!}–${dos!}–${tres!}, con ${uno!} y ${tres!} en tiempo fuerte. ¿Qué es ${dos!}?`,
        choices: choices(
          `Una nota de paso: no es de ${I}, va por grado conjunto y cae en tiempo débil`,
          [
            `Una nota de ${I}`,
            `Un error: hay que cambiar de acorde en ${dos!}`,
            `La fundamental de ${I}`,
          ],
        ),
        why: `${I} es ${t.escala(1).notas.join('–')}: ${dos!} no está. Pero une ${uno!} y ${tres!} por grado conjunto y cae en tiempo débil, así que es de paso y el acorde puede quedarse.`,
      },
      {
        prompt: '¿Dónde puede ir una nota que no es del acorde sin pedir otro acorde?',
        choices: choices('En un tiempo débil, de paso entre dos notas del acorde', [
          'En el tiempo fuerte, siempre',
          'En la última nota de la frase',
          'En ningún sitio: todas las notas tienen que ser del acorde',
        ]),
        why: 'En el tiempo fuerte la nota se oye apoyada y tiene que ser del acorde. En el débil, si va de paso por grado conjunto, se oye como camino y no como choque.',
      },
      {
        prompt: `La melodía cae en ${tres!} en tiempo fuerte. ¿Cuál de estos acordes choca con ella?`,
        choices: choices(V, [acorde(1), acorde(3), VI]),
        why: `${V} es ${t.escala(5).notas.join('–')}: no tiene ${tres!}. ${acorde(1)}, ${acorde(3)} y ${VI} sí la tienen, así que cualquiera de ellos vale debajo.`,
      },
      {
        prompt: `La frase acaba en ${uno!}. ¿Qué acorde la cierra del todo?`,
        choices: choices(I, [IV, VI, V]),
        why: `${I} tiene ${uno!} y es la tónica: cierra. ${IV} y ${VI} también tienen ${uno!}, pero cuentan otra cosa, y ${V} ni siquiera la tiene.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 6. Rearmonizar.
// ---------------------------------------------------------------------------

function rearmonizar(tonic: PitchClass, mode: KeyMode): LessonNotes {
  return mode === 'major' ? rearmonizarEnMayor(tonic) : rearmonizarEnMenor(tonic);
}

const REGLA =
  'Rearmonizar es cambiar el acorde que hay debajo de una melodía que no se toca. La condición: la nota del tiempo fuerte tiene que seguir estando en el acorde nuevo.';

const PREGUNTA_DE_LA_REGLA = {
  prompt: '¿Qué tiene que cumplir el acorde nuevo al rearmonizar?',
  choices: choices('Tener la nota de la melodía que cae en el tiempo fuerte', [
    'Ser de la escala, sin excepción',
    'Tener la misma fundamental que el de antes',
    'Ser mayor',
  ]),
  why: 'La melodía no se toca, así que el acorde nuevo tiene que tenerla: si no, choca. Puede venir de fuera de la escala —un préstamo, una dominante secundaria— y tener otra fundamental.',
};

function rearmonizarEnMayor(tonic: PitchClass): LessonNotes {
  const t = tono(tonic, 'major');
  const [I, ii, iii, IV, V, vi, iv] = (['I', 'ii', 'iii', 'IV', 'V', 'vi', 'iv'] as const).map(t.g);
  const [uno, tres, cinco] = [1, 3, 5].map((n) => t.nota(n));
  const secundaria = t.g('V/vi');
  const sensibleDeVi = t.notasDe('V/vi')[1]!;

  return {
    points: [
      REGLA,
      `Lo más suave es otro acorde de la misma función: ${vi!} y ${iii!} hacen de tónica, como ${I!}. Con ${uno!} en la melodía, ${vi!} (${t.notasDe('vi').join('–')}) vale; ${iii!} (${t.notasDe('iii').join('–')}) no la tiene.`,
      `Un préstamo del modo menor: ${iv!} en lugar de ${IV!}. Con ${uno!} en la melodía sigue valiendo, porque ${iv!} (${t.notasDe('iv').join('–')}) también la tiene; lo que cambia es ${t.nota(6)}, que baja a ${t.nota(6, -1)} y oscurece.`,
      `Una dominante secundaria: ${secundaria}, el V de ${vi!}, en lugar de ${iii!}. Con ${tres!} en la melodía sigue valiendo y empuja hacia ${vi!}. Con ${cinco!}, no: ${secundaria} lleva ${sensibleDeVi}.`,
    ],
    exercises: [
      {
        prompt: `La melodía tiene ${uno!} sobre ${I!}. ¿Qué acorde de la misma función puede ir en su lugar?`,
        choices: choices(vi!, [iii!, V!, ii!]),
        why: `${vi!} hace de tónica y tiene ${uno!} (${t.notasDe('vi').join('–')}). ${iii!} también hace de tónica, pero no la tiene; ${V!} y ${ii!}, ni una cosa ni otra.`,
      },
      {
        prompt: `¿Por qué ${iii!} no vale ahí, si también hace de tónica?`,
        choices: choices(`Porque no tiene ${uno!}: chocaría con la melodía`, [
          'Porque es menor',
          `Porque no es de ${t.nombre}`,
          'Sí vale: basta con que sea de la misma función',
        ]),
        why: `${iii!} es ${t.notasDe('iii').join('–')}. La función decide qué acordes se parecen; la melodía decide cuál cabe.`,
      },
      {
        prompt: `La melodía tiene ${uno!} sobre ${IV!}. ¿Qué préstamo del modo menor la conserva?`,
        choices: choices(iv!, [t.g('bVII'), t.g('bIII'), V!]),
        why: `${iv!} es ${t.notasDe('iv').join('–')}: tiene ${uno!}. ${t.g('bVII')} (${t.notasDe('bVII').join('–')}) y ${t.g('bIII')} (${t.notasDe('bIII').join('–')}) son préstamos, pero no la tienen.`,
      },
      {
        prompt: `La melodía tiene ${tres!} sobre ${iii!}, y después viene ${vi!}. ¿Qué dominante secundaria puede ir en lugar de ${iii!}?`,
        choices: choices(secundaria, [t.g('V/V'), t.g('V/iii'), `${V!}7`]),
        why: `${secundaria} es el V de ${vi!}: tiene ${tres!} (${t.notasDe('V/vi').join('–')}) y su ${sensibleDeVi} sube a ${t.nota(6)}. ${t.g('V/V')} y ${t.g('V/iii')} no tienen ${tres!}, y ${V!}7 tampoco.`,
      },
      {
        prompt: `Con ${cinco!} en la melodía, ¿vale ${secundaria} en lugar de ${iii!}?`,
        choices: choices(`No: ${secundaria} lleva ${sensibleDeVi}, que choca con ${cinco!}`, [
          'Sí: una dominante secundaria vale siempre',
          `Sí, porque ${cinco!} es de la escala`,
          `No, porque ${secundaria} no va hacia ${vi!}`,
        ]),
        why: `${iii!} tiene ${cinco!}, pero ${secundaria} la sube a ${sensibleDeVi}: con la melodía en ${cinco!} sonarían las dos a la vez, a medio tono.`,
      },
      PREGUNTA_DE_LA_REGLA,
    ],
  };
}

function rearmonizarEnMenor(tonic: PitchClass): LessonNotes {
  const t = tono(tonic, 'minor');
  const [i, iiDim, iv, V, VI, VII, v] = (['i', 'ii°', 'iv', 'V', 'VI', 'VII', 'v'] as const).map(
    t.g,
  );
  const III = t.g('III');
  const [uno, tres, cinco] = [1, 3, 5].map((n) => t.nota(n));
  /*
    El préstamo de la menor va al revés que el de la mayor: se toma de la
    homónima mayor, y lo más corriente es el IV mayor, que sube el sexto grado.
    Se escribe con la letra de la tónica, como la homónima (`comun.ts`).
  */
  const tonica = keyTonic(tonic, 'minor');
  const deLaMayor = (grado: DegreeSymbol) => acordeSobre(tonica, tonic, 'major', grado);
  const IVmayor = deLaMayor('IV');
  const iiDeLaMayor = deLaMayor('ii').nombre;
  // La dominante del iv es el I mayor: la del blues menor.
  const secundaria = t.g('V/iv');
  const terceraSubida = t.notasDe('V/iv')[1]!;

  return {
    points: [
      REGLA,
      `Lo más suave es otro acorde de la misma función: ${VI!} y ${III} hacen de tónica, como ${i!}. Con ${uno!} en la melodía, ${VI!} (${t.notasDe('VI').join('–')}) vale; ${III} (${t.notasDe('III').join('–')}) no la tiene.`,
      `Un préstamo de la homónima mayor: ${IVmayor.nombre} en lugar de ${iv!}. Con ${uno!} en la melodía sigue valiendo, porque ${IVmayor.nombre} (${IVmayor.notas.join('–')}) también la tiene; lo que cambia es ${t.nota(6)}, que sube a ${t.nota(6, 1)} y aclara.`,
      `Una dominante secundaria: ${secundaria}, el V de ${iv!}, en lugar de ${i!}. Con ${uno!} o ${cinco!} en la melodía sigue valiendo y empuja hacia ${iv!}. Con ${tres!}, no: ${secundaria} lleva ${terceraSubida}.`,
    ],
    exercises: [
      {
        prompt: `La melodía tiene ${uno!} sobre ${i!}. ¿Qué acorde de la misma función puede ir en su lugar?`,
        choices: choices(VI!, [III, V!, iiDim!]),
        why: `${VI!} hace de tónica y tiene ${uno!} (${t.notasDe('VI').join('–')}). ${III} también hace de tónica, pero no la tiene; ${V!} y ${iiDim!}, ni una cosa ni otra.`,
      },
      {
        prompt: `¿Por qué ${III} no vale ahí, si también hace de tónica?`,
        choices: choices(`Porque no tiene ${uno!}: chocaría con la melodía`, [
          'Porque es mayor',
          `Porque no es de ${t.nombre}`,
          'Sí vale: basta con que sea de la misma función',
        ]),
        why: `${III} es ${t.notasDe('III').join('–')}. La función decide qué acordes se parecen; la melodía decide cuál cabe.`,
      },
      {
        prompt: `La melodía tiene ${uno!} sobre ${iv!}. ¿Qué préstamo de la homónima mayor la conserva?`,
        choices: choices(IVmayor.nombre, [iiDeLaMayor, v!, VII!]),
        why: `${IVmayor.nombre} es ${IVmayor.notas.join('–')}: tiene ${uno!}. ${iiDeLaMayor} también sale de la homónima mayor, pero no la tiene, y ${v!} y ${VII!} tampoco.`,
      },
      {
        prompt: `La melodía tiene ${uno!} sobre ${i!}, y después viene ${iv!}. ¿Qué dominante secundaria puede ir en lugar de ${i!}?`,
        choices: choices(secundaria, [t.g('V/V'), V!, VII!]),
        why: `${secundaria} es el V de ${iv!}: tiene ${uno!} (${t.notasDe('V/iv').join('–')}) y su ${terceraSubida} sube a ${t.nota(4)}. ${t.g('V/V')}, ${V!} y ${VII!} no tienen ${uno!}.`,
      },
      {
        prompt: `Con ${tres!} en la melodía, ¿vale ${secundaria} en lugar de ${i!}?`,
        choices: choices(`No: ${secundaria} lleva ${terceraSubida}, que choca con ${tres!}`, [
          'Sí: una dominante secundaria vale siempre',
          `Sí, porque ${tres!} es de la escala`,
          `No, porque ${secundaria} no va hacia ${iv!}`,
        ]),
        why: `${i!} tiene ${tres!}, pero ${secundaria} la sube a ${terceraSubida}: con la melodía en ${tres!} sonarían las dos a la vez, a medio tono.`,
      },
      PREGUNTA_DE_LA_REGLA,
    ],
  };
}

export const LECCIONES_DE_COMPOSICION: Readonly<
  Record<DeComposicion, (tonic: PitchClass, mode: KeyMode) => LessonNotes>
> = {
  esquemasPop,
  plagalRock,
  motivoYFrase,
  periodoYForma,
  armonizar,
  rearmonizar,
};
