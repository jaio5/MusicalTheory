/**
 * Los acordes de una grabación, analizada entera y del tirón.
 *
 * El motor de croma (`chord-engine.ts`) decide **mientras suena**: diez análisis
 * por segundo, una media móvil y cuatro confirmaciones seguidas antes de enseñar
 * nada. Eso le impone tres cosas que no tienen arreglo en tiempo real:
 *
 * 1. **La ventana tiene que ser corta**, o el retardo se nota. Y con ventana
 *    corta, dos semitonos en el grave caen en la misma casilla del espectro, que
 *    es justo donde una guitarra pasa más tiempo.
 * 2. **Solo puede mirar hacia atrás.** Por eso hacen falta las cuatro
 *    confirmaciones: cuatro décimas en las que el acorde ya sonaba y no se decía.
 * 3. **Decide acorde a acorde**, sin saber si lo que viene después tiene sentido
 *    con lo que puso antes.
 *
 * Aquí no hay ninguna de las tres. Con el trozo entero delante se usa una ventana
 * cuatro veces más larga, se mide el ruido de fondo en los silencios de la propia
 * grabación en vez de con un umbral fijo, cada instante se decide sabiendo lo que
 * vino después, y **la secuencia se elige entera de una vez** con los pesos del
 * grafo armónico del dominio.
 *
 * **El audio no sale del equipo.** Esto recibe las muestras que ya están en
 * memoria y devuelve símbolos: la regla 4 de la arquitectura sigue en pie, y lo
 * que sube a la IA sigue siendo lo mismo que subía —grados y milisegundos—.
 *
 * Dominio puro salvo por el tipo de dato: entra un `Float32Array` y salen
 * acordes con su instante. No toca `AudioContext` ni `window`, así que se prueba
 * en Node con señal sintética.
 */

import {
  CHORD_SHAPES,
  degreeOfChord,
  matchChords,
  nextDegrees,
  normalizePitchClass,
  readChord,
  triadQuality,
  type Accidental,
  type CapturedChord,
  type DegreeMove,
  type DegreeSymbol,
  type KeyMode,
  type PitchClass,
} from '@core/music';

import { ACORDES_HASTA_HZ, leerEspectro } from './chroma';
import { spectrumDb } from './fft';

export interface AnalysisOptions {
  readonly sampleRate: number;
  /**
   * Muestras por ventana. 16384 a 48 kHz son 341 ms.
   *
   * Cuatro veces lo que usa el motor en vivo, y es el punto entero de analizar
   * después: a 48 kHz una casilla pasa de medir 23,4 Hz a 2,9 Hz, y eso es lo
   * que separa el Mi y el Fa graves —que están a 4,9 Hz— en vez de fundirlos.
   */
  readonly fftSize?: number;
  /**
   * Cada cuántas muestras se abre una ventana nueva.
   *
   * Un cuarto de la ventana: solapan al 75 %, así que un acorde de medio segundo
   * cae entero dentro de varias. Sin solape, un cambio de acorde justo en el
   * borde de una ventana se leería como un acorde de en medio que no existe.
   */
  readonly hop?: number;
  /**
   * La tonalidad, si se sabe.
   *
   * Con ella, la secuencia se elige usando los pesos de `nextDegrees` —de cada
   * grado, a dónde se suele ir—, que es lo que descarta un acorde suelto que no
   * pega con sus vecinos. Sin ella se sigue suavizando, pero solo premiando que
   * un acorde dure.
   *
   * **Medido con guitarras de verdad, no mueve nada**: en GuitarSet da lo mismo
   * con ella que sin ella, al decimal, con la programación dinámica de antes y con
   * el Viterbi de ahora ([adr/0152](../../docs/adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md),
   * [adr/0156](../../docs/adr/0156-el-diferido-elige-entre-todos-los-acordes.md)).
   * Se deja porque tampoco estorba.
   */
  readonly key?: { readonly tonic: PitchClass; readonly mode: KeyMode };
  readonly accidental?: Accidental;
  /** Por debajo de esto no se parece a ningún acorde. */
  readonly minScore?: number;
  /**
   * Cuántas ventanas seguidas tiene que ocupar un acorde para contar.
   *
   * Dos por defecto, que con el salto de serie son unos 170 ms. Es la misma idea
   * que el mínimo de pulsos de `core/music/capture.ts`, y hace falta por un
   * motivo concreto: **la ventana que cae a caballo entre el silencio y el
   * ataque** lleva medio ruido y medio acorde, y produce un acorde fantasma que
   * además se cuela el primero de la lista. Un acorde que solo aparece en una
   * ventana no es un acorde, es un borde.
   */
  readonly minFrames?: number;
  /**
   * Entre qué especies de acorde se elige. Sin decir nada, las del diferido
   * (`ESPECIES_DEL_DIFERIDO`), que son las medidas con una guitarra sola.
   */
  readonly especies?: readonly string[];
}

