'use client';

import { memo, useMemo } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

import { cifraCorta, enPulsos } from '@core/cifras';
import { digitarLosBloques, notasDelPunteo, tabDelPunteo } from '@core/instrument';
import {
  blockChord,
  conOctava,
  isDoubtful,
  isDoubtfulNote,
  writeNote,
  type Block,
  type KeyMode,
  type LeadNote,
  type PitchClass,
} from '@core/music';
import { useCuerdas } from '@state/nota-elegida';
import { useNumeracion } from '@state/numeracion';
import { useAncho } from '@ui/use-medida';

import type { Reloj } from './cabezal';
import { RayaQueSuena } from './RayaQueSuena';
import {
  acordesEnSuSitio,
  ALTO_DE_LA_TAB,
  BandaDeTab,
  CON_PROPUESTA,
  loQueNoTieneForma,
  SIN_PROPUESTAS,
  yDeCuerda,
} from './TabDelPunteo';
import { repartoEnSistemas } from './Staff';

/**
 * **La canción en tablatura, sin pentagrama** (adr/0193).
 *
 * Es la vista de los editores de tablaturas: quien toca la guitarra lee números
 * sobre cuerdas, no cabezas en un pentagrama, y quien no sabe solfeo puede leer
 * esto desde el primer día. Lleva los cifrados encima, la tab debajo y nada más.
 *
 * **Lo que se toca, en la tab**: el punteo con su cuerda y su traste
 * (`tabDelPunteo`) o, si la parte no tiene punteo, los acordes con su forma más
 * probable (`digitarLosBloques`). Es la misma regla que en «Partitura + tab».
 *
 * **Aquí se lee y se elige; no se escribe a mano.** Escribir una nota pide decir
 * su altura, y eso es lo que hace el pentagrama: quien quiera escribir a mano
 * tiene la vista con partitura a un toque. Elegir un acorde o una nota sí: abre lo
 * mismo que en las otras vistas.
 *
 * El reparto en sistemas es el de `Staff` (`repartoEnSistemas`), para que la
 * misma canción se parta igual en las dos vistas y un compás no cambie de
 * renglón al cambiar de vista.
 */

/** Donde empiezan las cuerdas y donde empieza la música, tras el «TAB». */
const DESDE = 4;
const MARGEN = 40;
/** Lo que mide la banda de los cifrados, encima de cada tab. */
const BANDA_DE_CIFRADOS = 30;
/** El cuerpo de un cifrado: se lee a un brazo, como en una hoja guía. */
const CIFRADO_PX = 18;
/** Donde empieza la banda de la tab en cada sistema: pegada a los cifrados. */
const Y_DE_LA_TAB = BANDA_DE_CIFRADOS - 14;
/** Lo mínimo que se pulsa de una nota a lo ancho, aunque sea una semicorchea. */
const AGARRE = 24;

export interface HojaDeTabProps {
  readonly notes: readonly LeadNote[];
  readonly blocks: readonly Block[];
  readonly bars: number;
  readonly beatsPerBar: number;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly capo?: number;
  readonly partName: string;
  readonly partId: string;
  /** Por qué pulso va la reproducción, para la raya que la sigue. */
  readonly reloj?: Reloj;
  /** Lo que la teoría propone cambiar: va en verde (adr/0194). */
  readonly conPropuesta?: ReadonlySet<string>;
  readonly selectedNoteId: string | null;
  readonly selectedBlockId: string | null;
  readonly onSelectBlock: (blockId: string) => void;
  readonly onBlockKeyDown: (event: ReactKeyboardEvent<Element>, blockId: string) => void;
  readonly onSelect: (noteId: string) => void;
}

/** Si una tecla activa lo que tiene el foco, como en un botón: un `<g>` no lo hace solo. */
function activa(event: ReactKeyboardEvent): boolean {
  if (event.key !== 'Enter' && event.key !== ' ') {
    return false;
  }
  event.preventDefault();
  event.stopPropagation();
  return true;
}

