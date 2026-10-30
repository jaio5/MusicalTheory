/**
 * El espectro explicado como una suma de notas: croma NNLS, en matemática pura.
 *
 * Es el algoritmo de Mauch y Dixon (2010), escrito aquí desde el artículo y no
 * desde el código de su plugin. La idea es la contraria a la de `chroma.ts`: allí
 * se suman los picos y se **descuentan** después los que parecen armónicos de una
 * nota más grave, pico a pico y con reglas; aquí se dice de antemano **cómo suena
 * una nota entera** —su fundamental y su serie— y se busca qué mezcla de notas,
 * con pesos que no pueden ser negativos, se parece más a lo que suena. Un
 * armónico no se descuenta: lo explica la nota que lo pone, porque su perfil ya
 * lo lleva dentro.
 *
 * Por qué no negativos: una nota no puede sonar «menos que nada». Sin esa
 * condición, mínimos cuadrados explicaría un armónico de más con una nota de más
 * y otra de menos al lado, y el croma saldría con huecos negativos que no
 * significan nada.
 *
 * Aquí solo vive lo que no sabe de audio: la rejilla de frecuencias, el
 * diccionario de perfiles y el resolvedor. Lo que entra es un espectro de
 * magnitudes lineales, venga de donde venga.
 */

/** A4 = 440 Hz es la referencia de todo el dominio. */
const A4_HZ = 440;
const A4_MIDI = 69;
const SEMITONES = 12;

export interface NnlsGridOptions {
  readonly sampleRate: number;
  /** Muestras del bloque analizado: el espectro tiene la mitad de casillas. */
  readonly fftSize: number;
  /** La nota más grave del diccionario, en MIDI. 40 es el Mi grave de la guitarra. */
  readonly lowestNote?: number;
  /**
   * La nota más aguda del diccionario, en MIDI. 88 es el Mi 6.
   *
   * Más aguda de lo que suena en un acorde de guitarra, a propósito: si el
   * diccionario se acabara en la última fundamental posible, la energía de los
   * armónicos de arriba no tendría ninguna nota que la explicara salvo las de
   * abajo, y les inflaría el peso. Las notas de arriba están para recoger eso, y
   * después el croma las cuenta poco o nada (`TREBLE_FULL_UNTIL`).
   */
  readonly highestNote?: number;
  /** Casillas por semitono. Tres, como en el artículo: el centro y un tercio a cada lado. */
  readonly binsPerSemitone?: number;
  /**
   * Cuánto pesa cada armónico frente al anterior: el armónico `k` vale
   * `harmonicDecay^(k-1)`.
   *
   * **0,8, y no el 0,6 del artículo.** Una cuerda grave de guitarra no es una
   * serie que cae deprisa: la caja casi no radia por debajo de cien hercios, y su
   * quinto o su octavo armónico pueden sonar más que la fundamental (adr/0107). Con
   * un perfil que cae deprisa, la nota no puede «quedarse» con esa parte de su
   * serie, y el resolvedor la explica con notas que no se tocaron: el quinto
   * armónico de un La grave es un Do sostenido, y el La menor salía con él. Un
   * perfil que cae despacio hace lo contrario —la nota se queda corta en la
   * fundamental para no pasarse arriba—, y 0,8 es donde las dos cosas se
   * equilibran en la guitarra sintética: 11 de 12 acordes enteros, frente a 8 con
   * 0,6, en un barrido de doce posturas abiertas rasgueadas con
   * `audio/guitarra-sintetica.ts`. Es un número de guitarra sintética: con
   * grabaciones de verdad lo tiene que confirmar el banco.
   */
  readonly harmonicDecay?: number;
}

const DEFAULTS = {
  lowestNote: 40,
  highestNote: 88,
  binsPerSemitone: 3,
  harmonicDecay: 0.8,
} as const;

/**
 * Hasta dónde se mira la falda de un armónico, en casillas de la FFT.
 *
 * El lóbulo principal de la ventana de Hann ocupa dos casillas a cada lado; más
 * allá los lóbulos laterales caen por debajo de −31 dB, que es lo que mide el
 * ruido de una sala.
 */
const HANN_REACH = 2;

/** Las casillas en frecuencia logarítmica, y el perfil de cada nota sobre ellas. */
export interface NoteDictionary {
  /** La nota MIDI de cada columna del diccionario. */
  readonly notes: readonly number[];
  /** Dónde empieza y acaba cada casilla logarítmica, en casillas de la FFT. */
  readonly binEdges: readonly (readonly [number, number])[];
  /** Cada nota como lista dispersa de `[casilla, peso]`: casi todo el perfil es cero. */
  readonly columns: readonly (readonly (readonly [number, number])[])[];
  /** `AᵀA`, que no cambia entre ventanas y es lo caro de calcular una vez. */
  readonly gram: readonly Float64Array[];
}