const DEFAULTS = {
  fftSize: 16_384,
  hop: 4096,
  accidental: 'sharp',
  minScore: 0.7,
  minFrames: 2,
} as const;

/**
 * Las especies que busca el diferido: menos que en vivo.
 *
 * Fuera quedan la sexta (`6`, `m6`) y los suspendidos. **La sexta tiene las
 * mismas notas que una séptima menor** —`C6` es `Am7`—, y con una guitarra real
 * un La menor con la séptima por simpatía se escribía Do un rato; con la cejilla
 * de un Do, al revés. Los suspendidos ganaban las ventanas en que la tercera se
 * apaga antes que las demás cuerdas. Con guitarras de verdad (GuitarSet), quitar
 * las cuatro sube la tríada por tiempo de 56 a 59 % con el U-87 y de 67 a 69 %
 * con la pastilla ([adr/0156](../../docs/adr/0156-el-diferido-elige-entre-todos-los-acordes.md)).
 *
 * El precio está dicho: un `Csus4` tocado sale `C` o `C5`, y un `C6`, `C` o
 * `Am7`. El motor en vivo sigue buscándolos.
 */
export const ESPECIES_DEL_DIFERIDO: readonly string[] = [
  '',
  'm',
  '7',
  'm7',
  'maj7',
  '5',
  'm7b5',
  'dim',
  'aug',
];

/**
 * El ajuste para **una grabación con más cosas que una guitarra** —una voz, un
 * piano, una mezcla—: solo mayores y menores, y un parecido mínimo más bajo.
 *
 * Con una voz encima, las especies de cuatro notas ganan las ventanas en que la
 * melodía pasa por una nota de fuera del acorde: un Re salía `Dmaj7`. Y el 0,7 de
 * serie, que con una guitarra separa el acorde del ruido, dejaba sin escribir dos
 * tercios de la grabación. Medido con voz y piano de verdad (Winterreise,
 * `docs/MEDIR.md`): la tríada por tiempo pasa de 37 a 65 % y el exacto de 14 a
 * 55 % en el conjunto de ajuste.
 *
 * **No es para una toma de guitarra**: en GuitarSet acierta parecido, pero escribe
 * setenta acordes por minuto en un punteo, donde el de serie escribe dieciocho.
 */
export const PARA_UNA_MEZCLA = {
  especies: ['', 'm'],
  minScore: 0.5,
} as const satisfies Pick<AnalysisOptions, 'especies' | 'minScore'>;

/**
 * Lo que cuesta cambiar de acorde de una ventana a la siguiente, en unidades de
 * parecido (el coseno de `matchChords`, de 0 a 1).
 *
 * Con 0,3, un acorde nuevo tiene que parecerse más que el de antes durante un
 * par de ventanas seguidas para ganar: un temblor de una ventana no parte un
 * acorde, y un cambio de verdad entra en cuanto suena. Medido en GuitarSet: con
 * 0,15 salen el doble de acordes en los punteos sin acertar más, y con 0,6 se
 * comen cambios de verdad.
 */
const CAMBIAR_CUESTA = 0.3;

/**
 * Cuánto se abarata o encarece un cambio según el grafo del dominio, si se
 * sabe la tonalidad: un salto que el grafo conoce cuesta menos cuanto más se
 * usa, y uno que no conoce, la mitad más.
 */
const PASO_CONOCIDO_DESCUENTA = 0.5;
const PASO_RARO_ENCARECE = 1.5;

