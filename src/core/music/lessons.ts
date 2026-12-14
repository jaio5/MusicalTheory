/**
 * Teoría para aprender tocando, no leyendo.
 *
 * Cada lección se genera desde la tonalidad en la que estés, así que las
 * preguntas hablan de los acordes que tienes debajo de los dedos ahora mismo y
 * no de un Do mayor de libro. Todo se calcula: aquí no hay respuestas escritas
 * a mano que se puedan desincronizar del resto del dominio.
 *
 * Una lección nueva se cablea en dos sitios: aquí, en `BUILDERS`, para el repaso
 * y el simulacro, que mezclan todo el temario; y en `lecciones/a-pedir.ts`, por
 * donde la pide sola la pantalla de su unidad (adr/0199). Si falta en cualquiera
 * de los dos, no compila.
 */

import { leccionRepartida } from './baraja';
import type { KeyMode } from './keys';
import { LECCIONES_DE_ARMONIA } from './lecciones/armonia';
import { LECCIONES_DE_ARMONIA_2 } from './lecciones/armonia-2';
import { LECCIONES_DE_ARMONIA_3 } from './lecciones/armonia-3';
import { LECCIONES_DE_COMPOSICION } from './lecciones/composicion';
import { LECCIONES_DE_FORMA_Y_GUITARRA } from './lecciones/forma-y-guitarra';
import { LECCIONES_DE_LENGUAJE } from './lecciones/lenguaje';
import { LECCIONES_DE_LENGUAJE_MODERNO } from './lecciones/lenguaje-moderno';
import { LECCIONES_PRIMERAS } from './lecciones/primeras';
import { amalgamaLesson } from './lecciones/amalgama-y-cambios-de-compas';
import { analisisArmonicoCoral } from './lecciones/analisis-armonico-coral';
import { enarmoniasLesson } from './lecciones/enarmonias';
import { estilos } from './lecciones/estilos';
import { formaSonata } from './lecciones/forma-sonata';
import { formasDeVariacionYRondo } from './lecciones/formas-de-variacion-y-rondo';
import { gruposArtificialesLesson } from './lecciones/grupos-artificiales';
import { intervalosAlteradosLesson } from './lecciones/intervalos-alterados';
import { clavesYTransporteLesson } from './lecciones/claves-y-transporte';
import { lasSieteClavesLesson } from './lecciones/las-siete-claves';
import { ornamentosLesson } from './lecciones/ornamentos';
import { texturas } from './lecciones/texturas';
import type { PitchClass } from './notes';
import type { PentagramaDibujado } from './pentagrama';

export type LessonId =
  | 'degrees'
  | 'qualities'
  | 'circle'
  | 'borrowed'
  | 'scales'
  | 'functions'
  | 'sevenths'
  | 'substitutions'
  | 'modes'
  | 'cadences'
  // Lenguaje Musical, en `lecciones/lenguaje.ts`.
  | 'notas'
  | 'claves'
  | 'ritmo'
  | 'escalaMayor'
  | 'intervalos'
  | 'escalasMenores'
  // Armonía, en `lecciones/armonia.ts`.
  | 'inversiones'
  | 'enlaces'
  | 'septimaDominante'
  | 'secundarias'
  | 'modulacion'
  | 'cromaticos'
  // El lenguaje del músico moderno, en `lecciones/lenguaje-moderno.ts`.
  | 'cifrado'
  | 'sincopa'
  | 'compuesto'
  | 'transporte'
  | 'cromatica'
  | 'compuestos'
  // La armonía que faltaba, en `lecciones/armonia-2.ts`.
  | 'notasExtranas'
  | 'menorYAndaluza'
  | 'cuatriadasDiatonicas'
  | 'quintas'
  | 'pedal'
  | 'tensiones'
  // Pop y composición, en `lecciones/composicion.ts`.
  | 'esquemasPop'
  | 'plagalRock'
  | 'motivoYFrase'
  | 'periodoYForma'
  | 'armonizar'
  | 'rearmonizar'
  // Armonía avanzada y jazz, en `lecciones/armonia-3.ts`.
  | 'acordeEscala'
  | 'disminuidos'
  | 'modulacionCromatica'
  | 'jazz'
  // Expresión, forma, análisis y CAGED, en `lecciones/forma-y-guitarra.ts`.
  | 'expresion'
  | 'formasClasicas'
  | 'analisis'
  | 'caged'
  // Lo que faltaba de Lenguaje Musical, un fichero cada una en `lecciones/`.
  | 'intervalosAlterados'
  | 'sieteClaves'
  | 'amalgama'
  | 'gruposArtificiales'
  | 'enarmonias'
  | 'ornamentos'
  | 'clavesYTransporte'
  // Análisis de 5.º y 6.º del Profesional, también un fichero cada una.
  | 'texturas'
  | 'variacionYRondo'
  | 'formaSonata'
  | 'analisisCoral'
  | 'estilos';