function hzOfMidi(midi: number): number {
  return A4_HZ * 2 ** ((midi - A4_MIDI) / SEMITONES);
}

/**
 * Lo que mide la ventana de Hann a `distance` casillas de una senoide, frente a
 * lo que mide encima.
 *
 * Es la transformada de la ventana: una senoide no cae en una casilla, cae en un
 * lóbulo. En el Mi grave el semitono son 4,9 Hz y la casilla de una ventana de
 * 16384 a 48 kHz, 2,9: el Mi grave enciende el Fa de al lado, y sin decírselo al
 * diccionario ese Fa parecería una nota.
 */
export function hannLobe(distance: number): number {
  const d = Math.abs(distance);
  if (d > HANN_REACH) {
    return 0;
  }
  if (d < 1e-9) {
    return 1;
  }
  if (Math.abs(d - 1) < 1e-9) {
    // El límite de la fórmula de abajo, donde numerador y denominador se anulan.
    return 0.5;
  }
  return Math.abs(Math.sin(Math.PI * d) / (Math.PI * d) / (1 - d * d));
}

/**
 * El diccionario: una rejilla logarítmica y una columna por nota.
 *
 * Cada casilla logarítmica cubre un tercio de semitono, y **lo que vale una
 * casilla es lo más alto del espectro dentro de ella** (`logSpectrum`). Con eso,
 * el perfil de un armónico en una casilla es el lóbulo de Hann evaluado en el
 * punto de la casilla más cercano al armónico: uno si cae dentro, y lo que deje la
 * falda si cae al lado. Es la misma cuenta a los dos lados de la ecuación, y por
 * eso funciona igual en el grave —donde una casilla de la FFT es más ancha que un
 * tercio de semitono— que en el agudo —donde un tercio de semitono son varias—.
 */
export function noteDictionary(options: NnlsGridOptions): NoteDictionary {
  const { sampleRate, fftSize } = options;
  const lowestNote = options.lowestNote ?? DEFAULTS.lowestNote;
  const highestNote = options.highestNote ?? DEFAULTS.highestNote;
  const perSemitone = options.binsPerSemitone ?? DEFAULTS.binsPerSemitone;
  const decay = options.harmonicDecay ?? DEFAULTS.harmonicDecay;
  const binHz = sampleRate / fftSize;
  const half = 1 / (2 * perSemitone);

  // Un semitono de margen por cada lado: la falda de la nota de un extremo tiene
  // que caer dentro de la rejilla, o el diccionario la vería más estrecha de lo
  // que es.
  const binEdges: (readonly [number, number])[] = [];
  const binCount = (highestNote - lowestNote + 2) * perSemitone + 1;
  for (let i = 0; i < binCount; i += 1) {
    const center = lowestNote - 1 + i / perSemitone;
    binEdges.push([hzOfMidi(center - half) / binHz, hzOfMidi(center + half) / binHz]);
  }
  const top = binEdges[binEdges.length - 1]![1];

  const notes: number[] = [];
  const columns: (readonly [number, number])[][] = [];
  for (let note = lowestNote; note <= highestNote; note += 1) {
    notes.push(note);
    const column = new Float64Array(binCount);
    const fundamental = hzOfMidi(note) / binHz;
    for (let k = 1; k * fundamental <= top; k += 1) {
      const where = k * fundamental;
      const weight = decay ** (k - 1);
      for (const [i, [from, to]] of binEdges.entries()) {
        const distance = where < from ? from - where : where > to ? where - to : 0;
        column[i]! += weight * hannLobe(distance);
      }
    }
    const sparse: [number, number][] = [];
    for (const [i, value] of column.entries()) {
      if (value > 0) {
        sparse.push([i, value]);
      }
    }
    columns.push(sparse);
  }

  const gram = columns.map(() => new Float64Array(columns.length));
  for (const [a, columnA] of columns.entries()) {
    const dense = new Float64Array(binCount);
    for (const [i, value] of columnA) {
      dense[i] = value;
    }
    for (const [b, columnB] of columns.entries()) {
      let sum = 0;
      for (const [i, value] of columnB) {
        sum += dense[i]! * value;
      }
      gram[a]![b] = sum;
    }
  }

  return { notes, binEdges, columns, gram };
}