/**
 * El ruido de fondo de esta grabación, medido en ella misma.
 *
 * El motor en vivo usa un umbral fijo porque no tiene otra: cuando empieza a
 * sonar no sabe todavía cómo suena el silencio de esa sala. Aquí sí, y se toma
 * el percentil 10 de la energía de las ventanas, que en una grabación con
 * silencios es el suelo real del ampli y de la habitación.
 *
 * **Y va acotado, que es lo que costó descubrir.** Una grabación de alguien
 * tocando sin parar no tiene percentil 10 de silencio: tiene percentil 10 de
 * guitarra floja, porque una cuerda pulsada decae. Con solo el percentil, el
 * umbral salía por encima de la propia guitarra y no se detectaba **ni un
 * acorde** en ocho segundos de progresión. El tope —nunca por encima de un
 * cuarto de la energía típica— es lo que hace que medir la sala no se coma la
 * música cuando no hay sala que medir.
 *
 * Pasarse de permisivo no es grave: el reconocedor de acordes es la segunda
 * puerta, y el ruido no se parece a ningún acorde.
 */
function noiseFloor(energies: readonly number[]): number {
  const sorted = [...energies].sort((a, b) => a - b);
  /* v8 ignore start -- solo se llama con la lista de energias ya llena */
  const p10 = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
  const median = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
  /* v8 ignore stop */
  return Math.min(p10 * 2.5, median * 0.25);
}

/** La energía de un bloque, en RMS. */
function rms(samples: Float32Array, from: number, howMany: number): number {
  let sum = 0;
  for (let i = from; i < from + howMany; i += 1) {
    /* v8 ignore next -- los bloques se recortan al final de la grabacion antes de llegar aqui */
    const v = samples[i] ?? 0;
    sum += v * v;
  }
  return Math.sqrt(sum / howMany);
}

/**
 * Por cuánto se multiplica lo que cuesta pasar de un acorde a otro, con el
 * grafo del dominio.
 *
 * El grado sale de `triadQuality` y `degreeOfChord`, que es lo que ya usa
 * `capture.ts` para lo mismo. Aquí hubo un rato una tabla propia de semitonos a
 * grados, y no solo era teoría musical duplicada fuera de `core/`: deducía «es
 * menor» de si el cifrado llevaba una eme, y `Cmaj7` lleva una eme.
 */
function factorDelPaso(
  from: DegreeSymbol | null,
  to: DegreeSymbol | null,
  movimientos: (grado: DegreeSymbol) => readonly DegreeMove[],
): number {
  if (from === null || to === null) {
    // Uno de los dos no es de esta tonalidad. Puede pasar y no se castiga a
    // ciegas: un préstamo modal es música, no un error de lectura.
    return 1;
  }
  const step = movimientos(from).find((move) => move.to === to);
  // El peso del grafo es de 0 a 1 y dice cuánto se usa ese movimiento. Un salto
  // que no está no se prohíbe: se le pone cuesta arriba.
  return step === undefined ? PASO_RARO_ENCARECE : 1 - PASO_CONOCIDO_DESCUENTA * step.weight;
}

/** Un acorde tal y como se ha oído: su fundamental y las notas que suenan. */
export interface HeardChord {
  readonly root: PitchClass;
  readonly notes: readonly PitchClass[];
}

function sameChord(a: HeardChord, b: HeardChord): boolean {
  return (
    a.root === b.root &&
    a.notes.length === b.notes.length &&
    a.notes.every((note, i) => note === b.notes[i])
  );
}

function degreeOfHeard(chord: HeardChord, key: NonNullable<AnalysisOptions['key']>) {
  const quality = triadQuality(chord.root, chord.notes);
  return quality === null ? null : degreeOfChord(key.tonic, key.mode, chord.root, quality);
}

export interface Frame {
  readonly at: number;
  readonly chord: HeardChord | null;
  readonly score: number;
  /**
   * Cuánto le sacaba al segundo candidato.
   *
   * Se guarda desde aquí y no se calcula después porque **es la mitad de la duda
   * y se perdía entera**: el análisis en diferido usaba `bestChord`, que contesta
   * el acorde a secas, y todo lo que salía de una grabación llegaba al lienzo
   * como una certeza aunque se hubiera decidido a cara o cruz.
   */
  readonly margin: number;
}

/**
 * Los acordes de una grabación, con el instante en que empieza cada uno.
 *
 * Devuelve lo mismo que va acumulando el motor en vivo —`CapturedChord[]`—, así
 * que `core/music/capture.ts` y todo lo que hay encima no se entera de por dónde
 * ha venido. Ese es el punto de la costura: se puede cambiar cómo se oye sin
 * tocar cómo se compone.
 */