export interface Lesson {
  readonly id: LessonId;
  readonly title: string;
  /** De qué va, en una frase. */
  readonly summary: string;
}

export const LESSONS: readonly Lesson[] = [
  {
    id: 'degrees',
    title: 'Los grados y su cifrado',
    summary: 'Los siete acordes que salen de una tonalidad, cómo se cifran y cuáles la sostienen.',
  },
  {
    id: 'qualities',
    title: 'Las especies de tríada',
    summary:
      'Cómo se apila un acorde por terceras, y por qué sale mayor, menor, disminuido o aumentado.',
  },
  {
    id: 'circle',
    title: 'Armaduras y círculo de quintas',
    summary:
      'El orden de las alteraciones, la tonalidad por su armadura, las vecinas y la relativa.',
  },
  {
    id: 'borrowed',
    title: 'Intercambio modal',
    summary: 'Los acordes que se toman del modo paralelo, el de la misma tónica.',
  },
  {
    id: 'scales',
    title: 'Pentatónicas y blues',
    summary: 'Las escalas sin semitonos, la nota de blues y cuál va encima de cada tonalidad.',
  },
  {
    id: 'functions',
    title: 'Funciones armónicas',
    summary: 'Reposo, salida y tensión: qué hace cada grado, no solo cómo se llama.',
  },
  {
    id: 'sevenths',
    title: 'Las especies de séptima',
    summary:
      'Lo que añade la séptima, cómo se cifra cada especie y por qué cada una lo cambia distinto.',
  },
  {
    id: 'substitutions',
    title: 'Sustituciones',
    summary: 'Por qué un acorde puede ir donde iría otro, y cuándo no.',
  },
  {
    id: 'modes',
    title: 'Los siete modos',
    summary: 'Las mismas notas empezando por otro sitio, y la nota que distingue a cada uno.',
  },
  {
    id: 'cadences',
    title: 'Cadencias',
    summary: 'Perfecta, imperfecta, plagal, semicadencia y rota: cómo se cierra una frase, o no.',
  },
  {
    id: 'notas',
    title: 'Las notas',
    summary: 'Los siete nombres, las alteraciones, el tono y el semitono.',
  },
  {
    id: 'claves',
    title: 'El pentagrama y las claves',
    summary: 'Dónde cae cada nota según la clave.',
  },
  {
    id: 'ritmo',
    title: 'Figuras y compás',
    summary: 'Cuánto dura cada figura y cómo las agrupa el compás.',
  },
  {
    id: 'escalaMayor',
    title: 'La escala mayor',
    summary: 'Su fórmula de tonos y semitonos, y el nombre de cada grado.',
  },
  {
    id: 'intervalos',
    title: 'Intervalos',
    summary: 'Cómo se mide la distancia entre dos notas y cómo se invierte.',
  },
  {
    id: 'escalasMenores',
    title: 'Las escalas menores',
    summary: 'Natural, armónica y melódica: qué sube cada una y por qué.',
  },
  {
    id: 'inversiones',
    title: 'Inversiones',
    summary: 'Qué nota va en el bajo y cómo se cifra.',
  },
  {
    id: 'enlaces',
    title: 'Enlace de acordes',
    summary: 'Cómo se mueven las voces de un acorde al siguiente.',
  },
  {
    id: 'septimaDominante',
    title: 'La séptima de dominante',
    summary: 'Su tritono, su resolución y sus inversiones.',
  },
  {
    id: 'secundarias',
    title: 'Dominantes secundarias',
    summary: 'El V de otro grado, y hacia dónde resuelve.',
  },
  {
    id: 'modulacion',
    title: 'Modulación',
    summary: 'Cambiar de tónica a una tonalidad vecina por un acorde pivote.',
  },
  {
    id: 'cromaticos',
    title: 'Napolitana y sexta aumentada',
    summary: 'Los acordes alterados que preparan la dominante.',
  },
  {
    id: 'cifrado',
    title: 'Cifrado americano y hoja de acordes',
    summary: 'Cómo se lee un acorde escrito en letra —m, dim, 7, maj7, la barra— y qué grado es.',
  },
  {
    id: 'sincopa',
    title: 'Síncopa, contratiempo y anacrusa',
    summary: 'Qué parte del pulso suena y cuál calla, y por qué el rasgueo pop empuja.',
  },
  {
    id: 'compuesto',
    title: 'Tresillo, swing y compás compuesto',
    summary: 'Cuando la parte se divide en tres: 6/8, 12/8, el tresillo, el swing y el shuffle.',
  },
  {
    id: 'transporte',
    title: 'Transporte y cejilla',
    summary: 'Mover una canción de tono, a mano o con la cejilla, sin cambiar sus grados.',
  },
  {
    id: 'cromatica',
    title: 'Escala cromática, de tonos y enarmonía',
    summary: 'Los doce semitonos, la escala de seis tonos y qué nombre lleva cada nota.',
  },
  {
    id: 'compuestos',
    title: 'Intervalos compuestos',
    summary: 'La novena, la undécima y la decimotercera: intervalos que pasan de la octava.',
  },
  {
    id: 'notasExtranas',
    title: 'Notas extrañas',
    summary: 'Las notas que suenan sobre un acorde sin ser suyas, y cómo se llama cada una.',
  },
  {
    id: 'menorYAndaluza',
    title: 'El modo menor y la cadencia andaluza',
    summary: 'Los acordes del menor, el V de la armónica y las cadencias andaluza y frigia.',
  },
  {
    id: 'cuatriadasDiatonicas',
    title: 'Las cuatríadas de la tonalidad y el ii–V–I',
    summary: 'La séptima de cada grado, en mayor y en menor, y el ii–V–I con séptimas.',
  },
  {
    id: 'quintas',
    title: 'Progresiones por quintas y secuencias',
    summary: 'El bajo que cae por quintas, el círculo diatónico y su quinta disminuida.',
  },
  {
    id: 'pedal',
    title: 'Nota pedal y acordes con barra',
    summary: 'La nota que se queda en el bajo, y cuándo un acorde con barra no es una inversión.',
  },
  {
    id: 'tensiones',
    title: 'Tensiones y notas añadidas',
    summary: 'add9, sexta, sus2 y sus4, y la 9.ª, la 11.ª y la 13.ª sobre la dominante.',
  },
  {
    id: 'esquemasPop',
    title: 'Los esquemas del pop',
    summary: 'Los bucles de acordes que más se repiten en el pop y el blues, en tu tonalidad.',
  },
  {
    id: 'plagalRock',
    title: 'IV–I y el rock: la plagal y el bVII',
    summary:
      'Cómo cierra el rock sin sensible: la plagal, el bVII, el doble plagal y el mixolidio.',
  },
  {
    id: 'motivoYFrase',
    title: 'Motivo y frase',
    summary: 'De qué está hecha una melodía: un motivo que se repite, se varía y forma frases.',
  },
  {
    id: 'periodoYForma',
    title: 'Periodo y forma de canción',
    summary: 'Cómo se juntan las frases en un periodo y las secciones en una canción.',
  },
  {
    id: 'armonizar',
    title: 'Armonizar una melodía',
    summary: 'Qué acorde poner debajo de una melodía, nota a nota y tiempo a tiempo.',
  },
  {
    id: 'rearmonizar',
    title: 'Rearmonizar una melodía',
    summary: 'Cambiar el acorde de una melodía que no se toca, sin que choque con ella.',
  },
  {
    id: 'acordeEscala',
    title: 'La escala de cada acorde',
    summary: 'Qué modo suena sobre cada cuatríada de la tonalidad y qué nota lo distingue.',
  },
  {
    id: 'disminuidos',
    title: 'Los acordes disminuidos',
    summary:
      'La séptima disminuida como dominante sin fundamental, los disminuidos de paso y por qué solo hay tres.',
  },
  {
    id: 'modulacionCromatica',
    title: 'Modulación cromática y enarmónica',
    summary:
      'Modular por una nota alterada, por un acorde que se reescribe y de golpe, como en el pop.',
  },
  {
    id: 'jazz',
    title: 'El jazz: turnarounds, ii–V y blues',
    summary: 'Los turnarounds, el ii–V relacionado, las dominantes extendidas y el blues de jazz.',
  },
  {
    id: 'expresion',
    title: 'Dinámica, articulación y agógica',
    summary: 'Fuerte o suave, unidas o separadas, frenando o volviendo a tempo.',
  },
  {
    id: 'formasClasicas',
    title: 'Binaria, ternaria, rondó y variaciones',
    summary: 'Las formas clásicas y lo que tienen de ellas las canciones.',
  },
  {
    id: 'analisis',
    title: 'Analizar una canción',
    summary: 'Tonalidad, grados, funciones, cadencias y forma de una progresión.',
  },
  {
    id: 'caged',
    title: 'El sistema CAGED',
    summary: 'Las cinco formas abiertas, movidas con cejilla por todo el mástil.',
  },
  {
    id: 'intervalosAlterados',
    title: 'Intervalos aumentados y disminuidos',
    summary:
      'Un semitono más o menos que el justo, el mayor o el menor, cómo se invierten, cuándo suenan igual y cómo se amplían.',
  },
  {
    id: 'sieteClaves',
    title: 'Las siete claves',
    summary: 'Sol, las dos de fa y las cuatro de do: qué nota da cada una y quién la lee.',
  },
  {
    id: 'amalgama',
    title: 'Amalgama y cambios de compás',
    summary:
      'Compases de pulsos desiguales, como el 5/8 y el 7/8, y cómo se pasa de un compás a otro con su equivalencia.',
  },
  {
    id: 'gruposArtificiales',
    title: 'Los grupos artificiales',
    summary:
      'Dosillo, tresillo, cuatrillo, quintillo y seisillo: más o menos figuras de las que caben.',
  },
  {
    id: 'enarmonias',
    title: 'Tonalidades enarmónicas',
    summary: 'Las tonalidades que suenan igual con otras letras, y las notas con doble alteración.',
  },
  {
    id: 'ornamentos',
    title: 'Los ornamentos',
    summary:
      'Apoyatura, acciacatura, mordente, trino y grupeto, escritos con las notas de tu escala.',
  },
  {
    id: 'clavesYTransporte',
    title: 'Las claves que faltan y el transporte',
    summary:
      'Do en 1.ª, do en 2.ª y fa en 3.ª, el transporte escrito y cambiando de clave, y los instrumentos transpositores.',
  },
  {
    id: 'texturas',
    title: 'Las texturas',
    summary:
      'Cuántas líneas suenan y qué relación hay entre ellas: monodia, homofonía y polifonía.',
  },
  {
    id: 'variacionYRondo',
    title: 'Variaciones, rondó y lied',
    summary: 'Qué se varía en un tema, dónde vuelve el estribillo y cómo se reconoce cada forma.',
  },
  {
    id: 'formaSonata',
    title: 'La forma sonata',
    summary: 'Exposición, desarrollo y reexposición, adónde va el segundo tema y la sonatina.',
  },
  {
    id: 'analisisCoral',
    title: 'El análisis armónico de un coral',
    summary: 'Cifrar cada acorde, encontrar las cadencias, las notas extrañas y la modulación.',
  },
  {
    id: 'estilos',
    title: 'Barroco, Clasicismo y Romanticismo',
    summary: 'Los rasgos de forma, textura y armonía que dicen de qué estilo es una obra.',
  },
];

