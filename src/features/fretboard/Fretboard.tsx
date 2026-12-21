import {
  DEFAULT_FRET_COUNT,
  fretboardPositions,
  INLAY_FRETS,
  STANDARD_TUNING,
  type GuitarString,
} from '@core/instrument';
import {
  midiToPitchClass,
  SCALES,
  scaleNotes,
  scaleNoteNames,
  noteName,
  type Accidental,
  type KeyMode,
  type PitchClass,
  type ScaleId,
} from '@core/music';
import { useMedida } from '@ui/use-medida';
import { useMemo } from 'react';

const NUT_X = 46;
/** Lo que mide un traste cuando el mástil se dibuja a su tamaño natural. */
const TRASTE_NATURAL = 54;
const STRING_GAP = 30;
/**
 * El aire de arriba y el de abajo, donde van los números de traste.
 *
 * **Eran 34 y 46, y se comían el 35 % del alto.** Lo que decide el tamaño de
 * las notas es el alto que le toca a las cuerdas, así que cada píxel de margen
 * es una nota más pequeña: recortados, las cuerdas pasan del 65 % del dibujo al
 * 74 % ([adr/0040](../../../docs/adr/0040-ni-cuadrado-ni-tira.md)).
 */
const TOP = 22;
const ABAJO = 26;
const HEIGHT = TOP + STRING_GAP * 5 + ABAJO;

/**
 * Lo más fino que se deja poner el mástil.
 *
 * Estirándolo sin tope llenaba el ancho entero y quedaba **una tira**: a 1314
 * por 606 salía de siete y pico a uno, con las notas diminutas. Cinco a uno es
 * bastante más ancho que su proporción natural y todavía se lee como un mástil.
 */
const MAS_FINO = 5;

/**
 * Qué cuerda va en qué fila. Depende solo de la afinación, que es fija: se
 * calcula una vez al cargar y no en cada pintada.
 */
const FILA_DE_LA_CUERDA = new Map(STANDARD_TUNING.map((string, index) => [string.number, index]));
const ANCHO_NATURAL = NUT_X + TRASTE_NATURAL * DEFAULT_FRET_COUNT + 18;

/**
 * Lo ancho que es el dibujo a su tamaño natural, respecto a lo alto.
 *
 * Es el mínimo: por debajo de esta proporción el mástil se queda como siempre y
 * se centra en su caja. Por encima **se estira a lo ancho**, que es lo que hace
 * que en una pantalla baja se vea un mástil de lado a lado en vez de un
 * cuadrado en medio.
 */
export const PROPORCION = ANCHO_NATURAL / HEIGHT;

export interface FretboardProps {
  readonly tonic: PitchClass;
  readonly scaleId: ScaleId;
  /**
   * El modo de la tonalidad. Solo lo lee la escala de tonos, que sin armadura
   * propia parte de la tónica tal como la escribe la tonalidad: en Re# menor,
   * D# E# G A B C#, como la lección (`scaleTonic`).
   */
  readonly mode?: KeyMode;
  /**
   * Cómo se escribe la tónica en el nombre del dibujo. Las notas del mástil no
   * lo usan: cada una lleva la letra de su grado (`scaleNoteNames`).
   */
  readonly accidental?: Accidental;
  /** La nota que suena ahora, para encenderla en el mástil. */
  readonly soundingMidi: number | null;
  /**
   * Las notas del acorde que hay elegido, si hay alguno.
   *
   * Con esto el mástil deja de enseñar una escala plana: **las notas del acorde
   * se rellenan y las demás se quedan huecas**. Es el problema central de
   * improvisar —la escala entra toda, pero solo tres notas caen de pie sobre el
   * acorde que suena— y hasta ahora las quince se pintaban igual.
   *
   * Es la misma idea que usa Hookpad en su pentagrama: elegidos los acordes,
   * pinta de color las notas que encajan y deja las disonantes en blanco. Aquí
   * se dice con relleno y hueco, que es lo que este proyecto ya usa para
   * distinguir sin depender del color.
   */
  readonly chordNotes?: readonly PitchClass[] | undefined;
  /**
   * El traste del capo de la canción, o cero. Se dibuja como una barra sobre las
   * seis cuerdas, y lo que queda entre él y la cejuela se apaga: ahí no se toca.
   */
  readonly capo?: number;
  /** Las cuerdas de la canción, si no es la afinación estándar (adr/0256). */
  readonly afinacion?: readonly GuitarString[];
  /**
   * Dónde se toca la nota del punteo que tienes elegida: su cuerda y su traste
   * **desde la cejuela**, los de la tablatura más el capo. Se enmarca en un
   * cuadrado, aunque no sea de la escala.
   */
  readonly notaElegida?: { readonly cuerda: number; readonly traste: number } | null;
}