export function chordsOfRecording(
  samples: Float32Array,
  options: AnalysisOptions,
): CapturedChord[] {
  const { sampleRate } = options;
  const fftSize = options.fftSize ?? DEFAULTS.fftSize;
  const hop = options.hop ?? DEFAULTS.hop;
  const accidental = options.accidental ?? DEFAULTS.accidental;
  const minScore = options.minScore ?? DEFAULTS.minScore;

  if (samples.length < fftSize) {
    return [];
  }

  // --- 1. Una pasada midiendo, para saber cómo suena el silencio de esta sala.
  const energies: number[] = [];
  for (let i = 0; i + fftSize <= samples.length; i += hop) {
    energies.push(rms(samples, i, fftSize));
  }
  const floor = noiseFloor(energies);

  // --- 2. Una ventana por salto: espectro, croma, cuánto se parece a cada
  // acorde y el que más.
  const especies = options.especies ?? ESPECIES_DEL_DIFERIDO;
  const estados = estadosDe(especies);
  const indiceDe = new Map(estados.map((estado, i) => [claveDe(estado), i]));
  const frames: Frame[] = [];
  const parecidos: (Float64Array | null)[] = [];
  const block = new Float32Array(fftSize);
  const spectrum = new Float32Array(fftSize / 2);

  for (const [index, energy] of energies.entries()) {
    const from = index * hop;
    const at = Math.round(((from + fftSize / 2) / sampleRate) * 1000);

    if (energy < floor) {
      frames.push({ at, chord: null, score: 0, margin: 0 });
      parecidos.push(null);
      continue;
    }

    block.set(samples.subarray(from, from + fftSize));
    spectrumDb(block, spectrum);
    // El mismo techo que en vivo: por encima de mil solo hay armónicos.
    const { croma, bajo } = leerEspectro(spectrum, {
      sampleRate,
      fftSize,
      maxHz: ACORDES_HASTA_HZ,
    });
    const reading = readChord(croma, {
      accidental,
      minScore,
      bajo,
      suffixes: especies,
    });
    const match = reading?.best ?? null;

    frames.push({
      at,
      chord: match === null ? null : { root: match.root, notes: match.notes },
      score: match?.score ?? 0,
      margin: reading?.margin ?? 0,
    });
    parecidos.push(parecidoConCadaUno(croma, indiceDe, minScore, especies));
  }

  // --- 3 y 4. La secuencia entera de una vez, y de ventanas a tramos.
  const tramos = tramosDeLasVentanas(frames, parecidos, estados, {
    key: options.key,
    minFrames: options.minFrames ?? DEFAULTS.minFrames,
  }).map((tramo) => ({
    root: tramo.chord.root,
    notes: tramo.chord.notes,
    at: frames[tramo.from]!.at,
    score: tramo.score,
    margin: tramo.margin,
  }));

  // --- 5. Un acorde largo que se lee a ratos con una nota de más o de menos.
  return pegarSubconjuntos(tramos, (samples.length / sampleRate) * 1000);
}

/**
 * Pega dos acordes seguidos que son el mismo acorde leído a ratos con una nota
 * de más o de menos, y se queda con la cifra que más ha sonado.
 *
 * Es lo que enseñaron las guitarras de verdad (GuitarSet,
 * [adr/0152](../../docs/adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)):
 * un `C#` de diez segundos salía `C# C#5 C# C#5…`: en unas ventanas la tercera
 * pesa poco y se parecen más a la quinta sola, y en otras se cuela una nota de
 * paso y un `C` sale `Cmaj7` un rato. La programación dinámica no lo arregla:
 * para ella son dos acordes distintos y los dos tienen buena nota.
 *
 * **Se pegan solo si tienen la misma fundamental y las notas de uno caben en las
 * del otro.** `C` con `C5` o con `Cmaj7` sí; `C` con `Am`, no, aunque compartan
 * dos notas: eso es un cambio de acorde y es justo lo que se viene a escribir. Y
 * solo dos seguidos: lo que hay en medio de otro acorde no se toca.
 *
 * **Gana la cifra que más ha durado en total**, sumando todas las veces que
 * apareció en el grupo, y en un empate la de más notas, que es la que dice más.
 * El tramo pegado empieza donde empezaba el primero, y lleva la duda de la última
 * vez que sonó la cifra ganadora: es esa lectura la que se escribe.
 *
 * Medido en el conjunto ciego, la tríada acertada por tiempo pasa del 52 al 54 %
 * con el U-87 y del 59 al 62 % con la pastilla, y lo escrito sin «?» y falso se
 * queda en la mitad; cuesta lo mismo.
 *
 * Cada acorde dura hasta el siguiente, y el último hasta `duracionMs`: el
 * diferido dice cuándo empieza un acorde, no cuándo acaba.
 */
