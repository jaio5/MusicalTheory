/**
 * El punteo: las notas que van por encima de los acordes.
 *
 * Es la mitad que le faltaba al montaje. Hasta aquí una canción era armonía y su
 * reparto en el tiempo —`capture.ts` lo dice de su propia captura: «no hay ritmo
 * dentro del compás, no hay melodía»— y con eso se puede montar el acompañamiento
 * entero y ni una sola línea de solo.
 *
 * ## Semitonos desde la tónica, no notas ni grados de escala
 *
 * Una nota se guarda como **cuántos semitonos está por encima de la tónica de la
 * canción**: 0 es la tónica, 7 la quinta, 12 la octava, -5 la cuarta de abajo.
 *
 * Frente a guardar la nota (un `F#`), es la misma lección que ya aprendieron los
 * acordes tres veces: cambiar la canción de tonalidad se convierte en no hacer
 * nada, porque el punteo se mueve con ella. Un `F#` guardado tal cual solo
 * significa algo en la tonalidad en la que se escribió.
 *
 * Frente a guardar el **grado de la escala** —«la tercera nota de la pentatónica»—
 * que sería lo más seguro para quien no sabe música, se pierde una cosa y se gana
 * otra: se pierde que cambiar de escala arrastre el punteo, y se gana que se pueda
 * escribir una nota que no está en la escala. Y eso hace falta: la nota de paso
 * cromática es medio idioma del blues, y una partitura donde no se puede escribir
 * un cromatismo no es una partitura, es una rejilla.
 *
 * Quien no quiera salirse tiene `isInScaleOffset` y una interfaz que solo le
 * ofrece las de dentro; quien sepa, escribe la de fuera.
 *
 * ## El tiempo va en pulsos, y las duraciones son las que se pueden dibujar
 *
 * `start` son pulsos desde que empieza la parte, y `length` lo que dura. Las dos
 * caen en una rejilla de un cuarto de pulso, y `length` además se limita a las
 * siete que tienen figura —de la semicorchea a la redonda, con sus puntillos—. Es
 * lo que hace
 * que la misma melodía se pueda enseñar como bloques y como partitura sin que la
 * segunda tenga que inventarse una figura para un valor que no existe.
 *
 * Dominio puro: ni reloj, ni azar, ni `AudioContext`. Los identificadores entran
 * por parámetro, como en `arrangement.ts`.
 */

import type { KeyMode } from './keys';
import { accidentalForKey, keySignature, pitchOfLetter } from './circle-of-fifths';
import { normalizePitchClass, noteName, type PitchClass } from './notes';
import { scaleNotes, type ScaleId } from './scales';
import { clampBpm, msPerBeat } from './tempo';

/** Una nota del punteo. */
export interface LeadNote {
  readonly id: string;
  /** Semitonos sobre la tónica de la canción. Negativo va por debajo. */
  readonly offset: number;
  /** Pulsos desde el principio de la parte. */
  readonly start: number;
  /** Pulsos que suena. */
  readonly length: number;
  /**
   * Lo limpia que llegó al oírla, de 0 a 1. Ausente en lo escrito a mano.
   *
   * Es la hermana del margen de los acordes, y sirve para lo mismo: marcar en la
   * partitura de qué notas no se estuvo seguro para poder mirarlas. Una cuerda
   * que roza, dos que suenan a la vez o una nota apagada dan claridad baja, y
   * ahí es donde el motor monofónico se inventa alturas.
   */
  readonly clarity?: number;
  /**
   * La cuerda en la que se toca, si quien escribe la ha fijado. Ausente, la
   * elige la tablatura.
   *
   * Numerada como `GuitarString.number` en `core/instrument/guitar.ts`: la 1 es la
   * aguda y la 6 la grave. **Es un deseo y no una altura**: la misma nota se toca
   * en dos o tres sitios del mástil y la tablatura propone uno, pero quien sabe
   * por dónde va su mano —un punteo en la quinta posición, una nota que se deja
   * sonar al aire— tiene que poder decirlo y que se quede dicho.
   *
   * Por eso viaja con la nota al moverla en el tiempo o estirarla y **se borra al
   * cambiarla de altura**: la cuerda se eligió para esa nota, y en otra puede ni
   * existir (una sexta no llega al Mi de arriba). Lo que no se borra es lo que no
   * toca la nota: cambiar la tonalidad o el capo puede dejarla imposible, y quien
   * dibuja la tablatura es quien la ignora en ese caso, no esto.
   */
  readonly cuerda?: number;
}

/**
 * Las cuerdas que existen, de la aguda a la grave.
 *
 * Seis, como todas las afinaciones de `core/instrument/tunings.ts` («hoy son seis
 * siempre»). Se escribe aquí y no se importa de allí porque `core/instrument`
 * ya importa de `core/music`, y al revés haría un ciclo.
 */
export const PRIMERA_CUERDA = 1;
export const ULTIMA_CUERDA = 6;

/** Si eso es el número de una cuerda: un entero de la primera a la sexta. */
export function esCuerda(valor: unknown): valor is number {
  return (
    typeof valor === 'number' &&
    Number.isInteger(valor) &&
    valor >= PRIMERA_CUERDA &&
    valor <= ULTIMA_CUERDA
  );
}

/**
 * Por debajo de esto, una nota oída se marca como dudosa.
 *
 * El motor de tono ya descarta lo que no llega a `MIN_CLARITY` —ahí decide si
 * hay nota o no—. Esto es otra cosa: hay nota, pero llegó sucia. Medio camino
 * entre ese suelo y la señal limpia.
 */
export const NOTA_DUDOSA = 0.75;

/** Si de esta nota conviene dudar. Lo escrito a mano nunca lo es. */
export function isDoubtfulNote(note: LeadNote): boolean {
  return note.clarity !== undefined && note.clarity < NOTA_DUDOSA;
}