/** La frase del dibujo para quien no lo ve: la escala, el acorde, el capo y la nota. */
function descripcion(
  base: string,
  capo: number,
  notaElegida: { readonly nombre: string; readonly cuerda: number; readonly traste: number } | null,
): string {
  const conCapo = capo > 0 ? ` Con el capo en el traste ${capo}.` : '';
  if (notaElegida === null) {
    return `${base}${conCapo}`;
  }
  const donde =
    notaElegida.traste === 0
      ? `la cuerda ${notaElegida.cuerda} al aire`
      : `la cuerda ${notaElegida.cuerda}, traste ${notaElegida.traste}`;
  // Más allá del dibujo se dice, en vez de enmarcar nada: el traste existe
  // aunque el mástil se recorte en el doce.
  const fuera = notaElegida.traste > DEFAULT_FRET_COUNT ? ', más allá de lo dibujado' : '';
  return `${base}${conCapo} La nota elegida, ${notaElegida.nombre}, va en ${donde}${fuera}.`;
}

/**
 * Mástil de quince trastes con la escala marcada.
 *
 * Los trastes van igual de anchos, que no es lo que pasa en una guitarra real
 * —se estrechan hacia el puente— pero es lo que hace legible un diagrama.
 */
export function Fretboard({
  tonic,
  scaleId,
  mode,
  soundingMidi,
  chordNotes,
  accidental = 'sharp',
  capo = 0,
  afinacion = STANDARD_TUNING,
  notaElegida = null,
}: FretboardProps) {
  /**
   * El hueco, medido, para saber cuánto se puede estirar.
   *
   * Un `ResizeObserver` y no un porcentaje de CSS, por lo mismo que en el
   * pentagrama: hace falta **el número** para repartir los trastes. Estirando
   * el SVG con `preserveAspectRatio="none"` se estirarían también las notas, y
   * un mástil de notas ovaladas no es un mástil.
   */
  const { ref: cajaRef, medida: caja } = useMedida<HTMLDivElement>();

  /**
   * El ancho del dibujo en sus propias unidades.
   *
   * **Se estira hasta llenar el hueco, entre dos topes.** Sin estirarse, en una
   * ventana baja se quedaba en un cuadrado centrado con dos franjas muertas a
   * los lados. Estirándose sin freno quedaba lo contrario: una tira de siete a
   * uno con las notas diminutas. Los dos se vieron, y por eso hay dos topes.
   *
   * Encogerlo por debajo de su tamaño natural no vale: los trastes se juntarían
   * hasta que las notas no cupieran dentro.
   */
  const ancho =
    caja.alto > 0
      ? Math.min(Math.max(ANCHO_NATURAL, (HEIGHT * caja.ancho) / caja.alto), HEIGHT * MAS_FINO)
      : ANCHO_NATURAL;
  const traste = (ancho - NUT_X - 18) / DEFAULT_FRET_COUNT;

  /*
    Las casillas de la escala, **solo cuando cambia la escala**.

    Son noventa y seis posiciones filtradas contra la escala, y el mástil se
    repinta cada vez que cambia la nota que suena o su caja: recalcularlas ahí
    era rehacer lo mismo varias veces por segundo mientras se toca.
  */
  const { positions, nombres } = useMemo(() => {
    const notes = scaleNotes(tonic, scaleId);
    // Cada nota con la letra de su grado, no con una alteración para toda la
    // escala: con una sola, la menor armónica de La enseñaba Ab en vez de G#.
    const escritas = scaleNoteNames(tonic, scaleId, mode);
    return {
      positions: fretboardPositions(DEFAULT_FRET_COUNT, afinacion).filter((position) =>
        notes.includes(position.pitchClass),
      ),
      nombres: new Map(notes.map((nota, indice) => [nota, escritas[indice]!])),
    };
  }, [afinacion, tonic, scaleId, mode]);
  const delAcorde = useMemo(() => new Set(chordNotes ?? []), [chordNotes]);
  const hayAcorde = delAcorde.size > 0;
  /** La x de un traste: el aire va delante de la cejuela, lo pisado en medio de su casilla. */
  const xDe = (fret: number) => (fret === 0 ? NUT_X - 18 : NUT_X + traste * (fret - 0.5));

  /*
    La nota elegida, con su nombre. **El nombre sale de la cuerda y el traste**, no
    de la escala: un punteo puede llevar una nota de paso que la escala no tiene,
    y es justo la que más cuesta encontrar en el mástil.
  */
  const cuerdaElegida = notaElegida
    ? afinacion.find((cuerda) => cuerda.number === notaElegida.cuerda)
    : undefined;
  const elegida =
    notaElegida && cuerdaElegida
      ? {
          ...notaElegida,
          fila: FILA_DE_LA_CUERDA.get(notaElegida.cuerda)!,
          nombre: noteName(midiToPitchClass(cuerdaElegida.midi + notaElegida.traste), accidental),
        }
      : null;

  // El alto sale de la proporción del dibujo, así que no sobra ni falta sitio a
  // los lados; el tope es lo que impide que en un área ancha y baja el dibujo
  // pida más alto del que hay.
  return (
    // La caja que se mide. El SVG llena lo que haya y el dibujo se reparte
    // dentro con el ancho de traste que salga.
    <div ref={cajaRef} className="h-full w-full">
      <svg
        viewBox={`0 0 ${ancho} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        // **Llena su caja**, y quien le da a la caja la proporción buena es
        // `PROPORCION` —la usa el hueco que lo envuelve—.
        //
        // Antes ponía `h-auto max-h-full`: el alto salía del dibujo y el tope lo
        // encogía. Con el mástil en un área más ancha que alta eso lo dejaba
        // pintado a menos de la mitad del ancho, centrado entre dos franjas
        // muertas de casi cuatrocientos píxeles, y es lo que hacía que se viera
        // pequeño teniendo sitio de sobra. El `preserveAspectRatio` sigue
        // puesto: si el hueco se queda corto de alto, encoge y se ve entero, que
        // es la promesa de siempre.
        className="h-full w-full"
        role="img"
        aria-label={descripcion(
          hayAcorde
            ? `Mástil de ${DEFAULT_FRET_COUNT} trastes con la escala ${SCALES[
                scaleId
              ].name.toLowerCase()} de ${noteName(tonic, accidental)}, con las notas del acorde elegido rellenas.`
            : `Mástil de ${DEFAULT_FRET_COUNT} trastes con la escala ${SCALES[
                scaleId
              ].name.toLowerCase()} de ${noteName(tonic, accidental)} marcada.`,
          capo,
          elegida,
        )}
      >
        {INLAY_FRETS.map((fret) => (
          <rect
            key={fret}
            x={NUT_X + traste * (fret - 1)}
            y={TOP - 12}
            width={traste}
            height={STRING_GAP * 5 + 24}
            className="fill-surface-raised"
            opacity={fret === 12 ? 0.9 : 0.5}
          />
        ))}

        {/* Cejuela: más gruesa que los trastes, como en la guitarra. */}
        <line
          x1={NUT_X}
          y1={TOP - 10}
          x2={NUT_X}
          y2={TOP + STRING_GAP * 5 + 10}
          className="stroke-brass"
          strokeWidth={5}
        />

        {Array.from({ length: DEFAULT_FRET_COUNT }, (_, index) => index + 1).map((fret) => (
          <line
            key={fret}
            x1={NUT_X + traste * fret}
            y1={TOP - 10}
            x2={NUT_X + traste * fret}
            y2={TOP + STRING_GAP * 5 + 10}
            className="stroke-border"
            strokeWidth={2}
          />
        ))}

        {afinacion.map((string, index) => (
          <g key={string.number}>
            <line
              x1={NUT_X}
              y1={TOP + STRING_GAP * index}
              x2={ancho - 18}
              y2={TOP + STRING_GAP * index}
              className="stroke-border"
              strokeWidth={index > 3 ? 2 : 1}
            />
            {/* El número, pegado al borde y **a la izquierda de la nota al aire**.
                Estaba en medio de las dos —nota, número, cejuela— y el círculo de
                una cuerda al aire se le echaba encima: en la tercera se leía «G»
                tapando el «3». Ahora el orden es el que se lee: número, nota,
                cejuela. */}
            <text
              x={NUT_X - 44}
              y={TOP + STRING_GAP * index}
              textAnchor="start"
              dominantBaseline="central"
              className="fill-text-muted font-mono text-[11px]"
            >
              {string.number}
            </text>
          </g>
        ))}

        {/* El capo: una barra sobre las seis cuerdas **en la casilla de su
            traste**, que es donde quedan ahora las cuerdas al aire. Las notas de
            ese traste se pintan encima, como se pintan las del aire delante de
            la cejuela; las de antes se apagan. Pegada al alambre, en cambio, las
            notas de su casilla quedaban a la izquierda de la barra y parecían
            tapadas por ella. En el color del texto y no en latón, que es la
            cejuela: son dos piezas distintas y no se pueden confundir. */}
        {capo > 0 && capo <= DEFAULT_FRET_COUNT && (
          <rect
            data-capo
            x={xDe(capo) - 4}
            y={TOP - 13}
            width={8}
            height={STRING_GAP * 5 + 26}
            rx={3}
            className="fill-text-muted"
          />
        )}

        {positions.map((position) => {
          /* v8 ignore next -- las posiciones salen de la misma afinacion con la que se hizo el mapa */
          const index = FILA_DE_LA_CUERDA.get(position.string.number) ?? 0;
          const x = xDe(position.fret);
          const y = TOP + STRING_GAP * index;
          const isTonic = position.pitchClass === tonic;
          const sounding = soundingMidi !== null && position.midi === soundingMidi;
          // Con acorde elegido manda el acorde, no la tonalidad: la tónica de la
          // canción es una nota más si no está en el acorde que suena ahora.
          const cae = hayAcorde ? delAcorde.has(position.pitchClass) : isTonic;

          // Detrás del capo no suena nada: se apaga y no se quita, para que siga
          // leyéndose la forma de la escala en el mástil.
          const tapada = position.fret < capo;

          return (
            <g
              key={`${position.string.number}-${position.fret}`}
              opacity={tapada ? 0.3 : undefined}
            >
              {sounding && (
                <circle
                  cx={x}
                  cy={y}
                  r={13}
                  className="stroke-tube-bright fill-none"
                  strokeWidth={2}
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={9}
                className={cae ? 'fill-brass-bright' : 'fill-surface-raised stroke-brass-dim'}
                strokeWidth={cae ? 0 : 1.5}
              />
              {/* La fundamental del acorde lleva además un aro: de las tres que
                caen de pie, es la que dice cuál es el acorde. */}
              {hayAcorde && position.pitchClass === chordNotes?.[0] && (
                <circle
                  cx={x}
                  cy={y}
                  r={12}
                  className="stroke-brass-bright fill-none"
                  strokeWidth={1.5}
                />
              )}
              <text
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                className={`font-mono text-[9px] ${cae ? 'fill-background' : 'fill-text-muted'}`}
              >
                {nombres.get(position.pitchClass)}
              </text>
            </g>
          );
        })}

        {/* La nota elegida en el lienzo, **en un cuadrado**: todo lo demás del
            mástil son círculos, y la forma la distingue sin depender del color.
            Debajo, su propio disco con el nombre, por si no es de la escala y ahí
            no había nada pintado. */}
        {elegida !== null && elegida.traste <= DEFAULT_FRET_COUNT && (
          <g data-nota-elegida>
            <circle
              cx={xDe(elegida.traste)}
              cy={TOP + STRING_GAP * elegida.fila}
              r={11}
              className="fill-text"
            />
            <text
              x={xDe(elegida.traste)}
              y={TOP + STRING_GAP * elegida.fila}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-background font-mono text-[9px]"
            >
              {elegida.nombre}
            </text>
            <rect
              x={xDe(elegida.traste) - 14}
              y={TOP + STRING_GAP * elegida.fila - 14}
              width={28}
              height={28}
              rx={4}
              className="stroke-text fill-none"
              strokeWidth={2.5}
            />
          </g>
        )}

        {INLAY_FRETS.map((fret) => (
          <text
            key={fret}
            x={NUT_X + traste * (fret - 0.5)}
            y={TOP + STRING_GAP * 5 + ABAJO - 8}
            textAnchor="middle"
            className="fill-text-muted font-mono text-[11px]"
          >
            {fret}
          </text>
        ))}
      </svg>
    </div>
  );
}