export interface Choice {
  readonly text: string;
  readonly correct: boolean;
}

export interface Exercise {
  readonly prompt: string;
  readonly choices: readonly Choice[];
  /** Por qué la buena es la buena. Se enseña después de contestar. */
  readonly why: string;
  /**
   * Lo que hay que leer dibujado, si la pregunta es de leer: una clave, sus
   * notas y su armadura. Son datos y no un dibujo —lo pinta `ui/Pentagrama`—,
   * y el enunciado no nombra lo que se dibuja: eso es lo que se pregunta.
   */
  readonly pentagrama?: PentagramaDibujado;
}

/** Lo que se explica antes de preguntar, en la tonalidad de quien lee. */
export interface LessonNotes {
  readonly points: readonly string[];
  readonly exercises: readonly Exercise[];
}

/** Cómo se escribe una lección: de la tonalidad a sus ideas y sus preguntas. */
export type ConstruirLeccion = (tonic: PitchClass, mode: KeyMode) => LessonNotes;

const BUILDERS: Readonly<Record<LessonId, ConstruirLeccion>> = {
  ...LECCIONES_PRIMERAS,
  ...LECCIONES_DE_LENGUAJE,
  ...LECCIONES_DE_ARMONIA,
  ...LECCIONES_DE_LENGUAJE_MODERNO,
  ...LECCIONES_DE_ARMONIA_2,
  ...LECCIONES_DE_COMPOSICION,
  ...LECCIONES_DE_ARMONIA_3,
  ...LECCIONES_DE_FORMA_Y_GUITARRA,
  intervalosAlterados: intervalosAlteradosLesson,
  sieteClaves: lasSieteClavesLesson,
  amalgama: amalgamaLesson,
  gruposArtificiales: gruposArtificialesLesson,
  enarmonias: enarmoniasLesson,
  ornamentos: ornamentosLesson,
  clavesYTransporte: clavesYTransporteLesson,
  texturas,
  variacionYRondo: formasDeVariacionYRondo,
  formaSonata,
  analisisCoral: analisisArmonicoCoral,
  estilos,
};

/**
 * La lección en tu tonalidad, con las opciones ya repartidas.
 *
 * El reparto se hace a la salida (`leccionRepartida`), y no en cada uno de los cien
 * ejercicios: escribirlos con la buena delante es lo que los hace legibles, y
 * quien lo haga mañana no tiene que acordarse de nada. La unidad, que pide su
 * lección sola, sale por el mismo reparto.
 */
export function lessonNotes(id: LessonId, tonic: PitchClass, mode: KeyMode): LessonNotes {
  return leccionRepartida(BUILDERS[id](tonic, mode));
}
