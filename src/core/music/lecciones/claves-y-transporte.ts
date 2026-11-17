/**
 * Las claves que faltan —do en 1.ª, do en 2.ª y fa en 3.ª— y el transporte
 * escrito, también cambiando de clave.
 *
 * Curso: 2.º de Profesional.
 * Asignatura: lenguaje. Destreza: teoria.
 * Fuente: programación de Lenguaje Musical del CPM Ana María Sánchez de Elda para
 * las Enseñanzas Profesionales (2024-25,
 * https://portal.edu.gva.es/conservatorioelda/wp-content/uploads/sites/1677/2024/11/LENGUAJE-MUSICAL-EP.pdf),
 * que pone en 2.º la «lectura de notas en las claves Do en 2ª y Fa en 3ª línea»
 * (pág. 22 del PDF) y, en la teoría, la transposición: «Transporte escrito»,
 * «Transporte escrito con cambio de clave (mental)» e «Instrumentos
 * transpositores» (pág. 23), con el «Uso de las diferencias» en la segunda
 * evaluación (pág. 26). La de do en 1.ª Elda la lee ya en 1.º (pág. 18); aquí se
 * explica con las otras dos porque es la que falta de las siete (adr/0176). El
 * Real Decreto 1577/2006 (anexo I, Lenguaje musical) pide el «conocimiento del
 * ámbito sonoro de las claves» (https://www.boe.es/buscar/act.php?id=BOE-A-2007-1221).
 *
 * Qué clave se usa para cada intervalo y qué son las diferencias es **oficio**: la
 * cuenta sale de la primera línea de cada clave, que es la de `las-siete-claves.ts`
 * y la de `pentagrama.ts`. Las siete claves y quién lee cada una ya se explican en
 * 3.º del Elemental (`e3-siete-claves`); aquí se leen las tres nuevas y se usan.
 *
 * Todo se escribe por letra (`spelling.ts`): el número del intervalo mueve la
 * letra y los semitonos ponen la alteración. Una tonalidad de llegada que pediría
 * dobles alteraciones no se pregunta: se salta al siguiente intervalo de la lista.
 */

