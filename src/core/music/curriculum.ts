/**
 * La escalera: qué se aprende, en qué orden y agrupado en cursos.
 *
 * Dos grados como en el conservatorio —Elemental de cuatro cursos y Profesional
 * de seis—, con el temario en el orden en el que allí se estudia, pero por
 * dentro funciona como una aplicación de idiomas: cada curso son unas pocas
 * **unidades** cortas, de las que se hacen en tres minutos con la guitarra en
 * las manos. Una unidad larga se abandona a la mitad; cinco cortas
 * se terminan.
 *
 * Aquí no hay preguntas escritas: una unidad dice **de qué va** y quién genera
 * sus ejercicios es `lessons.ts` para la teoría, `ear.ts` para el oído y el
 * ejercicio de escala para lo que se toca. Así el contenido se calcula en la tonalidad de quien estudia y no
 * se desincroniza del resto del dominio. Lo que se cuenta al entrar en cada
 * unidad tampoco está aquí, sino en `presentaciones.ts`: el temario lo lee todo
 * el que lee el avance, y ese texto solo lo pintan dos pantallas.
 *
 * El orden importa y no es decorativo: cada curso solo usa lo que ya se ha
 * explicado antes. Las funciones armónicas van después de los grados porque no
 * se puede hablar de dominante sin saber qué es el quinto.
 */

import type { ArpegioId } from './arpegios';
import type { EarKind } from './ear';
import type { LessonId } from './lessons';
import type { ScaleId } from './scales';

export type GradeId = 'elemental' | 'profesional';

export interface Grade {
  readonly id: GradeId;
  readonly name: string;
  /** Qué se saca de este grado, en una frase. */
  readonly summary: string;
}

export const GRADES: readonly Grade[] = [
  {
    id: 'elemental',
    name: 'Grado Elemental',
    summary: 'Lenguaje musical: leer notas y ritmo, escalas, intervalos, tonalidades y acordes.',
  },
  {
    id: 'profesional',
    name: 'Grado Profesional',
    summary: 'Armonía: funciones, cadencias, enlace, séptimas, modulación, cromatismo y modos.',
  },
];

/**
 * De qué tipo es una unidad.
 *
 * `theory` se contesta con el ratón, `ear` con el oído y `play` con la guitarra.
 * Un curso mezcla las tres a propósito: saber que el quinto grado es dominante,
 * reconocerlo cuando suena y encontrarlo en el mástil son tres cosas distintas,
 * y esta aplicación existe por las dos últimas.
 *
 * El oído se añadió el último y es el que faltaba: sin él, todo lo que se
 * aprendía aquí daba por hecho que ya sabías cómo suena lo que estabas
 * estudiando. Y es lo que hace falta para lo que la aplicación hace de verdad:
 * si el motor de croma dice «Am» y no sabes si suena a Am, no puedes corregirlo
 * cuando se equivoca.
 */
export type UnitKind = 'theory' | 'ear' | 'play';

interface BaseUnit {
  /**
   * El nombre fijo con el que el avance la guarda. **No dice el curso**: se
   * conservan aunque la unidad cambie de sitio, porque renombrarlo borraría lo
   * hecho de quien ya la pasó.
   */
  readonly id: string;
  readonly title: string;
  /** Cuánto suma al terminarla. */
  readonly xp: number;
}

export interface TheoryUnit extends BaseUnit {
  readonly kind: 'theory';
  /** De dónde salen las preguntas. */
  readonly lesson: LessonId;
}

export interface EarUnit extends BaseUnit {
  readonly kind: 'ear';
  /** Qué se pregunta: la especie, el grado o la cadencia. */
  readonly ear: EarKind;
}

/**
 * Una unidad de tocar: una escala **o** un arpegio, y nunca las dos.
 *
 * Las dos se tocan igual —notas sueltas, una detrás de otra, que el motor
 * monofónico sabe verificar— y por eso son la misma clase de unidad, con el mismo
 * icono, los mismos 35 XP y el mismo repaso de la nota que costó. Lo que cambia es
 * de dónde salen las notas. El campo que no se usa va como `undefined` en el tipo
 * para que preguntar por él compile y diga «no»: `unit.scaleId === 'major'` sigue
 * valiendo en cualquier unidad de tocar.
 */