export function pegarSubconjuntos(
  acordes: readonly CapturedChord[],
  duracionMs: number,
): CapturedChord[] {
  const grupos: GrupoDeSubconjuntos[] = [];

  for (const [i, acorde] of acordes.entries()) {
    const lectura: LecturaDelGrupo = {
      acorde,
      dura: (acordes[i + 1]?.at ?? duracionMs) - acorde.at,
    };
    const grupo = grupos[grupos.length - 1];
    if (grupo !== undefined && cabeUnoEnOtro(grupo.escrito, acorde)) {
      grupo.lecturas.push(lectura);
      grupo.escrito = laQueMasDura(grupo.lecturas, grupo.empieza);
    } else {
      grupos.push({ empieza: acorde.at, escrito: acorde, lecturas: [lectura] });
    }
  }

  return grupos.map((grupo) => grupo.escrito);
}

interface LecturaDelGrupo {
  readonly acorde: CapturedChord;
  readonly dura: number;
}

interface GrupoDeSubconjuntos {
  readonly empieza: number;
  escrito: CapturedChord;
  readonly lecturas: LecturaDelGrupo[];
}

function cabeUnoEnOtro(a: CapturedChord, b: CapturedChord): boolean {
  const dentro = (menor: CapturedChord, mayor: CapturedChord) =>
    menor.notes.every((nota) => mayor.notes.includes(nota));
  return a.root === b.root && (dentro(a, b) || dentro(b, a));
}

/** La clave de una cifra: las mismas notas en cualquier orden son la misma. */
function cifraDe(acorde: CapturedChord): string {
  return [...acorde.notes].sort((x, y) => x - y).join(',');
}

function laQueMasDura(lecturas: readonly LecturaDelGrupo[], empieza: number): CapturedChord {
  const porCifra = new Map<string, { dura: number; ultima: CapturedChord }>();
  for (const { acorde, dura } of lecturas) {
    const clave = cifraDe(acorde);
    porCifra.set(clave, { dura: (porCifra.get(clave)?.dura ?? 0) + dura, ultima: acorde });
  }

  // `reduce` sin valor inicial: el grupo lleva al menos dos lecturas.
  const ganadora = [...porCifra.values()].reduce((mejor, cifra) =>
    cifra.dura > mejor.dura ||
    (cifra.dura === mejor.dura && cifra.ultima.notes.length > mejor.ultima.notes.length)
      ? cifra
      : mejor,
  ).ultima;
  return { ...ganadora, at: empieza };
}

/** Un acorde escrito, en ventanas: dónde empieza, cuántas ocupa y su duda. */
interface TramoDeVentanas {
  readonly chord: HeardChord;
  /** La primera ventana del tramo. */
  readonly from: number;
  readonly score: number;
  readonly margin: number;
}

/**
 * De las ventanas leídas a los acordes escritos: la secuencia entera de una vez,
 * las ventanas seguidas del mismo acorde en un solo tramo y los tramos cortos
 * fuera.
 */
function tramosDeLasVentanas(
  frames: readonly Frame[],
  parecidos: readonly (Float64Array | null)[],
  estados: readonly HeardChord[],
  options: {
    readonly key?: AnalysisOptions['key'];
    readonly minFrames: number;
  },
): TramoDeVentanas[] {
  const chosen = elegirLaSecuencia(parecidos, costesDeCambiar(estados, options.key)).map(
    (estado) => (estado < 0 ? null : estados[estado]!),
  );

  // Ventanas seguidas con el mismo acorde son un solo acorde, y los tramos
  // demasiado cortos no son ningún acorde.
  const runs: { chord: HeardChord; from: number; largo: number }[] = [];

  for (const [i, chord] of chosen.entries()) {
    if (chord === null) {
      continue;
    }
    const last = runs[runs.length - 1];
    const continues =
      last !== undefined && last.from + last.largo === i && sameChord(last.chord, chord);
    if (continues) {
      last.largo += 1;
    } else {
      runs.push({ chord, from: i, largo: 1 });
    }
  }

  const out: TramoDeVentanas[] = [];
  for (const run of runs) {
    if (run.largo < options.minFrames) {
      continue;
    }
    // Dos tramos del mismo acorde separados solo por uno que se ha caído son el
    // mismo acorde: se pegan en vez de aparecer dos veces. Da igual que en medio
    // haya un silencio: el diferido no dice cuándo acaba un acorde, así que
    // pegarlos solo evita escribir el mismo dos veces.
    const previous = out[out.length - 1];
    if (previous !== undefined && sameChord(previous.chord, run.chord)) {
      continue;
    }
    out.push({ chord: run.chord, from: run.from, ...confianzaDelTramo(frames, run) });
  }

  return out;
}