import type { KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { lugarDelPaso } from '../pentagrama';
import { SCALES } from '../scales';
import {
  keyScale,
  keyTonic,
  letterAt,
  spellAt,
  spellScale,
  spelledName,
  spelledNote,
  type Letter,
  type SpelledNote,
} from '../spelling';
import { choices, scaleOf } from './comun';

/** Las tres claves de 2.º, con la letra de su primera línea. */
const NUEVAS: readonly { readonly nombre: string; readonly primeraLinea: Letter }[] = [
  { nombre: 'do en 1.ª', primeraLinea: 'C' },
  { nombre: 'do en 2.ª', primeraLinea: 'A' },
  { nombre: 'fa en 3.ª', primeraLinea: 'B' },
];

/** La primera línea de la clave de sol: de ella se cuenta lo que se mueve al cambiar de clave. */
const PRIMERA_DE_SOL: Letter = 'E';

/**
 * Lo que se lee una parte escrita en clave de sol si se lee en otra clave: las
 * letras se mueven lo que va de E a la primera línea de la nueva. La octava no
 * cuenta, que se ajusta a ojo.
 */
const POR_CAMBIO_DE_CLAVE: readonly {
  readonly clave: string;
  readonly primeraLinea: Letter;
  readonly cuanto: string;
}[] = [
  { clave: 'do en 4.ª', primeraLinea: 'D', cuanto: 'una segunda más baja' },
  { clave: 'do en 3.ª', primeraLinea: 'F', cuanto: 'una segunda más alta' },
  { clave: 'fa en 4.ª', primeraLinea: 'G', cuanto: 'una tercera más alta' },
  { clave: 'do en 1.ª', primeraLinea: 'C', cuanto: 'una tercera más baja' },
  { clave: 'do en 2.ª', primeraLinea: 'A', cuanto: 'una cuarta más alta' },
  { clave: 'fa en 3.ª', primeraLinea: 'B', cuanto: 'una cuarta más baja' },
];

interface Intervalo {
  readonly nombre: string;
  /** Letras que se mueve, sin contar la de partida: una segunda es 1. */
  readonly letras: number;
  readonly semitonos: number;
}

const SEGUNDA_MAYOR: Intervalo = { nombre: 'una segunda mayor', letras: 1, semitonos: 2 };
const TERCERA_MENOR: Intervalo = { nombre: 'una tercera menor', letras: 2, semitonos: 3 };
const TERCERA_MAYOR: Intervalo = { nombre: 'una tercera mayor', letras: 2, semitonos: 4 };
const CUARTA_JUSTA: Intervalo = { nombre: 'una cuarta justa', letras: 3, semitonos: 5 };
const QUINTA_JUSTA: Intervalo = { nombre: 'una quinta justa', letras: 4, semitonos: 7 };
const SEXTA_MAYOR: Intervalo = { nombre: 'una sexta mayor', letras: 5, semitonos: 9 };

/** Los transportes que se preguntan, subiendo y bajando. */
const TRANSPORTES: readonly { readonly intervalo: Intervalo; readonly sube: boolean }[] = [
  SEGUNDA_MAYOR,
  TERCERA_MENOR,
  CUARTA_JUSTA,
  TERCERA_MAYOR,
].flatMap((intervalo) => [
  { intervalo, sube: true },
  { intervalo, sube: false },
]);

/** Los que suenan más graves de lo que leen, y cuánto: se les escribe eso más agudo. */
const TRANSPOSITORES: readonly { readonly nombre: string; readonly intervalo: Intervalo }[] = [
  { nombre: 'Un clarinete en si bemol', intervalo: SEGUNDA_MAYOR },
  { nombre: 'Una trompa en fa', intervalo: QUINTA_JUSTA },
  { nombre: 'Un clarinete en la', intervalo: TERCERA_MENOR },
  { nombre: 'Un saxofón alto en mi bemol', intervalo: SEXTA_MAYOR },
];

/** La nota a ese intervalo, subiendo o bajando. */
function mover(nota: SpelledNote, intervalo: Intervalo, sube: boolean): SpelledNote {
  const sentido = sube ? 1 : -1;
  return spellAt(nota, sentido * intervalo.letras, sentido * intervalo.semitonos);
}

/** La escala de una tónica ya escrita, en el modo de quien estudia. */
function escalaDe(tonica: SpelledNote, mode: KeyMode): SpelledNote[] {
  return spellScale(tonica, SCALES[scaleOf(mode)].intervals);
}

/**
 * Si una tónica escrita es una tonalidad de verdad: que su escala no pida
 * dobles alteraciones. G# mayor llevaría F##, y no se escribe.
 */
function esTonalidad(tonica: SpelledNote, mode: KeyMode): boolean {
  return escalaDe(tonica, mode).every((nota) => Math.abs(nota.alter) <= 1);
}

/** Sostenidos en positivo y bemoles en negativo: la armadura en un número. */
function armaduraEnNumero(tonica: SpelledNote, mode: KeyMode): number {
  return escalaDe(tonica, mode).reduce((total, nota) => total + nota.alter, 0);
}

const CUANTAS = ['ninguna', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete'] as const;

/** «lleva dos sostenidos», «lleva un bemol», «no lleva alteraciones». */
function armaduraDicha(tonica: SpelledNote, mode: KeyMode): string {
  const firma = armaduraEnNumero(tonica, mode);
  const cuantas = Math.abs(firma);
  if (cuantas === 0) {
    return 'no lleva alteraciones';
  }
  if (cuantas === 1) {
    return `lleva un ${firma > 0 ? 'sostenido' : 'bemol'}`;
  }
  return `lleva ${CUANTAS[cuantas]!} ${firma > 0 ? 'sostenidos' : 'bemoles'}`;
}

function tonalidad(tonica: SpelledNote, mode: KeyMode): string {
  return `${spelledName(tonica)} ${mode === 'major' ? 'mayor' : 'menor'}`;
}

/**
 * El primer transporte de la lista, desde `desde`, que lleva a una tonalidad que
 * se escribe. Siempre hay uno: de cualquier tónica, una de las dos segundas
 * mayores cae en una tonalidad de siete alteraciones o menos.
 */
function transporteQueSeEscribe(tonica: SpelledNote, mode: KeyMode, desde: number) {
  for (let i = 0; i < TRANSPORTES.length; i++) {
    const elegido = TRANSPORTES[(desde + i) % TRANSPORTES.length]!;
    const llegada = mover(tonica, elegido.intervalo, elegido.sube);
    if (esTonalidad(llegada, mode)) {
      return { ...elegido, llegada };
    }
  }
  /* v8 ignore next 2 -- la lista tiene segundas mayores hacia los dos lados, y una de ellas siempre se escribe */
  throw new Error(`Ningún transporte de ${spelledName(tonica)} se escribe`);
}

/**
 * Las tres malas: las primeras de la lista que no repiten la buena ni otra mala.
 * Las notas no pasan de doble alteración; las tonalidades, si se dice `modo`, se
 * escriben de verdad (`esTonalidad`): «E# mayor» delataría la respuesta.
 */
function malasDe(buena: string, candidatas: readonly SpelledNote[], modo?: KeyMode) {
  const vistas = new Set([buena]);
  const malas: string[] = [];
  for (const nota of candidatas) {
    const vale = modo === undefined ? Math.abs(nota.alter) <= 2 : esTonalidad(nota, modo);
    const texto = modo === undefined ? spelledName(nota) : tonalidad(nota, modo);
    if (vale && !vistas.has(texto)) {
      vistas.add(texto);
      malas.push(texto);
    }
  }
  return malas.slice(0, 3);
}

/**
 * Las equivocaciones de siempre al transportar una nota o una tónica: la letra
 * bien y un semitono de menos —lo que da la armadura sola a una nota subida—,
 * hacia el otro lado, un semitono de más y la misma altura con otra letra.
 */
function confusionesDe(
  nota: SpelledNote,
  partida: SpelledNote,
  intervalo: Intervalo,
  sube: boolean,
) {
  return [
    spelledNote(nota.letter, nota.alter - 1),
    mover(partida, intervalo, !sube),
    spelledNote(nota.letter, nota.alter + 1),
    // La misma altura con la letra de al lado.
    spellAt(nota, 1, 0),
    spellAt(nota, -1, 0),
  ];
}

/**
 * Las tónicas a las que llevan los demás transportes de la lista: cuando las
 * confusiones de una tonalidad no se escriben —de C, D# mayor o Ebb mayor—,
 * las malas salen de aquí, que son tonalidades de verdad a otro intervalo.
 */
function otrasLlegadas(tonica: SpelledNote): SpelledNote[] {
  return TRANSPORTES.map(({ intervalo, sube }) => mover(tonica, intervalo, sube));
}

export function clavesYTransporteLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const mayor = mode === 'major';
  const tonica = keyTonic(tonic, mode);
  const clave = tonalidad(tonica, mode);
  const giro = tonic + (mayor ? 0 : 5);

  // 1. Leer en una de las tres nuevas lo que en sol es otra nota.
  const nueva = NUEVAS[giro % NUEVAS.length]!;
  const paso = Array.from({ length: 7 }, (_, i) => i).find(
    (i) => letterAt(nueva.primeraLinea, i) === tonica.letter,
  )!;
  const enNueva = spelledNote(tonica.letter);
  const enSol = spelledNote(letterAt(PRIMERA_DE_SOL, paso));

  // 2. La clave con la que se transporta de cabeza; en Do mayor, una de las nuevas.
  const porClave = POR_CAMBIO_DE_CLAVE[(giro + 3) % POR_CAMBIO_DE_CLAVE.length]!;
  const otrasClaves = [1, 2, 3].map(
    (salto) => POR_CAMBIO_DE_CLAVE[(giro + 3 + salto) % POR_CAMBIO_DE_CLAVE.length]!.clave,
  );

  // 3 y 6. Un transporte escrito, y sus diferencias.
  const escrito = transporteQueSeEscribe(tonica, mode, giro % TRANSPORTES.length);
  const direccion = (sube: boolean) => (sube ? 'más alta' : 'más baja');
  const diferencias = Math.abs(
    armaduraEnNumero(escrito.llegada, mode) - armaduraEnNumero(tonica, mode),
  );
  const otrasCuentas = [
    [-1, 1, 2],
    [-2, -1, 1],
    [1, 2, 3],
  ]
    [giro % 3]!.map((desvio) => diferencias + desvio)
    .map((cuenta) => (cuenta < 0 ? diferencias + 4 : cuenta));

  // 4. Una alteración accidental, transportada con otro intervalo.
  const otro = transporteQueSeEscribe(tonica, mode, (giro + 3) % TRANSPORTES.length);
  const escala = keyScale(tonic, mode);
  const grado = mayor ? 3 : 6;
  const accidental = spelledNote(escala[grado]!.letter, escala[grado]!.alter + 1);
  const transportada = mover(accidental, otro.intervalo, otro.sube);
  const deLaArmadura = spelledNote(transportada.letter, transportada.alter - 1);

  // 5. Un instrumento transpositor: se le escribe más agudo de lo que suena.
  const transpositor = Array.from({ length: TRANSPOSITORES.length }, (_, i) => {
    const instrumento = TRANSPOSITORES[(giro + i) % TRANSPOSITORES.length]!;
    return { ...instrumento, escrita: mover(tonica, instrumento.intervalo, true) };
  }).find(({ escrita }) => esTonalidad(escrita, mode))!;

  return {
    points: [
      'De las siete claves quedan tres por leer: do en 1.ª, con el Do central (C₄) en la primera línea; do en 2.ª, con el Do central en la segunda; y fa en 3.ª, con el Fa de debajo (F₃) en la tercera. Sus primeras líneas son C, A y B, y desde ahí se cuenta una letra por paso.',
      'Una nota escrita cambia de nombre si se lee en otra clave, y todas cambian la misma distancia: la primera línea, que en clave de sol es E, es C en do en 1.ª, A en do en 2.ª y B en fa en 3.ª. Por eso cambiar de clave sirve para transportar.',
      'Transportar por escrito es escribir la melodía a otra altura, todas sus notas el mismo intervalo. El número del intervalo dice cuántas letras se mueve cada nota y los semitonos, qué alteración lleva. La tonalidad de llegada lleva su armadura, y una alteración accidental se transporta como las demás notas.',
      'Transportar cambiando de clave se hace de cabeza: se lee en otra clave lo escrito en clave de sol. En do en 4.ª todo baja una segunda y en do en 3.ª sube una; en fa en 4.ª sube una tercera y en do en 1.ª la baja; en do en 2.ª sube una cuarta y en fa en 3.ª la baja. Luego se pone la armadura de llegada, se corrigen las diferencias —las notas que cambian de alteración de una armadura a la otra— y la octava se ajusta.',
      'Los instrumentos transpositores se escriben ya transportados. El clarinete y la trompeta en si bemol suenan una segunda mayor más grave de lo que leen; el clarinete en la, una tercera menor; la trompa en fa, una quinta justa; el saxofón alto en mi bemol, una sexta mayor; y la guitarra, una octava.',
    ],
    exercises: [
      {
        prompt: `La nota que va ${lugarDelPaso(paso)} es ${spelledName(enSol)} en clave de sol. ¿Qué nota es en clave de ${nueva.nombre}?`,
        choices: choices(spelledName(enNueva), [
          spelledName(enSol),
          spelledName(spelledNote(letterAt(enNueva.letter, -1))),
          spelledName(spelledNote(letterAt(enNueva.letter, 1))),
        ]),
        why: `La primera línea de la clave de ${nueva.nombre} es ${nueva.primeraLinea}, y cada línea o espacio sube una letra: ${Array.from({ length: paso + 1 }, (_, i) => letterAt(nueva.primeraLinea, i)).join(' · ')}. Leerla como en sol, ${spelledName(enSol)}, es no haber cambiado de clave.`,
      },
      {
        prompt: `Una melodía escrita en clave de sol se quiere tocar ${porClave.cuanto} sin reescribirla. ¿En qué clave se lee?`,
        choices: choices(
          `Clave de ${porClave.clave}`,
          otrasClaves.map((otra) => `Clave de ${otra}`),
        ),
        why: `La primera línea de la clave de sol es ${PRIMERA_DE_SOL} y la de ${porClave.clave}, ${porClave.primeraLinea}: leída en ${porClave.clave}, cada nota se lee ${porClave.cuanto}. Después se pone la armadura de llegada, se corrigen las diferencias y la octava se ajusta.`,
      },
      {
        prompt: `Transportas por escrito una melodía en ${clave} ${escrito.intervalo.nombre} ${direccion(escrito.sube)}. ¿En qué tonalidad queda?`,
        choices: choices(
          tonalidad(escrito.llegada, mode),
          malasDe(
            tonalidad(escrito.llegada, mode),
            [
              ...confusionesDe(escrito.llegada, tonica, escrito.intervalo, escrito.sube),
              ...otrasLlegadas(tonica),
            ],
            mode,
          ),
        ),
        why: `${escrito.intervalo.nombre.replace(/^una/, 'Una')} ${direccion(escrito.sube)} que ${spelledName(tonica)} es ${spelledName(escrito.llegada)}: el número mueve la letra y los semitonos, ${escrito.intervalo.semitonos}, ponen la alteración. ${tonalidad(escrito.llegada, mode)} ${armaduraDicha(escrito.llegada, mode)}.`,
      },
      {
        prompt: `En una melodía en ${clave} aparece ${spelledName(accidental)}${accidental.alter === 0 ? ' con becuadro' : ''}, ${mayor ? 'el IV subido' : 'la sensible'}. Si la transportas ${otro.intervalo.nombre} ${direccion(otro.sube)}, a ${tonalidad(otro.llegada, mode)}, ¿cómo se escribe esa nota?`,
        choices: choices(
          spelledName(transportada),
          malasDe(
            spelledName(transportada),
            confusionesDe(transportada, accidental, otro.intervalo, otro.sube),
          ),
        ),
        why: `La alteración accidental se transporta como las demás notas: ${otro.intervalo.nombre} ${direccion(otro.sube)} que ${spelledName(accidental)} es ${spelledName(transportada)}. La armadura de ${tonalidad(otro.llegada, mode)} da ${spelledName(deLaArmadura)}, y la nota sigue siendo ${mayor ? 'el IV subido' : 'la sensible'}: un semitono más.`,
      },
      {
        prompt: `${transpositor.nombre} suena ${transpositor.intervalo.nombre} más grave de lo que lee. Para que suene en ${clave}, ¿en qué tonalidad se le escribe?`,
        choices: choices(
          tonalidad(transpositor.escrita, mode),
          malasDe(
            tonalidad(transpositor.escrita, mode),
            [
              tonica,
              ...confusionesDe(transpositor.escrita, tonica, transpositor.intervalo, true),
              ...otrasLlegadas(tonica),
            ],
            mode,
          ),
        ),
        why: `Si suena ${transpositor.intervalo.nombre} más grave, se le escribe ${transpositor.intervalo.nombre} más aguda: de ${spelledName(tonica)}, ${spelledName(transpositor.escrita)}. ${tonalidad(tonica, mode)} sería lo que suena, no lo que lee.`,
      },
      {
        prompt: `De ${clave} a ${tonalidad(escrito.llegada, mode)}, ¿cuántas diferencias hay?`,
        choices: choices(
          String(diferencias),
          otrasCuentas.map((cuenta) => String(cuenta)),
        ),
        why: `${clave} ${armaduraDicha(tonica, mode)} y ${tonalidad(escrito.llegada, mode)} ${armaduraDicha(escrito.llegada, mode)}. Las diferencias son las notas que cambian de alteración al cambiar de armadura: ${diferencias === 1 ? 'una' : CUANTAS[diferencias]!}.`,
      },
    ],
  };
}
