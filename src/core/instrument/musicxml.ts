/**
 * **La canción en MusicXML**: la partitura y la tab que se ven en la hoja, en el
 * formato que abren MuseScore, Guitar Pro, Sibelius o Dorico (adr/0197).
 *
 * El MIDI lleva lo que suena; esto lleva **lo que se lee**: los cifrados encima,
 * el punteo con sus figuras, sus silencios y sus ligaduras, y en cada nota la
 * cuerda y el traste que se ven en la tab de la aplicación (`tabDelPunteo`). Con
 * eso, el programa que lo abre puede sacar la tab de la guitarra sin adivinarla.
 *
 * Es TypeScript puro: escribir un texto no necesita navegador. Pedir la descarga
 * vive en `media/`.
 *
 * Lo que decide:
 *
 * - **Una pista de guitarra en clave de sol octava baja**, que es como se escribe
 *   la guitarra: las alturas del fichero son las que suenan, y la clave dice que
 *   se leen una octava arriba.
 * - **Las vueltas se escriben enteras**, como suena la canción, y cada pasada
 *   lleva el nombre de su parte encima, con su papel delante si el nombre no
 *   lo dice ya (adr/0269). Las barras de repetición dejarían cada
 *   parte en su sitio solo si las vueltas fueran consecutivas, y no lo son
 *   siempre.
 * - **La rejilla es la semicorchea**: lo que no cae en ella se lleva a la más
 *   cercana. El punteo de la aplicación ya va por semicorcheas (`GRID` de
 *   `melody.ts`), así que no se mueve nada. **La corchea de tresillo va
 *   en sus tercios** (adr/0292), con su `time-modification` y su corchete.
 * - **El punteo es una sola voz.** Si dos notas se pisan, la primera se corta
 *   donde empieza la segunda, que es lo que hace una guitarra con una cuerda.
 * - **El traste se cuenta desde el capo**, como en la tab de la aplicación, y el
 *   capo se declara con `staff-details` y se escribe encima del primer compás.
 * - **La especie del cifrado sale de la del bloque**, no de la tríada del grado:
 *   un I con especie menor es `minor` y un V7 es `dominant`, para que un programa
 *   que toque la armonía por su `kind` toque lo que se lee.
 */

import {
  accidentalForKey,
  afinacionDe,
  blockChord,
  capoDe,
  enSuTono,
  esDeTresillo,
  keySignature,
  midiOf,
  nombreConPapel,
  normalizePitchClass,
  noteName,
  repeatsOf,
  type Accidental,
  type Arrangement,
  type EspecieDeBloque,
  type KeyMode,
  type LeadNote,
  type PitchClass,
} from '@core/music';

import { notasDelPunteo, tabDelPunteo } from './tablatura-del-punteo';
import { TUNINGS, type Tuning } from './tunings';

/**
 * Divisiones por negra: doce, que es lo que hace enteras a la vez la semicorchea
 * (tres) y la corchea de tresillo (cuatro, adr/0292).
 */
const DIVISIONES = 12;

/** Lo que mide una semicorchea y lo que mide una corchea de tresillo, en divisiones. */
const SEMICORCHEA = DIVISIONES / 4;
const DE_TRESILLO = DIVISIONES / 3;

export interface CabeceraDeLaPartitura {
  readonly titulo: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly bpm: number;
  readonly beatsPerBar: number;
}

/** Una figura que se escribe: lo que mide, su nombre en MusicXML y lo que la matiza. */
export interface FiguraEscrita {
  readonly divisiones: number;
  /** Nulo si lo que queda no tiene figura: va solo con su duración, que MusicXML admite. */
  readonly tipo: string | null;
  readonly puntillo: boolean;
  /** Si es de tresillo: tres en el sitio de dos. */
  readonly tresillo: boolean;
}

/** Las figuras de la rejilla de semicorcheas, de la más larga a la más corta. */
const FIGURAS: readonly FiguraEscrita[] = (
  [
    [16, 'whole', false],
    [12, 'half', true],
    [8, 'half', false],
    [6, 'quarter', true],
    [4, 'quarter', false],
    [3, 'eighth', true],
    [2, 'eighth', false],
    [1, '16th', false],
  ] as const
).map(([semicorcheas, tipo, puntillo]) => ({
  divisiones: semicorcheas * SEMICORCHEA,
  tipo,
  puntillo,
  tresillo: false,
}));

const CORCHEA_DE_TRESILLO: FiguraEscrita = {
  divisiones: DE_TRESILLO,
  tipo: 'eighth',
  puntillo: false,
  tresillo: true,
};