/**
 * La rejilla del tiempo: un cuarto de pulso.
 *
 * Es la semicorchea en un compás de cuatro por cuatro. **Era media pulsación —la
 * corchea— y eso partía los punteos.** Un guitarrista tocando semicorcheas a 100
 * bpm pone una nota cada 150 ms, y con la rejilla en la corchea cada dos caían en
 * el mismo sitio: seis notas seguidas salían en cuatro posiciones, dibujadas una
 * encima de otra. No es un caso raro, es un punteo normal.
 *
 * Aquí se decía que más fino daría «notas que el pentagrama no sabe escribir»,
 * y era verdad mientras la lista de figuras empezara en la corchea. Ahora empieza
 * en la semicorchea y el dibujo la sabe hacer, así que el argumento se mueve con
 * ella. Lo que sigue en pie es que **la rejilla y las figuras se mueven juntas**:
 * una rejilla más fina que la figura más corta vuelve a poner notas donde no se
 * pueden escribir.
 */
export const GRID = 0.25;

/**
 * Las duraciones que existen, en pulsos.
 *
 * Son las siete que tienen figura en un compás de cuatro por cuatro:
 * semicorchea, corchea, negra, negra con puntillo, blanca, blanca con puntillo y
 * redonda. Que la lista viva aquí y no en el dibujo es lo que garantiza que nunca
 * haya una nota sin figura con la que escribirla.
 *
 * La semicorchea entró con la rejilla: sin ella, un punteo normal no se podía
 * escribir y las notas se apilaban.
 */
export const NOTE_LENGTHS: readonly number[] = [0.25, 0.5, 1, 1.5, 2, 3, 4];

/**
 * La corchea de tresillo: un tercio de pulso, tres en una negra
 * ([adr/0291](../../../docs/adr/0291-el-tresillo-de-corcheas-se-escribe.md)).
 *
 * **No está en `NOTE_LENGTHS` a propósito.** Esa lista es la rejilla de
 * semicorcheas: con ella se redondea lo que se oye, se parten las notas ligadas
 * y se escriben las figuras de un acorde, y un tercio ahí dentro haría salir
 * tresillos donde alguien tocó una corchea corta. El tresillo solo existe si se
 * pide: una nota con esta duración exacta, que entonces vive en los tercios del
 * pulso (`inicioDe`).
 */
export const TRESILLO = 1 / 3;

/** Si una duración es la corchea de tresillo, con el margen de haber pasado por un JSON. */
export function esDeTresillo(length: number): boolean {
  return Math.abs(length - TRESILLO) < 1e-6;
}

/**
 * Cómo se escribe una duración: la figura, en datos.
 *
 * **Vive aquí porque son hechos de notación y no píxeles**, y porque los pedían
 * dos dibujos que no se conocen: el pentagrama (`arrange/Staff.tsx`) y la figura
 * suelta del selector de duración (`arrange/Figura.tsx`). Estaban los dos con su
 * propia copia, y eso costó un fallo de los que la duplicación produce siempre:
 * al bajar la rejilla a la semicorchea ([adr/0049](../../../docs/adr/0049-la-rejilla-llega-a-la-semicorchea.md))
 * se le pusieron dos corchetes en el pentagrama y en el selector se quedó con uno,
 * así que la semicorchea se dibujaba igual que la corchea y se llamaba «0.25
 * pulsos».
 */
export interface Figura {
  /** El nombre, que es lo que oye quien no ve el dibujo. */
  readonly nombre: string;
  /** Si la cabeza va sin rellenar: la blanca y las más largas. */
  readonly hueca: boolean;
  /** Si lleva plica. La redonda no. */
  readonly plica: boolean;
  /**
   * Cuántos corchetes lleva la plica: uno la corchea, **dos la semicorchea**.
   *
   * Era un sí o no, y con la semicorchea dejó de valer: las dos llevarían uno y un
   * punteo rápido saldría escrito al doble de lo que dura. Es lo mismo que pasa en
   * cualquier partitura: el número de corchetes **es** la figura.
   */
  readonly corchetes: number;
  /** Si lleva puntillo. */
  readonly punto: boolean;
  /** Si es de tresillo: se escribe como su figura con un «3» encima. */
  readonly tresillo: boolean;
}

/** Cómo se llama cada duración de `NOTE_LENGTHS`. */
const NOMBRES: Readonly<Record<number, string>> = {
  0.25: 'semicorchea',
  0.5: 'corchea',
  1: 'negra',
  1.5: 'negra con puntillo',
  2: 'blanca',
  3: 'blanca con puntillo',
  4: 'redonda',
};

export function figuraDe(length: number): Figura {
  if (esDeTresillo(length)) {
    return {
      nombre: 'corchea de tresillo',
      hueca: false,
      plica: true,
      corchetes: 1,
      punto: false,
      tresillo: true,
    };
  }
  return {
    // Nunca hace falta el respaldo con una duración de `NOTE_LENGTHS`, que son
    // las únicas que el modelo deja escribir; está para que un número que venga
    // de fuera se lea como algo en vez de quedarse en blanco.
    nombre: NOMBRES[length] ?? `${length} pulsos`,
    hueca: length >= 2,
    plica: length < 4,
    corchetes: length < 0.5 ? 2 : length < 1 ? 1 : 0,
    // Los puntillos son los dos valores de la lista que no son potencia de dos.
    punto: length === 1.5 || length === 3,
    tresillo: false,
  };
}

/**
 * La octava del punteo, como número MIDI de referencia.
 *
 * 67 es el Sol de la segunda línea del pentagrama, y está elegido mirando la
 * partitura: con la referencia una octava más arriba, la tónica caía en el tercer
 * espacio y medio punteo se dibujaba por encima de las cinco líneas, todo a base
 * de líneas adicionales. Así el grueso de lo que se escribe cae dentro.
 */