export const HojaDeTab = memo(function HojaDeTab({
  notes,
  blocks,
  bars,
  beatsPerBar,
  tonic,
  mode,
  capo = 0,
  partName,
  partId,
  reloj,
  conPropuesta = SIN_PROPUESTAS,
  selectedNoteId,
  selectedBlockId,
  onSelectBlock,
  onBlockKeyDown,
  onSelect,
}: HojaDeTabProps) {
  const compases = Math.max(1, bars);
  const numeracion = useNumeracion();
  const { ref: cajaRef, ancho: anchoDeLaCaja } = useAncho<HTMLDivElement>();
  const { sistemas, porSistema, porPulso, escala } = repartoEnSistemas(
    anchoDeLaCaja,
    MARGEN,
    compases,
    beatsPerBar,
  );
  const pulsosPorSistema = porSistema * beatsPerBar;
  const ancho = MARGEN + pulsosPorSistema * porPulso + 8;
  const altoSistema = BANDA_DE_CIFRADOS + ALTO_DE_LA_TAB;

  function lugar(pulso: number): { s: number; x: number } {
    const s = Math.min(sistemas - 1, Math.max(0, Math.floor(pulso / pulsosPorSistema)));
    return { s, x: MARGEN + (pulso - s * pulsosPorSistema) * porPulso };
  }
  const finDe = (s: number) =>
    MARGEN + Math.min(porSistema, compases - s * porSistema) * beatsPerBar * porPulso;

  // En las cuerdas de la canción (adr/0256).
  const afinacion = useCuerdas();
  const tab = useMemo(
    () =>
      notes.length > 0 ? tabDelPunteo(notasDelPunteo(notes, tonic), { capo, afinacion }) : null,
    [afinacion, capo, notes, tonic],
  );
  const digitados = useMemo(
    () =>
      notes.length === 0 && blocks.length > 0
        ? digitarLosBloques(blocks, tonic, mode, {
            capo,
            afinacion,
            pulsosPorCompas: beatsPerBar,
          })
        : [],
    [afinacion, beatsPerBar, blocks, capo, mode, notes.length, tonic],
  );

  const notasEnLaTab = (tab?.notas ?? []).map((nota) => {
    const sitio = lugar(nota.start);
    return { ...nota, s: sitio.s, x: sitio.x + 6, ancho: nota.length * porPulso };
  });
  const fuera =
    tab === null
      ? []
      : notes
          .filter((note) => tab.fuera.includes(note.id))
          .map((note) => {
            const sitio = lugar(note.start);
            return { id: note.id, s: sitio.s, x: sitio.x + 6, grave: tab.graves.includes(note.id) };
          });
  const acordesEnLaTab = acordesEnSuSitio(digitados, blocks, lugar);
  const sinForma = digitados
    .filter((acorde) => acorde.trastes === null)
    .map((acorde) => acorde.cifrado);
  const capoDibujado = tab?.capo ?? (digitados.length > 0 ? capo : 0);

  // Los cifrados, cada uno donde empieza su acorde.
  let inicio = 0;
  const cifrados = blocks.map((block) => {
    const sitio = lugar(inicio);
    inicio += block.beats;
    return { block, sitio, chord: blockChord(tonic, mode, block) };
  });

  return (
    <div ref={cajaRef} className="mt-1">
      <div className="superficie w-fit max-w-full overflow-x-auto px-2 py-1">
        <svg
          width={ancho * escala}
          height={sistemas * altoSistema * escala}
          viewBox={`0 0 ${ancho} ${sistemas * altoSistema}`}
          role="group"
          aria-label={`Tablatura de ${partName}: ${
            notes.length > 0
              ? `${notes.length} ${notes.length === 1 ? 'nota' : 'notas'}`
              : `${blocks.length} ${blocks.length === 1 ? 'acorde' : 'acordes'}`
          }${capoDibujado > 0 ? `, capo ${capoDibujado}` : ''}`}
          className="text-text block"
          data-hoja-de-tab
        >
          {Array.from({ length: sistemas }, (_, s) => {
            const fin = finDe(s);
            const ultimo = s === sistemas - 1;
            const compasesAqui = Math.min(porSistema, compases - s * porSistema);
            return (
              <g
                key={s}
                transform={s === 0 ? undefined : `translate(0 ${s * altoSistema})`}
                data-sistema={s}
              >
                <BandaDeTab
                  y={Y_DE_LA_TAB}
                  desde={DESDE}
                  hasta={fin}
                  barras={Array.from(
                    { length: ultimo ? compasesAqui - 1 : compasesAqui },
                    (_, i) => MARGEN + (i + 1) * beatsPerBar * porPulso,
                  )}
                  ultimo={ultimo}
                  capo={s === 0 && capoDibujado > 0 ? capoDibujado : null}
                  notas={notasEnLaTab.filter((nota) => nota.s === s)}
                  fuera={fuera.filter((nota) => nota.s === s)}
                  elegida={selectedNoteId}
                  acordes={acordesEnLaTab.filter((acorde) => acorde.s === s)}
                  acordeElegido={selectedBlockId}
                  onElegirAcorde={onSelectBlock}
                  conPropuesta={conPropuesta}
                />
              </g>
            );
          })}

          {/* Las notas del punteo, una a una: con el teclado se llega a cada
              una por aquí y su etiqueta dice qué nota es y dónde se toca, que es
              lo que en «Partitura + tab» dice la cabeza del pentagrama. Elegirla
              abre «Lo elegido», donde se mueve y se quita. */}
          {notes.map((note) => {
            const enLaTab = notasEnLaTab.find((nota) => nota.id === note.id);
            const sitio = lugar(note.start);
            const ancho = Math.max(AGARRE, note.length * porPulso);
            const suena = writeNote(note, tonic, mode);
            const donde =
              enLaTab === undefined
                ? ', no cabe en la guitarra'
                : `, cuerda ${enLaTab.cuerda}, traste ${enLaTab.traste}`;
            const arriba = sitio.s * altoSistema;
            return (
              <g
                key={note.id}
                role="button"
                tabIndex={0}
                data-nota={note.id}
                aria-label={`${conOctava(`${suena.letter}${suena.accidental}`, suena.octave, numeracion)}, ${enPulsos(note.length)}, en el pulso ${cifraCorta(note.start)}${donde}${isDoubtfulNote(note) ? ', dudosa' : ''}${conPropuesta.has(note.id) ? CON_PROPUESTA : ''}`}
                aria-pressed={selectedNoteId === note.id}
                className="focus-visible:outline-brass-bright cursor-pointer focus-visible:outline-2"
                onClick={() => onSelect(note.id)}
                onKeyDown={(event) => {
                  if (activa(event)) {
                    onSelect(note.id);
                  }
                }}
              >
                <rect
                  x={sitio.x + 6 - ancho / 2}
                  y={arriba + yDeCuerda(Y_DE_LA_TAB, 1) - 8}
                  width={ancho}
                  height={yDeCuerda(Y_DE_LA_TAB, 6) - yDeCuerda(Y_DE_LA_TAB, 1) + 16}
                  fill="transparent"
                />
              </g>
            );
          })}

          {/* Los cifrados: con el teclado se llega a cada acorde por aquí, y
              pulsarlo lo elige, igual que en la partitura. */}
          {cifrados.map(({ block, sitio, chord }) => {
            const elegido = selectedBlockId === block.id;
            const dudoso = isDoubtful(block);
            return (
              <g
                key={block.id}
                role="button"
                tabIndex={0}
                data-bloque={block.id}
                aria-label={`${chord.symbol}, grado ${block.degree}, ${enPulsos(block.beats)}${
                  dudoso ? ', dudoso' : ''
                }${conPropuesta.has(block.id) ? CON_PROPUESTA : ''}`}
                aria-pressed={elegido}
                transform={sitio.s === 0 ? undefined : `translate(0 ${sitio.s * altoSistema})`}
                className={`focus-visible:outline-brass-bright cursor-pointer select-none focus-visible:outline-2 ${
                  elegido
                    ? 'text-brass-bright'
                    : conPropuesta.has(block.id)
                      ? 'text-tube-bright'
                      : ''
                }`}
                onClick={() => onSelectBlock(block.id)}
                onKeyDown={(event) => {
                  if (activa(event)) {
                    onSelectBlock(block.id);
                  } else {
                    onBlockKeyDown(event, block.id);
                  }
                }}
              >
                <text
                  x={sitio.x}
                  y={CIFRADO_PX + 2}
                  fontSize={CIFRADO_PX}
                  fontWeight={700}
                  className="font-display"
                  fill="currentColor"
                >
                  {chord.symbol}
                  {dudoso && <tspan className="fill-brass-bright">?</tspan>}
                </text>
              </g>
            );
          })}

          {reloj !== undefined && (
            <RayaQueSuena
              reloj={reloj}
              partId={partId}
              colocar={(pulso) => {
                const sitio = lugar(pulso);
                const arriba = sitio.s * altoSistema;
                return {
                  x: sitio.x + 6,
                  y1: arriba + yDeCuerda(Y_DE_LA_TAB, 1) - 8,
                  y2: arriba + yDeCuerda(Y_DE_LA_TAB, 6) + 8,
                };
              }}
            />
          )}
        </svg>
      </div>
      {sinForma.length > 0 && (
        <p data-sin-forma className="text-text-muted mt-1">
          {loQueNoTieneForma(sinForma, capoDibujado)}
        </p>
      )}
    </div>
  );
});
