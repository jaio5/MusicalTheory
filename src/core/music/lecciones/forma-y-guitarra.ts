/**
 * Las lecciones de expresión, de forma, de análisis y de la guitarra: lo que
 * hace falta para leer una partitura entera y para llevar los acordes por el
 * mástil.
 *
 * Las demás lecciones dicen qué notas y qué acordes; estas dicen cómo se tocan
 * —fuerte o suave, unidas o separadas, frenando—, cómo se ordenan las partes de
 * una obra, cómo se juntan las piezas sueltas para analizar una canción y dónde
 * cae cada acorde en la guitarra con el sistema CAGED.
 *
 * El análisis y el CAGED salen en la tonalidad de quien estudia y con la letra
 * de cada nota (`spelling.ts`). Los acordes los decide `resolveDegree`, el mismo
 * que usa el resto de la aplicación; los trastes salen de la afinación estándar
 * (`instrument/guitar.ts`), no de una tabla escrita a mano.
 */

import { STANDARD_TUNING } from '../../instrument/guitar';
import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import { midiToPitchClass, normalizePitchClass, type PitchClass } from '../notes';
import { resolveDegree, type DegreeSymbol } from '../progressions';
import { keyTonic, spellAt, spelledName } from '../spelling';
import { choices, homonima, up } from './comun';

type DeFormaYGuitarra = 'expresion' | 'formasClasicas' | 'analisis' | 'caged';

/** «C–G–Am–F»: una progresión escrita como se lee. */
function serie(...acordes: readonly string[]): string {
  return acordes.join('–');
}

/*
  Cuántas letras hay de la tónica a la fundamental de cada grado que se usa
  aquí. `resolveDegree` da la tecla y no la letra, y es la letra la que decide
  cómo se escribe: el IV de Fa# mayor es Si, no Do bemol.
*/
const PASOS: Readonly<Partial<Record<DegreeSymbol, number>>> = {
  I: 0,
  i: 0,
  ii: 1,
  IV: 3,
  iv: 3,
  V: 4,
  vi: 5,
  VI: 5,
};

/**
 * Una tonalidad vecina, escrita **desde la tónica de quien estudia** con la
 * letra que le toca: `letras` letras y `semitonos` semitonos más arriba.
 *
 * Con `keyName(up(...))` cada vecina se escribía como la rueda escribe esa
 * tecla, y en Fa# mayor la tonalidad de la dominante salía «Db mayor»: suena
 * igual que C# mayor, pero la dominante de F# se escribe con C, y es lo que se
 * enseña. Lo mismo que hace `homonima` con la homónima.
 */
function vecina(
  tonic: PitchClass,
  mode: KeyMode,
  letras: number,
  semitonos: number,
  otro: KeyMode,
): string {
  const raiz = spellAt(keyTonic(tonic, mode), letras, semitonos);
  return `${spelledName(raiz)} ${otro === 'major' ? 'mayor' : 'menor'}`;
}

/** Un grado de la tonalidad hecho acorde, con su letra: `Dm`, `F#`, `Bb`. */
function acordeDe(tonic: PitchClass, mode: KeyMode, grado: DegreeSymbol): string {
  const resuelto = resolveDegree(tonic, mode, grado);
  const raiz = spellAt(
    keyTonic(tonic, mode),
    PASOS[grado]!,
    normalizePitchClass(resuelto.root - tonic),
  );
  return `${spelledName(raiz)}${resuelto.quality === 'minor' ? 'm' : ''}`;
}

// ---------------------------------------------------------------------------
// 1. Dinámica, articulación y agógica.
// ---------------------------------------------------------------------------

