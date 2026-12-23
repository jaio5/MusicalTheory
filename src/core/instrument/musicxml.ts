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
 *   `melody.ts`), así que solo se mueve la corchea de tresillo (adr/0291), que sale como
 *   semicorcheas.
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
  type PitchClass,
} from '@core/music';

import { notasDelPunteo, tabDelPunteo } from './tablatura-del-punteo';
import { TUNINGS, type Tuning } from './tunings';

/** Divisiones por negra: la semicorchea es la nota más corta que se escribe. */
const DIVISIONES = 4;

export interface CabeceraDeLaPartitura {
  readonly titulo: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly bpm: number;
  readonly beatsPerBar: number;
}

/** Las figuras, de la más larga a la más corta, en divisiones. */
const FIGURAS: readonly {
  readonly divisiones: number;
  readonly tipo: string;
  readonly puntillo: boolean;
}[] = [
  { divisiones: 16, tipo: 'whole', puntillo: false },
  { divisiones: 12, tipo: 'half', puntillo: true },
  { divisiones: 8, tipo: 'half', puntillo: false },
  { divisiones: 6, tipo: 'quarter', puntillo: true },
  { divisiones: 4, tipo: 'quarter', puntillo: false },
  { divisiones: 3, tipo: 'eighth', puntillo: true },
  { divisiones: 2, tipo: 'eighth', puntillo: false },
  { divisiones: 1, tipo: '16th', puntillo: false },
];

/** Una duración partida en figuras que se escriben, de mayor a menor. */
export function figurasDe(divisiones: number): (typeof FIGURAS)[number][] {
  const piezas: (typeof FIGURAS)[number][] = [];
  let queda = divisiones;
  while (queda > 0) {
    const figura = FIGURAS.find((una) => una.divisiones <= queda)!;
    piezas.push(figura);
    queda -= figura.divisiones;
  }
  return piezas;
}

function enRejilla(pulsos: number): number {
  return Math.round(pulsos * DIVISIONES);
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
const GRADO_ALTERADO: Partial<Record<EspecieDeBloque, string>> = {
  augmentedMajor7:
    '<degree><degree-value>5</degree-value><degree-alter>1</degree-alter>' +
    '<degree-type>alter</degree-type></degree>',
  add9:
    '<degree><degree-value>9</degree-value><degree-alter>0</degree-alter>' +
    '<degree-type>add</degree-type></degree>',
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
        const fin = enRejilla(nota.start + nota.length);
        const enLaTab = sitio.get(nota.id);
        return {
          midi: midiOf(nota, tonic),
          desde: enRejilla(nota.start),
          hasta: siguiente === undefined ? fin : Math.min(fin, enRejilla(siguiente.start)),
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
  const tiempos = [...cortes].sort((a, b) => a - b);
  let xml = '';
  for (let i = 0; i < tiempos.length - 1; i++) {
    const t = tiempos[i]!;
    const hasta = tiempos[i + 1]!;
    const acorde = pasada.cifrados.find((uno) => uno.desde === t);
    if (acorde !== undefined) {
      xml += acorde.xml;
    }
    const nota = pasada.notas.find((una) => una.desde <= t && t < una.hasta);
    let pieza = t;
    for (const figura of figurasDe(hasta - t)) {
      const final = pieza + figura.divisiones;
      xml += nota === undefined ? silencio(figura) : sonido(nota, figura, pieza, final, accidental);
      pieza = final;
    }
  }
  return xml;
}

function silencio(figura: (typeof FIGURAS)[number]): string {
  return `<note><rest/><duration>${figura.divisiones}</duration><type>${figura.tipo}</type>${figura.puntillo ? '<dot/>' : ''}</note>`;
}

function sonido(
  nota: NotaColocada,
  figura: (typeof FIGURAS)[number],
  desde: number,
  hasta: number,
  accidental: Accidental,
): string {
  const viene = desde > nota.desde;
  const sigue = hasta < nota.hasta;
  const ligaduras = `${viene ? '<tie type="stop"/>' : ''}${sigue ? '<tie type="start"/>' : ''}`;
  const dibujo = `${viene ? '<tied type="stop"/>' : ''}${sigue ? '<tied type="start"/>' : ''}`;
  const tab =
    nota.cuerda === null
      ? ''
      : `<technical><string>${nota.cuerda}</string><fret>${nota.traste}</fret></technical>`;
  const notaciones = dibujo + tab === '' ? '' : `<notations>${dibujo}${tab}</notations>`;
  return (
    `<note>${altura(nota.midi, accidental)}<duration>${figura.divisiones}</duration>${ligaduras}` +
    `<type>${figura.tipo}</type>${figura.puntillo ? '<dot/>' : ''}${notaciones}</note>`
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
