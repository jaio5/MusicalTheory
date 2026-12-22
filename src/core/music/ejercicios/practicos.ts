/**
 * La mitad práctica del Lenguaje Musical: leer un ritmo pulsándolo, cantar una
 * melodía escrita, escribir un dictado en el pentagrama y leer notas deprisa. Es
 * lo que se examina en la prueba de acceso al Profesional (ritmo, entonación,
 * dictado y lectura), y lo que faltaba: hasta aquí todo se **reconocía** entre
 * opciones (adr/0168).
 *
 * Aquí están las cuentas que juzgan —cuándo un golpe entró a tiempo, qué marca se
 * hizo leyendo— y lo que convierte lo que ya existe en estos pasos: un dictado de
 * oído se puede escribir o cantar, y un ritmo que se oía se puede leer pulsando.
 * Como en `derivar.ts`, **el contenido no se reescribe**: sale de `ear.ts`.
 */

import { barajada, semillaDe } from '../baraja';
import { keySignature } from '../circle-of-fifths';
import type { DegreeSymbol } from '../progressions';
import {
  earExercises,
  golpesDe,
  ritmoEscrito,
  type EarExercise,
  type EarNotes,
  type EarRitmo,
  type EarStep,
} from '../ear';
import type { Choice } from '../lessons';
import type { KeyMode } from '../keys';
import type { PitchClass } from '../notes';
import {
  NOMBRE_DE_LA_CLAVE,
  nombreConOctava,
  notaDelPaso,
  pasoEnElPentagrama,
  type Clave,
  type NotaEscrita,
} from '../pentagrama';
import { SCALES } from '../scales';
import { keyDegree, keyTonic, LETTERS, spelledName, spelledNote, type Letter } from '../spelling';

import { TOLERANCIA_AL_CANTAR } from './derivar';
import type {
  CantarMelodia,
  DictadoMelodico,
  Ejercicio,
  LecturaRapida,
  LeerPentagrama,
  LeerRitmo,
  PasoDeEjercicio,
} from './tipos';

/* ─── Leer un ritmo pulsando ─── */

/**
 * Cuántas negras dura el pulso que cuenta el metrónomo: una en los simples, una
 * y media en los compuestos y media —la corchea— en los de amalgama (adr/0263).
 */
export function negrasPorPulso(ejercicio: Pick<LeerRitmo, 'compuesto' | 'amalgama'>): number {
  if (ejercicio.amalgama !== undefined) {
    return 0.5;
  }
  return ejercicio.compuesto ? 1.5 : 1;
}

/** Lo que dura una negra, en ms, al tempo del ejercicio. */
function msPorNegra(ejercicio: LeerRitmo): number {
  return 60_000 / ejercicio.bpm / negrasPorPulso(ejercicio);
}

/** Lo que dura un pulso —el que cuenta el metrónomo—, en ms. */
export function msPorPulso(ejercicio: LeerRitmo): number {
  return 60_000 / ejercicio.bpm;
}

/**
 * Cuándo tiene que caer cada golpe que suena, en ms desde el primer pulso del
 * ritmo (el que sigue al compás de entrada). Los silencios no se pulsan.
 */
export function golpesEsperados(ejercicio: LeerRitmo): readonly number[] {
  const { equivalencia } = ejercicio;
  if (equivalencia !== undefined) {
    return conEquivalencia(ejercicio, equivalencia);
  }
  const negra = msPorNegra(ejercicio);
  let enNegras = 0;
  const out: number[] = [];
  for (const golpe of golpesDe(ejercicio.ritmo)) {
    if (golpe.suena) {
      out.push(Math.round(enNegras * negra));
    }
    enNegras += golpe.negras;
  }
  return out;
}

/**
 * Con equivalencia (adr/0267) el pulso dura siempre lo mismo y la negra no: en
 * los compases compuestos caben negra y media en cada pulso. Se cuenta en pulsos,
 * compás a compás.
 */
