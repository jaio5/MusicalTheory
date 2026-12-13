/**
 * Más lecciones de Armonía: lo que llena el grado profesional entre las
 * cadencias y la armonía moderna y no tenía lección propia.
 *
 * Mismas reglas que `armonia.ts`: todo **con la letra de cada grado**
 * (`spelling.ts`), calculado en la tonalidad de quien estudia y verdad en las
 * veinticuatro. En menor los acordes salen de la natural **menos el V**, que se
 * trae del menor armónico porque es el que tiene sensible.
 *
 * Vive en su fichero y no dentro de `armonia.ts` porque aquel ya roza las
 * setecientas líneas, y porque así se escribió sin tocar lo que usan las
 * unidades de hoy: el integrador lo cablea en `lessons.ts`.
 */

import type { KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { SCALES } from '../scales';
import { keyTonic, spellAbove, spellScale, spelledName, type SpelledNote } from '../spelling';
import { choices } from './comun';

type DeArmonia2 =
  'notasExtranas' | 'menorYAndaluza' | 'cuatriadasDiatonicas' | 'quintas' | 'pedal' | 'tensiones';

/*
  La especie de la tríada de cada grado, igual que en `armonia.ts`: en menor, la
  natural con el V mayor de la armónica, y el VII de la natural, un tono por
  debajo de la tónica, que es el de la cadencia andaluza.
*/
const TRIADAS: Readonly<Record<KeyMode, readonly string[]>> = {
  major: ['', 'm', 'm', '', '', 'm', 'dim'],
  minor: ['m', 'dim', '', 'm', '', '', ''],
};

/** La tonalidad sobre una tónica ya escrita: así la relativa conserva las letras. */
function tonalidadDe(tonica: SpelledNote, mode: KeyMode) {
  const menor = mode === 'minor';
  const escala = spellScale(tonica, SCALES[menor ? 'naturalMinor' : 'major'].intervals);
  const grado = (numero: number, alteracion = 0): SpelledNote =>
    spellAbove(escala[numero - 1]!, alteracion, 0);
  const nota = (numero: number, alteracion = 0) => spelledName(grado(numero, alteracion));
  const acorde = (numero: number) => `${nota(numero)}${TRIADAS[mode][numero - 1]!}`;
  return {
    nombre: `${spelledName(tonica)} ${menor ? 'menor' : 'mayor'}`,
    menor,
    grado,
    nota,
    acorde,
    // En menor la sensible es la del armónico: el séptimo grado subido sin
    // cambiarle la letra (F## en Sol# menor, no G).
    sensible: nota(7, menor ? 1 : 0),
    I: acorde(1),
    IV: acorde(4),
    V: acorde(5),
  };
}

function tonalidad(tonic: PitchClass, mode: KeyMode) {
  return tonalidadDe(keyTonic(tonic, mode), mode);
}

/** La nota a tantos semitonos y tantas letras de otra, ya escrita. */
function sobre(raiz: SpelledNote, semitonos: number, letras: number): string {
  return spelledName(spellAbove(raiz, semitonos, letras));
}

/** «Am – G – F – E»: una progresión como se lee. */
function seguidos(acordes: readonly string[]): string {
  return acordes.join(' – ');
}

function notasExtranas(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  const [uno, dos, tres, cuatro, cinco] = [1, 2, 3, 4, 5].map((grado) => t.nota(grado));
  const notasDeI = `${uno!}–${tres!}–${cinco!}`;
  const notasDeV = `${cinco!}–${t.sensible}–${dos!}`;

  /*
    Los ejemplos se eligen para que valgan en los dos modos sin tocar la
    escala: la nota de paso entre la tónica y la tercera, la bordadura sobre la
    tercera y el retardo desde el IV, que en mayor y en menor lleva el cuarto
    grado. Entre la quinta y la tónica, en menor, habría que decidir qué séptimo
    grado se canta, y eso es otra lección.
  */
  return {
    points: [
      `Una nota extraña es la que suena sobre un acorde sin ser suya. Sobre ${t.I} (${notasDeI}), cualquier otra nota —${dos!} o ${cuatro!}, por ejemplo— es extraña. Se nombran por cómo llegan y cómo se van: por grado conjunto o por salto, en parte fuerte o débil.`,
      `Nota de paso: une por grado conjunto dos notas del acorde, siguiendo en la misma dirección, como ${uno!}–${dos!}–${tres!} sobre ${t.I}. Bordadura, o floreo: sale de una nota del acorde por grado conjunto y vuelve a ella, como ${tres!}–${cuatro!}–${tres!}. Las dos suelen ir en parte débil.`,
      `Apoyatura: cae en parte fuerte sin estar preparada y resuelve por grado conjunto, como ${cuatro!} que baja a ${tres!} sobre ${t.I}. Retardo: la misma disonancia, pero preparada: ${cuatro!} venía del acorde de ${t.IV}, en la misma voz, se queda cuando llega ${t.I} y después baja a ${tres!}.`,
      `Anticipación: una nota del acorde que viene suena antes que él, en parte débil, y se repite o se mantiene al llegar: ${uno!} sobre ${t.V}, justo antes de ${t.I}. Escapada: sale de una nota del acorde por grado conjunto y se va por salto hacia el otro lado, como ${dos!}–${tres!}–${uno!} en ${t.V} → ${t.I}.`,
    ],
    exercises: [
      {
        prompt: `Sobre ${t.I}, la melodía hace ${uno!}–${dos!}–${tres!}. ¿Qué es ${dos!}?`,
        choices: choices('Una nota de paso', [
          'Una bordadura',
          'Una apoyatura',
          'Una anticipación',
        ]),
        why: `${dos!} no es de ${t.I} (${notasDeI}) y une por grado conjunto dos notas que sí lo son, ${uno!} y ${tres!}, sin cambiar de dirección: es una nota de paso.`,
      },
      {
        prompt: `Sobre ${t.I}, la melodía hace ${tres!}–${cuatro!}–${tres!}. ¿Qué es ${cuatro!}?`,
        choices: choices('Una bordadura (floreo)', [
          'Una nota de paso',
          'Un retardo',
          'Una escapada',
        ]),
        why: `${cuatro!} sale de ${tres!} por grado conjunto y vuelve a ella: es una bordadura superior. Una nota de paso seguiría hacia otra nota del acorde, en la misma dirección.`,
      },
      {
        prompt: `En ${t.IV} → ${t.I}, una voz tiene ${cuatro!} y la mantiene cuando llega ${t.I}, en parte fuerte; después baja a ${tres!}. ¿Qué es ese ${cuatro!}?`,
        choices: choices('Un retardo', ['Una apoyatura', 'Una anticipación', 'Una nota de paso']),
        why: `Estaba preparada —era nota de ${t.IV}—, se queda sobre ${t.I}, donde ya no es del acorde, y resuelve bajando por grado conjunto a ${tres!}. Preparación, disonancia y resolución: un retardo.`,
      },
      {
        prompt: `Sobre ${t.I}, en la parte fuerte, la melodía llega de un salto a ${cuatro!}, que no estaba en el acorde anterior, y luego baja a ${tres!}. ¿Qué es ${cuatro!}?`,
        choices: choices('Una apoyatura', ['Un retardo', 'Una nota de paso', 'Una escapada']),
        why: `Cae en parte fuerte sin preparar y resuelve por grado conjunto en ${tres!}, que es de ${t.I}. Si ${cuatro!} viniera del acorde anterior, en la misma voz, sería un retardo.`,
      },
      {
        prompt: `Suena ${t.V} y, justo antes de que llegue ${t.I}, la melodía ya toca ${uno!}, en parte débil; al llegar ${t.I}, ${uno!} se repite. ¿Qué es ese primer ${uno!}?`,
        choices: choices('Una anticipación', ['Un retardo', 'Una bordadura', 'Una apoyatura']),
        why: `${uno!} no es de ${t.V} (${notasDeV}): es una nota de ${t.I} que se adelanta. El retardo es lo contrario, una nota del acorde anterior que llega tarde.`,
      },
      {
        prompt: `En ${t.V} → ${t.I}, la melodía hace ${dos!}–${tres!} sobre ${t.V} y salta a ${uno!} al llegar ${t.I}. ¿Qué es ${tres!}?`,
        choices: choices('Una escapada', ['Una nota de paso', 'Una anticipación', 'Una bordadura']),
        why: `${tres!} no es de ${t.V} (${notasDeV}). Llega por grado conjunto desde ${dos!}, subiendo, y se va por salto hacia el otro lado, bajando a ${uno!}: es una escapada.`,
      },
    ],
  };
}

function menorYAndaluza(tonic: PitchClass, mode: KeyMode): LessonNotes {
  /*
    La lección es del modo menor. Quien estudia en mayor la hace en su relativa,
    que tiene sus mismas notas, y no en la homónima: la homónima de Db mayor es
    Db menor, con ocho bemoles, y su andaluza pasaría por Bbb.
  */
  const enMayor = mode === 'major';
  const tonica = enMayor ? tonalidad(tonic, mode).grado(6) : keyTonic(tonic, mode);
  const m = tonalidadDe(tonica, 'minor');
  const [uno, , , cuatro, cinco, seis, siete] = [1, 2, 3, 4, 5, 6, 7].map((g) => m.nota(g));
  const i = m.I;
  const VI = m.acorde(6);
  const VII = m.acorde(7);
  const v = `${cinco!}m`;
  const andaluza = seguidos([i, VII, VI, m.V]);
  const iv6 = `${m.IV}/${seis!}`;
  /*
    «Modo de mi» es el nombre de la forma tipo, la de La menor, que acaba en Mi.
    En otra tonalidad el reposo es su V y no Mi: decir «su final es Mi» en Re#
    menor, después de decir que reposa en A#, era contradecirse en una frase.
  */
  const enLaMenor = uno === 'A';
  const deDondeSale = enMayor
    ? `${tonalidad(tonic, mode).nombre} tiene las mismas notas que su relativa, ${m.nombre}, y aquí se trabaja en ella. `
    : '';

  return {
    points: [
      `${deDondeSale}En ${m.nombre} los acordes salen de la menor natural: ${i} (i), ${m.acorde(2)} (ii°), ${m.acorde(3)} (III), ${m.IV} (iv), ${v} (v), ${VI} (VI) y ${VII} (VII). El VII está un tono por debajo de la tónica.`,
      `La armónica sube el séptimo grado, de ${siete!} a ${m.sensible}, para tener sensible: el v menor, ${v}, pasa a ser ${m.V} mayor, que es el que cierra la cadencia perfecta. ${VII}, sin sensible, se sigue usando cuando no se va a la tónica.`,
      `La cadencia andaluza es i–VII–VI–V: ${andaluza}. El bajo baja por grado conjunto de la tónica a la dominante, ${uno!}–${siete!}–${seis!}–${cinco!}, y el último acorde es el V mayor de la armónica. En el flamenco se oye ${m.V} como reposo. Ese color se llama modo de mi porque en su forma tipo, la de La menor (Am – G – F – E), reposa en Mi, como el modo frigio${enLaMenor ? '' : `; en ${m.nombre} reposa en ${m.V}, su V`}. La andaluza es su cadencia típica.`,
      `La cadencia frigia es iv6 → V: ${iv6} → ${m.V}, el iv en primera inversión. El bajo baja medio tono, ${seis!}–${cinco!}, y la frase se para en la dominante: es una semicadencia.`,
    ],
    exercises: [
      {
        prompt: `¿Cuál es la cadencia andaluza de ${m.nombre}?`,
        choices: choices(andaluza, [
          seguidos([i, VII, VI, v]),
          seguidos([i, VI, m.acorde(3), VII]),
          seguidos([i, m.IV, VII, m.acorde(3)]),
        ]),
        why: `i–VII–VI–V: ${andaluza}. Acaba en ${m.V} mayor, con la sensible ${m.sensible}; con ${v}, el v de la natural, perdería el semitono que la hace tan reconocible.`,
      },
      {
        prompt: `En la cadencia andaluza de ${m.nombre}, ¿qué hace el bajo?`,
        choices: choices(`Baja por grado conjunto: ${uno!}–${siete!}–${seis!}–${cinco!}`, [
          `Sube por grado conjunto: ${cinco!}–${seis!}–${siete!}–${uno!}`,
          `Cae por quintas: ${uno!}–${cuatro!}–${siete!}–${m.nota(3)}`,
          `Se queda en ${uno!} todo el rato`,
        ]),
        why: `Las fundamentales de ${andaluza} son ${uno!}, ${siete!}, ${seis!} y ${cinco!}: cuatro notas seguidas que bajan de la tónica a la dominante. El último paso, ${seis!}–${cinco!}, es de medio tono.`,
      },
      {
        prompt: `¿Por qué la dominante de ${m.nombre} es ${m.V} y no ${v}?`,
        choices: choices(
          `Porque se toma de la armónica, que sube ${siete!} a ${m.sensible} y le da sensible`,
          [
            `Porque ${v} no existe en ${m.nombre}`,
            'Porque en menor todos los acordes son mayores',
            `Porque ${m.V} es el relativo de ${i}`,
          ],
        ),
        why: `${v} sale de la natural y su tercera, ${siete!}, está a un tono de ${uno!}: no empuja hacia la tónica. Subida a ${m.sensible}, queda a medio tono y el acorde es mayor: ${m.V}.`,
      },
      {
        prompt: `Con las notas de la armadura, ¿cuál es el VII de ${m.nombre}?`,
        choices: choices(VII, [`${siete!}m`, `${m.sensible}dim`, `${siete!}dim`]),
        why: `Sobre ${siete!}, con las notas de la natural, sale ${VII}, mayor, un tono por debajo de la tónica. ${m.sensible}dim es el VII de la armónica, el que se forma sobre la sensible.`,
      },
      {
        prompt: `¿Qué cadencia es ${iv6} → ${m.V}?`,
        choices: choices('Cadencia frigia, una semicadencia', [
          'Cadencia andaluza',
          'Cadencia plagal',
          'Cadencia perfecta',
        ]),
        why: `Es el iv en primera inversión que va al V y se para ahí: una semicadencia, la frigia. La plagal va del iv al i, y la perfecta del V al i.`,
      },
      {
        prompt: `En la cadencia frigia de ${m.nombre}, ${iv6} → ${m.V}, ¿qué hace el bajo?`,
        choices: choices(`Baja medio tono, de ${seis!} a ${cinco!}`, [
          `Sube medio tono, de ${m.sensible} a ${uno!}`,
          `Baja una quinta, de ${uno!} a ${cuatro!}`,
          `Baja un tono, de ${siete!} a ${seis!}`,
        ]),
        why: `${iv6} lleva ${seis!} en el bajo —la tercera de ${m.IV}— y ${m.V} lleva ${cinco!}: medio tono hacia abajo, el semitono que le da nombre, el mismo que en el modo frigio cae sobre la final.`,
      },
    ],
  };
}

/*
  Las cuatríadas con las notas de la armadura. En menor salen de la natural, así
  que el V es `m7`: la dominante con séptima se trae de la armónica, y la lección
  lo dice en vez de esconderlo.
*/
const CUATRIADAS: Readonly<Record<KeyMode, readonly string[]>> = {
  major: ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'],
  minor: ['m7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7', '7'],
};

function cuatriadasDiatonicas(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  const cuatriada = (grado: number, especie = CUATRIADAS[mode][grado - 1]!) =>
    `${t.nota(grado)}${especie}`;
  const todas = [1, 2, 3, 4, 5, 6, 7].map((grado) => cuatriada(grado));
  const V7 = `${t.V}7`;
  const dosCincoUno = t.menor
    ? seguidos([cuatriada(2), V7, t.I])
    : seguidos([cuatriada(2), V7, cuatriada(1)]);
  // La séptima del ii es la tónica en los dos modos, y la del V, el cuarto grado.
  const septimaDelII = t.nota(1);
  const septimaDelV = t.nota(4);

  return {
    points: [
      `Con una tercera más sobre cada grado salen las siete cuatríadas de ${t.nombre}: ${todas.join(', ')}.`,
      t.menor
        ? `En grados, con las notas de la armadura: i7, iiø7, IIImaj7, iv7, v7, VImaj7 y VII7. La séptima mayor cae en el III y el VI. La dominante de verdad se trae de la armónica: ${V7}, con la sensible ${t.sensible}, en lugar de ${cuatriada(5)}.`
        : 'En grados: Imaj7, ii7, iii7, IVmaj7, V7, vi7 y viiø7. Séptima mayor en el I y el IV, de dominante solo en el V, menor en el ii, el iii y el vi, y semidisminuida en el vii.',
      t.menor
        ? `En menor el ii–V–I es iiø7–V7–i: ${dosCincoUno}. El ii es semidisminuido, el V se trae de la armónica y el i puede llevar séptima o no.`
        : `El ii–V–I con séptimas es ${dosCincoUno}: las fundamentales caen por quintas hasta la tónica.`,
      `La séptima de cada acorde baja por grado conjunto a la tercera del siguiente: ${septimaDelII}, la séptima de ${cuatriada(2)}, baja a ${t.sensible}, la tercera de ${V7}; y ${septimaDelV}, la de ${V7}, baja a ${t.nota(3)}, la tercera de ${t.I}.`,
    ],
    exercises: [
      {
        prompt: `Con las notas de la armadura, ¿cuál es la cuatríada del II de ${t.nombre}?`,
        choices: choices(
          cuatriada(2),
          t.menor
            ? [cuatriada(2, 'm7'), cuatriada(2, '7'), cuatriada(2, 'dim7')]
            : [cuatriada(2, 'maj7'), cuatriada(2, '7'), cuatriada(2, 'm7b5')],
        ),
        why: t.menor
          ? `Sobre ${t.nota(2)}, la tríada de la natural es disminuida y la séptima es menor: ${cuatriada(2)}, el iiø7, semidisminuido.`
          : `Sobre ${t.nota(2)} sale una tríada menor con la séptima menor: ${cuatriada(2)}, el ii7.`,
      },
      {
        prompt: `Con las notas de la armadura, ¿cuál es la cuatríada del VII de ${t.nombre}?`,
        choices: choices(
          cuatriada(7),
          t.menor
            ? [cuatriada(7, 'maj7'), cuatriada(7, 'm7'), `${t.sensible}dim7`]
            : [cuatriada(7, 'dim7'), cuatriada(7, '7'), cuatriada(7, 'm7')],
        ),
        why: t.menor
          ? `En la natural el VII está un tono por debajo de la tónica y su cuatríada es de dominante: ${cuatriada(7)}. Es la dominante de ${t.acorde(3)}, el relativo, no la de ${t.I}. ${t.sensible}dim7 sale de la armónica.`
          : `Tríada disminuida y séptima menor: ${cuatriada(7)}, el viiø7, semidisminuido. El de séptima disminuida bajaría la séptima otro semitono, y no sale de la escala mayor.`,
      },
      {
        prompt: `Con las notas de la armadura, ¿qué grados de ${t.nombre} llevan cuatríada de séptima mayor (maj7)?`,
        choices: choices(
          t.menor ? 'El III y el VI' : 'El I y el IV',
          t.menor
            ? ['El I y el IV', 'El III y el VII', 'Solo el VI']
            : ['El I y el V', 'El IV y el V', 'Solo el I'],
        ),
        why: t.menor
          ? `${cuatriada(3)} y ${cuatriada(6)}: los dos acordes mayores de la natural cuya séptima queda a medio tono de la octava. El VII, también mayor, lleva la séptima menor.`
          : `${cuatriada(1)} y ${cuatriada(4)}. El V también es mayor, pero su séptima es menor: ${V7}.`,
      },
      {
        prompt: `¿Cuál es el ii–V–I con séptimas de ${t.nombre}?`,
        choices: choices(
          dosCincoUno,
          t.menor
            ? [
                seguidos([cuatriada(2, 'm7'), V7, t.I]),
                seguidos([cuatriada(2), cuatriada(5), t.I]),
                seguidos([cuatriada(4), V7, t.I]),
              ]
            : [
                seguidos([cuatriada(2), cuatriada(5, 'maj7'), cuatriada(1)]),
                seguidos([cuatriada(2, '7'), V7, cuatriada(1)]),
                seguidos([cuatriada(4), V7, cuatriada(1)]),
              ],
        ),
        why: t.menor
          ? `iiø7–V7–i: ${dosCincoUno}. El ii de la natural es semidisminuido, y el V tiene que ser ${V7}, con la sensible; ${cuatriada(5)} no empuja hacia la tónica.`
          : `ii7–V7–Imaj7: ${dosCincoUno}. ${cuatriada(2, '7')} sería la dominante de ${t.V}, y ${cuatriada(4)} es el IV, no el ii.`,
      },
      {
        prompt: `En ${cuatriada(2)} → ${V7}, ¿adónde va ${septimaDelII}, la séptima de ${cuatriada(2)}?`,
        choices: choices(`Baja a ${t.sensible}, la tercera de ${V7}`, [
          `Sube a ${t.nota(2)}`,
          `Se queda en ${septimaDelII}`,
          `Baja a ${t.nota(5)}`,
        ]),
        why: `${septimaDelII} no está en ${V7} (${t.nota(5)}–${t.sensible}–${t.nota(2)}–${septimaDelV}), así que se mueve, y como séptima baja por grado conjunto: a ${t.sensible}, medio tono.`,
      },
      {
        prompt: `Con las notas de la armadura, ¿qué cuatríada sale sobre el V de ${t.nombre}?`,
        choices: choices(
          cuatriada(5),
          t.menor
            ? [V7, cuatriada(5, 'maj7'), cuatriada(5, 'm7b5')]
            : [cuatriada(5, 'maj7'), cuatriada(5, 'm7'), cuatriada(5, 'm7b5')],
        ),
        why: t.menor
          ? `Con la natural sale ${cuatriada(5)}: menor y sin tritono. Por eso en menor la dominante se trae de la armónica, ${V7}, que no es de la armadura.`
          : `${cuatriada(5)}: tríada mayor y séptima menor, la única cuatríada de dominante de la tonalidad.`,
      },
    ],
  };
}

/*
  El círculo diatónico: cada fundamental una quinta por debajo de la anterior,
  pasando por los siete grados. En mayor y en menor el orden de los grados es el
  mismo —I, IV, VII, III, VI, II, V—, y en los dos la quinta disminuida cae
  entre las dos notas del tritono de la escala: el IV y el VII en mayor, el VI y
  el II en menor.
*/
const CIRCULO = [1, 4, 7, 3, 6, 2, 5, 1];

function quintas(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  const de = (grados: readonly number[]) => seguidos(grados.map((grado) => t.acorde(grado)));
  const [desde, hasta] = t.menor ? [6, 2] : [4, 7];
  const fuera = sobre(t.grado(desde), -7, -4);
  const circulo = de(CIRCULO);
  // El mismo enlace, una quinta abajo, repetido un grado más abajo.
  const [a, b, c, d] = t.menor ? [4, 7, 3, 6] : [2, 5, 1, 4];

  return {
    points: [
      `Cuando el bajo cae una quinta —o sube una cuarta, que lleva a la misma nota— se hace el enlace de ${t.V} → ${t.I}: la fundamental de un acorde pasa a ser la quinta del siguiente. Encadenado, mueve muchísimas progresiones.`,
      t.menor
        ? `En menor, VI–ii°–V–i: ${de([6, 2, 5, 1])}. Con un paso más atrás, III–VI–ii°–V–i: ${de([3, 6, 2, 5, 1])}. Cada fundamental está una quinta por debajo de la anterior.`
        : `vi–ii–V–I: ${de([6, 2, 5, 1])}. Con un paso más atrás, iii–vi–ii–V–I: ${de([3, 6, 2, 5, 1])}. Cada fundamental está una quinta por debajo de la anterior.`,
      `El círculo diatónico recorre los siete grados así y vuelve a la tónica: ${circulo}.`,
      `Todas esas quintas son justas menos una: de ${t.nota(desde)} a ${t.nota(hasta)} es disminuida, porque entre esas dos notas está el tritono de la escala. Una quinta justa por debajo de ${t.nota(desde)} sería ${fuera}, que no es de ${t.nombre}: para no salir de la tonalidad, el círculo pasa por ${t.acorde(hasta)}.`,
      `Repetir un mismo modelo un grado más abajo —${de([a, b])}, y luego ${de([c, d])}— es una secuencia. En el conservatorio también se llama progresión, y unitonal si no sale de la tonalidad.`,
    ],
    exercises: [
      {
        prompt: `Completa la caída por quintas: ${de([6, 2])} – ? – ${t.I}`,
        choices: choices(
          t.acorde(5),
          t.menor
            ? [t.acorde(4), t.acorde(7), t.acorde(3)]
            : [t.acorde(4), t.acorde(3), t.acorde(7)],
        ),
        why: `Una quinta por debajo de ${t.nota(2)} está ${t.nota(5)}, y una quinta por debajo de ${t.nota(5)}, la tónica: ${de([6, 2, 5, 1])}.`,
      },
      {
        prompt: `¿Cuál es el ${t.menor ? 'III–VI–ii°–V–i' : 'iii–vi–ii–V–I'} de ${t.nombre}?`,
        choices: choices(de([3, 6, 2, 5, 1]), [
          de([3, 2, 6, 5, 1]),
          de([3, 6, 4, 5, 1]),
          de([6, 3, 2, 5, 1]),
        ]),
        why: `${t.nota(3)}, ${t.nota(6)}, ${t.nota(2)}, ${t.nota(5)} y ${t.nota(1)}: cada fundamental una quinta por debajo de la anterior.`,
      },
      {
        prompt: `En el círculo diatónico de ${t.nombre}, ¿en qué enlace el bajo cae una quinta disminuida?`,
        choices: choices(
          `${t.acorde(desde)} → ${t.acorde(hasta)}`,
          t.menor
            ? [`${t.I} → ${t.IV}`, `${t.acorde(7)} → ${t.acorde(3)}`, `${t.acorde(2)} → ${t.V}`]
            : [`${t.I} → ${t.IV}`, `${t.acorde(2)} → ${t.V}`, `${t.acorde(3)} → ${t.acorde(6)}`],
        ),
        why: `De ${t.nota(desde)} a ${t.nota(hasta)}, bajando, hay una quinta disminuida: son las dos notas del tritono de la escala. Las demás caídas del círculo son quintas justas.`,
      },
      {
        prompt: `¿Por qué el círculo diatónico no cae siempre por quintas justas?`,
        choices: choices(
          `Porque una quinta justa por debajo de ${t.nota(desde)} es ${fuera}, que no está en ${t.nombre}`,
          [
            'Porque la quinta disminuida suena más fuerte',
            'Porque así salen más acordes mayores',
            'Sí cae siempre por quintas justas',
          ],
        ),
        why: `Si todas fueran justas, de ${t.nota(desde)} se iría a ${fuera} y el círculo saldría de la escala. El diatónico se queda en la tonalidad, y por eso ahí cae a ${t.nota(hasta)}, una quinta disminuida.`,
      },
      {
        prompt: `¿Cuál recorre los siete grados de ${t.nombre} con el bajo cayendo por quintas?`,
        choices: choices(circulo, [
          de([1, 5, 2, 6, 3, 7, 4, 1]),
          de([1, 6, 4, 2, 7, 5, 3, 1]),
          de([1, 2, 3, 4, 5, 6, 7, 1]),
        ]),
        why: t.menor
          ? `${circulo}: i, iv, VII, III, VI, ii°, V y vuelta al i. El V es el mayor de la armónica, el que lleva la sensible ${t.sensible}. Al revés, subiendo por quintas, el bajo sube en vez de caer.`
          : `${circulo}: I, IV, vii°, iii, vi, ii, V y vuelta al I. Al revés, subiendo por quintas, el bajo sube en vez de caer.`,
      },
      {
        prompt: `${de([a, b])}, y luego ${de([c, d])}: el mismo enlace, un grado más abajo. ¿Cómo se llama eso?`,
        choices: choices('Una secuencia', [
          'Una modulación',
          'Una cadencia rota',
          'Una nota pedal',
        ]),
        why: `Se repite un modelo —una caída de quinta— empezando un grado más abajo: ${t.nota(a)} y luego ${t.nota(c)}. Es una secuencia, y como no sale de ${t.nombre}, unitonal.`,
      },
    ],
  };
}

function pedal(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  const [uno, dos, tres, cuatro, cinco, seis] = [1, 2, 3, 4, 5, 6].map((grado) => t.nota(grado));
  const notasDeV = `${cinco!}–${t.sensible}–${dos!}`;

  /*
    El IV sobre la tónica parece un acorde con un bajo ajeno y no lo es: la
    tónica es la quinta del IV, así que es su segunda inversión. El V sobre la
    tónica sí lo es, y por eso la lección pregunta los dos.
  */
  return {
    points: [
      'Una nota pedal es una nota que se mantiene, casi siempre en el bajo, mientras los acordes de encima cambian. Empieza y acaba siendo nota del acorde; en medio puede chocar con los de arriba, y ese roce es lo que se busca.',
      `Pedal de tónica, sobre ${uno!}: ${seguidos([t.I, `${t.IV}/${uno!}`, `${t.V}/${uno!}`, t.I])}. Asienta la tonalidad. Pedal de dominante, sobre ${cinco!}: ${seguidos([`${t.I}/${cinco!}`, `${t.IV}/${cinco!}`, t.V])}. Alarga la tensión antes de volver a ${t.I}, y suele ir antes del final.`,
      `Un acorde con barra se lee «acorde sobre bajo»: ${t.V}/${uno!} es ${t.V} con ${uno!} en el bajo. Si la nota del bajo es del acorde, es una inversión —${t.I}/${tres!}, ${t.I}/${cinco!}—; si no lo es, es el acorde sobre un bajo ajeno: ${uno!} no está en ${t.V} (${notasDeV}).`,
      `En el cifrado americano, lo que va detrás de la barra es siempre una nota, la del bajo: ${t.V}/${uno!}. Con números romanos la barra no se usa para eso, así que el bajo de un acorde con barra se escribe con su nota y no con su grado.`,
    ],
    exercises: [
      {
        prompt: '¿Qué es una nota pedal?',
        choices: choices(
          'Una nota que se mantiene, casi siempre en el bajo, mientras cambian los acordes de encima',
          [
            'Una nota que se toca con el pedal del piano',
            'La nota más grave de un acorde en estado fundamental',
            'Una nota extraña que sale de una nota del acorde y vuelve a ella',
          ],
        ),
        why: 'La pedal se queda quieta y los acordes pasan por encima de ella, aunque choquen. La nota que sale y vuelve es la bordadura, y el pedal del piano no tiene nada que ver.',
      },
      {
        prompt: `Pedal de tónica en ${t.nombre}: ¿qué nota se mantiene en el bajo?`,
        choices: choices(uno!, [cinco!, cuatro!, tres!]),
        why: `La tónica de ${t.nombre}, ${uno!}. Sobre ${cinco!} sería una pedal de dominante.`,
      },
      {
        prompt: `${t.V}/${uno!}: ¿es una inversión de ${t.V}?`,
        choices: choices(
          `No: ${uno!} no es nota de ${t.V}, así que es ${t.V} sobre un bajo ajeno`,
          [
            'Sí: es su primera inversión',
            'Sí: es su segunda inversión',
            'Sí: es su tercera inversión',
          ],
        ),
        why: `${t.V} es ${notasDeV}, y ${uno!} no está. Una inversión pone en el bajo una nota del propio acorde: la primera, ${t.sensible}, y la segunda, ${dos!}.`,
      },
      {
        prompt: `${t.IV}/${uno!}, sobre una pedal de tónica: ¿qué es?`,
        choices: choices(`${t.IV} en segunda inversión: ${uno!} es su quinta`, [
          `${t.IV} en primera inversión`,
          `${t.IV} sobre un bajo que no es suyo`,
          `${t.IV} en estado fundamental`,
        ]),
        why: `${t.IV} es ${cuatro!}–${seis!}–${uno!}: ${uno!} es su quinta, así que con ella en el bajo es la segunda inversión. La barra no siempre trae un bajo ajeno.`,
      },
      {
        prompt: `Pedal de dominante en ${t.nombre}: ¿cuál de estos acordes lleva en el bajo una nota que no es suya?`,
        choices: choices(`${t.IV}/${cinco!}`, [
          `${t.I}/${cinco!}`,
          t.V,
          `${t.acorde(3)}/${cinco!}`,
        ]),
        why: `${t.IV} es ${cuatro!}–${seis!}–${uno!}, y ${cinco!} no está. ${t.I}/${cinco!} es la segunda inversión de ${t.I}, ${t.acorde(3)}/${cinco!} la primera de ${t.acorde(3)} (${tres!}–${cinco!}–${t.nota(7)}), y ${t.V} tiene ${cinco!} de fundamental.`,
      },
      {
        prompt: '¿Dónde suele ir la pedal de dominante?',
        choices: choices(`Antes del final, para alargar la tensión antes de volver a ${t.I}`, [
          'En el último acorde, para cerrar',
          'Solo en el modo menor',
          'En ningún sitio: la pedal solo puede ser de tónica',
        ]),
        why: `Sobre ${cinco!} todo suena a espera: los acordes pasan, pero el bajo sigue pidiendo ${t.I}. Por eso se pone antes de la cadencia final, para que el cierre llegue con más fuerza.`,
      },
    ],
  };
}

function tensiones(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const t = tonalidad(tonic, mode);
  const raiz = t.grado(1);
  const [uno, dos, tres, cuatro, cinco] = [1, 2, 3, 4, 5].map((grado) => t.nota(grado));
  const sextaMayor = sobre(raiz, 9, 5);
  const septimaMenor = sobre(raiz, 10, 6);
  const add9 = `${t.I}add9`;
  // En menor la sexta del m6 es la mayor, que no es la de la armadura.
  const conSexta = t.menor ? `${uno!}m6` : `${uno!}6`;
  /*
    Las tensiones se miden sobre la dominante, que es donde más se usan. Su
    fundamental es el quinto grado en los dos modos; en menor, el acorde es el
    mayor de la armónica.
  */
  const dominante = t.grado(5);
  const novena = sobre(dominante, 2, 1);
  const oncena = sobre(dominante, 5, 3);
  const trecena = sobre(dominante, 9, 5);
  const septima = sobre(dominante, 10, 6);

  return {
    points: [
      t.menor
        ? `Sobre una tríada se puede añadir una nota sin quitar ninguna. ${add9} suma la novena, ${dos!}: ${uno!}–${tres!}–${cinco!}–${dos!}. ${conSexta} suma la sexta mayor, ${sextaMayor}, aunque la escala de la armadura lleve ${t.nota(6)}: es la del dórico y la menor melódica.`
        : `Sobre una tríada se puede añadir una nota sin quitar ninguna. ${add9} suma la novena, ${dos!}: ${uno!}–${tres!}–${cinco!}–${dos!}. ${conSexta} suma la sexta mayor, ${sextaMayor}: ${uno!}–${tres!}–${cinco!}–${sextaMayor}.`,
      `Las suspendidas quitan la tercera: ${uno!}sus2 es ${uno!}–${dos!}–${cinco!} y ${uno!}sus4, ${uno!}–${cuatro!}–${cinco!}. Sin tercera no son ni mayores ni menores; en la armonía clásica la cuarta suele resolver bajando a la tercera.`,
      `La 9.ª, la 11.ª y la 13.ª se suman a una cuatríada, sobre todo a la de dominante: ${t.V}9 es ${t.V}7 más la novena, ${novena}, y ${t.V}13 lleva la séptima y suma la 13.ª, ${trecena}. Por eso ${t.V}6, sin séptima, no es lo mismo que ${t.V}13.${t.menor ? ` Los números miden desde la fundamental, no dicen la nota de la escala: lo que da ${t.nombre} sobre ${t.V}7 son ${t.nota(6)} y ${tres!}, y eso se cifra ${t.V}7b9 y ${t.V}7b13.` : ''}`,
      `La 11.ª de ${t.V}, ${oncena}, queda medio tono por encima de su tercera mayor, ${t.sensible}, una octava más arriba: una novena menor, que choca. Por eso en un acorde mayor o de dominante con 11.ª se quita la tercera —y queda una sus4— o se sube la 11.ª (#11). En un acorde menor la 11.ª queda una novena mayor por encima de la tercera y no choca: m11 es un acorde corriente.`,
    ],
    exercises: [
      {
        prompt: `¿Qué nota añade ${add9}?`,
        choices: choices(dos!, [cuatro!, sextaMayor, septimaMenor]),
        why: `add9 suma la novena, que es la segunda una octava más arriba: ${dos!}. Y no quita nada: la tercera, ${tres!}, sigue ahí.`,
      },
      {
        prompt: `¿Qué nota añade ${conSexta}?`,
        choices: choices(
          sextaMayor,
          t.menor ? [t.nota(6), t.nota(7), t.sensible] : [t.nota(7), dos!, septimaMenor],
        ),
        why: t.menor
          ? `La sexta mayor sobre ${uno!}, ${sextaMayor}. La de la armadura, ${t.nota(6)}, es una sexta menor, y con ella el acorde sonaría a otra cosa.`
          : `La sexta mayor sobre ${uno!}, ${sextaMayor}. ${t.nota(7)} sería la séptima mayor (${uno!}maj7) y ${septimaMenor}, la menor (${uno!}7).`,
      },
      {
        prompt: `¿Qué notas tiene ${uno!}sus4?`,
        choices: choices(`${uno!}–${cuatro!}–${cinco!}: la cuarta en lugar de la tercera`, [
          `${uno!}–${tres!}–${cuatro!}–${cinco!}: la tríada con la cuarta añadida`,
          `${uno!}–${dos!}–${cinco!}: la segunda en lugar de la tercera`,
          `${cuatro!}–${t.nota(6)}–${uno!}: el acorde de ${t.IV}`,
        ]),
        why: `Suspender es quitar la tercera, ${tres!}, y poner la cuarta, ${cuatro!}. Con la segunda en su lugar sería ${uno!}sus2.`,
      },
      {
        prompt: `¿Qué diferencia ${t.V}9 de ${t.V}add9?`,
        choices: choices(`${t.V}9 lleva también la séptima, ${septima}; ${t.V}add9 no`, [
          'Ninguna: son dos nombres del mismo acorde',
          `${t.V}add9 lleva la novena una octava más arriba`,
          `${t.V}9 quita la tercera`,
        ]),
        why: `Las dos suman la novena, ${novena}. Pero un 9 a secas da por hecha la séptima —${t.V}9 es ${t.V}7 con novena— y un add9 es la tríada con la novena, sin séptima.`,
      },
      {
        prompt: `¿Qué nota es la 13.ª de ${t.V}13?`,
        choices: choices(trecena, [novena, oncena, septima]),
        why: `La 13.ª es la sexta una octava más arriba: sobre ${cinco!}, ${trecena}. ${novena} es la 9.ª, ${oncena} la 11.ª y ${septima} la séptima.`,
      },
      {
        prompt: `¿Por qué en ${t.V}11 se suele quitar la tercera, ${t.sensible}?`,
        choices: choices(`Porque la 11.ª, ${oncena}, queda medio tono por encima de ella y choca`, [
          'Porque la tercera ya suena en la 11.ª',
          'Porque un acorde de dominante no lleva tercera',
          'Porque la 11.ª y la tercera son la misma nota',
        ]),
        why: `${t.sensible} y ${oncena} están a medio tono —a una novena menor, con la octava—, una de las disonancias más ásperas. Sin la tercera, el acorde es un ${cinco!}9sus4 y deja de chocar.`,
      },
    ],
  };
}

export const LECCIONES_DE_ARMONIA_2: Readonly<
  Record<DeArmonia2, (tonic: PitchClass, mode: KeyMode) => LessonNotes>
> = {
  notasExtranas,
  menorYAndaluza,
  cuatriadasDiatonicas,
  quintas,
  pedal,
  tensiones,
};
