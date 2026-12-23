/**
 * Formas de hacer un acorde sobre el mástil.
 *
 * Nada de tabla de digitaciones copiada: se buscan. Para cada posición del
 * mástil se prueban las combinaciones de trastes que dan las notas del acorde y
 * se descartan las que no se pueden tocar con una mano. Así funciona con
 * cualquier acorde, incluidos los raros que no salen en ningún libro.
 */

import {
  midiToPitchClass,
  noteName,
  normalizePitchClass,
  type Accidental,
  type PitchClass,
} from '../music/notes';
import { accidentalForKey } from '../music/circle-of-fifths';
import type { KeyMode } from '../music/keys';
import { capoEnSuSitio } from '../music/song';
import { STANDARD_TUNING, type GuitarString } from './guitar';

export interface Voicing {
  /** Traste por cuerda, de la sexta a la primera. `null` es cuerda muda. */
  readonly frets: readonly (number | null)[];
  /** Traste más grave que se pisa. Cero si es un acorde al aire. */
  readonly position: number;
  /** Cuántas cuerdas suenan. */
  readonly sounding: number;
  /**
   * Si hay que hacer cejilla: el índice tumbado en el traste más bajo, pisando
   * varias cuerdas a la vez. Solo cuando hace falta —más cuerdas pisadas que
   * dedos— y solo si se puede: debajo del dedo no puede quedar una cuerda al
   * aire, que la cejilla pisaría.
   */
  readonly barre: boolean;
  /** Nombre para la interfaz: «Al aire», «5.ª posición con cejilla». */
  readonly name: string;
  readonly score: number;
}

export interface VoicingOptions {
  /** Hasta qué traste se busca. */
  readonly maxFret?: number;
  /** Cuántos trastes puede abarcar la mano. */
  readonly maxSpan?: number;
  readonly tuning?: readonly GuitarString[];
  readonly limit?: number;
  /**
   * El traste del capo. Con él, **los trastes se cuentan desde el capo**: la D
   * con el capo en el 2 sale `x32010`, la forma de C, que es para lo que se pone
   * (`sobreElCapo`). Sin capo, cero.
   */
  readonly capo?: number;
  /**
   * La nota que tiene que llevar la cuerda más grave que suena, cuando no es la
   * fundamental: las formas de un `C/E` (adr/0281). Si no es del acorde no cuenta.
   */
  readonly bajo?: PitchClass | null;
}

const DEFAULTS = { maxFret: 12, maxSpan: 4, limit: 4 } as const;

/** Los dedos que pisan: el pulgar no cuenta. */
const DEDOS = 4;

/**
 * Hasta qué traste se sigue llamando «al aire» a una forma con cuerdas sueltas.
 *
 * Es donde viven G 320003, C x32010, Em 022000, B7 x21202 o C7 x32310: ninguna
 * forma al aire de manual pasa del tercer traste. Era el cuarto, la primera
 * posición entera, y por ahí se colaban B x21402 o C#m x42120 como «al aire»
 * —el meñique estirado al 4 con una cuerda suelta—, por delante de sus cejillas.
 * Más arriba una cuerda al aire es un adorno de una forma de mástil.
 *
 * **Con una excepción: el cuarto traste con el bajo al aire y la mano en la
 * segunda posición**, sin estirar —del 2 al 4—. Es Esus2 024400, la de cualquier
 * libro: con el techo en el tercero dejaba de ser «al aire», pagaba sus tres
 * cuerdas sueltas como adorno y salía primero 022x02, con una muda en medio. B
 * x21402 y C#m x42120 siguen fuera porque estiran del 1 al 4, y Bsus4 x24400 o
 * F#7 xx4320 porque el bajo se pisa: ahí lo de manual es la cejilla.
 */
const TECHO_DEL_AIRE = 3;

/**
 * Cuántas cuerdas tienen que sonar como mínimo. Una quinta se toca con dos o
 * tres cuerdas; una cuatríada necesita al menos sus cuatro notas.
 */
function minimumSounding(chordSize: number): number {
  return Math.max(2, Math.min(4, chordSize));
}

function fretPitchClass(string: GuitarString, fret: number): PitchClass {
  return midiToPitchClass(string.midi + fret);
}