function conEquivalencia(ejercicio: LeerRitmo, equivalencia: readonly boolean[]): number[] {
  const pulso = msPorPulso(ejercicio);
  let enPulsos = 0;
  let compas = 0;
  const out: number[] = [];
  for (const golpe of golpesDe(ejercicio.ritmo)) {
    if (golpe.suena) {
      out.push(Math.round(enPulsos * pulso));
    }
    enPulsos += golpe.negras / (equivalencia[compas] ? 1.5 : 1);
    if (enPulsos >= (compas + 1) * ejercicio.pulsosPorCompas - 1e-6) {
      compas += 1;
    }
  }
  return out;
}

/**
 * Cuánto puede apartarse una pulsación de su golpe y seguir **a tiempo**, en ms.
 *
 * **El 11 % del pulso, entre 60 y 120 ms**: ±82 ms con la negra a 80, ±110 a 60 y
 * ±60 a 120. Las razones, en adr/0168:
 *
 * - Quien sigue un metrónomo con el dedo se adelanta de 20 a 50 ms de media y se
 *   dispersa otros 20 a 40 (la «asincronía negativa» de los estudios de tapping);
 *   una pantalla táctil y su altavoz suman de 10 a 50 ms que no se pueden medir
 *   aquí. Por debajo de 60 ms suspendería el aparato, no la persona.
 * - **Sigue al tempo** porque lo que se oye como «a destiempo» es una parte del
 *   pulso, no unos milisegundos fijos: 80 ms son poco a 60 y mucho a 160.
 * - El techo de 120 deja fuera lo que ya se oye tarde a cualquier tempo lento.
 *
 * Y nunca más del 45 % del hueco más corto entre dos golpes: con semicorcheas
 * rápidas, una tolerancia más ancha daría por buena la nota de al lado.
 */
export function toleranciaDelPulso(ejercicio: LeerRitmo): number {
  const golpes = golpesEsperados(ejercicio);
  const huecos = golpes.slice(1).map((golpe, indice) => golpe - golpes[indice]!);
  const porPulso = Math.min(120, Math.max(60, 0.11 * msPorPulso(ejercicio)));
  return Math.round(Math.min(porPulso, 0.45 * Math.min(Infinity, ...huecos)));
}

/** Cómo entró cada golpe. «Falta» es que no se pulsó cerca. */
export type JuicioDelGolpe = 'a-tiempo' | 'pronto' | 'tarde' | 'falta';

export interface GolpeJuzgado {
  /** Cuándo tenía que caer, en ms desde el primer pulso. */
  readonly esperado: number;
  /** Cuánto se apartó lo pulsado: negativo, antes. Nulo si no se pulsó. */
  readonly desvio: number | null;
  readonly juicio: JuicioDelGolpe;
}

export interface PulsosJuzgados {
  readonly golpes: readonly GolpeJuzgado[];
  /** Pulsaciones que no eran de ningún golpe: de más. */
  readonly sobran: number;
  readonly tolerancia: number;
}

/**
 * Cada golpe con la pulsación que le toca, y lo que sobra.
 *
 * Una pulsación es del golpe más cercano si cae a menos de la mitad del hueco
 * hasta el golpe de al lado (medio pulso en los extremos); si dos caen en el
 * mismo, se queda la más cercana y la otra sobra. **Lo pulsado durante el compás
 * de entrada no cuenta**, hasta medio pulso antes del primero: quien marca la
 * cuenta con el dedo no está leyendo mal.
 */