/*
  No depende de la tonalidad: un crescendo es el mismo en todas. Va en 1.º de
  Elemental, detrás de las figuras y el compás, porque son los signos que se
  leen encima de ellas.
*/
function expresion(): LessonNotes {
  return {
    points: [
      'La dinámica dice cuánto suena. De menos a más: pp (pianissimo, muy suave), p (piano, suave), mp (mezzo piano, medio suave), mf (mezzo forte, medio fuerte), f (forte, fuerte) y ff (fortissimo, muy fuerte). Es relativa: ff es muy fuerte para esa obra; hay fff y más, y no es un volumen fijo.',
      'Crescendo (cresc., o un regulador que se abre, <) pide ir subiendo de volumen poco a poco; diminuendo (dim., o un regulador que se cierra, >), ir bajando. El regulador se estira por encima de las notas a las que afecta.',
      'La articulación dice cómo empieza y acaba cada nota. Legato, con una ligadura de expresión sobre notas distintas: unidas, sin cortar. Staccato, con un punto encima o debajo de la nota: corta y separada de la siguiente. Acento, un > pequeño sobre una sola nota: esa, más fuerte que las de alrededor.',
      'La agógica dice cómo se mueve el tempo. Ritardando (rit.) va frenando poco a poco; accelerando (accel.), acelerando; a tempo vuelve al tempo de antes; y rubato da libertad para estirar y recuperar el tempo sin perder el pulso de fondo.',
    ],
    exercises: [
      {
        prompt: '¿Cuál es el orden de la dinámica, de más suave a más fuerte?',
        choices: choices('pp, p, mp, mf, f, ff', [
          'pp, p, mf, mp, f, ff',
          'p, pp, mp, mf, ff, f',
          'ff, f, mf, mp, p, pp',
        ]),
        why: 'Una p es piano, suave; dos, pianissimo, más suave todavía. Una f es forte, y dos, fortissimo. Mezzo, «medio», queda en el centro: mp un poco por debajo de mf.',
      },
      {
        prompt: '¿Qué pide «cresc.», o un regulador que se abre (<)?',
        choices: choices('Ir subiendo de volumen poco a poco', [
          'Ir bajando de volumen poco a poco',
          'Ir acelerando poco a poco',
          'Tocar las notas más cortas',
        ]),
        why: 'Crescendo es «creciendo»: el volumen sube a lo largo de las notas que abarca. Bajarlo es diminuendo, y acelerar, accelerando, que es tempo y no volumen.',
      },
      {
        prompt: 'Una ligadura de expresión une varias notas distintas. ¿Cómo se tocan?',
        choices: choices('Legato: unidas, sin cortar entre una y otra', [
          'Separadas, cada una corta',
          'Como una sola nota que suma las duraciones',
          'Más fuertes que las de alrededor',
        ]),
        why: 'Sobre notas distintas, la ligadura pide legato: que una nota llegue hasta la siguiente sin hueco. Sumar duraciones es lo que hace la ligadura de prolongación, que une dos notas iguales.',
      },
      {
        prompt: '¿Cómo se toca una nota con un punto encima o debajo?',
        choices: choices('Staccato: corta, separada de la siguiente', [
          'Legato: unida a la siguiente',
          'Más fuerte que las de alrededor',
          'Frenando el tempo',
        ]),
        why: 'El punto es el staccato: la nota se suelta antes de tiempo y queda un silencio pequeño hasta la siguiente. Más fuerte sería un acento.',
      },
      {
        prompt: 'Un > pequeño encima de una sola nota, ¿qué pide?',
        choices: choices('Un acento: esa nota, más fuerte que las de alrededor', [
          'Un diminuendo: ir bajando desde esa nota',
          'Staccato: tocarla corta',
          'Un ritardando: frenar en esa nota',
        ]),
        why: 'El acento afecta a una nota y es corto. El regulador de diminuendo tiene la misma forma, pero se estira sobre varias notas y pide bajar el volumen poco a poco.',
      },
      {
        prompt: 'Pone «rit.» y, unos compases después, «a tempo». ¿Qué se hace?',
        choices: choices('Frenar poco a poco y luego volver al tempo de antes', [
          'Acelerar poco a poco y luego tocar con tempo libre',
          'Bajar el volumen y luego volver a subirlo',
          'Frenar de golpe y seguir así hasta el final',
        ]),
        why: 'Ritardando frena de forma gradual, no de golpe. «A tempo» deshace el cambio: se vuelve al tempo que había antes del rit.',
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. Las formas clásicas.
// ---------------------------------------------------------------------------

/*
  La tonalidad entra en un solo sitio, el de la binaria: adónde va la primera
  parte. Es lo que dice el manual de las danzas barrocas —a la dominante en
  mayor, a la relativa mayor en menor— y se dice con «suele», porque hay
  excepciones. En menor también se va a la dominante menor, y por eso esa
  tonalidad no sale entre las malas.

  Las vecinas que tienen que ver con la tónica —dominante, relativa,
  subdominante— se escriben desde ella con su letra (`vecina`). La de medio tono
  más arriba no es pariente de nada: es una tonalidad cualquiera y se escribe
  como la rueda, que es como la leería quien la toca.
*/
function formasClasicas(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const nombre = keyName(tonic, mode);
  const destino =
    mode === 'major'
      ? `${vecina(tonic, mode, 4, 7, 'major')}, la tonalidad de la dominante`
      : `${vecina(tonic, mode, 2, 3, 'major')}, la relativa mayor`;
  const otrasTonalidades = [
    `${homonima(tonic, mode).nombre}, la homónima`,
    `${keyName(up(tonic, 1), mode)}, medio tono más arriba`,
    `${vecina(tonic, mode, 3, 5, mode)}, la de la subdominante`,
  ];

  return {
    points: [
      `La binaria tiene dos partes, A y B, y cada una suele repetirse. En las danzas barrocas en ${nombre}, la A sale de la tónica y suele acabar en ${destino}; la B vuelve a casa. Ese irse a otra tonalidad es una modulación, y se estudia en el Grado Profesional: aquí basta con oír que la A no cierra en casa.`,
      'La ternaria es A, B y A otra vez: una sección, otra que contrasta —de carácter, de tonalidad o de las dos cosas— y la primera de vuelta. El minueto con trío y el minueto otra vez es una ternaria.',
      'El rondó es A B A C A: la A, el estribillo, vuelve igual entre episodios que cambian cada vez.',
      'En el tema y variaciones, el tema suena y luego vuelve varias veces cambiado —de ritmo, de adorno, de armonía o de modo— sin dejar de reconocerse.',
      'La canción las tiene dentro. Estrofa y estribillo se parecen al rondó: el estribillo vuelve igual y las estrofas cambian. La AABA, con sus dos A juntas, es una ternaria: estrofa, puente y estrofa.',
    ],
    exercises: [
      {
        prompt: '¿Cuál es el esquema del rondó?',
        choices: choices('A B A C A', ['A B', 'A B A', "A A' A'' A'''"]),
        why: 'El rondó vuelve a la A después de cada episodio nuevo. A B es la binaria, A B A la ternaria y las A con comillas, el tema y variaciones.',
      },
      {
        prompt: 'Minueto, trío y el minueto otra vez. ¿Qué forma es?',
        choices: choices('Ternaria, A B A', [
          'Binaria, A B',
          'Rondó, A B A C A',
          'Tema y variaciones',
        ]),
        why: 'El trío contrasta con el minueto y después el minueto vuelve: una sección, su contraste y la primera de nuevo.',
      },
      {
        prompt: '¿Qué tienen en común las variaciones de un tema y variaciones?',
        choices: choices(
          'Que en todas se reconoce el tema, aunque cambien ritmo, adorno o armonía',
          [
            'Nada: cada variación es un tema nuevo',
            'Que se alternan con un estribillo que vuelve igual',
            'Que el tema solo suena al final',
          ],
        ),
        why: 'Variar es cambiar algo y conservar lo bastante para que se oiga de dónde viene. Un estribillo que vuelve igual entre partes distintas es el rondó.',
      },
      {
        prompt: `En una danza binaria barroca en ${nombre}, ¿adónde suele llegar la A al acabar?`,
        choices: choices(`A ${destino}`, otrasTonalidades),
        why: `La A sale de ${nombre} y se va a ${destino}, y la B hace el camino de vuelta para cerrar en la tónica.`,
      },
      {
        prompt: '¿A qué forma clásica se parece una canción de estrofa y estribillo?',
        choices: choices('Al rondó: una parte que vuelve igual entre otras que cambian', [
          'A la binaria: dos partes y se acabó',
          'Al tema y variaciones: todo es la misma parte',
          'A ninguna: la canción no tiene forma',
        ]),
        why: 'El estribillo hace de la A del rondó: vuelve con la misma música y la misma letra, y entre medias las estrofas cuentan cosas distintas.',
      },
      {
        prompt: 'Si se juntan sus dos primeras A, ¿qué forma clásica es la AABA?',
        choices: choices('Ternaria: A, una B que contrasta y A otra vez', [
          'Rondó: la A vuelve entre episodios distintos',
          'Binaria: dos partes que no vuelven',
          'Tema y variaciones',
        ]),
        why: 'Las dos A del principio son una sección; el puente, la B, contrasta; y la última A la devuelve. Es el plano de la ternaria.',
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Analizar una canción.
// ---------------------------------------------------------------------------

/*
  Se analiza una progresión de dos frases de cuatro acordes: la primera se
  para en el V y la segunda cierra con V–I. Así salen las cinco preguntas del
  análisis —tonalidad, grados, funciones, cadencias y forma— con lo que se
  estudió en las unidades anteriores. En menor el V es el mayor, del armónico,
  que es el que hace cadencia.

  La función solo se pregunta del ii en mayor y del iv en menor, que son
  subdominante sin discusión. El VI de menor se describe por las notas que
  comparte y no por su función, que cada tratado cuenta a su manera.
*/
const GRADOS: Readonly<
  Record<KeyMode, { primera: readonly DegreeSymbol[]; segunda: readonly DegreeSymbol[] }>
> = {
  major: { primera: ['I', 'vi', 'ii', 'V'], segunda: ['I', 'IV', 'V', 'I'] },
  minor: { primera: ['i', 'VI', 'iv', 'V'], segunda: ['i', 'iv', 'V', 'i'] },
};

function analisis(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const menor = mode === 'minor';
  const nombre = keyName(tonic, mode);
  const acorde = (grado: DegreeSymbol) => acordeDe(tonic, mode, grado);
  const { primera, segunda } = GRADOS[mode];
  const frase1 = serie(...primera.map(acorde));
  const frase2 = serie(...segunda.map(acorde));
  const cancion = `${frase1} | ${frase2}`;
  const [I, segundo, tercero, V] = primera.map(acorde);
  // Las vecinas, con la letra que les da la tónica: en Re# menor la relativa es
  // F# mayor y la dominante menor A# menor, no Bb menor.
  const relativa = menor ? vecina(tonic, mode, 2, 3, 'major') : vecina(tonic, mode, 5, 9, 'minor');
  const otrasTonalidades = menor
    ? [`${relativa}, la relativa`, homonima(tonic, mode).nombre, vecina(tonic, mode, 4, 7, 'minor')]
    : [
        `${relativa}, la relativa`,
        vecina(tonic, mode, 4, 7, 'major'),
        vecina(tonic, mode, 3, 5, 'major'),
      ];
  const gradoSegundo = menor ? 'VI' : 'vi';
  const gradoTercero = menor ? 'iv' : 'ii';
  const funciones = menor
    ? `${I!}, tónica; ${tercero!}, subdominante; ${V!}, dominante. ${segundo!} comparte dos notas con ${I!} y dos con ${tercero!}, y hace de puente entre ellos`
    : `${I!} y ${segundo!}, tónica; ${tercero!} y ${acorde('IV')}, subdominante; ${V!}, dominante`;

  return {
    points: [
      'Analizar una canción es contestar por orden: en qué tonalidad está, qué grado es cada acorde, qué función hace, cómo acaba cada frase y cómo se ordenan las frases.',
      `La tónica es el acorde donde la música reposa, y casi siempre el del final. Tener los acordes de una tonalidad no basta: ${nombre} y ${relativa} comparten casi todos, y lo que decide es dónde se descansa.`,
      `Un ejemplo en ${nombre}: ${cancion}. Los grados son ${serie(...primera)} y ${serie(...segunda)}. Las funciones: ${funciones}.`,
      `Las cadencias están al final de las frases. La primera se para en ${V!}, el V: es una semicadencia y deja la frase abierta. La segunda acaba ${serie(V!, I!)}, V–${menor ? 'i' : 'I'}: cadencia perfecta.`,
      'Dos frases de cuatro compases, la primera abierta y la segunda cerrada, forman un periodo: antecedente y consecuente. Varios periodos y sus repeticiones dan las secciones de la canción.',
    ],
    exercises: [
      {
        prompt: `${cancion}: ¿en qué tonalidad está?`,
        choices: choices(nombre, otrasTonalidades),
        why: `La progresión empieza en ${I!} y la segunda frase reposa en él. ${relativa} comparte casi todos esos acordes, pero no es donde la música descansa.`,
      },
      {
        prompt: `En ${nombre}, ¿qué grado es ${segundo!}?`,
        choices: choices(
          `El ${gradoSegundo}`,
          menor ? ['El III', 'El iv', 'El VII'] : ['El iii', 'El IV', 'El ii'],
        ),
        why: `La fundamental de ${segundo!} es ${spelledName(spellAt(keyTonic(tonic, mode), 5, menor ? 8 : 9))}, el sexto grado de ${nombre}${menor ? ', y es mayor' : ', y es menor'}.`,
      },
      {
        prompt: `¿Qué función hace ${tercero!}, el ${gradoTercero}, en ${frase1}?`,
        choices: choices('Subdominante: prepara la dominante', [
          'Tónica: es donde se reposa',
          'Dominante: pide volver a la tónica',
          'Ninguna: no es de la tonalidad',
        ]),
        why: menor
          ? `${tercero!} es el iv, la subdominante de ${nombre}: se aleja de casa y lleva a ${V!}.`
          : `${tercero!} comparte dos notas con ${acorde('IV')}, el IV, y hace su papel: se aleja de casa y lleva a ${V!}.`,
      },
      {
        prompt: `La primera frase acaba en ${V!}. ¿Qué cadencia es?`,
        choices: choices('Semicadencia: se para en el V y queda abierta', [
          'Cadencia perfecta: cierra en la tónica',
          `Cadencia plagal: ${menor ? 'iv–i' : 'IV–I'}`,
          `Cadencia rota: el V va al ${menor ? 'VI' : 'vi'}`,
        ]),
        why: `Toda frase que se para en la dominante, venga de donde venga, acaba en semicadencia: ${V!} pide seguir hasta ${I!}.`,
      },
      {
        prompt: `La segunda frase acaba ${serie(V!, I!)}. ¿Qué cadencia es?`,
        choices: choices('Cadencia perfecta: del V a la tónica', [
          'Semicadencia: se queda en el V',
          `Cadencia plagal: del ${menor ? 'iv' : 'IV'} a la tónica`,
          `Cadencia rota: el V va al ${menor ? 'VI' : 'vi'}`,
        ]),
        why: `${V!} lleva la sensible, que sube a la tónica, y ${I!} cierra: V–${menor ? 'i' : 'I'}, la cadencia que termina del todo.`,
      },
      {
        prompt: 'Una frase que acaba abierta y otra que cierra: ¿qué forman juntas?',
        choices: choices('Un periodo: antecedente y consecuente', [
          'Un rondó: A B A C A',
          'Dos consecuentes: las dos cierran',
          'Una sola frase de ocho compases sin pausa',
        ]),
        why: 'La primera pregunta, con la semicadencia, y la segunda contesta, con la perfecta: es el periodo, la pieza con la que se arman las secciones.',
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. El sistema CAGED.
// ---------------------------------------------------------------------------

/*
  Las dos cuerdas que hacen falta, sacadas de la afinación estándar: la sexta
  (E) y la quinta (A). El traste es la distancia en semitonos desde la cuerda
  al aire, entre 0 y 11. Con 0 el acorde es el abierto, sin cejilla.
*/
const SEXTA = midiToPitchClass(STANDARD_TUNING.find((cuerda) => cuerda.number === 6)!.midi);
const QUINTA = midiToPitchClass(STANDARD_TUNING.find((cuerda) => cuerda.number === 5)!.midi);

/** El traste de una cuerda donde suena `nota`: de 0 a 11. */
function trasteDe(cuerda: PitchClass, nota: number): number {
  return normalizePitchClass(nota - cuerda);
}

/** Una opción de traste: todas con la misma forma, para que no se delate la buena. */
function opcion(traste: number): string {
  return traste === 0 ? 'Al aire: es la forma abierta, sin cejilla' : `En el traste ${traste}`;
}

/** El traste dicho en una frase. */
function enElTraste(traste: number): string {
  return traste === 0
    ? 'al aire, que es la forma abierta'
    : `con la cejilla en el traste ${traste}`;
}

function distancia(cuerda: string, raiz: string, traste: number): string {
  return traste === 0
    ? `La ${cuerda} al aire ya es ${raiz}: no hace falta subir.`
    : `La ${cuerda} al aire es ${cuerda === 'sexta' ? 'E' : 'A'}, y de ahí a ${raiz} ${traste === 1 ? 'hay un semitono, un traste' : `hay ${traste} semitonos, uno por traste`}.`;
}

function caged(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const menor = mode === 'minor';
  const m = menor ? 'm' : '';
  const nombre = keyName(tonic, mode);
  const tonica = keyTonic(tonic, mode);
  const raiz = spelledName(tonica);
  const I = `${raiz}${m}`;
  // El IV se escribe cuatro letras por encima de la tónica: el de Fa# es Si.
  const IV = `${spelledName(spellAt(tonica, 3, 5))}${m}`;
  const formaE = `E${m}`;
  const formaA = `A${m}`;
  const fE = trasteDe(SEXTA, tonic);
  const fA = trasteDe(QUINTA, tonic);
  const mas = (traste: number, n: number) => (traste + n) % 12;

  return {
    points: [
      `CAGED son las cinco formas abiertas de acorde mayor: C, A, G, E y D. Con la cejilla haciendo de cejuela, cualquiera de ellas se lleva a otro traste y el acorde sube tantos semitonos como trastes se mueve.${menor ? ' En menor, las que más se usan con cejilla son las de Em y Am.' : ''}`,
      `Cada forma tiene su fundamental más grave en una cuerda. Con forma de E y de G, en la sexta; con forma de A y de C, en la quinta; con forma de D, en la cuarta. Por eso las dos de cejilla más corrientes son la de E${m} y la de A${m}: la fundamental cae en el bajo.`,
      `En ${nombre}, ${I} con forma de ${formaE} se toca ${enElTraste(fE)}, y con forma de ${formaA}, ${enElTraste(fA)}. ${distancia('sexta', raiz, fE)}`,
      'Para un mismo acorde, subiendo por el mástil las formas se encadenan en el orden C–A–G–E–D, cada una pegada a la anterior y compartiendo notas con ella. Después de la D vuelve la C, doce trastes más arriba.',
      `Un atajo: con forma de ${formaA}, en el mismo traste en el que está el ${menor ? 'i' : 'I'} con forma de ${formaE}, sale el ${menor ? 'iv' : 'IV'} —en ${nombre}, ${IV}—; y con forma de A, dos trastes más arriba, el V mayor. La quinta cuerda está una cuarta por encima de la sexta, como el ${menor ? 'iv sobre el i' : 'IV sobre el I'}.`,
    ],
    exercises: [
      {
        prompt: `¿En qué traste se toca ${I} con forma de ${formaE}?`,
        choices: choices(opcion(fE), [mas(fE, 7), mas(fE, 1), mas(fE, 11)].map(opcion)),
        why: `${distancia('sexta', raiz, fE)} Con forma de ${formaE} la fundamental más grave va en la sexta.`,
      },
      {
        prompt: `¿Y con forma de ${formaA}?`,
        choices: choices(opcion(fA), [mas(fA, 5), mas(fA, 1), mas(fA, 11)].map(opcion)),
        why: `${distancia('quinta', raiz, fA)} Con forma de ${formaA} la fundamental más grave va en la quinta.`,
      },
      {
        prompt: `¿En qué cuerdas cae la fundamental más grave de la forma de ${formaE} y de la de ${formaA}?`,
        choices: choices('En la sexta y en la quinta', [
          // Ninguna mala es la buena con el orden cambiado: «en la quinta y en
          // la sexta» se aprobaba leyendo solo las dos cuerdas.
          'En la quinta en las dos',
          'En la sexta y en la cuarta',
          'En la cuarta y en la quinta',
        ]),
        why: `La forma de ${formaE} empieza en la sexta al aire, que es E; la de ${formaA}, en la quinta al aire, que es A. Al moverlas, esa nota del bajo dice qué acorde suena.`,
      },
      {
        prompt:
          'Con un mismo acorde, subiendo por el mástil, ¿en qué orden se encadenan las formas?',
        choices: choices('C–A–G–E–D, y vuelta a empezar', ['C–G–A–E–D', 'E–A–D–G–C', 'A–E–C–G–D']),
        why: 'El nombre lo dice: C, A, G, E, D. Cada forma empieza donde acaba la anterior, y después de la D vuelve la C una octava más arriba. Se puede entrar por cualquiera, pero el orden es ese.',
      },
      {
        prompt: `${I} con forma de ${formaE}, ${enElTraste(fE)}. ¿Dónde se toca ${IV}, el ${menor ? 'iv' : 'IV'}, con forma de ${formaA}?`,
        choices: choices(opcion(fE), [mas(fE, 2), mas(fE, 5), mas(fE, 7)].map(opcion)),
        why: `En el mismo traste. La quinta cuerda está una cuarta por encima de la sexta, y ${IV} está una cuarta por encima de ${I}: lo que en la sexta da ${raiz}, en la quinta da ${IV.replace(/m$/, '')}.`,
      },
      {
        prompt: '¿Qué hace la cejilla con una forma abierta?',
        choices: choices('Hace de cejuela: la forma sube un semitono por cada traste', [
          'Cambia el acorde de mayor a menor',
          'Solo apaga las cuerdas que sobran',
          'Baja el acorde un semitono por cada traste',
        ]),
        why: 'El dedo índice estirado ocupa el sitio de la cejuela, y el resto de la forma se toca con los otros dedos. La especie no cambia: una forma mayor da un acorde mayor en cualquier traste.',
      },
    ],
  };
}

export const LECCIONES_DE_FORMA_Y_GUITARRA: Readonly<
  Record<DeFormaYGuitarra, (tonic: PitchClass, mode: KeyMode) => LessonNotes>
> = {
  expresion,
  formasClasicas,
  analisis,
  caged,
};