export type PlayUnit = PlayScaleUnit | PlayArpegioUnit;

export interface PlayScaleUnit extends BaseUnit {
  readonly kind: 'play';
  /** Qué escala hay que tocar, subiendo y bajando, validada por el micro. */
  readonly scaleId: ScaleId;
  readonly arpegio?: undefined;
}

export interface PlayArpegioUnit extends BaseUnit {
  readonly kind: 'play';
  /** Qué arpegio hay que tocar, acorde a acorde y de abajo arriba (`arpegios.ts`). */
  readonly arpegio: ArpegioId;
  readonly scaleId?: undefined;
}

export type Unit = TheoryUnit | EarUnit | PlayUnit;

export interface Course {
  readonly id: string;
  readonly grade: GradeId;
  /** El curso dentro del grado: 1 a 4 en Elemental, 1 a 6 en Profesional. */
  readonly year: number;
  readonly title: string;
  readonly summary: string;
  readonly units: readonly Unit[];
}

/**
 * Lo que suma una unidad, y por qué no valen lo mismo.
 *
 * Contestar leyendo es lo más barato. Reconocer de oído cuesta más —hay que
 * haberlo oído antes, no basta con haberlo entendido— y tocarlo es lo que más,
 * porque además hay que encontrarlo en el mástil.
 */
const THEORY_XP = 20;
const EAR_XP = 25;
const PLAY_XP = 35;

function theory(id: string, title: string, lesson: LessonId): TheoryUnit {
  return { id, title, kind: 'theory', lesson, xp: THEORY_XP };
}

function ear(id: string, title: string, kind: EarKind): EarUnit {
  return { id, title, kind: 'ear', ear: kind, xp: EAR_XP };
}

function play(id: string, title: string, scaleId: ScaleId): PlayUnit {
  return { id, title, kind: 'play', scaleId, xp: PLAY_XP };
}

/** Un arpegio vale lo que una escala: también se encuentra en el mástil y se toca. */
function arpegio(id: string, title: string, cual: ArpegioId): PlayUnit {
  return { id, title, kind: 'play', arpegio: cual, xp: PLAY_XP };
}

/**
 * Los diez cursos, en el orden del conservatorio.
 *
 * El Elemental sigue a **Lenguaje Musical**: primero cómo se escribe el sonido
 * —notas, la escala mayor, claves, figuras y compás—, luego los intervalos, la
 * frase y las armaduras, después el modo menor con las demás escalas, y al final
 * los acordes. El Profesional sigue a **Armonía**: funciones y cadencias,
 * inversiones y enlace, las séptimas, dominantes secundarias, modulación e
 * intercambio modal, cromatismo y armonía moderna, y los modos como cierre.
 *
 * Antes el Elemental empezaba por los grados, que es empezar por el tejado: no
 * se puede contar «el quinto grado» sin saber qué es una escala ni medir una
 * tercera sin saber qué es un semitono. Y había seis unidades que repetían la
 * lección de otra —los «repaso», «el sustituto tritonal», «la mayor, otra vez» y
 * «escribirlas sin confundirlas»—: prometían algo nuevo y daban lo mismo. Las
 * cinco primeras se fueron, porque repasar ya lo hace `/aprender/repaso` con lo
 * que de verdad se falló; la última se quedó con lección propia, la séptima de
 * dominante y su cifrado, que es lo que su título prometía.
 *
 * Las escalas que no son de conservatorio —pentatónicas, blues— se quedan,
 * porque esta aplicación es para tocar, y **se tocan detrás de la teoría que las
 * explica**: antes la pentatónica mayor se tocaba en 2.º y su teoría llegaba en
 * 4.º, y la menor armónica se explicaba en 3.º del Elemental y se tocaba en 1.º
 * del Profesional. Lo mismo con lo que llegó después: el lenguaje del músico
 * moderno, la armonía que faltaba, la composición, la forma, la guitarra y el
 * jazz van cada uno detrás de lo que usan, no al final de su curso.
 *
 * **Ningún curso nuevo**: siguen siendo los cuatro y los seis del conservatorio,
 * y lo nuevo se reparte entre ellos. Por eso 2.º del Profesional se queda en
 * seis unidades: lo que llenaría el hueco es de un curso posterior y llegaría
 * antes de lo que necesita.
 *
 * **Los cursos de acordes también se tocan**: de 4.º del Elemental a 4.º del
 * Profesional no había nada que hacer con la guitarra, porque tocar un acorde
 * entero lo valida el croma y el croma falla con una guitarra de verdad. Se tocan
 * **arpegiados** —notas sueltas, que el motor monofónico sí oye—, cada uno detrás
 * de la teoría y del oído de lo que arpegia.
 */