export function juzgarLosPulsos(
  ejercicio: LeerRitmo,
  instantes: readonly number[],
): PulsosJuzgados {
  const esperados = golpesEsperados(ejercicio);
  const tolerancia = toleranciaDelPulso(ejercicio);
  const pulso = msPorPulso(ejercicio);
  const ventana = esperados.map((golpe, indice) => {
    const antes = indice === 0 ? pulso : golpe - esperados[indice - 1]!;
    const despues = indice === esperados.length - 1 ? pulso : esperados[indice + 1]! - golpe;
    return Math.min(antes, despues) / 2;
  });
  const elegidos: (number | null)[] = esperados.map(() => null);
  let sobran = 0;
  for (const instante of instantes) {
    if (instante < -pulso / 2) {
      continue;
    }
    let cerca = 0;
    esperados.forEach((golpe, indice) => {
      if (Math.abs(instante - golpe) < Math.abs(instante - esperados[cerca]!)) {
        cerca = indice;
      }
    });
    const desvio = instante - esperados[cerca]!;
    const antes = elegidos[cerca]!;
    if (Math.abs(desvio) >= ventana[cerca]!) {
      sobran += 1;
    } else if (antes === null) {
      elegidos[cerca] = desvio;
    } else {
      sobran += 1;
      if (Math.abs(desvio) < Math.abs(antes)) {
        elegidos[cerca] = desvio;
      }
    }
  }
  return {
    golpes: esperados.map((esperado, indice) => {
      const desvio = elegidos[indice]!;
      const juicio: JuicioDelGolpe =
        desvio === null
          ? 'falta'
          : Math.abs(desvio) <= tolerancia
            ? 'a-tiempo'
            : desvio < 0
              ? 'pronto'
              : 'tarde';
      return { esperado, desvio, juicio };
    }),
    sobran,
    tolerancia,
  };
}

/**
 * Si un ritmo pulsado vale: **todos los golpes, ninguno de más, y como mucho uno
 * de cada cuatro fuera de la tolerancia**. Una lectura a primera vista no se
 * suspende por un golpe un poco tarde; sí por saltarse uno o meter otro, que es
 * leer otro ritmo.
 */
export function pulsosBien(juzgados: PulsosJuzgados): boolean {
  const fuera = juzgados.golpes.filter((golpe) => golpe.juicio !== 'a-tiempo');
  return (
    juzgados.sobran === 0 &&
    fuera.every((golpe) => golpe.juicio !== 'falta') &&
    fuera.length <= Math.floor(juzgados.golpes.length / 4)
  );
}

/**
 * El tempo de leer: la negra a 80 —o la negra con puntillo a 60 en el seis por
 * ocho—, que es el de las lecturas de 1.º y deja la corchea a 375 ms.
 */
const BPM_DE_LECTURA = { simple: 80, compuesto: 60 } as const;

/** Leer pulsando el ritmo de un dictado rítmico de los de siempre. */
export function leerElRitmo(oido: EarExercise): LeerRitmo | null {
  const compas = oido.degrees.find(
    (step): step is EarRitmo => typeof step !== 'string' && 'ritmo' in step,
  );
  if (compas === undefined) {
    return null;
  }
  const compuesto = compas.compuesto === true;
  const negras = golpesDe(compas.ritmo).reduce((suma, golpe) => suma + golpe.negras, 0);
  return {
    tipo: 'leer-ritmo',
    enunciado: 'Lee el ritmo y púlsalo a su tiempo, después del compás de entrada.',
    ritmo: compas.ritmo,
    compuesto,
    pulsosPorCompas: Math.round(negras / (compuesto ? 1.5 : 1)),
    bpm: compuesto ? BPM_DE_LECTURA.compuesto : BPM_DE_LECTURA.simple,
    porque: `Se lee ${ritmoEscrito(compas.ritmo)}: un toque por cada nota y ninguno en los silencios.`,
  };
}

/* ─── La melodía escrita: cantarla y dictarla ─── */

/** La octava en la que suenan las notas sueltas de `ear.ts`: la tónica sobre el Do central. */
const BASE_DE_LAS_NOTAS = 60;