/**
 * De cuánto fiarse de un tramo, para que lo que salga de una grabación se apunte
 * con la misma duda que lo que se oye en vivo.
 *
 * **Se miran solo las ventanas que oyeron este acorde por su cuenta**, y no todas
 * las del tramo. La programación dinámica extiende un acorde por encima de
 * ventanas cuyo mejor candidato era otro —para eso está, es lo que corrige las
 * ventanas sueltas—, y la puntuación de esas habla de *ese otro* acorde: meterlas
 * en la cuenta sería medir una cosa con la regla de otra.
 *
 * Y la peor de ellas, no la media: un acorde que en una de sus ventanas estuvo a
 * punto de ser otro es un acorde del que conviene preguntar.
 *
 * Cuando ninguna ventana lo oyó, el tramo entero lo puso la vecindad y no el
 * sonido. Eso es la duda máxima y se apunta como tal: sale marcado con «?» en el
 * lienzo, que es exactamente lo que es.
 */
export function confianzaDelTramo(
  frames: readonly Frame[],
  run: { readonly chord: HeardChord; readonly from: number; readonly largo: number },
): { readonly score: number; readonly margin: number } {
  const propias = frames
    .slice(run.from, run.from + run.largo)
    .filter((frame) => frame.chord !== null && sameChord(frame.chord, run.chord));

  if (propias.length === 0) {
    return { score: 0, margin: 0 };
  }
  return {
    score: Math.min(...propias.map((frame) => frame.score)),
    margin: Math.min(...propias.map((frame) => frame.margin)),
  };
}

/**
 * Los acordes entre los que se elige, en orden fijo: fundamental por
 * fundamental, y en cada una las especies en el orden de la lista. Las notas van
 * como las escribe `matchChords`, para que un acorde oído y su estado sean
 * `sameChord`.
 */
export function estadosDe(especies: readonly string[]): HeardChord[] {
  const estados: HeardChord[] = [];
  for (let root = 0; root < 12; root += 1) {
    for (const especie of especies) {
      const shape = CHORD_SHAPES[especie]!;
      estados.push({
        root: normalizePitchClass(root),
        notes: [...new Set(shape.intervals.map((i) => normalizePitchClass(root + i)))],
      });
    }
  }
  return estados;
}

/**
 * Cuánto se parece una ventana a cada acorde, y al último hueco, que es «ninguno».
 *
 * **Esto es lo que cambió** ([adr/0156](../../docs/adr/0156-el-diferido-elige-entre-todos-los-acordes.md)).
 * Antes, cada ventana votaba solo por su mejor candidato y los demás valían cero
 * en ella: si una ventana de un `Am` largo se parecía un pelo más a `C6`, para la
 * programación dinámica el `Am` no estaba sonando ahí. Ahora cada acorde lleva su
 * parecido en cada ventana, y un `Am` que pierde por una centésima en una
 * ventana sigue sumando casi lo mismo: lo que decide es quién explica mejor el
 * tramo entero. Es el Viterbi de manual sobre plantillas de croma.
 *
 * «Ninguno» vale lo mismo que el parecido mínimo: una ventana que no se parece a
 * nada lo bastante se queda sin acorde, como antes, pero ya no corta la
 * secuencia en dos.
 */
function parecidoConCadaUno(
  croma: readonly number[],
  indiceDe: ReadonlyMap<string, number>,
  minScore: number,
  especies: readonly string[],
): Float64Array {
  const fila = new Float64Array(indiceDe.size + 1);
  for (const match of matchChords(croma, {
    suffixes: especies,
    limit: Infinity,
  })) {
    fila[indiceDe.get(claveDe(match))!] = match.score;
  }
  fila[indiceDe.size] = minScore;
  return fila;
}