/**
 * Los intervalos de un acorde respecto a su fundamental, de menor a mayor: lo
 * que pide `chordVoicings`.
 *
 * Vivía dentro de `features/path/PathPanel.tsx`, y la tablatura de las ideas
 * necesita lo mismo para digitar los acordes que propone: un feature no importa
 * de otro, así que sube aquí, al lado de quien lo consume.
 */
export function relativeIntervals(chord: {
  readonly root: PitchClass;
  readonly notes: readonly PitchClass[];
}): number[] {
  return chord.notes.map((note) => (note - chord.root + 12) % 12).sort((a, b) => a - b);
}

/**
 * La guitarra que queda con el capo puesto: **cada cuerda al aire suena `capo`
 * semitonos más aguda**, y el cero es la cuerda que suena sobre el capo.
 *
 * Es lo que hace el capo de verdad, y por eso basta para que todo lo demás —el
 * bajo, el barro en el grave, las cuerdas al aire— se cuente bien sin tocar las
 * reglas: buscar la D en esta afinación da las formas de C, con los trastes
 * contados desde el capo, y el barro se mide con lo que suena, que es más agudo.
 */
export function sobreElCapo(
  tuning: readonly GuitarString[],
  capo: number,
): readonly GuitarString[] {
  return capo === 0 ? tuning : tuning.map((cuerda) => ({ ...cuerda, midi: cuerda.midi + capo }));
}

/**
 * El cifrado de la forma que coge la mano con el capo: la D con el capo en el 2
 * se coge con la forma de C. Es el mismo cifrado con la fundamental `capo`
 * semitonos más abajo, y su bajo también si lo lleva detrás de la barra: `D/F#`
 * con el capo en el 2 es la forma de `C/E` (adr/0281).
 *
 * La alteración la decide quien llama, que sabe la tonalidad: con capo se toca
 * en la tonalidad que queda debajo —D mayor con capo en el 2 es C mayor—, y las
 * formas se nombran como en ella. Sin decirla, la del propio cifrado, y si no
 * lleva, sostenidos: F#m o C#m son como se llaman en cualquier cancionero.
 */