/** Las notas de una melodía de `ear.ts`, escritas y en MIDI. */
export function melodiaEscrita(
  oido: EarExercise,
  tonic: PitchClass,
  mode: KeyMode,
): {
  readonly notas: readonly NotaEscrita[];
  readonly alturas: readonly number[];
  readonly grados: readonly number[];
  /** Lo que se alza cada nota sobre su grado: 1 en la sensible del menor (adr/0248). */
  readonly alzadas: readonly number[];
} {
  const pasos = oido.degrees
    .slice(oido.reference)
    .filter((step: EarStep): step is EarNotes => typeof step !== 'string' && 'notes' in step);
  const grados = pasos.map((step) => step.notes[0]!);
  const alzadas = pasos.map((step) => step.alter?.[0] ?? 0);
  const tonica = keyTonic(tonic, mode);
  const natural = spelledNote(tonica.letter).pitch;
  const octavaDeLaTonica = (BASE_DE_LAS_NOTAS + tonic - tonica.alter - natural) / 12 - 1;
  const intervalos = SCALES[mode === 'major' ? 'major' : 'naturalMinor'].intervals;
  const notas = grados.map((grado, i) => {
    const letras = LETTERS.indexOf(tonica.letter) + grado - 1;
    const escrita = keyDegree(tonic, mode, ((grado - 1) % 7) + 1);
    return {
      letter: LETTERS[letras % 7]!,
      // Lo que pone la armadura más lo que se alza: sostenido, becuadro o doble sostenido.
      alter: escrita.alter + alzadas[i]!,
      octave: octavaDeLaTonica + Math.floor(letras / 7),
    };
  });
  const alturas = grados.map(
    (grado, i) =>
      BASE_DE_LAS_NOTAS +
      tonic +
      intervalos[(grado - 1) % 7]! +
      12 * Math.floor((grado - 1) / 7) +
      alzadas[i]!,
  );
  return { notas, alturas, grados, alzadas };
}

/**
 * Las octavas que baja un dictado en clave de fa (adr/0262): una si la tónica es
 * Do o Re, dos desde Mi. Así la tónica cae entre el Mi2 y el Re3 y la melodía
 * ocupa las mismas líneas y espacios que en clave de sol, del Do4 al Si4.
 */
function octavasEnFa(tonic: PitchClass, mode: KeyMode): 1 | 2 {
  const letra = keyTonic(tonic, mode).letter;
  return letra === 'C' || letra === 'D' ? 1 : 2;
}

/**
 * El dictado melódico escrito, de un dictado de oído: suena igual y se escribe.
 * En clave de fa (adr/0262) se escribe una o dos octavas más abajo, y suena ahí.
 */
export function dictadoEscrito(
  oido: EarExercise,
  tonic: PitchClass,
  mode: KeyMode,
  avisaDeLaSensible = false,
  clave: 'sol' | 'fa' = 'sol',
): DictadoMelodico {
  const arriba = melodiaEscrita(oido, tonic, mode);
  const { grados, alzadas } = arriba;
  const octavas = clave === 'fa' ? octavasEnFa(tonic, mode) : 0;
  const notas = arriba.notas.map((nota) => ({ ...nota, octave: nota.octave - octavas }));
  const nombreDeLaAlzada = (grado: number): string | undefined => {
    const nota = notas[grados.findIndex((uno, i) => alzadas[i] !== 0 && (uno - 1) % 7 === grado)];
    // Alzada sobre un bemol de la armadura queda natural: se dice, que el nombre solo no lo cuenta.
    return (
      nota &&
      spelledName(spelledNote(nota.letter, nota.alter)) + (nota.alter === 0 ? ' becuadro' : '')
    );
  };
  const sensible = nombreDeLaAlzada(6);
  const sexto = nombreDeLaAlzada(5);
  return {
    tipo: 'dictado-melodico',
    enunciado:
      'Escucha la melodía y escríbela en el pentagrama. Todas duran lo mismo, y la primera ya está.' +
      // La primera vez que hay que escribir una alteración que la armadura no pone, se dice.
      (avisaDeLaSensible && sensible !== undefined
        ? sexto === undefined
          ? ` Lleva la sensible, ${sensible}: la armadura no la pone, escríbele su alteración.`
          : // La menor melódica (adr/0249): dos alteraciones seguidas, y se dicen las dos.
            ` Sube por la menor melódica, con ${sexto} y ${sensible}: la armadura no los pone, escríbeles su alteración.`
        : '') +
      (clave === 'fa' ? ' Va en clave de fa, y suena grave.' : ''),
    oido: {
      ...oido,
      // Suena en la tonalidad en la que está escrito, no en la de la sesión.
      en: { tonic, mode },
      ...(octavas === 0 ? {} : { baja: octavas === 1 ? (12 as const) : (24 as const) }),
    },
    clave,
    armadura: keySignature(tonic, mode),
    notas,
    dadas: 1,
    porque: oido.why,
  };
}