function claveDe(acorde: HeardChord): string {
  return `${acorde.root}:${acorde.notes.join(',')}`;
}

/**
 * Lo que cuesta pasar de cada estado a cada otro, en una tabla de
 * `(n + 1) × (n + 1)`: el último es «ninguno». Quedarse no cuesta nada.
 */
export function costesDeCambiar(
  estados: readonly HeardChord[],
  key: AnalysisOptions['key'],
): Float64Array {
  const n = estados.length + 1;
  const costes = new Float64Array(n * n).fill(CAMBIAR_CUESTA);
  for (let i = 0; i < n; i += 1) {
    costes[i * n + i] = 0;
  }
  if (key === undefined) {
    return costes;
  }

  // El grado de cada estado y los saltos de cada grado, una vez: la tabla tiene
  // diez mil casillas y preguntarlo en cada una costaba más que el análisis.
  const grados = estados.map((estado) => degreeOfHeard(estado, key));
  const saltos = new Map<DegreeSymbol, readonly DegreeMove[]>();
  const movimientos = (grado: DegreeSymbol) => {
    const conocidos = saltos.get(grado) ?? nextDegrees(key.mode, grado);
    saltos.set(grado, conocidos);
    return conocidos;
  };
  for (const [de, desde] of grados.entries()) {
    for (const [a, hasta] of grados.entries()) {
      if (de !== a) {
        costes[de * n + a] = CAMBIAR_CUESTA * factorDelPaso(desde, hasta, movimientos);
      }
    }
  }
  return costes;
}

/**
 * La secuencia de estados que mejor explica las ventanas, de una vez: Viterbi.
 *
 * Para cada ventana se guarda, por cada estado, lo mejor que se puede haber
 * llegado hasta ahí —lo que se parecían las ventanas de antes, menos lo que
 * costaron los cambios—, y al final se deshace el camino. Es lo que permite que
 * una ventana con un acorde raro se corrija con lo que vino después, que en
 * tiempo real es imposible.
 *
 * Devuelve el índice del estado de cada ventana, o -1 en las de silencio. **Los
 * tramos con sonido se resuelven por separado**: un silencio corta la canción, y
 * arrastrar el acorde de antes de un silencio al de después sería inventarse una
 * continuidad que no existe.
 */
export function elegirLaSecuencia(
  parecidos: readonly (Float64Array | null)[],
  costes: Float64Array,
): number[] {
  const elegidos = new Array<number>(parecidos.length).fill(-1);
  let inicio = 0;
  while (inicio < parecidos.length) {
    if (parecidos[inicio] === null) {
      inicio += 1;
      continue;
    }
    let fin = inicio;
    while (fin < parecidos.length && parecidos[fin] !== null) {
      fin += 1;
    }
    const tramo = parecidos.slice(inicio, fin) as Float64Array[];
    for (const [i, estado] of viterbi(tramo, costes).entries()) {
      elegidos[inicio + i] = estado;
    }
    inicio = fin;
  }
  return elegidos;
}

function viterbi(tramo: readonly Float64Array[], costes: Float64Array): number[] {
  const n = tramo[0]!.length;
  let mejor = Float64Array.from(tramo[0]!);
  const vieneDe: Int32Array[] = [];

  for (const parecido of tramo.slice(1)) {
    const ahora = new Float64Array(n);
    const desde = new Int32Array(n);
    for (let a = 0; a < n; a += 1) {
      let valor = -Infinity;
      for (let de = 0; de < n; de += 1) {
        const v = mejor[de]! - costes[de * n + a]!;
        if (v > valor) {
          valor = v;
          desde[a] = de;
        }
      }
      ahora[a] = valor + parecido[a]!;
    }
    vieneDe.push(desde);
    mejor = ahora;
  }

  let estado = 0;
  for (let i = 1; i < n; i += 1) {
    if (mejor[i]! > mejor[estado]!) {
      estado = i;
    }
  }
  const camino = new Array<number>(tramo.length);
  for (let t = tramo.length - 1; t >= 0; t -= 1) {
    // El último hueco es «ninguno», que se escribe como silencio.
    camino[t] = estado === n - 1 ? -1 : estado;
    estado = vieneDe[t - 1]?.[estado] ?? estado;
  }
  return camino;
}