export function cifradoDesdeElCapo(cifrado: string, capo: number, alteracion?: Accidental): string {
  return cifrado.replace(
    /(^|\/)([A-G])([#b]?)/g,
    (_, barra: string, letra: string, signo: string) => {
      const altura = normalizePitchClass(
        LETRAS.indexOf(letra) + (signo === '#' ? 1 : signo === 'b' ? -1 : 0) - capo,
      );
      return `${barra}${noteName(altura, alteracion ?? (signo === 'b' ? 'flat' : 'sharp'))}`;
    },
  );
}

/**
 * La alteración con que se nombran las formas con capo: la de la tonalidad que
 * queda debajo de él. D mayor con capo en el 2 se toca con las formas de C
 * mayor; Eb mayor con capo en el 1, con las de D mayor, y su Ab es la forma de G.
 */
export function alteracionBajoElCapo(tonica: PitchClass, modo: KeyMode, capo: number): Accidental {
  return accidentalForKey(normalizePitchClass(tonica - capo), modo);
}

/** Cada letra en el semitono que le toca, la C en el 0: de ahí sale la altura. */
const LETRAS = ['C', '', 'D', '', 'E', 'F', '', 'G', '', 'A', '', 'B'];

/**
 * Busca las formas de tocar un acorde.
 *
 * Reglas que se aplican, y que son las que separan una digitación real de una
 * combinación de notas cualquiera:
 *
 * - Todas las notas del acorde tienen que estar, menos la quinta justa en una
 *   cuatríada (`AcordeABuscar`).
 * - La cuerda más grave que suena lleva la fundamental. Las inversiones son
 *   válidas en música, pero no es lo que se busca al aprender un acorde.
 * - La mano abarca cuatro trastes, contando solo lo que se pisa.
 * - Hay cuatro dedos. Si se pisan más cuerdas, el índice hace cejilla en el
 *   traste más bajo, y la cejilla no puede tener debajo una cuerda al aire ni una
 *   muda: la pisaría. Lo que no cabe en cuatro dedos así no se ofrece.
 *
 * Y de las que quedan, primero la de manual (`scoreVoicing`).
 */
export function chordVoicings(
  root: PitchClass,
  intervals: readonly number[],
  options: VoicingOptions = {},
): Voicing[] {
  const {
    maxFret: techo = DEFAULTS.maxFret,
    maxSpan = DEFAULTS.maxSpan,
    tuning: afinacion = STANDARD_TUNING,
    limit = DEFAULTS.limit,
  } = options;
  // Con capo, la búsqueda es la misma sobre la guitarra que deja el capo: más
  // aguda y con `capo` trastes menos hasta el tope (`sobreElCapo`).
  const capo = capoEnSuSitio(options.capo);
  const tuning = sobreElCapo(afinacion, capo);
  const maxFret = Math.max(0, techo - capo);

  const acorde = acordeABuscar(root, intervals, options.bajo);
  const chordNotes = acorde.notas;
  const { abajo } = acorde;
  const found = new Map<string, Voicing>();

  for (let window = 0; window + maxSpan <= maxFret + 1; window += 1) {
    search(0, [], window);
  }

  function search(index: number, frets: (number | null)[], window: number): void {
    if (index === tuning.length) {
      record(frets);
      return;
    }

    const string = tuning[index]!;

    // Muda: solo se permite antes de que suene nada, o al final.
    search(index + 1, [...frets, null], window);

    const candidates: number[] = [];
    // La cuerda más grave que suena lleva el bajo, que puede no ser del acorde
    // (adr/0299): ahí cabe esa nota y encima solo las del acorde.
    const laPrimera = frets.every((value) => value === null);
    const cabe = (fret: number): boolean => {
      const nota = fretPitchClass(string, fret);
      return chordNotes.has(nota) || (laPrimera && nota === abajo);
    };
    if (cabe(0)) {
      candidates.push(0);
    }
    for (let fret = window; fret < window + maxSpan; fret += 1) {
      if (fret !== 0 && fret <= maxFret && cabe(fret)) {
        candidates.push(fret);
      }
    }

    for (const fret of candidates) {
      // La primera cuerda que suena marca el bajo, y el bajo es la fundamental,
      // o la nota que se pidió abajo.
      if (laPrimera && fretPitchClass(string, fret) !== abajo) {
        continue;
      }
      search(index + 1, [...frets, fret], window);
    }
  }

  function record(frets: readonly (number | null)[]): void {
    const signature = frets.join();
    if (found.has(signature)) {
      return;
    }
    const voicing = valorar(acorde, frets, tuning, maxSpan);
    if (voicing !== null) {
      found.set(signature, voicing);
    }
  }

  // Una por nombre. Sin esto, las cuatro mejores son la misma forma con
  // cuerdas quitadas —022100, 02210x, xx2100— que no le sirve a nadie: lo que
  // se quiere ver son maneras distintas de cogerlo. Por nombre y no por traste
  // porque en el mismo traste caben dos manos distintas: Bm al aire, x20402, y
  // Bm con cejilla en el 2, x24432. Contando solo el traste, la de cejilla —la
  // que enseña cualquier libro— no salía nunca.
  const best = new Map<string, Voicing>();
  for (const voicing of [...found.values()].sort((a, b) => b.score - a.score)) {
    if (!best.has(voicing.name)) {
      best.set(voicing.name, voicing);
    }
  }

  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Lo que se mira de un acorde en cada forma que se prueba: se calcula una vez. */
interface AcordeABuscar {
  readonly root: PitchClass;
  /** La nota que lleva la cuerda más grave que suena (adr/0281). */
  readonly abajo: PitchClass;
  /** El bajo no es del acorde: va solo en la cuerda más grave (adr/0299). */
  readonly ajeno: boolean;
  readonly notas: ReadonlySet<PitchClass>;
  readonly minimo: number;
  /**
   * La quinta, si se puede quitar. En una cuatríada la quinta justa se quita
   * como en cualquier libro —C7 x32310 no lleva el Sol—, porque no dice si el
   * acorde es mayor o menor ni qué séptima lleva. Solo ella, y cuesta un poco.
   */
  readonly quintaQueSobra: PitchClass | null;
}

function acordeABuscar(
  root: PitchClass,
  intervals: readonly number[],
  bajo?: PitchClass | null,
): AcordeABuscar {
  const notas = new Set(intervals.map((interval) => normalizePitchClass(root + interval)));
  const quinta = normalizePitchClass(root + 7);
  return {
    root,
    // La nota de abajo: la fundamental, o la que se pide.
    abajo: bajo ?? root,
    ajeno: bajo != null && !notas.has(bajo),
    notas,
    minimo: minimumSounding(notas.size),
    quintaQueSobra: notas.size >= 4 && notas.has(quinta) ? quinta : null,
  };
}

/**
 * Lo que vale una forma concreta para un acorde, o nulo si no sirve: le faltan
 * notas, pisa otras, el bajo no es la fundamental o no cabe en una mano.
 *
 * Es la cuenta que hace `chordVoicings` con cada combinación que prueba. Suelta
 * sirve para comparar dos formas que la lista no enseña juntas, porque solo da
 * una por nombre.
 */
export function valorarForma(
  root: PitchClass,
  intervals: readonly number[],
  frets: readonly (number | null)[],
  options: Pick<VoicingOptions, 'tuning' | 'maxSpan'> = {},
): Voicing | null {
  const { maxSpan = DEFAULTS.maxSpan, tuning = STANDARD_TUNING } = options;
  return valorar(acordeABuscar(root, intervals), frets, tuning, maxSpan);
}

function valorar(
  acorde: AcordeABuscar,
  frets: readonly (number | null)[],
  tuning: readonly GuitarString[],
  maxSpan: number,
): Voicing | null {
  const soundingFrets = frets.filter((fret): fret is number => fret !== null);
  if (soundingFrets.length < acorde.minimo) {
    return null;
  }

  const notas = frets.flatMap((fret, cuerda) =>
    fret === null ? [] : [fretPitchClass(tuning[cuerda]!, fret)],
  );
  // Con un bajo que no es del acorde, el acorde es lo que suena encima de él.
  const delAcorde = acorde.ajeno ? notas.slice(1) : notas;
  const covered = new Set(delAcorde);
  if (notas[0] !== acorde.abajo || delAcorde.some((nota) => !acorde.notas.has(nota))) {
    return null;
  }
  const sinQuinta =
    acorde.quintaQueSobra !== null &&
    !covered.has(acorde.quintaQueSobra) &&
    covered.size === acorde.notas.size - 1;
  if (covered.size !== acorde.notas.size && !sinQuinta) {
    return null;
  }

  const pressed = soundingFrets.filter((fret) => fret > 0);
  const position = pressed.length === 0 ? 0 : Math.min(...pressed);
  const top = pressed.length === 0 ? 0 : Math.max(...pressed);
  if (top - position >= maxSpan) {
    return null;
  }

  const barre = cejillaQueHaceFalta(frets, pressed, position);
  if (barre === null) {
    return null;
  }

  const open = soundingFrets.length - pressed.length;
  const first = frets.findIndex((fret) => fret !== null);
  const last = frets.length - 1 - [...frets].reverse().findIndex((fret) => fret !== null);
  const innerMutes = frets.slice(first, last + 1).filter((fret) => fret === null).length;
  // El cuarto traste, solo con el bajo al aire y la mano sin estirar (`TECHO_DEL_AIRE`).
  const enSegunda = top === TECHO_DEL_AIRE + 1 && top - position <= 2 && frets[first] === 0;
  const alAire = open > 0 && (top <= TECHO_DEL_AIRE || enSegunda);

  return {
    frets,
    position,
    sounding: soundingFrets.length,
    barre,
    name: describeVoicing({ position, open, top, barre }),
    score: scoreVoicing({
      subida: alAire ? 0 : Math.max(0, position - 1),
      open,
      alAire,
      innerMutes,
      agudasMudas: frets.length - 1 - last,
      retorcidos: dedosRetorcidos(frets, barre ? position : null),
      barre,
      cejillaAMedias: barre && (frets[first] !== position || frets.at(-1) !== position),
      sounding: soundingFrets.length,
      span: top - position,
      chordSize: acorde.notas.size,
      sinQuinta,
      // En una inversión el bajo es el que se pidió, así que ni embarra por ir
      // donde va ni cuenta como color doblado: C/E es 032010, con tres Mi, y
      // cobrándoselos ganaba xx2010, que nadie toca (adr/0281).
      barro: acorde.abajo === acorde.root ? barroEnElGrave(frets, tuning) : 0,
      dobladas: colorDoblado(frets, tuning, acorde.root, acorde.abajo),
    }),
  };
}

/**
 * Si la forma pide cejilla, si no la pide, o si no se puede tocar.
 *
 * Devuelve `true` con cejilla, `false` sin ella y `null` si no cabe en una mano.
 *
 * Contaba como cejilla cualquier forma con dos cuerdas en el traste más bajo, y
 * así salían dos mentiras: D xx0232 «con cejilla», que se coge con tres dedos
 * sueltos, y la primera F que se ofrecía, 103211, con cejilla en el 1 **y la
 * quinta al aire debajo**, que no se puede tocar —el índice tumbado la pisa—.
 *
 * La cejilla solo hace falta cuando hay más cuerdas pisadas que dedos, y solo
 * vale si el índice, tumbado de la primera a la última cuerda del traste más
 * bajo, no tiene debajo ninguna cuerda al aire ni muda. Con ella, el índice es un
 * dedo y cada cuerda más arriba es otro.
 */
/** Las cuerdas, por su índice de la sexta a la primera, que se pisan en un traste. */
function cuerdasEnElTraste(frets: readonly (number | null)[], traste: number): number[] {
  return frets.flatMap((fret, cuerda) => (fret === traste ? [cuerda] : []));
}

/** Dónde va la cejilla: en qué traste y de qué cuerda a qué cuerda, contando desde la sexta. */
export interface Cejilla {
  readonly traste: number;
  readonly desde: number;
  readonly hasta: number;
}

/**
 * La cejilla de una forma, para dibujarla, o nulo si no la lleva.
 *
 * El nombre decía «2.ª posición con cejilla» y el diagrama pintaba un punto por
 * cuerda, como si cada una llevara su dedo: 022453 se veía con seis dedos para
 * cuatro que hay. La barra va de la primera a la última cuerda que se pisan en el
 * traste de la cejilla, que es lo que tapa el índice tumbado.
 */
export function cejillaDe(voicing: Pick<Voicing, 'frets' | 'position' | 'barre'>): Cejilla | null {
  if (!voicing.barre) {
    return null;
  }
  const enElTraste = cuerdasEnElTraste(voicing.frets, voicing.position);
  return { traste: voicing.position, desde: enElTraste[0]!, hasta: enElTraste.at(-1)! };
}

function cejillaQueHaceFalta(
  frets: readonly (number | null)[],
  pressed: readonly number[],
  position: number,
): boolean | null {
  if (pressed.length <= DEDOS) {
    return false;
  }

  const enElTraste = cuerdasEnElTraste(frets, position);
  if (enElTraste.length < 2) {
    return null;
  }

  const debajo = frets.slice(enElTraste[0]!, enElTraste[enElTraste.length - 1]! + 1);
  if (debajo.some((fret) => fret === null || fret === 0)) {
    return null;
  }

  const dedos = 1 + pressed.filter((fret) => fret > position).length;
  return dedos <= DEDOS ? true : null;
}

/**
 * Cuántas cuerdas obligan a retorcer los dedos.
 *
 * Una cuerda pisada dos o más trastes por encima de una que tiene a cada lado
 * hace pasar un dedo por encima de otro: Bm x20402, con el La en el 4 entre el
 * Si y el Fa# del 2, o F 10321x, con el 3 entre dos del 1. Y al revés, una
 * pisada dos trastes por debajo de las de ambos lados deja el índice en medio de
 * una mano abierta: Cm x31013, Gm 310033. Con un traste de diferencia no cuesta
 * —D xx0232, G 320003 se cogen así—, y lo que tapa la cejilla no cuenta: el
 * índice tumbado no estorba a nadie.
 *
 * Sustituye a la regla que contaba dos yemas lejanas en el traste más bajo con
 * cuerdas al aire en medio: acertaba con Bm y F, pero hundía Gmaj7 320002, que
 * lleva el 2 en la quinta y en la primera y nada que retorcer.
 */
function dedosRetorcidos(frets: readonly (number | null)[], cejilla: number | null): number {
  const pisadas = frets.filter(
    (fret): fret is number => fret !== null && fret > 0 && fret !== cejilla,
  );
  let retorcidos = 0;
  for (let medio = 1; medio < pisadas.length - 1; medio += 1) {
    const aqui = pisadas[medio]!;
    const antes = pisadas.slice(0, medio);
    const despues = pisadas.slice(medio + 1);
    const lejos = (lado: number[], signo: number) =>
      lado.some((fret) => signo * (aqui - fret) >= 2);
    if ((lejos(antes, 1) && lejos(despues, 1)) || (lejos(antes, -1) && lejos(despues, -1))) {
      retorcidos += 1;
    }
  }
  return retorcidos;
}

/**
 * La nota más grave que admite cada intervalo sin sonar a barro, en MIDI.
 *
 * Es la tabla de límites graves de cualquier tratado de arreglos: una tercera
 * mayor por debajo del Si bemol 2 ya no se distingue, una segunda menor no baja
 * del Mi 3. La quinta y la octava no tienen límite en una guitarra.
 */
const LIMITE_GRAVE: Readonly<Record<number, number>> = {
  1: 52,
  2: 51,
  3: 48,
  4: 46,
  5: 46,
  6: 47,
  8: 43,
  9: 41,
  10: 41,
  11: 41,
};

/**
 * Cuántos semitones bajan las dos notas más graves por debajo de su límite.
 *
 * Por eso las formas de manual ponen encima del bajo la quinta o la octava: E
 * 022100, A x02220, Esus4 022200. Esus4 002200 o Asus4 x00230 tienen las mismas
 * notas con la cuarta pegada al bajo, y nadie las enseña. Cuenta cuánto se pasa y
 * no solo si se pasa: G 320003 baja tres semitones y sigue siendo la G de
 * todos; Fmaj7 102210, cinco, y deja paso a xx3210.
 */
function barroEnElGrave(
  frets: readonly (number | null)[],
  tuning: readonly GuitarString[],
): number {
  const [bajo, segunda] = frets.flatMap((fret, cuerda) =>
    fret === null ? [] : [tuning[cuerda]!.midi + fret],
  );
  const limite = LIMITE_GRAVE[segunda! - bajo!];
  return limite === undefined ? 0 : Math.max(0, limite - bajo!);
}

/**
 * Cuántas notas de color están dobladas: todo lo que no es la fundamental ni la
 * quinta.
 *
 * Doblar el color lo engorda y le quita voz a lo demás. Desempata dos formas en
 * la misma cejilla: Bbsus4 x13341 dobla la fundamental y la quinta, x11341 la
 * cuarta, y la de manual es la primera.
 */
function colorDoblado(
  frets: readonly (number | null)[],
  tuning: readonly GuitarString[],
  root: PitchClass,
  abajo: PitchClass,
): number {
  const veces = new Map<PitchClass, number>();
  frets.forEach((fret, cuerda) => {
    if (fret !== null) {
      const nota = fretPitchClass(tuning[cuerda]!, fret);
      veces.set(nota, (veces.get(nota) ?? 0) + 1);
    }
  });
  let dobladas = 0;
  for (const [nota, cuantas] of veces) {
    const intervalo = normalizePitchClass(nota - root);
    if (intervalo !== 0 && intervalo !== 7 && nota !== abajo) {
      dobladas += cuantas - 1;
    }
  }
  return dobladas;
}

interface VoicingShape {
  /** Los trastes que la mano sube por encima de la primera posición; cero al aire. */
  readonly subida: number;
  readonly open: number;
  /** Si es una forma al aire (`TECHO_DEL_AIRE`); si no, sus cuerdas sueltas estorban. */
  readonly alAire: boolean;
  readonly innerMutes: number;
  /** Cuerdas mudas por encima de la última que suena. */
  readonly agudasMudas: number;
  readonly retorcidos: number;
  readonly barre: boolean;
  /** Una cejilla que no va del bajo a la primera cuerda. */
  readonly cejillaAMedias: boolean;
  readonly sounding: number;
  readonly span: number;
  readonly chordSize: number;
  readonly sinQuinta: boolean;
  readonly barro: number;
  readonly dobladas: number;
}

/**
 * Lo que hace que una digitación sea la que uno toca de verdad: la de manual.
 *
 * Un profesor enseña dos familias. Las **formas al aire** de la primera
 * posición —C, A, G, E, D y sus variantes, B7 x21202, C7 x32310—, y donde no las
 * hay, **las cejillas en forma de E y de A**: el índice tumbado del bajo a la
 * primera, con la mano de E o de A encima (F 133211, Bm x24432, C#m x46654).
 * Nada de eso está en una tabla: sale de premiar lo que tienen en común y de
 * cobrar lo que tienen las formas raras.
 *
 * - **Al aire** la mano no se mueve de la primera posición, así que no paga el
 *   traste en el que pisa: G 320003 no está «más arriba» que C x32010. Fuera de
 *   ella, cada traste que sube cuesta poco: la cejilla en el 6 es tan de manual
 *   como la del 1, y solo tiene que perder frente a la misma forma más abajo.
 * - Una **cuerda al aire fuera de la primera posición** estorba: C7 x35350 o
 *   C#7 x43404 mezclan una mano de mástil con una cuerda suelta.
 * - **Las mudas** cuestan: en medio hay que apagarla con otro dedo, y arriba,
 *   rasgueando, suena si no se apaga. Las formas de manual suenan del bajo a la
 *   primera; por eso Bm es x24432 y no x2443x. En una quinta no: se toca con dos
 *   o tres cuerdas.
 * - **La cejilla a medias** cuesta: la de manual va del bajo a la primera.
 * - Restan los dedos retorcidos, el estiramiento, la cejilla un poco, el barro en
 *   el grave, el color doblado y la quinta quitada.
 *
 * Cuántas cuerdas suenan no es «cuantas más mejor»: una tríada abierta suena a
 * seis cuerdas, pero una quinta se toca con dos o tres. Por eso se compara con
 * lo que pide el acorde en vez de premiar el número a secas.
 */
function scoreVoicing(shape: VoicingShape): number {
  const ideal = shape.chordSize >= 3 ? 6 : 3;
  const mudasArriba = shape.chordSize >= 3 ? shape.agudasMudas : 0;

  return (
    20 -
    shape.subida * 0.5 +
    (shape.alAire ? shape.open * 0.6 : -shape.open * 2) -
    shape.innerMutes * 4 -
    mudasArriba * 3 -
    shape.retorcidos * 3 -
    shape.span * 0.8 -
    Math.abs(shape.sounding - ideal) * 0.5 -
    (shape.barre ? 0.5 : 0) -
    (shape.cejillaAMedias ? 3 : 0) -
    shape.barro * 0.7 -
    shape.dobladas * 0.5 -
    (shape.sinQuinta ? 1 : 0)
  );
}

/**
 * Cómo se llama una forma en la interfaz.
 *
 * «Al aire» es lo que suena con cuerdas sueltas dentro de la primera posición de
 * la mano, y no solo lo que no pisa nada: con la posición a secas, G 320003 salía
 * «2.ª posición», C x32010 «1.ª posición» y Em 022000 «2.ª posición con
 * cejilla», que son los tres primeros acordes al aire de cualquiera.
 */
export function describeVoicing(forma: {
  /** El traste más bajo que se pisa, o cero si no se pisa ninguno. */
  readonly position: number;
  /** Cuántas cuerdas suenan al aire. */
  readonly open: number;
  /** El traste más alto que se pisa, o cero. */
  readonly top: number;
  readonly barre: boolean;
}): string {
  if (forma.position === 0 || (forma.open > 0 && forma.top <= TECHO_DEL_AIRE)) {
    return 'Al aire';
  }
  return `${forma.position}.ª posición${forma.barre ? ' con cejilla' : ''}`;
}

/**
 * Cómo se escribe una digitación en texto: x02210.
 *
 * Pegado mientras todos los trastes son de una cifra, que es como se escribe en
 * cualquier cancionero. **Con uno de dos cifras se separan**: «x8710108» no se
 * sabe si es 10-10-8 o 1-0-1-0-8, y es justo la que hay que leer bien.
 */
export function voicingToText(voicing: Pick<Voicing, 'frets'>): string {
  const marcas = voicing.frets.map((fret) => (fret === null ? 'x' : String(fret)));
  const separar = voicing.frets.some((fret) => fret !== null && fret >= 10);
  return marcas.join(separar ? '-' : '');
}