/** La cadencia de referencia de la lectura entonada: I–IV–V–I, o i–iv–V–i en menor. */
function cadencia(mode: KeyMode): readonly DegreeSymbol[] {
  return mode === 'major' ? ['I', 'IV', 'V', 'I'] : ['i', 'iv', 'V', 'i'];
}

/** Cantar la melodía de un dictado de oído, leída: la entonación de la prueba. */
export function cantarLaMelodia(
  oido: EarExercise,
  tonic: PitchClass,
  mode: KeyMode,
  avisaDeLaSensible = false,
): CantarMelodia {
  const { notas, alturas, grados, alzadas } = melodiaEscrita(oido, tonic, mode);
  return {
    tipo: 'cantar-melodia',
    enunciado:
      'Escucha la cadencia y la primera nota, y canta la melodía nota a nota.' +
      (avisaDeLaSensible && alzadas.some((alzada) => alzada !== 0)
        ? ' La sensible está a medio tono de la tónica: cántala pegada a ella.'
        : ''),
    pentagrama: { clave: 'sol', notas, armadura: keySignature(tonic, mode) },
    alturas,
    nombres: notas.map((nota) => spelledName(spelledNote(nota.letter, nota.alter))),
    referencia: {
      degrees: [...cadencia(mode), { notes: [grados[0]!] }],
      beats: 1,
      reference: 4,
      prompt: 'La cadencia y la primera nota.',
      choices: [],
      why: '',
      // La cadencia suena en la tonalidad de la melodía, no en la de la sesión.
      en: { tonic, mode },
    },
    toleranciaCents: TOLERANCIA_AL_CANTAR,
    porque: oido.why,
  };
}

/* ─── Leer deprisa, y leer en clave de do ─── */

/** Hasta dónde se sale del pentagrama y cuánto tiempo hay por nota. */
export interface ComoSeLee {
  /** Líneas adicionales por cada lado: una en 1.º, tres en el Profesional. */
  readonly adicionales: number;
  /** El objetivo, en segundos por nota. */
  readonly segundosPorNota: number;
}

/**
 * Tres segundos por nota y una línea adicional: lo que tarda quien empieza a leer
 * sin contar líneas, y lo que se ve en 1.º.
 */
const AL_EMPEZAR: ComoSeLee = { adicionales: 1, segundosPorNota: 3 };

/**
 * Notas naturales para leer deprisa en una clave: dentro del pentagrama y las
 * adicionales que se pidan por cada lado, siempre las mismas para la misma sal y
 * sin repetir la de antes, que se contestaría sin leer.
 */
export function leerDeprisa(
  clave: Clave,
  sal: string,
  cuantas = 8,
  { adicionales, segundosPorNota }: ComoSeLee = AL_EMPEZAR,
): LecturaRapida {
  // La primera línea es el paso 0 y la quinta el 8; cada adicional, dos pasos más.
  const pasos = Array.from(
    { length: 9 + 4 * adicionales },
    (_, indice) => indice - 2 * adicionales,
  );
  const notas: NotaEscrita[] = [];
  let ronda = 0;
  while (notas.length < cuantas) {
    for (const paso of barajada(pasos, semillaDe(`${sal}|${clave}|${ronda}`))) {
      const nota = notaDelPaso(paso, clave);
      const anterior = notas.at(-1);
      if (notas.length < cuantas && (anterior === undefined || anterior.letter !== nota.letter)) {
        notas.push(nota);
      }
    }
    ronda += 1;
  }
  const segundos = cuantas * segundosPorNota;
  return {
    tipo: 'lectura-rapida',
    enunciado: `Nombra cada nota en ${NOMBRE_DE_LA_CLAVE[clave]}, lo más deprisa que puedas.`,
    clave,
    notas,
    segundos,
    paraPasar: cuantas - 1,
    porque: `El objetivo son ${cuantas} notas en ${segundos} segundos, con una mal como mucho. Se lee por saltos desde la nota de la clave, no contando líneas.`,
  };
}