/** El espectro lineal, interpolado entre casillas: la FFT da puntos, no una curva. */
function magnitudeAt(magnitudes: Float32Array | readonly number[], bin: number): number {
  const below = Math.floor(bin);
  const fraction = bin - below;
  // La rejilla acaba en el Mi 6 más un semitono, muy lejos del final del espectro.
  const a = magnitudes[below]!;
  const b = magnitudes[below + 1]!;
  return a + (b - a) * fraction;
}

/**
 * El espectro en la rejilla logarítmica: lo más alto dentro de cada casilla.
 *
 * El máximo y no la suma ni la media: una casilla de un tercio de semitono a mil
 * hercios abarca siete de la FFT, y la media aplastaría un pico contra seis
 * casillas de nada; en el grave, donde la casilla logarítmica es más estrecha que
 * la de la FFT, el máximo de la curva interpolada es lo que se tiene.
 */
export function logSpectrum(
  magnitudes: Float32Array | readonly number[],
  dictionary: NoteDictionary,
): Float64Array {
  const out = new Float64Array(dictionary.binEdges.length);
  for (const [i, [from, to]] of dictionary.binEdges.entries()) {
    let highest = Math.max(magnitudeAt(magnitudes, from), magnitudeAt(magnitudes, to));
    for (let bin = Math.ceil(from); bin <= to; bin += 1) {
      highest = Math.max(highest, magnitudes[bin]!);
    }
    out[i] = highest;
  }
  return out;
}

/**
 * Quita el fondo: a cada casilla, la media de su octava alrededor.
 *
 * Es el «blanqueo» del artículo a medias: se resta la media local y lo que queda
 * por debajo se pone a cero. El ruido de sala y las faldas anchas son un suelo
 * que sube y baja despacio con la frecuencia; las notas son picos encima. Sin
 * restarlo, el resolvedor gasta notas en explicar el suelo y el croma sale con
 * un poco de todo. No se divide por la desviación, como en el artículo: en una
 * guitarra sola eso levanta el ruido de las zonas vacías hasta la altura de las
 * notas.
 */
export function subtractBackground(spectrum: Float64Array, halfWidth: number): Float64Array {
  const out = new Float64Array(spectrum.length);
  for (let i = 0; i < spectrum.length; i += 1) {
    const from = Math.max(0, i - halfWidth);
    const to = Math.min(spectrum.length - 1, i + halfWidth);
    let sum = 0;
    for (let j = from; j <= to; j += 1) {
      sum += spectrum[j]!;
    }
    out[i] = Math.max(0, spectrum[i]! - sum / (to - from + 1));
  }
  return out;
}

export interface NnlsOptions {
  /** Vueltas como mucho. Con este diccionario converge en unas decenas. */
  readonly maxSweeps?: number;
  /** Se para cuando ningún peso se mueve más que esto, frente al mayor. */
  readonly tolerance?: number;
}

/**
 * Mínimos cuadrados no negativos: la `x ≥ 0` que hace `‖A·x − y‖` mínimo.
 *
 * **Por coordenadas y con la proyección**, no con Lawson-Hanson. Cada vuelta
 * recorre las notas y a cada una le pone el peso que mejor explica lo que las
 * demás no explican, cortado en cero; el gradiente se lleva al día con una
 * columna de `AᵀA` por cada cambio. Con cuarenta y nueve notas, una vuelta son
 * dos mil cuatrocientas multiplicaciones, y el problema es convexo: converge al
 * mismo mínimo que Lawson-Hanson sin tener que factorizar nada ni llevar la
 * cuenta de qué variables están activas. Para un prototipo que tiene que ser
 * barato y fácil de leer, es lo que compensa.
 *
 * Entra `AᵀA` y `Aᵀy` y no `A` e `y`: así la parte cara —el producto del
 * diccionario por sí mismo— se hace una vez y no en cada ventana.
 */
export function nnlsSolve(
  gram: readonly Float64Array[],
  aty: Float64Array,
  options: NnlsOptions = {},
): Float64Array {
  const { maxSweeps = 200, tolerance = 1e-4 } = options;
  const n = aty.length;
  const x = new Float64Array(n);
  // El gradiente de ½‖Ax − y‖², que con x = 0 es −Aᵀy.
  const gradient = aty.map((value) => -value);

  for (let sweep = 0; sweep < maxSweeps; sweep += 1) {
    let moved = 0;
    let largest = 0;
    for (let j = 0; j < n; j += 1) {
      const diagonal = gram[j]![j]!;
      if (diagonal <= 0) {
        continue;
      }
      const next = Math.max(0, x[j]! - gradient[j]! / diagonal);
      const delta = next - x[j]!;
      if (delta !== 0) {
        x[j] = next;
        const column = gram[j]!;
        for (let i = 0; i < n; i += 1) {
          gradient[i]! += column[i]! * delta;
        }
        moved = Math.max(moved, Math.abs(delta));
      }
      largest = Math.max(largest, x[j]!);
    }
    if (moved <= tolerance * largest) {
      break;
    }
  }
  return x;
}