/**
 * Una duración partida en figuras que se escriben, de mayor a menor.
 *
 * Lo que cae en semicorcheas —todo, mientras no haya un tresillo cerca— sale con
 * las figuras de siempre. Lo que no, es que acaba o empieza en un tercio de
 * pulso: se le quita una corchea de tresillo hasta que vuelva a caer, y el pico
 * que quede —el hueco entre una semicorchea y un tercio— va sin figura, solo con
 * lo que dura, para que el compás siga sumando.
 */
export function figurasDe(divisiones: number): FiguraEscrita[] {
  const piezas: FiguraEscrita[] = [];
  let queda = divisiones;
  while (queda > 0) {
    const figura =
      queda % SEMICORCHEA === 0
        ? FIGURAS.find((una) => una.divisiones <= queda)!
        : queda >= DE_TRESILLO
          ? CORCHEA_DE_TRESILLO
          : { divisiones: queda, tipo: null, puntillo: false, tresillo: false };
    piezas.push(figura);
    queda -= figura.divisiones;
  }
  return piezas;
}

/** Un instante en divisiones, en la rejilla de semicorcheas. */
function enRejilla(pulsos: number): number {
  return Math.round(pulsos * 4) * SEMICORCHEA;
}

/** Un instante en divisiones, en los tercios del pulso: donde vive una corchea de tresillo. */
function enTercios(pulsos: number): number {
  return Math.round(pulsos * 3) * DE_TRESILLO;
}