const MELODY_BASE_MIDI = 67;

/** Dónde cae la tónica de cada tonalidad: del Do central (60) al Si de encima (71). */
function midiDeLaTonica(tonic: PitchClass): number {
  return MELODY_BASE_MIDI - (MELODY_BASE_MIDI % 12) + tonic;
}

/**
 * Lo más grave que suena en el punteo: el Mi2, la sexta cuerda al aire.
 *
 * **Es un MIDI y no unos semitonos**, porque lo que manda aquí es la guitarra y
 * no la tonalidad. El suelo era una octava bajo la tónica, y como la tónica cae
 * entre el Do central y el Si de encima, lo más grave escribible iba del Do3 al
 * Si3 según la canción: la sexta cuerda entera, y media quinta, no se podían ni
 * tocar ni escribir. Un riff en Mi en la sexta al aire es medio rock.
 */
export const MIDI_MAS_GRAVE_DEL_PUNTEO = 40;

/**
 * Lo más grave que se puede **guardar**: el Do2, la sexta al aire de la afinación
 * más grave que hay (Drop C). Con otra afinación que la estándar el suelo de lo que
 * se escribe baja hasta su sexta (adr/0257), y lo guardado tiene que caber. Un test
 * lo ata a `TUNINGS`: una afinación nueva más grave lo tiene que bajar.
 */
export const MIDI_MAS_GRAVE_QUE_SE_GUARDA = 36;

/**
 * Lo más grave y lo más agudo que se puede **guardar**, en semitonos sobre la
 * tónica.
 *
 * El suelo es el que deja llegar al Do2 —la sexta de la afinación más grave, adr/0257—
 * en la tonalidad donde está más lejos —Si, con la tónica en el 71—, y se queda fijo en vez de moverse con la tónica por lo
 * mismo que una nota se guarda en semitonos: **cambiar de tonalidad no puede
 * romper lo escrito**. Con un suelo que dependiera de la tónica, una nota grave
 * escrita en Mi pasaría a ser inválida al poner la canción en Do, y cada lector
 * —el lienzo, la copia, la cuenta— la tiraría.
 *
 * Así que en las tonalidades bajas se puede guardar algo por debajo del Mi2. El
 * suelo de verdad, el que depende de la tónica, es `offsetMasGrave`: es el que
 * usan lo que se oye y lo que se propone, y el que tiene que ofrecer quien deja
 * escribir.
 *
 * El techo no cambia: dos octavas sobre la tónica.
 */
export const MIN_OFFSET = MIDI_MAS_GRAVE_QUE_SE_GUARDA - midiDeLaTonica(11);
export const MAX_OFFSET = 24;

/**
 * La nota más grave que cabe en esta tonalidad, en semitonos sobre la tónica: la
 * que suena en el Mi2. En Do son veinte por debajo; en Si, treinta y uno.
 */
export function offsetMasGrave(
  tonic: PitchClass,
  /** El MIDI de la cuerda más grave al aire, si la canción no va en la estándar. */
  grave: number = MIDI_MAS_GRAVE_DEL_PUNTEO,
): number {
  return grave - midiDeLaTonica(tonic);
}

/** Si una altura se puede tocar y escribir en esta tonalidad: del Mi2 a dos octavas sobre la tónica. */
export function cabeEnElPunteo(offset: number, tonic: PitchClass, grave?: number): boolean {
  return offset >= offsetMasGrave(tonic, grave) && offset <= MAX_OFFSET;
}

/** Cuántas notas caben en una parte. El mismo orden que los bloques de acorde. */
export const MAX_LEAD_NOTES = 64;

export function snapToGrid(beats: number): number {
  return Math.round(beats / GRID) * GRID;
}

/**
 * La altura escribible más cercana.
 *
 * Sin tonalidad acota a lo que se puede guardar (`MIN_OFFSET`), que es lo que
 * hace el modelo, que no la conoce. Con ella acota además al Mi2, que es lo que
 * quiere quien baja una nota con el teclado: que se pare en la sexta al aire.
 */
export function clampOffset(offset: number, tonic?: PitchClass, grave?: number): number {
  if (Number.isNaN(offset)) {
    return 0;
  }
  const suelo = tonic === undefined ? MIN_OFFSET : offsetMasGrave(tonic, grave);
  return Math.min(MAX_OFFSET, Math.max(suelo, Math.round(offset)));
}

/**
 * La duración escribible más cercana.
 *
 * Redondea a la de la lista que menos se aleje, y no a la anterior ni a la
 * siguiente: arrastrando el borde de una nota de una negra hacia la blanca, lo
 * que se quiere a mitad de camino es la que esté más cerca, no siempre la corta.
 */
export function snapLength(beats: number): number {
  if (Number.isNaN(beats)) {
    return 1;
  }
  // El tresillo no se alcanza redondeando: solo si llega tal cual.
  if (esDeTresillo(beats)) {
    return TRESILLO;
  }
  return NOTE_LENGTHS.reduce((mejor, candidata) =>
    Math.abs(candidata - beats) < Math.abs(mejor - beats) ? candidata : mejor,
  );
}

/**
 * La figura más larga que cabe en ese hueco, sin pasarse.
 *
 * `snapLength` busca la más **parecida**, y eso sirve para escribir lo que duró
 * una nota pero no para recortarla: la más parecida a 0,7 pulsos es la negra, que
 * no cabe. Y un hueco no cae siempre en una figura —dos inicios de la rejilla
 * pueden estar a 0,75 de distancia, que es una corchea con puntillo y no está en
 * la lista—, así que hay que bajar a la que cabe.
 *
 * El hueco nunca es menor que `GRID`, y `GRID` es la figura más corta, así que
 * siempre hay una.
 */