/** Qué marca se hizo leyendo deprisa: cuántas bien y si fue dentro del tiempo. */
export function marcaDeLaLectura(
  ejercicio: LecturaRapida,
  letras: readonly Letter[],
  ms: number,
): { readonly aciertos: number; readonly segundos: number; readonly aTiempo: boolean } {
  const aciertos = ejercicio.notas.filter((nota, sitio) => letras[sitio] === nota.letter).length;
  return { aciertos, segundos: ms / 1000, aTiempo: ms <= ejercicio.segundos * 1000 };
}

/** Leer una nota en una clave, con cuatro letras para elegir. */
export function leerEnLaClave(nota: NotaEscrita, clave: Clave): LeerPentagrama {
  // La semilla, en la científica siempre: lo que salga no depende de lo elegido.
  const buena = nota.letter;
  const otras = barajada(
    LETTERS.filter((letra) => letra !== buena),
    semillaDe(`${clave}|${nombreConOctava(nota, 'cientifica')}`),
  ).slice(0, 3);
  const opciones = barajada<Choice>(
    [buena, ...otras].map((letra) => ({ text: letra, correct: letra === buena })),
    semillaDe(`${nombreConOctava(nota, 'cientifica')}|${clave}`),
  );
  const paso = pasoEnElPentagrama(nota, clave);
  const desdeDo = paso - pasoEnElPentagrama({ letter: 'C', alter: 0, octave: 4 }, clave);
  return {
    tipo: 'leer-pentagrama',
    enunciado: `¿Qué nota es, en ${NOMBRE_DE_LA_CLAVE[clave]}?`,
    pentagrama: { clave, notas: [nota] },
    opciones,
    porque: `En ${NOMBRE_DE_LA_CLAVE[clave]} el Do central va en la línea de la clave. Esta nota está ${Math.abs(desdeDo)} ${Math.abs(desdeDo) === 1 ? 'paso' : 'pasos'} ${desdeDo < 0 ? 'por debajo' : 'por encima'}: es ${buena}.`,
  };
}

/* ─── Los pasos de ejemplo ─── */

function pasoDe(ejercicio: Ejercicio, clave: string): PasoDeEjercicio {
  return { clase: 'ejercicio', id: `${ejercicio.tipo}:${clave}`, origen: null, ejercicio };
}

/**
 * Los pasos prácticos de ejemplo de cada unidad, que van **al final de su
 * Úsalo**. Ninguno tiene origen —son destrezas nuevas sobre lo que ya se
 * preguntaba—, así que fallarlos los repite en la lección sin ensuciar la cola
 * del repaso, y añadirlos al final no mueve ninguna posición guardada.
 *
 * Son los justos para ver cada tipo funcionando en una lección de verdad; el
 * contenido grande, por cursos, es otro trabajo.
 */
export function practicosDeLaUnidad(
  unitId: string,
  tonic: PitchClass,
  mode: KeyMode,
): readonly PasoDeEjercicio[] {
  switch (unitId) {
    case 'e1-ritmo': {
      const ritmos = earExercises('rhythm', tonic, mode)
        .map(leerElRitmo)
        .filter((ritmo): ritmo is LeerRitmo => ritmo !== null && !ritmo.compuesto);
      return ritmos.slice(0, 2).map((ritmo, indice) => pasoDe(ritmo, `${unitId}-${indice}`));
    }
    case 'e2-oido-melodia': {
      const melodias = earExercises('melody', tonic, mode);
      return [
        pasoDe(dictadoEscrito(melodias[2]!, tonic, mode), unitId),
        pasoDe(cantarLaMelodia(melodias[3]!, tonic, mode), unitId),
      ];
    }
    case 'e1-claves':
      return [
        pasoDe(leerEnLaClave({ letter: 'D', alter: 0, octave: 4 }, 'do3'), `${unitId}-do3`),
        pasoDe(leerEnLaClave({ letter: 'A', alter: 0, octave: 3 }, 'do4'), `${unitId}-do4`),
        pasoDe(leerDeprisa('sol', unitId), unitId),
      ];
    default:
      return [];
  }
}