function escapar(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** La letra y la alteración de una nota, con las alteraciones de la tonalidad. */
function deletrear(clase: PitchClass, accidental: Accidental): { step: string; alter: number } {
  const nombre = noteName(clase, accidental);
  return { step: nombre[0]!, alter: nombre[1] === '#' ? 1 : nombre[1] === 'b' ? -1 : 0 };
}

function altura(midi: number, accidental: Accidental): string {
  const { step, alter } = deletrear(normalizePitchClass(midi), accidental);
  const octava = Math.floor(midi / 12) - 1;
  return `<pitch><step>${step}</step>${alter === 0 ? '' : `<alter>${alter}</alter>`}<octave>${octava}</octave></pitch>`;
}

const ESPECIE = {
  major: 'major',
  minor: 'minor',
  diminished: 'diminished',
  augmented: 'augmented',
} as const;

/** El `kind` de MusicXML de cada especie que puede llevar un bloque. */
const ESPECIE_DEL_BLOQUE: Readonly<Record<EspecieDeBloque, string>> = {
  quinta: 'power',
  sus2: 'suspended-second',
  sus4: 'suspended-fourth',
  dim: 'diminished',
  aug: 'augmented',
  menor: 'minor',
  sexta: 'major-sixth',
  sextaMenor: 'minor-sixth',
  // MusicXML tampoco tiene una especie para la novena añadida: es la tríada mayor
  // con un `degree` que la suma.
  add9: 'major',
  // La sexta con novena tampoco la tiene: es la de sexta con la novena sumada.
  seisNueve: 'major-sixth',
  major9: 'major-ninth',
  major7: 'major-seventh',
  dominant7: 'dominant',
  minor7: 'minor-seventh',
  halfDiminished7: 'half-diminished',
  diminished7: 'diminished-seventh',
  minorMajor7: 'major-minor',
  // MusicXML no tiene una especie para la séptima mayor con quinta aumentada:
  // se escribe como séptima mayor y se le sube la quinta con un `degree`.
  augmentedMajor7: 'major-seventh',
};

/**
 * Lo que la especie no dice: MusicXML no tiene una para la séptima mayor con
 * quinta aumentada, y se escribe como séptima mayor con la quinta subida; ni para
 * la novena añadida, que es la tríada mayor con la novena sumada.
 */
const NOVENA_SUMADA =
  '<degree><degree-value>9</degree-value><degree-alter>0</degree-alter>' +
  '<degree-type>add</degree-type></degree>';

const GRADO_ALTERADO: Partial<Record<EspecieDeBloque, string>> = {
  augmentedMajor7:
    '<degree><degree-value>5</degree-value><degree-alter>1</degree-alter>' +
    '<degree-type>alter</degree-type></degree>',
  add9: NOVENA_SUMADA,
  seisNueve: NOVENA_SUMADA,
};

/** Un cifrado como `harmony`: la fundamental, la especie y el texto que se lee. */
function cifrado(symbol: string, kind: string, grado = ''): string {
  // Detrás de la barra va el bajo de una inversión, `C/E` (adr/0281), que en
  // MusicXML es un elemento aparte y no parte del texto de la especie.
  const [acorde = '', bajo] = symbol.split('/');
  const raiz = /^([A-G])([#b]?)/.exec(acorde)!;
  const resto = acorde.slice(raiz[0].length);
  const abajo = bajo === undefined ? null : /^([A-G])([#b]*)$/.exec(bajo);
  return (
    `<harmony><root><root-step>${raiz[1]}</root-step>${alteracion('root', raiz[2]!)}</root>` +
    `<kind text="${escapar(resto)}">${kind}</kind>` +
    (abajo === null
      ? ''
      : `<bass><bass-step>${abajo[1]}</bass-step>${alteracion('bass', abajo[2]!)}</bass>`) +
    `${grado}</harmony>`
  );
}

/** La alteración de la fundamental o del bajo, o nada si es natural. */
function alteracion(de: 'root' | 'bass', signos: string): string {
  const alter = [...signos].reduce((suma, signo) => suma + (signo === '#' ? 1 : -1), 0);
  return alter === 0 ? '' : `<${de}-alter>${alter}</${de}-alter>`;
}

interface NotaColocada {
  readonly midi: number;
  readonly desde: number;
  readonly hasta: number;
  readonly cuerda: number | null;
  readonly traste: number | null;
}

interface Pasada {
  readonly nombre: string;
  /** La tónica de la parte, que puede no ser la de la canción (adr/0253). */
  readonly tonic: PitchClass;
  readonly divisiones: number;
  readonly cifrados: readonly { readonly desde: number; readonly xml: string }[];
  readonly notas: readonly NotaColocada[];
}

/**
 * El capo y la afinación, como los declara MusicXML: `staff-tuning` por cuerda, de
 * la más grave a la más aguda, y solo si no es la estándar, que es la que da por
 * hecha quien lo abre (adr/0256). Vacío si no hay nada que decir.
 */
function detallesDelMastil(afinacion: Tuning, capo: number): string {
  const cuerdas =
    afinacion.id === 'standard'
      ? ''
      : afinacion.strings
          .map(({ midi }, indice) => {
            const nombre = noteName(normalizePitchClass(midi), afinacion.accidental);
            const alter = nombre.endsWith('#') ? 1 : nombre.endsWith('b') ? -1 : 0;
            return (
              `<staff-tuning line="${indice + 1}"><tuning-step>${nombre[0]}</tuning-step>` +
              (alter === 0 ? '' : `<tuning-alter>${alter}</tuning-alter>`) +
              `<tuning-octave>${Math.floor(midi / 12) - 1}</tuning-octave></staff-tuning>`
            );
          })
          .join('');
  const elCapo = capo > 0 ? `<capo>${capo}</capo>` : '';
  return cuerdas + elCapo === '' ? '' : `<staff-details>${cuerdas}${elCapo}</staff-details>`;
}

/** Las partes en el orden en que suenan, con sus vueltas escritas una tras otra. */
function pasadasDe(arrangement: Arrangement, cabecera: CabeceraDeLaPartitura): Pasada[] {
  const { mode, beatsPerBar } = cabecera;
  const capo = capoDe(arrangement);
  const afinacion = TUNINGS[afinacionDe(arrangement)].strings;
  return arrangement.parts.flatMap((guardada) => {
    const { part: parte, tonic } = enSuTono(guardada, cabecera.tonic);
    let desde = 0;
    const cifrados = parte.blocks.map((bloque) => {
      const acorde = blockChord(tonic, mode, bloque);
      const suyo = {
        desde: enRejilla(desde),
        xml: cifrado(
          acorde.symbol,
          bloque.especie === undefined
            ? ESPECIE[acorde.quality]
            : ESPECIE_DEL_BLOQUE[bloque.especie],
          bloque.especie === undefined ? '' : GRADO_ALTERADO[bloque.especie],
        ),
      };
      desde += bloque.beats;
      return suyo;
    });
    const tab = tabDelPunteo(notasDelPunteo(parte.notes, tonic), { capo, afinacion });
    const sitio = new Map(tab.notas.map((nota) => [nota.id, nota]));
    const ordenadas = [...parte.notes].sort((a, b) => a.start - b.start);
    const notas = ordenadas
      .map((nota, indice) => {
        const siguiente = ordenadas[indice + 1];
        // Cada nota en su rejilla: la de tresillo, en los tercios (adr/0292).
        const enLaSuya = (una: LeadNote, pulsos: number) =>
          esDeTresillo(una.length) ? enTercios(pulsos) : enRejilla(pulsos);
        const fin = enLaSuya(nota, nota.start + nota.length);
        const enLaTab = sitio.get(nota.id);
        return {
          midi: midiOf(nota, tonic),
          desde: enLaSuya(nota, nota.start),
          hasta:
            siguiente === undefined ? fin : Math.min(fin, enLaSuya(siguiente, siguiente.start)),
          cuerda: enLaTab?.cuerda ?? null,
          traste: enLaTab?.traste ?? null,
        };
      })
      .filter((nota) => nota.hasta > nota.desde);
    const compas = beatsPerBar * DIVISIONES;
    const ocupa = Math.max(
      parte.bars * compas,
      enRejilla(desde),
      ...notas.map((nota) => nota.hasta),
    );
    const divisiones = Math.max(compas, Math.ceil(ocupa / compas) * compas);
    const pasada = { nombre: nombreConPapel(parte), tonic, divisiones, cifrados, notas };
    return Array.from({ length: repeatsOf(parte) }, () => pasada);
  });
}

/** Lo que va dentro de un compás: cifrados, notas y silencios, en orden. */
function compasDe(pasada: Pasada, inicio: number, fin: number, accidental: Accidental): string {
  const cortes = new Set([inicio, fin]);
  for (const nota of pasada.notas) {
    for (const t of [nota.desde, nota.hasta]) {
      if (t > inicio && t < fin) {
        cortes.add(t);
      }
    }
  }
  for (const { desde } of pasada.cifrados) {
    if (desde > inicio && desde < fin) {
      cortes.add(desde);
    }
  }
  // Un tresillo no sale de su pulso: donde algo cae en un tercio, el pulso que
  // lo lleva se corta por sus dos lados, y así el silencio que lo completa es de
  // tresillo y queda dentro, en vez de pegarse al principio del hueco.
  for (const t of [...cortes]) {
    if (t % SEMICORCHEA !== 0) {
      const pulso = Math.floor(t / DIVISIONES) * DIVISIONES;
      cortes.add(pulso);
      cortes.add(Math.min(fin, pulso + DIVISIONES));
    }
  }
  const tiempos = [...cortes].sort((a, b) => a - b);
  // Primero las piezas y luego el texto: el corchete de un tresillo se abre en
  // su primera figura y se cierra en la última, y eso no se sabe hasta tenerlas.
  const piezas: Pieza[] = [];
  for (let i = 0; i < tiempos.length - 1; i++) {
    const t = tiempos[i]!;
    const hasta = tiempos[i + 1]!;
    const acorde = pasada.cifrados.find((uno) => uno.desde === t);
    const nota = pasada.notas.find((una) => una.desde <= t && t < una.hasta);
    let desde = t;
    for (const figura of figurasDe(hasta - t)) {
      piezas.push({
        desde,
        figura,
        nota,
        cifrado: desde === t ? acorde?.xml : undefined,
      });
      desde += figura.divisiones;
    }
  }
  return piezas
    .map((pieza, indice) => {
      const pulso = Math.floor(pieza.desde / DIVISIONES);
      const delMismo = (otra: Pieza | undefined) =>
        otra !== undefined && otra.figura.tresillo && Math.floor(otra.desde / DIVISIONES) === pulso;
      const corchete = !pieza.figura.tresillo
        ? ''
        : (delMismo(piezas[indice - 1]) ? '' : '<tuplet type="start"/>') +
          (delMismo(piezas[indice + 1]) ? '' : '<tuplet type="stop"/>');
      const final = pieza.desde + pieza.figura.divisiones;
      return (
        (pieza.cifrado ?? '') +
        (pieza.nota === undefined
          ? silencio(pieza.figura, corchete)
          : sonido(pieza.nota, pieza.figura, pieza.desde, final, accidental, corchete))
      );
    })
    .join('');
}

/** Una figura puesta en su sitio del compás, con la nota que suena, si suena alguna. */
interface Pieza {
  readonly desde: number;
  readonly figura: FiguraEscrita;
  readonly nota: NotaColocada | undefined;
  readonly cifrado: string | undefined;
}

/** La figura, como la escribe MusicXML detrás de la duración y las ligaduras. */
function figuraEnXml(figura: FiguraEscrita): string {
  return (
    (figura.tipo === null ? '' : `<type>${figura.tipo}</type>`) +
    (figura.puntillo ? '<dot/>' : '') +
    (figura.tresillo
      ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>'
      : '')
  );
}

function silencio(figura: FiguraEscrita, corchete: string): string {
  const notaciones = corchete === '' ? '' : `<notations>${corchete}</notations>`;
  return `<note><rest/><duration>${figura.divisiones}</duration>${figuraEnXml(figura)}${notaciones}</note>`;
}

function sonido(
  nota: NotaColocada,
  figura: FiguraEscrita,
  desde: number,
  hasta: number,
  accidental: Accidental,
  corchete: string,
): string {
  const viene = desde > nota.desde;
  const sigue = hasta < nota.hasta;
  const ligaduras = `${viene ? '<tie type="stop"/>' : ''}${sigue ? '<tie type="start"/>' : ''}`;
  const dibujo = `${viene ? '<tied type="stop"/>' : ''}${sigue ? '<tied type="start"/>' : ''}`;
  const tab =
    nota.cuerda === null
      ? ''
      : `<technical><string>${nota.cuerda}</string><fret>${nota.traste}</fret></technical>`;
  const dentro = dibujo + corchete + tab;
  const notaciones = dentro === '' ? '' : `<notations>${dentro}</notations>`;
  return (
    `<note>${altura(nota.midi, accidental)}<duration>${figura.divisiones}</duration>${ligaduras}` +
    `${figuraEnXml(figura)}${notaciones}</note>`
  );
}

/**
 * La canción entera en MusicXML 4.0, partitura de una sola parte. Nulo si no hay
 * nada que escribir: sin partes no hay partitura.
 */
export function partituraEnMusicXml(
  arrangement: Arrangement,
  cabecera: CabeceraDeLaPartitura,
): string | null {
  const pasadas = pasadasDe(arrangement, cabecera);
  if (pasadas.length === 0) {
    return null;
  }
  const { mode, bpm, beatsPerBar } = cabecera;
  const armaduraDe = (tonic: PitchClass): string => {
    const armadura = keySignature(tonic, mode);
    const quintas =
      armadura.accidental === 'sharp' ? armadura.letters.length : -armadura.letters.length;
    return `<key><fifths>${quintas}</fifths><mode>${mode}</mode></key>`;
  };
  const capo = capoDe(arrangement);
  const afinacion = TUNINGS[afinacionDe(arrangement)];
  const compas = beatsPerBar * DIVISIONES;

  let numero = 0;
  let sonaba: PitchClass | null = null;
  const compases = pasadas.flatMap((pasada) => {
    // Una parte que sube cambia la armadura en su primer compás, y la siguiente
    // la devuelve (adr/0253).
    const cambia = sonaba !== null && sonaba !== pasada.tonic;
    sonaba = pasada.tonic;
    const accidental = accidentalForKey(pasada.tonic, mode);
    return Array.from({ length: pasada.divisiones / compas }, (_, indice) => {
      numero += 1;
      const inicio = indice * compas;
      const cabeza =
        numero === 1
          ? `<attributes><divisions>${DIVISIONES}</divisions>` +
            armaduraDe(pasada.tonic) +
            `<time><beats>${beatsPerBar}</beats><beat-type>4</beat-type></time>` +
            '<clef><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef>' +
            detallesDelMastil(afinacion, capo) +
            '</attributes>' +
            `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit>` +
            `<per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>` +
            (capo > 0
              ? `<direction placement="above"><direction-type><words>Capo ${capo}</words></direction-type></direction>`
              : '') +
            (afinacion.id === 'standard'
              ? ''
              : `<direction placement="above"><direction-type><words>Afinación ${afinacion.name}</words></direction-type></direction>`)
          : indice === 0 && cambia
            ? `<attributes>${armaduraDe(pasada.tonic)}</attributes>`
            : '';
      const nombre =
        indice === 0
          ? `<direction placement="above"><direction-type><rehearsal>${escapar(pasada.nombre)}</rehearsal></direction-type></direction>`
          : '';
      return `<measure number="${numero}">${cabeza}${nombre}${compasDe(pasada, inicio, inicio + compas, accidental)}</measure>`;
    });
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
    '<score-partwise version="4.0">',
    `<work><work-title>${escapar(cabecera.titulo)}</work-title></work>`,
    '<identification><encoding><software>Caos ordenado</software></encoding></identification>',
    '<part-list><score-part id="P1"><part-name>Guitarra</part-name></score-part></part-list>',
    `<part id="P1">${compases.join('')}</part>`,
    '</score-partwise>',
    '',
  ].join('\n');
}