function figuraQueCabe(beats: number): number {
  // La lista va de menor a mayor, así que la última que cabe es la más larga.
  let mejor = NOTE_LENGTHS[0]!;
  for (const figura of NOTE_LENGTHS) {
    if (figura <= beats) {
      mejor = figura;
    }
  }
  return mejor;
}

/** Un trozo de una nota tal como se escribe: una figura, y dónde empieza. */
export interface TrozoLigado {
  readonly start: number;
  /** Una de `NOTE_LENGTHS`: lo que tiene figura. */
  readonly length: number;
}

/**
 * Las figuras con que se escribe una nota, ligadas entre sí (adr/0286).
 *
 * **Una nota se parte en cada barra de compás que cruza**, que es lo que hace
 * una partitura: una blanca que empieza en el cuarto pulso es una negra ligada
 * a otra negra, y dibujada entera donde empieza enseña un compás con cinco
 * pulsos. Dentro del compás, cada trozo es la figura más larga que cabe; lo que
 * sobra —una nota de dos pulsos y medio venida de fuera— sigue en otra figura
 * ligada.
 *
 * **Es cómo se escribe, no lo que se guarda**: la nota sigue siendo una, con su
 * `start` y su `length`, y se mueve, suena y se borra entera. Lo mismo hace ya
 * el MusicXML (`instrument/musicxml.ts`).
 */
export function trozosLigados(start: number, length: number, beatsPerBar: number): TrozoLigado[] {
  // Una corchea de tresillo es una figura, y no cruza la barra: empieza en un tercio.
  if (esDeTresillo(length)) {
    return [{ start, length }];
  }
  const trozos: TrozoLigado[] = [];
  const fin = start + length;
  let desde = start;
  // Medio paso de rejilla de margen: una resta de decimales no abre un trozo de más.
  while (fin - desde > GRID / 2) {
    const barra = (Math.floor(desde / beatsPerBar) + 1) * beatsPerBar;
    const figura = figuraQueCabe(Math.min(fin, barra) - desde);
    trozos.push({ start: desde, length: figura });
    desde += figura;
  }
  return trozos;
}

export function clampStart(beats: number): number {
  if (Number.isNaN(beats)) {
    return 0;
  }
  return Math.max(0, snapToGrid(beats));
}

/** Las corcheas de tresillo que caen en un mismo pulso: lo que lleva un «3» encima. */
export interface GrupoDeTresillo {
  /** El pulso en que caen, contado desde cero. */
  readonly pulso: number;
  readonly notas: readonly LeadNote[];
}

/** Los tresillos de unas notas, pulso a pulso y en orden. Un grupo puede ir incompleto. */
export function gruposDeTresillo(notes: readonly LeadNote[]): GrupoDeTresillo[] {
  const porPulso = new Map<number, LeadNote[]>();
  for (const note of notes) {
    if (esDeTresillo(note.length)) {
      // El margen, por si un tercio llega una pizca por debajo del pulso.
      const pulso = Math.floor(note.start + 1e-6);
      porPulso.set(pulso, [...(porPulso.get(pulso) ?? []), note]);
    }
  }
  return [...porPulso.entries()]
    .sort(([a], [b]) => a - b)
    .map(([pulso, notas]) => ({ pulso, notas }));
}

/**
 * Dónde empieza una nota de esa duración: en la rejilla de semicorcheas, o en
 * los tercios del pulso si es de tresillo (adr/0291). Es lo que mantiene las
 * tres de un tresillo en su sitio al moverlas, guardarlas y volver a leerlas.
 */
export function inicioDe(beats: number, length: number): number {
  if (!esDeTresillo(length) || Number.isNaN(beats)) {
    return clampStart(beats);
  }
  return Math.max(0, Math.round(beats * 3) / 3);
}

/** Si esa altura cae dentro de la escala que se está usando. */
export function isInScaleOffset(offset: number, tonic: PitchClass, scaleId: ScaleId): boolean {
  const pitch = normalizePitchClass(tonic + offset);
  return scaleNotes(tonic, scaleId).includes(pitch);
}

/** El número MIDI con el que suena, para dársela al reproductor. */
export function midiOf(note: LeadNote, tonic: PitchClass, baseMidi = MELODY_BASE_MIDI): number {
  // La base se lleva a la tónica de la canción dentro de esa octava, y desde ahí
  // los semitonos son los que dice la nota. Sin esto, el mismo punteo saltaría de
  // octava al cambiar de tonalidad en la rueda.
  return baseMidi - (baseMidi % 12) + tonic + note.offset;
}

/**
 * Cómo se escribe esa altura: la letra, la alteración y en qué octava cae.
 *
 * El pentagrama necesita las tres por separado y no un nombre pegado: la **letra**
 * decide la línea —un F y un F# van en la misma—, la **alteración** es un signo
 * delante, y la **octava** dice cuántas líneas hay que subir.
 *
 * La alteración sale de la tonalidad, como en todo el resto de la aplicación: en
 * las de sostenidos se escribe con sostenidos y en las de bemoles con bemoles.
 * Nunca salen dobles alteraciones, porque los nombres de `notes.ts` son doce y no
 * hay un `F##` entre ellos; en tonalidades muy lejanas eso da alguna escritura
 * poco ortodoxa, y se acepta: es legible, y la alternativa era un catálogo de
 * nombres enarmónicos que este proyecto no necesita para nada más.
 */