/** `Aᵀy` con las columnas dispersas del diccionario. */
export function projectOnDictionary(
  dictionary: NoteDictionary,
  spectrum: Float64Array,
): Float64Array {
  return Float64Array.from(dictionary.columns, (column) =>
    column.reduce((sum, [i, value]) => sum + value * spectrum[i]!, 0),
  );
}

/**
 * Hasta qué nota cuenta entera en el croma, y desde cuál deja de contar.
 *
 * Hasta Si 4 entera, que es más que la nota más aguda de una cejilla en el
 * quinto traste (La 4); desde Sol 5, nada. Lo de en medio cuenta cada vez menos.
 * **Es lo que más pesa en el resultado**, más que el perfil: las notas de arriba
 * están en el diccionario para recoger los armónicos altos de las cuerdas graves
 * —el quinto y el sexto de un Mi grave son un Sol sostenido 4 y un Si 4—, y si
 * votaran enteras, el Mi grave solo se leería Mi mayor. Con el corte en Mi 5, la
 * guitarra sintética daba 8 de 12 acordes; con el corte en Si 4, 11.
 */
const TREBLE_FULL_UNTIL = 71;
const TREBLE_GONE_AT = 79;

/**
 * Hasta dónde llega el registro del bajo: entero hasta Mi 3, nada desde Mi 4.
 *
 * Es el de las tres cuerdas graves al aire y en los primeros trastes, que es
 * donde un guitarrista pone la nota que manda.
 */
const BASS_FULL_UNTIL = 52;
const BASS_GONE_AT = 64;

/**
 * Lo que tiene que pesar una nota, frente a la más fuerte, para contar como el
 * bajo. El mismo número que en `chroma.ts` por la misma razón: por debajo hay
 * faldas y restos que el resolvedor no ha sabido a quién dar.
 */
const BASS_MINIMUM = 0.15;

function ramp(note: number, fullUntil: number, goneAt: number): number {
  if (note <= fullUntil) {
    return 1;
  }
  return note >= goneAt ? 0 : (goneAt - note) / (goneAt - fullUntil);
}

/** Lo que se lee de los pesos de las notas. */
export interface NnlsChroma {
  /** El croma «de notas», con el máximo a 1, o todo ceros si no suena nada. */
  readonly chroma: number[];
  /** El croma del registro grave, con el máximo a 1, o todo ceros. */
  readonly bassChroma: number[];
  /** La clase de la nota más grave que pesa algo, o null. */
  readonly bass: number | null;
}

function normalized(values: number[]): number[] {
  const top = Math.max(...values);
  return top <= 0 ? values : values.map((value) => value / top);
}

/**
 * De los pesos de cada nota, los dos cromas y el bajo.
 *
 * El bajo es **la nota más grave que pesa algo**, y no la clase más fuerte del
 * croma de bajo: en un Do con Mi abajo el Do pesa más —suena dos veces—, y es el
 * Mi el que dice cómo se ha tocado. El croma de bajo se devuelve igualmente,
 * porque es lo que usa el artículo y es lo que hay que mirar para saber si el
 * bajo se ha elegido bien.
 */
export function chromaOfWeights(notes: readonly number[], weights: Float64Array): NnlsChroma {
  const chroma = new Array<number>(SEMITONES).fill(0);
  const bassChroma = new Array<number>(SEMITONES).fill(0);
  let strongest = 0;
  for (const [j, note] of notes.entries()) {
    const weight = weights[j]!;
    const pitchClass = note % SEMITONES;
    chroma[pitchClass]! += weight * ramp(note, TREBLE_FULL_UNTIL, TREBLE_GONE_AT);
    bassChroma[pitchClass]! += weight * ramp(note, BASS_FULL_UNTIL, BASS_GONE_AT);
    if (note < TREBLE_GONE_AT) {
      strongest = Math.max(strongest, weight);
    }
  }

  let bass: number | null = null;
  if (strongest > 0) {
    const lowest = notes.findIndex(
      (note, j) => note < BASS_GONE_AT && weights[j]! >= strongest * BASS_MINIMUM,
    );
    bass = lowest < 0 ? null : notes[lowest]! % SEMITONES;
  }

  return { chroma: normalized(chroma), bassChroma: normalized(bassChroma), bass };
}