export const COURSES: readonly Course[] = [
  {
    id: 'elemental-1',
    grade: 'elemental',
    year: 1,
    title: 'El sonido escrito',
    summary:
      'Cómo se llaman las notas, la escala mayor que sale de ellas, dónde van en el pentagrama, cómo se mide el tiempo y cómo se dice si suenan fuerte o suave, unidas o separadas.',
    // La escala mayor sube aquí desde 2.º: solo pide tono y semitono, y así el
    // primer curso tiene algo que tocar y no solo que leer.
    units: [
      theory('e1-notas', 'Las notas y sus alteraciones', 'notas'),
      theory('e2-escala-mayor', 'Cómo se construye la escala mayor', 'escalaMayor'),
      play('e1-escala', 'La escala mayor, entera', 'major'),
      theory('e1-claves', 'El pentagrama y las claves', 'claves'),
      theory('e1-ritmo', 'Figuras, silencios y compás', 'ritmo'),
      // Pegada a las figuras, que es lo único que pregunta: la síncopa, el
      // tresillo y el seis por ocho se oyen en 2.º, con el compás simple ya oído.
      ear('e1-oido-ritmo', 'Dictado rítmico: qué ritmo sonó', 'rhythm'),
      theory('e2-sincopa', 'Síncopa, contratiempo y anacrusa', 'sincopa'),
      theory('e3-compuesto', 'Tresillo, swing y compás compuesto', 'compuesto'),
      // Detrás de figuras y compás, que es sobre lo que se escriben sus signos, y
      // al final y no pegada a `e1-ritmo`: así las tres de ritmo van seguidas.
      theory('e1-expresion', 'Dinámica, articulación y agógica', 'expresion'),
    ],
  },
  {
    id: 'elemental-2',
    grade: 'elemental',
    year: 2,
    title: 'Intervalos, frases y armaduras',
    summary:
      'Cómo se mide la distancia entre dos notas, cómo se hace una frase con ellas y qué alteraciones lleva cada tonalidad.',
    // El dictado va detrás de los intervalos, porque una melodía son intervalos
    // seguidos; la frase y el periodo, juntos, porque el segundo es dos de la
    // primera. Las armaduras cierran el curso y abren el siguiente: la relativa
    // es la puerta del modo menor.
    units: [
      theory('e2-intervalos', 'Medir un intervalo', 'intervalos'),
      ear('e2-oido-intervalos', 'Reconocer intervalos de oído', 'interval'),
      ear('e2-oido-melodia', 'Dictado melódico: qué notas sonaron', 'melody'),
      // El otro dictado, junto al melódico: lo que se sale del pulso, que la teoría
      // de 1.º explica y aquí se oye un curso después del ritmo simple.
      ear('e2-oido-sincopa', 'Síncopa, tresillo y 6/8, de oído', 'syncopation'),
      theory('e2-motivo-y-frase', 'Motivo y frase', 'motivoYFrase'),
      theory('e3-periodo-y-forma', 'Periodo y forma de canción', 'periodoYForma'),
      theory('e3-rueda', 'Armaduras y círculo de quintas', 'circle'),
    ],
  },
  {
    id: 'elemental-3',
    grade: 'elemental',
    year: 3,
    title: 'El modo menor y otras escalas',
    summary:
      'Las tres escalas menores, la cromática, las pentatónicas y el blues, primero cómo se hacen, luego tocadas y oídas, y las formas clásicas, de la binaria al rondó.',
    // Cada escala se toca detrás de su teoría: las tres menores detrás de
    // `e3-menores`, y las pentatónicas y el blues detrás de `e4-escalas`, que
    // necesita la relativa y por eso no puede ir antes que las menores.
    units: [
      theory('e3-menores', 'Las tres escalas menores', 'escalasMenores'),
      play('e2-menor', 'La escala menor natural', 'naturalMinor'),
      play('p6-armonica', 'La escala menor armónica, la de la sensible', 'harmonicMinor'),
      play('e3-melodica', 'La escala menor melódica, subiendo', 'melodicMinor'),
      theory('e3-cromatica', 'Escala cromática, de tonos y enarmonía', 'cromatica'),
      theory('e4-escalas', 'Pentatónicas y blues', 'scales'),
      play('e3-pentatonica', 'La pentatónica mayor', 'majorPentatonic'),
      play('e4-pentatonica', 'La pentatónica menor', 'minorPentatonic'),
      play('e4-blues', 'La de blues, con su quinta bemol', 'blues'),
      play('e3-blues-mayor', 'El blues mayor, con la tercera de paso', 'majorBlues'),
      // Detrás de todas las que pregunta, explicadas y ya tocadas.
      ear('e3-oido-escalas', 'Qué escala ha sonado', 'scales'),
      // Detrás del periodo (2.º) y de las menores: la binaria se va a la
      // dominante en mayor y a la relativa mayor en menor, y eso pide las dos.
      theory('e3-formas-clasicas', 'Binaria, ternaria, rondó y variaciones', 'formasClasicas'),
    ],
  },
  {
    id: 'elemental-4',
    grade: 'elemental',
    year: 4,
    title: 'Los acordes de la tonalidad',
    summary:
      'Tríadas, los siete grados y su cifrado, la relativa y la vecina de oído, los esquemas del pop, cómo armonizar y transportar una canción, y el CAGED por el mástil.',
    units: [
      theory('e2-calidades', 'Las cuatro especies de tríada', 'qualities'),
      ear('e2-repaso', 'Distinguirlas de oído', 'quality'),
      theory('e1-grados', 'Los grados y su cifrado', 'degrees'),
      ear('e1-oido', 'Reconocer el I, el IV y el V', 'degree'),
      // Los mismos tres acordes, ahora en el mástil: detrás de los grados, que es
      // lo que los nombra, y de su oído. Es la primera vez que se toca un acorde.
      arpegio('e4-arpegio-tonales', 'El I, el IV y el V, arpegiados', 'tonales'),
      // Va aquí y no detrás de las armaduras: lo que se oye son acordes —el IV, el
      // bVII, la dominante del iv—, y sin tríadas ni grados no se puede contar.
      ear('e3-oido', 'La relativa y la vecina', 'circle'),
      theory('e4-cifrado', 'Cifrado americano y hoja de acordes', 'cifrado'),
      theory('e4-esquemas-pop', 'Los esquemas del pop', 'esquemasPop'),
      ear('e4-oido-esquemas', 'Los esquemas de siempre, de oído', 'progressions'),
      theory('e4-armonizar', 'Armonizar una melodía', 'armonizar'),
      theory('e4-transporte', 'Transporte y cejilla', 'transporte'),
      // Mueve con la cejilla formas de acorde que ya se conocen, así que va
      // detrás de las tríadas y del transporte, que es donde entra la cejilla.
      theory('e4-caged', 'El sistema CAGED', 'caged'),
    ],
  },
  {
    id: 'profesional-1',
    grade: 'profesional',
    year: 1,
    title: 'Funciones tonales y cadencias',
    summary:
      'Tónica, subdominante y dominante, cómo se termina una frase, las cadencias del modo menor, y cómo se analiza una canción con todo ello.',
    units: [
      theory('p1-funciones', 'Tónica, subdominante y dominante', 'functions'),
      ear('p1-oido', 'Qué papel hace el acorde', 'functions'),
      theory('p6-cadencias', 'Las cadencias', 'cadences'),
      ear('p6-oido', 'Si cierra o se queda colgada', 'cadence'),
      theory('p1-menor-andaluza', 'El modo menor y la cadencia andaluza', 'menorYAndaluza'),
      // Cierra el curso porque junta todo lo anterior —grados, funciones,
      // cadencias y el periodo de 2.º de Elemental— sobre una canción.
      theory('p1-analisis', 'Analizar una canción', 'analisis'),
    ],
  },
  {
    id: 'profesional-2',
    grade: 'profesional',
    year: 2,
    title: 'Inversiones y enlace de acordes',
    summary:
      'Qué nota va en el bajo, cómo se pasa de un acorde a otro y las notas de la melodía que no son del acorde.',
    units: [
      theory('p2-inversiones', 'Estado fundamental e inversiones', 'inversiones'),
      ear('p2-oido-inversiones', 'Qué nota va en el bajo', 'inversions'),
      arpegio('p2-arpegio-inversiones', 'La tónica en sus tres posiciones', 'inversiones'),
      theory('p2-enlaces', 'El enlace de acordes', 'enlaces'),
      theory('p2-notas-extranas', 'Notas extrañas', 'notasExtranas'),
      theory('p2-pedal', 'Nota pedal y acordes con barra', 'pedal'),
    ],
  },
  {
    id: 'profesional-3',
    grade: 'profesional',
    year: 3,
    title: 'Acordes de séptima',
    summary:
      'La cuarta nota del acorde, la séptima de dominante, las cuatríadas de la tonalidad y las progresiones por quintas.',
    units: [
      theory('p2-cuatriadas', 'Las especies de séptima', 'sevenths'),
      theory('p2-cifrado', 'La séptima de dominante', 'septimaDominante'),
      ear('p2-oido', 'Qué añade la séptima', 'sevenths'),
      ear('p3-oido-especies', 'Las cuatro especies de séptima, de oído', 'seventhKinds'),
      // Detrás de oírlas: se toca la nota que separa una especie de otra.
      arpegio('p3-arpegio-septimas', 'maj7, 7 y m7, arpegiadas', 'septimas'),
      theory(
        'p3-cuatriadas-diatonicas',
        'Las cuatríadas de la tonalidad y el ii–V–I',
        'cuatriadasDiatonicas',
      ),
      arpegio('p3-arpegio-ii-v-i', 'El ii–V–I, arpegiado', 'ii-v-i'),
      theory('p3-quintas', 'Progresiones por quintas y secuencias', 'quintas'),
    ],
  },
  {
    id: 'profesional-4',
    grade: 'profesional',
    year: 4,
    title: 'Dominantes secundarias y modulación',
    summary:
      'Cómo se tonicaliza un grado, cómo se pasa de una tonalidad a otra y qué se toma prestado del modo paralelo.',
    // El intercambio modal va antes que los modos (6.º) porque toma del modo
    // paralelo, el menor o el mayor de la misma tónica, que se tiene desde el
    // Elemental. La plagal del rock va detrás de él: su bVII es un préstamo, y
    // la lección lo pregunta por la homónima.
    units: [
      theory('p4-secundarias', 'Dominantes secundarias', 'secundarias'),
      ear('p4-oido-secundarias', 'Si llega con su propia dominante', 'secondary'),
      arpegio('p4-arpegio-secundaria', 'El V/V y su resolución, arpegiados', 'secundaria'),
      theory('p4-modulacion', 'Modular a los tonos vecinos', 'modulacion'),
      theory('p3-prestados', 'Intercambio modal', 'borrowed'),
      ear('p3-oido', 'Si el acorde es de casa o viene de fuera', 'borrowed'),
      theory('p1-plagal-rock', 'IV–I y el rock: la plagal y el bVII', 'plagalRock'),
    ],
  },
  {
    id: 'profesional-5',
    grade: 'profesional',
    year: 5,
    title: 'Cromatismo y armonía moderna',
    summary:
      'La napolitana y las sextas aumentadas, las sustituciones, las tensiones, la escala de tonos, los disminuidos y la modulación cromática.',
    // Rearmonizar usa las tres herramientas: la sustitución, el préstamo y la
    // dominante secundaria, y la primera se estudia aquí. Los intervalos
    // compuestos van pegados a las tensiones, que es para lo que sirven.
    units: [
      theory('p5-napolitana', 'La sexta napolitana y la sexta aumentada', 'cromaticos'),
      theory('p4-sustituciones', 'Sustituciones', 'substitutions'),
      ear('p4-oido', 'Si es el acorde o el que hace su papel', 'substitutions'),
      theory('p4-rearmonizar', 'Rearmonizar una melodía', 'rearmonizar'),
      theory('e4-compuestos', 'Intervalos compuestos', 'compuestos'),
      theory('p5-tensiones', 'Tensiones y notas añadidas', 'tensiones'),
      play('p5-tonos', 'La escala de tonos, sin un solo semitono', 'wholeTone'),
      // Los disminuidos, detrás de las tensiones: leen la séptima disminuida como
      // un V7b9 sin fundamental, y la b9 se explica allí. La modulación
      // cromática, detrás de los dos: usa las cuatro tónicas de la séptima
      // disminuida y la sexta alemana de `p5-napolitana`.
      theory('p5-disminuidos', 'Los acordes disminuidos', 'disminuidos'),
      theory('p5-modulacion-cromatica', 'Modulación cromática y enarmónica', 'modulacionCromatica'),
    ],
  },
  {
    id: 'profesional-6',
    grade: 'profesional',
    year: 6,
    title: 'Los modos',
    summary:
      'Las mismas notas empezando por otro sitio, lo que eso cambia, los cinco tocados, la escala de cada acorde y el jazz.',
    units: [
      theory('p5-modos', 'Los siete modos', 'modes'),
      ear('p5-oido', 'Con sensible y sin ella', 'modes'),
      play('p5-dorico', 'El dórico, el menor menos triste', 'dorian'),
      play('p5-frigio', 'El frigio, con el semitono de arriba', 'phrygian'),
      play('p3-mixolidio', 'El mixolidio, de donde sale el bVII', 'mixolydian'),
      play('p6-lidio', 'El lidio, el mayor con la cuarta que sube', 'lydian'),
      play('p6-locrio', 'El locrio, sobre una tónica disminuida', 'locrian'),
      // Detrás de los cinco tocados: se oyen enteros, como se acaban de tocar.
      ear('p6-oido-modos', 'Los modos enteros, de oído', 'modeScales'),
      // Detrás de los siete modos, ya tocados, porque los pone uno sobre cada
      // cuatríada; y el jazz cierra el temario: usa el ii–V, las secundarias y la
      // escala de cada acorde.
      theory('p6-acorde-escala', 'La escala de cada acorde', 'acordeEscala'),
      theory('p6-jazz', 'El jazz: turnarounds, ii–V y blues', 'jazz'),
    ],
  },
];

/** Todas las unidades en el orden en el que se estudian. */
export const UNIT_ORDER: readonly string[] = COURSES.flatMap((course) =>
  course.units.map((unit) => unit.id),
);

export function findUnit(id: string): { course: Course; unit: Unit } | null {
  for (const course of COURSES) {
    const unit = course.units.find((candidate) => candidate.id === id);
    if (unit !== undefined) {
      return { course, unit };
    }
  }
  return null;
}

/** Cuánto XP se puede sacar en total. Sirve para pintar el avance global. */
export const TOTAL_XP: number = COURSES.reduce(
  (total, course) => total + course.units.reduce((sum, unit) => sum + unit.xp, 0),
  0,
);