export interface WrittenNote {
  /** C, D, E, F, G, A o B. Es la que decide la línea del pentagrama. */
  readonly letter: string;
  /** `''`, `'#'` o `'b'`. */
  readonly accidental: string;
  /** Octava científica: el Do central es la 4. */
  readonly octave: number;
  /**
   * Escalones diatónicos desde el Do de la octava 4.
   *
   * Es lo único que hace falta para colocarla: cada escalón es media línea del
   * pentagrama, y da igual la alteración porque no mueve la nota de sitio.
   */
  readonly step: number;
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

/** La letra y la octava que le tocan a un escalón del pentagrama. */
function letterOfStep(step: number): { letter: string; octave: number } {
  const indice = ((step % 7) + 7) % 7;
  /* v8 ignore next -- el indice ya viene dado la vuelta dentro de las siete letras */
  return { letter: LETTERS[indice] ?? 'C', octave: 4 + Math.floor(step / 7) };
}

/**
 * La altura que se escribe en ese escalón del pentagrama.
 *
 * Es la inversa de `writeNote`, y la que hace que arrastrar una nota hacia arriba
 * en la partitura se mueva **por las notas de la tonalidad** y no de semitono en
 * semitono. En Sol mayor, subir del Mi al Fa da un Fa sostenido, que es lo que
 * espera cualquiera que esté escribiendo en Sol.
 *
 * Los cromatismos no se escriben moviendo la nota, sino alterándola: eso es
 * sumar o restar un semitono a su altura, y lo hace quien llama.
 */
export function offsetOfStep(
  step: number,
  tonic: PitchClass,
  mode: KeyMode,
  baseMidi = MELODY_BASE_MIDI,
): number {
  const { letter, octave } = letterOfStep(step);
  const pitch = pitchOfLetter(letter, keySignature(tonic, mode));
  const midi = (octave + 1) * 12 + pitch;
  return midi - (baseMidi - (baseMidi % 12) + tonic);
}

/** Una nota que se ha oído, con su instante y lo limpia que llegó. */
export interface HeardNote {
  readonly midi: number;
  /** Milisegundos, del reloj que sea. Solo se usan las diferencias. */
  readonly at: number;
  /** Lo clara que llegó la señal, de 0 a 1. Sin ella se da por buena. */
  readonly clarity?: number;
}

export interface CaptureMelodyOptions {
  readonly tonic: PitchClass;
  readonly bpm: number;
  /** Cuándo se paró. Es lo que mide la última nota. */
  readonly endedAt: number;
  /** El instante en que empieza el punteo. Antes de esto no se apunta nada. */
  readonly startedAt?: number;
  /**
   * Lo que tiene que durar una nota para contar, en pulsos.
   *
   * Un cuarto de pulso: la semicorchea. Por debajo de eso, en una guitarra, es
   * casi siempre un roce de púa o el ataque de la siguiente, no una nota. Es más
   * fino que el filtro de los acordes —medio pulso— porque una melodía se mueve
   * el doble de rápido que una progresión.
   */
  readonly minBeats?: number;
  /** El MIDI de la cuerda más grave al aire. Por defecto, el Mi2 de la estándar. */
  readonly grave?: number;
}

export interface MelodyCapture {
  readonly notes: readonly LeadNote[];
  /** Notas que sonaron menos de lo que pide `minBeats`. */
  readonly skipped: number;
  /** Notas que se salen de lo que se puede escribir, por arriba o por abajo. */
  readonly outOfRange: number;
}

/**
 * Lo que has punteado, convertido en notas de la partitura.
 *
 * Es el hermano de `captureProgression`, y lo que le faltaba a la otra mitad:
 * los acordes que tocas ya caían en el lienzo y las notas sueltas no, aunque el
 * motor de tono las viniera midiendo desde el principio.
 *
 * ## Las iguales seguidas se funden, y hay que saber por qué
 *
 * El historial de la sesión vuelve a apuntar la misma altura cada cuarto de
 * segundo mientras suena —`NOTE_REPEAT_MS`—, porque para lo que se hizo eso
 * bastaba: saber qué notas han sonado para adivinar la tonalidad. Al transcribir
 * eso convierte **una negra en dos corcheas iguales**, y un punteo de seis notas
 * en quince.
 *
 * Así que se funden, y con ello se acepta una pérdida que conviene decir:
 * **dos notas iguales repetidas seguidas se escriben como una sola larga.** No es
 * que se prefiera; es que este motor no las distingue —no hay detección de
 * ataque, solo altura— y entre escribir una redonda donde había dos negras o
 * escribir quince notas donde había seis, lo primero se parece más a lo que
 * sonó. Es hermana de la limitación del croma con las inversiones: se asume y se
 * dice.
 *
 * Lo demás que se pierde: no hay dinámica, los silencios no se
 * escriben —salen del hueco entre dos notas— y la altura viene de un motor
 * monofónico, así que dos cuerdas a la vez dan una nota o ninguna.
 */
export function captureMelody(
  heard: readonly HeardNote[],
  options: CaptureMelodyOptions,
): MelodyCapture {
  const porPulso = msPerBeat(clampBpm(options.bpm));
  const minBeats = options.minBeats ?? 0.25;
  const desde = options.startedAt ?? heard[0]?.at ?? 0;
  const base = midiDeLaTonica(options.tonic);

  // Se funden las iguales seguidas: el historial reapunta la misma altura
  // mientras suena, y sin esto cada nota sostenida sale partida en trozos.
  const dentro: HeardNote[] = [];
  for (const nota of heard) {
    if (nota.at < desde) {
      continue;
    }
    const ultima = dentro.at(-1);
    if (ultima !== undefined && Math.round(ultima.midi) === Math.round(nota.midi)) {
      // La peor claridad de las que se funden, por lo mismo que el peor margen
      // en los acordes: si en algún trozo la señal llegó sucia, la nota entera
      // es dudosa.
      if ((nota.clarity ?? 1) < (ultima.clarity ?? 1)) {
        dentro[dentro.length - 1] = { ...ultima, clarity: nota.clarity };
      }
      continue;
    }
    dentro.push(nota);
  }

  const notes: LeadNote[] = [];
  let skipped = 0;
  let outOfRange = 0;

  for (const [indice, nota] of dentro.entries()) {
    const hasta = dentro[indice + 1]?.at ?? options.endedAt;
    const pulsos = (hasta - nota.at) / porPulso;

    if (!Number.isFinite(pulsos) || pulsos < minBeats) {
      skipped += 1;
      continue;
    }

    const offset = Math.round(nota.midi) - base;
    if (!cabeEnElPunteo(offset, options.tonic, options.grave)) {
      // Fuera del rango escribible. Se cuenta en vez de recortarla: una nota
      // arrastrada dos octavas hasta el techo es una nota que no tocaste, y
      // meterla mentiría sobre lo que sonó.
      outOfRange += 1;
      continue;
    }

    if (notes.length >= MAX_LEAD_NOTES) {
      break;
    }

    // **Dos notas no pueden caer en el mismo sitio, y ninguna puede durar más
    // allá de donde empieza la siguiente.**
    //
    // Redondear cada una por su cuenta no lo garantiza: el inicio va a la
    // rejilla y la duración a la figura más parecida, y son dos redondeos
    // distintos. Con la rejilla en la corchea, un punteo de semicorcheas metía
    // dos notas en cada posición y se dibujaban una encima de otra; con la
    // rejilla más fina eso casi no pasa, pero «casi» no es una garantía y el
    // pentagrama no tiene forma de enseñar dos cosas en el mismo punto.
    //
    // Se empuja hacia delante y no se descarta: la nota sonó. Lo que se pierde
    // es exactitud de milisegundos, que es lo que ya se pierde al escribir en
    // figuras.
    const anterior = notes.at(-1);
    const suyo = clampStart((nota.at - desde) / porPulso);
    const start = anterior === undefined ? suyo : Math.max(suyo, anterior.start + GRID);

    if (anterior !== undefined && anterior.start + anterior.length > start) {
      // Recortada a una figura que exista, no al hueco exacto: el hueco puede ser
      // 0,75 —una corchea con puntillo— y en la lista no está.
      notes[notes.length - 1] = { ...anterior, length: figuraQueCabe(start - anterior.start) };
    }

    notes.push({
      id: `p${notes.length}`,
      offset,
      start,
      length: snapLength(pulsos),
      // La claridad viaja con la nota. Se calculaba en cada análisis, se
      // guardaba en el historial y no llegaba a ninguna parte.
      ...(nota.clarity === undefined ? {} : { clarity: nota.clarity }),
    });
  }

  return { notes, skipped, outOfRange };
}

/**
 * Lo que el motor de tono dice en **cada** análisis, haya nota o no.
 *
 * El historial de la sesión (`noteHistory`) no sirve para transcribir una toma
 * entera, y por tres motivos que se midieron: guarda las veinticuatro últimas
 * entradas —una toma de punteo de veinte notas se quedaba en las cinco del
 * final—, apunta la misma nota cada cuarto de segundo mientras suena —así que
 * un ataque y una nota sostenida son lo mismo— y no guarda los silencios. Esto es
 * lo crudo: el instante, la altura si la hubo, lo limpia que llegó y el nivel.
 */
export interface FotogramaDeTono {
  /** Milisegundos, en la escala de `performance.now`. */
  readonly at: number;
  /** La altura en MIDI con decimales, o nulo si en ese análisis no había nota. */
  readonly midi: number | null;
  readonly clarity: number;
  /** El nivel de la señal en ese bloque, de 0 a 1. */
  readonly rms: number;
}

/**
 * Lo que tarda el motor de tono en decir una nota que ya suena, en milisegundos.
 *
 * El motor mira los últimos 43 ms cada 50 ms, así que una nota se reconoce cuando
 * ya llena media ventana y en el análisis siguiente a eso: de media, unos
 * cuarenta milisegundos tarde. A 90 pulsos la semicorchea dura 167 ms y el
 * margen para caer en la buena es la mitad; con 40 ms de sesgo sin descontar, una
 * de cada cuatro caía en la de al lado. Medido con la guitarra sintética.
 */
export const RETARDO_DEL_TONO_MS = 40;

export interface OpcionesDelPunteo {
  readonly tonic: PitchClass;
  readonly bpm: number;
  /** Dónde cae el compás uno. Lo que sonó antes no es de esta toma. */
  readonly startedAt: number;
  readonly endedAt: number;
  /** Lo que se descuenta a cada instante. Por defecto, `RETARDO_DEL_TONO_MS`. */
  readonly retardoMs?: number;
  /** El MIDI de la cuerda más grave al aire. Por defecto, el Mi2 de la estándar. */
  readonly grave?: number;
}

/**
 * Cuánto tiene que subir el nivel, sobre lo más bajo desde el último ataque,
 * para que la misma altura cuente como una nota nueva.
 *
 * Es lo que separa tres negras iguales de una blanca con puntillo. Una cuerda que
 * suena solo baja; si sube de golpe, alguien la ha vuelto a pulsar. Uno coma ocho
 * veces y no menos porque una cuerda real tiembla —batidos, vibrato— y un veinte
 * por ciento arriba y abajo es normal sin que nadie la toque.
 */
const SUBIDA_DE_ATAQUE = 1.8;
/** Y una subida mínima en valor absoluto, para que el ruido de la sala no cuente. */
const SUBIDA_MINIMA = 0.008;

/**
 * Y tiene que volver a sonar **casi como sonó al pulsarla**: la mitad de su
 * ataque, por lo menos. Una cuerda que se vuelve a pulsar recupera el golpe; un
 * hueco en el sonido —un corte de la tarjeta con el equipo cargado— baja el nivel
 * y lo devuelve a donde estaba, que es un salto grande sobre el valle y pequeño
 * frente al ataque. Medido en el navegador con la máquina a carga 15: una blanca
 * salía partida en tres.
 */
const VUELVE_AL_ATAQUE = 0.5;

/**
 * Por debajo de este nivel, una nota que deja de oírse **se ha apagado sola**.
 *
 * Una cuerda que se deja sonar no acaba: se va, y el motor la pierde cuando ya
 * casi no se oye —una blanca con puntillo en el Re 5 se perdía al pulso y medio—.
 * Eso no es lo que se tocó: se tocó una nota larga, y lo que la acaba es la
 * siguiente. Una nota apagada con la mano, en cambio, se corta con nivel de
 * sobra, y ahí sí hay un silencio. Cuatro veces el umbral de seguir una nota del
 * motor de tono.
 */
const APAGADA_SOLA = 0.006;

/**
 * Lo que pesa caer en un sitio más flojo de la rejilla, en pulsos.
 *
 * Un ataque a mitad de camino entre la corchea y la semicorchea se lee como la
 * corchea: es lo que haría quien escribe a mano, y es lo más probable, porque la
 * mayoría de las notas caen en pulsos y medios pulsos. Pesa poco a propósito:
 * solo decide los empates, no mueve una semicorchea clara.
 */
function pesoDelSitio(posicion: number): number {
  if (Number.isInteger(posicion)) {
    return 0;
  }
  return Number.isInteger(posicion * 2) ? 0.02 : 0.04;
}

/** El sitio de la rejilla donde cae un instante, prefiriendo los fuertes en los empates. */
export function cuantizar(pulsos: number): number {
  const abajo = Math.floor(pulsos / GRID) * GRID;
  const arriba = abajo + GRID;
  const costeAbajo = pulsos - abajo + pesoDelSitio(abajo);
  const costeArriba = arriba - pulsos + pesoDelSitio(arriba);
  return costeArriba < costeAbajo ? arriba : abajo;
}

/** La figura más parecida a ese largo que no se mete en lo que viene detrás. */
function figuraQueEncaja(largo: number, hueco: number): number {
  let mejor = NOTE_LENGTHS[0]!;
  for (const figura of NOTE_LENGTHS) {
    if (figura > hueco + 1e-9) {
      break;
    }
    // A igual distancia gana la larga: una nota que suena de más se lee mejor
    // que un silencio que no se tocó.
    if (Math.abs(figura - largo) <= Math.abs(mejor - largo) + 1e-9) {
      mejor = figura;
    }
  }
  return mejor;
}

/** Un tramo de fotogramas con la misma altura: una nota antes de ponerle figura. */
interface Tramo {
  readonly alto: number;
  readonly desde: number;
  hasta: number;
  fotogramas: number;
  claridad: number;
  /**
   * El nivel de los dos últimos análisis: dicen si se apagó sola o la cortaron.
   * Dos y no uno porque el último puede caer en mitad del apagado de la mano, que
   * dura unas decenas de milisegundos y ya está bajo.
   */
  final: number;
  penultimo: number;
  /** Lo más bajo que ha llegado el nivel desde el ataque. */
  valle: number;
  /** Lo más alto: el golpe de la púa. */
  pico: number;
}

/**
 * Lo que has punteado durante una toma entera, convertido en partitura.
 *
 * Es la versión de `captureMelody` para cuando se tiene cada análisis y no solo
 * el historial, y por eso puede hacer lo que aquella no:
 *
 * - **Ataques de verdad.** La misma altura que vuelve a subir de nivel es una
 *   nota nueva: tres negras iguales salen tres, no una blanca con puntillo.
 * - **Duraciones de verdad.** Una nota acaba cuando deja de sonar, no cuando
 *   empieza la siguiente, así que los silencios aparecen solos.
 * - **Sin fantasmas.** Un análisis suelto con otra altura entre dos iguales —un
 *   armónico, una octava que se le escapa al motor, el roce de la púa— no es una
 *   nota: se le pone la de sus vecinos. Y una nota de un solo análisis tampoco.
 * - **Contra la rejilla de la toma**: el compás uno es el de la cuenta, y lo que
 *   tarda el motor en reconocer cada nota se descuenta antes de cuadrarla.
 *
 * No tiene tope de notas: devuelve todas, y quien las escribe decide cómo
 * repartirlas en partes, porque una toma larga no cabe en una sola.
 *
 * Lo que no hace, y hay que decir: **no escribe tresillos** —la hoja sabe
 * escribir el de corcheas (adr/0291), pero aquí se cuadra en semicorcheas, y un
 * tresillo tocado cae en la más cercana— y una nota de más de cuatro pulsos sale partida en dos iguales
 * seguidas: la hoja liga lo que cruza una barra (`trozosLigados`), pero el
 * modelo no guarda una nota más larga que la redonda.
 */
export function transcribirPunteo(
  fotogramas: readonly FotogramaDeTono[],
  opciones: OpcionesDelPunteo,
): MelodyCapture {
  const porPulso = msPerBeat(clampBpm(opciones.bpm));
  const retardo = opciones.retardoMs ?? RETARDO_DEL_TONO_MS;
  const base = midiDeLaTonica(opciones.tonic);

  // Lo que cae dentro del tramo, con el retardo ya descontado. Se admite un
  // cuarto de pulso antes del compás uno: quien entra un pelo pronto ha entrado
  // en el uno, no antes.
  const dentro = fotogramas
    .map((fotograma) => ({ ...fotograma, at: fotograma.at - retardo }))
    .filter(
      (fotograma) =>
        fotograma.at >= opciones.startedAt - porPulso / 4 && fotograma.at <= opciones.endedAt,
    );
  const altos = dentro.map((fotograma) =>
    fotograma.midi === null ? null : Math.round(fotograma.midi),
  );

  // **Un análisis suelto no cambia de nota.** Si sus dos vecinos dicen lo mismo y
  // él dice otra cosa —o nada—, el que se equivoca es él: una octava del motor,
  // un armónico, o un bloque que se quedó sin claridad un instante.
  for (let i = 1; i < altos.length - 1; i += 1) {
    const antes = altos[i - 1] ?? null;
    if (antes !== null && antes === altos[i + 1] && altos[i] !== antes) {
      altos[i] = antes;
    }
  }

  // El paso entre análisis, medido y no supuesto: el reloj del motor no es exacto.
  const pasos = dentro.slice(1).map((fotograma, i) => fotograma.at - dentro[i]!.at);
  const paso = pasos.length === 0 ? 50 : [...pasos].sort((a, b) => a - b)[pasos.length >> 1]!;

  const tramos: Tramo[] = [];
  let actual: Tramo | null = null;
  for (const [i, fotograma] of dentro.entries()) {
    const alto = altos[i] ?? null;
    if (alto === null) {
      // Un hueco de más de un análisis es silencio de verdad: la nota acabó.
      if (actual !== null && fotograma.at - actual.hasta > paso * 1.5) {
        actual = null;
      }
      continue;
    }
    if (actual !== null && actual.alto === alto) {
      const reataque =
        fotograma.rms > actual.valle * SUBIDA_DE_ATAQUE &&
        fotograma.rms - actual.valle > SUBIDA_MINIMA &&
        fotograma.rms >= actual.pico * VUELVE_AL_ATAQUE &&
        actual.fotogramas >= 2;
      if (!reataque) {
        actual.hasta = fotograma.at;
        actual.penultimo = actual.final;
        actual.final = fotograma.rms;
        actual.fotogramas += 1;
        actual.claridad = Math.min(actual.claridad, fotograma.clarity);
        actual.valle = Math.min(actual.valle, fotograma.rms);
        actual.pico = Math.max(actual.pico, fotograma.rms);
        continue;
      }
    }
    actual = {
      alto,
      desde: fotograma.at,
      hasta: fotograma.at,
      fotogramas: 1,
      // La claridad del primer análisis no cuenta: el ataque es ruido de púa por
      // definición, y contarlo marcaría como dudosas todas las notas.
      claridad: 1,
      valle: fotograma.rms,
      pico: fotograma.rms,
      final: fotograma.rms,
      penultimo: fotograma.rms,
    };
    tramos.push(actual);
  }

  // Una nota de un solo análisis no es una nota: es el roce de la púa o el paso
  // de una a otra. Una semicorchea a 160 pulsos ya dura dos.
  const validos = tramos.filter((tramo) => tramo.fotogramas >= 2);
  const skipped = tramos.length - validos.length;

  const notes: LeadNote[] = [];
  let outOfRange = 0;
  const inicios = validos.map((tramo) =>
    Math.max(0, cuantizar((tramo.desde - opciones.startedAt) / porPulso)),
  );

  for (const [indice, tramo] of validos.entries()) {
    const offset = tramo.alto - base;
    // Por debajo de la sexta al aire no hay guitarra: es el motor de tono
    // equivocándose de octava o un ruido grave de la sala, no una nota.
    if (!cabeEnElPunteo(offset, opciones.tonic, opciones.grave)) {
      outOfRange += 1;
      continue;
    }

    const anterior = notes.at(-1);
    // Dos notas no caben en el mismo sitio: la segunda se empuja a la siguiente
    // casilla, que es lo que menos se aleja de lo que sonó.
    const start =
      anterior === undefined ? inicios[indice]! : Math.max(inicios[indice]!, anterior.start + GRID);
    const fin = cuantizar((tramo.hasta + paso / 2 - opciones.startedAt) / porPulso);
    const siguiente = inicios[indice + 1];
    // Si la siguiente entra antes de que esta acabe —o justo detrás—, esta dura
    // hasta ahí: legato. **Un hueco de una semicorchea o menos no se escribe**: es
    // lo que tarda la mano en levantar la púa, no un silencio, y escrito partía
    // cada corchea en semicorchea y silencio —cuatro de veinte, medido en el
    // navegador—. Y si se apagó sola, también: se dejó sonar hasta la siguiente.
    const legato =
      siguiente !== undefined &&
      (siguiente - fin <= GRID || Math.max(tramo.final, tramo.penultimo) < APAGADA_SOLA);
    const hasta = legato ? siguiente! : fin;
    const hueco = siguiente === undefined ? Infinity : Math.max(GRID, siguiente - start);
    let queda = Math.max(GRID, hasta - start);
    let desde = start;

    // Más de una redonda no tiene figura: se parte en iguales seguidas.
    while (queda > 0) {
      const largo = figuraQueEncaja(Math.min(queda, 4), Math.min(hueco - (desde - start), 4));
      notes.push({
        id: `p${notes.length}`,
        offset,
        start: desde,
        length: largo,
        clarity: tramo.claridad,
      });
      desde += largo;
      queda -= largo;
      if (queda < GRID || desde - start >= hueco) {
        break;
      }
    }
  }

  return { notes, skipped, outOfRange };
}

export function writeNote(
  note: LeadNote,
  tonic: PitchClass,
  mode: KeyMode,
  baseMidi = MELODY_BASE_MIDI,
): WrittenNote {
  const midi = midiOf(note, tonic, baseMidi);
  const nombre = noteName(normalizePitchClass(midi), accidentalForKey(tonic, mode));
  /* v8 ignore next -- un nombre de nota siempre empieza por letra */
  const letter = nombre[0] ?? 'C';
  const accidental = nombre.slice(1);

  // La octava sale del MIDI y basta con eso: ninguno de los doce nombres cruza la
  // frontera de octava —no hay `Cb` ni `B#` entre ellos—, así que la octava en la
  // que suena y la que se escribe son siempre la misma.
  const octave = Math.floor(midi / 12) - 1;
  const indice = LETTERS.indexOf(letter as (typeof LETTERS)[number]);

  return {
    letter,
    accidental,
    octave,
    /* v8 ignore next -- la letra sale de `noteName`, asi que esta entre las siete */
    step: (octave - 4) * 7 + (indice === -1 ? 0 : indice),
  };
}
