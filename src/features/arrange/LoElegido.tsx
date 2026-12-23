'use client';

import { enPulsos } from '@core/cifras';
import {
  conElCapo,
  digitarLosBloques,
  formasParaElegir,
  notasDelPunteo,
  posicionesDeUnaNota,
  tabDelPunteo,
  TRASTES_DE_LA_GUITARRA,
  voicingToText,
} from '@core/instrument';
import { useMemo } from 'react';

import {
  gradoDeLaNota,
  noteAsBlock,
  MAX_BLOCK_BEATS,
  NOMBRE_DEL_BAJO,
  bajosPosibles,
  barsLabel,
  blockChord,
  capoDe,
  conOctava,
  enSuTono,
  findBlock,
  findNote,
  midiOf,
  nombreDelBajo,
  notaDelBajo,
  tonicaDe,
  writeNote,
  type BajoDelBloque,
  type Block,
  type DegreeSymbol,
  type EspecieDeBloque,
  type FormaFijada,
  type KeyMode,
  type LeadNote,
  type Part,
  type PitchClass,
  TRESILLO,
} from '@core/music';

import { duracionDicha } from './Figura';
import { useArrangementStore } from '@state/arrangement-store';
import { useCuerdas } from '@state/nota-elegida';
import { useNumeracion } from '@state/numeracion';
import { Chip } from '@ui/Chip';
import { Disclosure } from '@ui/Disclosure';
import { Field } from '@ui/Field';
import { Mando, Mandos, ValorDelMando } from '@ui/Mandos';

import { TECLAS_DEL_BLOQUE_DICHAS } from './BlockButton';
import { ChordEntry } from './ChordEntry';
import { offsetEnElTraste, ultimoTraste } from './traste';

/**
 * Lo elegido —un acorde o una nota—, con lo que se puede hacer con ello.
 *
 * Borrar se podía **solo con el teclado** —`Supr` sobre lo enfocado— y en un
 * teléfono no hay teclado que valga: lo que se ponía no se podía quitar. Y mover
 * y estirar sin arrastrar es lo que pide WCAG 2.5.7: quien no puede arrastrar
 * —un dedo que tiembla, un puntero de cabeza— y además no tiene teclado se
 * quedaba sin mover nada.
 *
 * Se entera de lo elegido por el almacén y no por el lienzo: así el lienzo no
 * tiene que calcular aquí lo que solo enseña este panel.
 */
export interface LoElegidoProps {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly beatsPerBar: number;
  /**
   * La nota elegida. Vive en el almacén (`selectedNoteId`), igual que el
   * bloque elegido; la pasa el lienzo, que ya la lee de allí para pintarla.
   */
  readonly selectedNoteId: string | null;
  /**
   * Si la tab está a la vista. Solo entonces se ofrece cambiar la cuerda: sin
   * los números delante, «cuerda 3, traste 5» es una pregunta que nadie se ha
   * hecho, y el panel crecía cinco pastillas en cada nota elegida.
   */
  readonly conTab: boolean;
  /** Lo elegido se ha quitado: el lienzo suelta la elección. */
  readonly onSoltar: () => void;
  /** El acorde se ha ido a otra parte, que pasa a ser la de destino. */
  readonly onLlevado: (partId: string) => void;
}

export function LoElegido({
  tonic: deLaCancion,
  mode,
  beatsPerBar,
  selectedNoteId,
  conTab,
  onSoltar,
  onLlevado,
}: LoElegidoProps) {
  const arrangement = useArrangementStore((state) => state.arrangement);
  // La nota elegida se nombra con su octava, como la cuente cada uno (adr/0177).
  const numeracion = useNumeracion();
  const selectedBlockId = useArrangementStore((state) => state.selectedBlockId);
  const acciones = useArrangementStore((state) => state.actions);

  const acorde = useMemo(
    () => (selectedBlockId === null ? null : findBlock(arrangement, selectedBlockId)),
    [arrangement, selectedBlockId],
  );
  const nota = useMemo(
    () => (selectedNoteId === null ? null : findNote(arrangement, selectedNoteId)),
    [arrangement, selectedNoteId],
  );

  if (acorde !== null) {
    const { block, part, index } = acorde;
    // El acorde se nombra en el tono de su parte, que puede subir (adr/0253).
    const tonic = tonicaDe(deLaCancion, part);
    // Con `blockChord`: el panel enseñaba «Am» teniendo un «Am7» elegido,
    // porque resolvía solo el grado y la séptima se quedaba por el camino.
    const nombre = blockChord(tonic, mode, block).symbol;

    /**
     * Cambiarlo por otro, **en su sitio y con lo que dura**.
     *
     * Escribir un acorde con uno elegido lo mete detrás, que es lo que permite
     * encadenar cuatro tecleando seguido; para cambiar uno había que quitarlo y
     * escribir el nuevo, que entraba detrás del vecino. Quitar y poner van en un
     * solo gesto, así que «Deshacer» devuelve el de antes de una vez. Se quita
     * primero: en una parte llena, poner primero no cabría y quitar después
     * borraría el acorde sin poner el otro
     * ([adr/0119](../../../docs/adr/0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md)).
     */
    const cambiar = (degree: DegreeSymbol, especie?: EspecieDeBloque, bajo?: BajoDelBloque) => {
      acciones.beginGesture();
      acciones.removeBlock(block.id);
      const nuevo = acciones.addBlock(part.id, degree, block.beats, index, especie, bajo);
      acciones.endGesture();
      acciones.elegirBloque(nuevo);
    };

    return (
      // Con la clave del bloque: al cambiarlo, el «Cambiar por…» vuelve cerrado.
      <section
        key={block.id}
        aria-label="Lo elegido"
        className="superficie mb-4 flex flex-col gap-3 p-3"
      >
        <Cabecera
          nombre={nombre}
          detalle={`${block.degree} · ${barsLabel(block.beats, beatsPerBar)}`}
          onQuitar={() => {
            acciones.removeBlock(block.id);
            onSoltar();
          }}
        />

        {/* **Dos mandos con borde, y no cuatro palabras sueltas.** Eran `Chip`
            silenciosos en una rejilla de dos por dos: sin contorno, con cien
            píxeles de hueco entre ellos, se leían como texto. Arriba se mueve
            y abajo se estira, con lo que dura entre el menos y el más. */}
        <Mandos etiqueta="Mover" className="w-full">
          <Mando
            primero
            onClick={() => acciones.moveBlock(block.id, part.id, index - 1)}
            disabled={index === 0}
            ariaLabel={`Mover ${nombre} antes`}
          >
            Antes
          </Mando>
          <Mando
            onClick={() => acciones.moveBlock(block.id, part.id, index + 1)}
            disabled={index === part.blocks.length - 1}
            ariaLabel={`Mover ${nombre} después`}
          >
            Después
          </Mando>
        </Mandos>
        <Mandos etiqueta="Lo que dura" className="w-full">
          <Mando
            primero
            onClick={() => acciones.resizeBlock(block.id, block.beats - 1)}
            disabled={block.beats <= 1}
            ariaLabel={`Un pulso menos a ${nombre}`}
          >
            −
          </Mando>
          <ValorDelMando>{enPulsos(block.beats)}</ValorDelMando>
          <Mando
            onClick={() => acciones.resizeBlock(block.id, block.beats + 1)}
            disabled={block.beats >= MAX_BLOCK_BEATS}
            ariaLabel={`Un pulso más a ${nombre}`}
          >
            +
          </Mando>
        </Mandos>

        <Disclosure summary="Cambiar por…">
          <div className="pt-2">
            <ChordEntry
              tonic={tonic}
              mode={mode}
              onPick={cambiar}
              etiqueta={`Cambiar ${nombre} por`}
            />
          </div>
        </Disclosure>

        <ElBajo
          block={block}
          nombre={nombre}
          tonic={tonic}
          mode={mode}
          onBajo={(bajo) => acciones.setBlockBass(block.id, bajo)}
        />

        {/* **Solo en lo oído** (adr/0287): es la corrección de una toma, que no
            distingue una nota sola de su quinta. En un acorde escrito a mano
            sería un mando más para algo que nadie ha confundido. */}
        {block.source === 'heard' && (
          <div className="flex flex-col gap-1">
            {/* Con su borde, como «Quitar»: en silencio se leía como un rótulo. */}
            <Chip
              tamano="compacto"
              className="w-fit"
              ariaLabel={`${nombre} era una nota suelta`}
              onClick={() => {
                acciones.blockAsNote(block.id, mode);
                onSoltar();
              }}
            >
              Era una nota suelta
            </Chip>
            <p className="text-text-muted">
              Quita el acorde y escribe su fundamental en el punteo.
            </p>
          </div>
        )}

        {/* Solo donde se ve: con punteo, la tab enseña las notas y no la forma
            del acorde, y sin tab a la vista nadie pregunta por trastes. */}
        {conTab && part.notes.length === 0 && (
          <LaForma
            block={block}
            part={part}
            nombre={nombre}
            tonic={tonic}
            mode={mode}
            capo={capoDe(arrangement)}
            beatsPerBar={beatsPerBar}
            onForma={(forma) => acciones.setBlockShape(block.id, forma)}
          />
        )}

        {/* A otra parte, solo si hay otra: con una sola no hay adónde. */}
        {arrangement.parts.length > 1 && (
          <Field
            label="Mover a la parte"
            compact
            ancho="completo"
            value=""
            onChange={(event) => {
              // Al final de la otra parte: es donde sigue una canción cuando no
              // se apunta a ningún compás. El dominio acota el sitio.
              acciones.moveBlock(block.id, event.target.value, Number.POSITIVE_INFINITY);
              onLlevado(event.target.value);
            }}
          >
            <option value="" disabled>
              Mover a la parte…
            </option>
            {arrangement.parts
              .filter((otra) => otra.id !== part.id)
              .map((otra) => (
                <option key={otra.id} value={otra.id}>
                  {otra.name}
                </option>
              ))}
          </Field>
        )}

        {/* Las teclas, **solo con un puntero fino**: en un teléfono no hay
            flechas ni `Supr`, y la frase eran tres renglones de instrucciones
            que no se pueden seguir. */}
        <p className="text-text-muted hidden pointer-fine:block">
          Con el teclado: {TECLAS_DEL_BLOQUE_DICHAS}.
        </p>
      </section>
    );
  }

  if (nota !== null) {
    // La nota, leída en el tono de su parte; lo que se escribe vuelve a guardarse
    // sin la octava que eso le ponga (adr/0253).
    const { part: enSuParte, tonic, octava } = enSuTono(nota.part, deLaCancion);
    const leida = { ...nota.note, offset: nota.note.offset + octava };
    const escrita = writeNote(leida, tonic, mode);
    const nombre = conOctava(`${escrita.letter}${escrita.accidental}`, escrita.octave, numeracion);
    // Lo que el lienzo escribiría, preguntado al dominio: si no cambia nada, no
    // hay acorde que ofrecer.
    const grado = nota.note.clarity === undefined ? null : gradoDeLaNota(nota.note.offset, mode);
    const cabe =
      grado !== null &&
      noteAsBlock(arrangement, nota.note.id, mode, { bloque: 'a', resto: 'b' }) !== arrangement;
    const elAcorde = cabe ? blockChord(tonic, mode, { degree: grado }).symbol : null;
    return (
      <section aria-label="Lo elegido" className="superficie mb-4 flex flex-col gap-3 p-3">
        <Cabecera
          nombre={nombre}
          detalle={duracionDicha(nota.note.length)}
          onQuitar={() => {
            acciones.removeNote(nota.note.id);
            onSoltar();
          }}
        />
        <LoQueDura
          nombre={nombre}
          length={nota.note.length}
          onDurar={(length) => acciones.resizeNote(nota.note.id, length)}
        />
        {conTab && (
          <LaCuerda
            note={leida}
            part={enSuParte}
            nombre={nombre}
            tonic={tonic}
            capo={capoDe(arrangement)}
            onCuerda={(cuerda) => acciones.setNoteString(nota.note.id, cuerda)}
            onTraste={(cuerda, offset) => {
              // Un solo paso del deshacer: la altura y la cuerda cambian juntas,
              // y deshacer a medias dejaba la nota en otro sitio del mástil.
              acciones.beginGesture();
              acciones.moveNote(nota.note.id, nota.note.start, offset - octava);
              acciones.setNoteString(nota.note.id, cuerda);
              acciones.endGesture();
            }}
          />
        )}
        {/* La vuelta de «Era una nota suelta» (adr/0288), y como ella solo en lo
            oído. Sin acorde que ofrecer —la nota no es de la escala, o cae donde
            dejaría un hueco— no sale. */}
        {elAcorde !== null && (
          <div className="flex flex-col gap-1">
            <Chip
              tamano="compacto"
              className="w-fit"
              ariaLabel={`${nombre} era el acorde ${elAcorde}`}
              onClick={() => {
                const bloque = acciones.noteAsBlock(nota.note.id, mode);
                onSoltar();
                // El botón solo sale si el acorde cabe; si aun así no entrara,
                // esto deja sin elegir nada, que es lo que hay.
                acciones.elegirBloque(bloque);
              }}
            >
              Era el acorde {elAcorde}
            </Chip>
            <p className="text-text-muted">Quita la nota y escribe el acorde en su sitio.</p>
          </div>
        )}
        {conTab && (
          <p className="text-text-muted hidden pointer-fine:block">
            Con el teclado: escribe el traste, más y menos la suben y la bajan medio tono, las
            flechas la mueven y Supr la quita.
          </p>
        )}
      </section>
    );
  }

  return null;
}

/** El nombre de lo elegido, grande, y su botón de quitar. */
function Cabecera({
  nombre,
  detalle,
  onQuitar,
}: {
  readonly nombre: string;
  readonly detalle: string;
  readonly onQuitar: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="min-w-0 grow">
        {/* El nombre en la letra de los títulos, como el cifrado de la
            partitura: es lo que se busca con la mirada al volver al panel. */}
        <span className="font-display text-brass-bright block text-2xl leading-tight">
          {nombre}
        </span>
        <span className="text-text-muted block font-mono text-xs">{detalle}</span>
      </span>
      <Chip onClick={onQuitar} tamano="compacto" ariaLabel={`Quitar ${nombre}`}>
        Quitar
      </Chip>
    </div>
  );
}

/**
 * En qué cuerda se toca la nota elegida, y cambiarla.
 *
 * La tablatura elige una cuerda para cada nota mirando a sus vecinas, y casi
 * siempre acierta; pero quien sabe por dónde va su mano —un punteo en la quinta
 * posición, una nota que quiere dejar sonar al aire— tiene que poder decirlo.
 * Aquí salen **todos los sitios del mástil donde suena esa nota**, con el que
 * escribe la tab marcado, y pulsar otro lo fija. Fijada, se puede devolver a la
 * aplicación.
 *
 * **Pastillas que se parten en renglones** y no un segmentado: una nota del
 * medio del mástil sale en cinco sitios, y cinco piezas de un carril más la de
 * la aplicación no caben en la columna de 288 píxeles.
 *
 * Solo con la tab a la vista (`conTab`): es donde se ve lo que cambia. La
 * cuerda fijada viaja igual con la canción en las otras vistas.
 */
function LaCuerda({
  note,
  part,
  nombre,
  tonic,
  capo,
  onCuerda,
  onTraste,
}: {
  readonly note: LeadNote;
  readonly part: Part;
  readonly nombre: string;
  readonly tonic: PitchClass;
  readonly capo: number;
  readonly onCuerda: (cuerda: number | null) => void;
  readonly onTraste: (cuerda: number, offset: number) => void;
}) {
  // La tab de la parte entera y no de la nota sola: dónde la pone la
  // aplicación depende de las de al lado.
  const afinacion = useCuerdas();
  const tab = useMemo(
    () => tabDelPunteo(notasDelPunteo(part.notes, tonic), { capo, afinacion }),
    [afinacion, capo, part.notes, tonic],
  );
  const enLaTab = tab.notas.find((candidata) => candidata.id === note.id);
  const midi = midiOf(note, tonic);
  const posiciones = posicionesDeUnaNota(midi, { capo });
  const conCapo = conElCapo(capo);

  return (
    <>
      {/* El traste va primero y en su grupo: es lo que más se corrige. */}
      {enLaTab !== undefined && (
        <ElTraste
          nombre={nombre}
          cuerda={enLaTab.cuerda}
          traste={enLaTab.traste}
          actual={note.offset}
          tonic={tonic}
          capo={capo}
          onTraste={onTraste}
        />
      )}
      <div role="group" aria-label={`Dónde se toca ${nombre}`} className="flex flex-col gap-2">
        <span aria-hidden="true" className="rotulo">
          Dónde se toca
        </span>
        {enLaTab === undefined ? (
          // Sin sitio no hay nada que elegir: se dice por qué y hacia dónde
          // llevarla, que es lo único que se puede hacer.
          <p className="text-text-muted">
            No cabe en la guitarra{conCapo}:{' '}
            {tab.graves.includes(note.id)
              ? 'es más grave que la sexta. Súbela'
              : `es más aguda que el traste ${TRASTES_DE_LA_GUITARRA}. Bájala`}
            {' para que salga en la tab.'}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1">
              {posiciones.map((posicion) => (
                <Chip
                  key={posicion.cuerda}
                  tamano="compacto"
                  tone="opcion"
                  pressed={posicion.cuerda === enLaTab.cuerda}
                  onClick={() => onCuerda(posicion.cuerda)}
                  ariaLabel={`Cuerda ${posicion.cuerda}, traste ${posicion.traste}`}
                >
                  Cuerda {posicion.cuerda} · <span className="font-mono">{posicion.traste}</span>
                </Chip>
              ))}
            </div>
            <p className="text-text-muted">
              {note.cuerda === undefined
                ? 'La elige la aplicación, según las notas de al lado.'
                : enLaTab.pedida
                  ? `La fijaste en la cuerda ${note.cuerda}.`
                  : `Fijaste la cuerda ${note.cuerda}, pero${conCapo} no llega a esta nota: va en la ${enLaTab.cuerda}.`}
            </p>
            {note.cuerda !== undefined && (
              <Chip tamano="compacto" tone="quiet" onClick={() => onCuerda(null)} className="w-fit">
                Que la elija la aplicación
              </Chip>
            )}
          </>
        )}
      </div>
    </>
  );
}

/**
 * Qué nota del acorde elegido va abajo: la fundamental, o una inversión
 * (adr/0281).
 *
 * Se ofrecen solo las notas que el acorde lleva, cada una con su nombre: en un
 * `C`, «Mi» y «Sol»; en un `G7`, también «Fa». Una quinta sola, que no tiene
 * tercera, no la enseña.
 */
function ElBajo({
  block,
  nombre,
  tonic,
  mode,
  onBajo,
}: {
  readonly block: Block;
  readonly nombre: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly onBajo: (bajo: BajoDelBloque | null) => void;
}) {
  const acorde = blockChord(tonic, mode, block);
  const puesto = acorde.bass ?? null;
  // El cifrado sin lo de detrás de la barra: las notas son las mismas con el
  // bajo que sea, y es de ellas de donde salen las letras.
  const sinBajo = { ...acorde, symbol: acorde.symbol.split('/')[0]! };
  const posibles = bajosPosibles(sinBajo.root, sinBajo.notes);
  const fundamental = /^[A-G][#b]?/.exec(sinBajo.symbol)![0];
  const deFuera =
    puesto === null || sinBajo.notes.includes(puesto)
      ? null
      : nombreDelBajo(sinBajo.symbol, sinBajo.root, sinBajo.notes, puesto);

  return (
    <div role="group" aria-label={`El bajo de ${nombre}`} className="flex flex-col gap-2">
      <span aria-hidden="true" className="rotulo">
        El bajo
      </span>
      <div className="flex flex-wrap gap-1">
        <Chip
          tamano="compacto"
          tone="opcion"
          pressed={puesto === null}
          onClick={() => onBajo(null)}
          ariaLabel={`${fundamental}, la fundamental`}
        >
          {fundamental}
        </Chip>
        {posibles.map((bajo) => {
          const nota = notaDelBajo(sinBajo.root, sinBajo.notes, bajo)!;
          const letra = nombreDelBajo(sinBajo.symbol, sinBajo.root, sinBajo.notes, nota);
          return (
            <Chip
              key={bajo}
              tamano="compacto"
              tone="opcion"
              pressed={puesto === nota}
              onClick={() => onBajo(bajo)}
              ariaLabel={`${letra}, ${NOMBRE_DEL_BAJO[bajo]}`}
            >
              {letra}
            </Chip>
          );
        })}
        {deFuera !== null && (
          // El que se tecleó y no es del acorde: se ve puesto, y se quita
          // eligiendo cualquiera de los otros (adr/0299).
          <Chip
            tamano="compacto"
            tone="opcion"
            pressed
            onClick={() => onBajo(block.bajo!)}
            ariaLabel={`${deFuera}, de fuera del acorde`}
          >
            {deFuera}
          </Chip>
        )}
      </div>
    </div>
  );
}

/**
 * Con qué forma se coge el acorde elegido (adr/0222).
 *
 * La aplicación oye el acorde, no los dedos: pone la forma que menos mueve la
 * mano, y aquí se cambia por otra de las que entran en esa cuenta. Los acordes
 * de al lado se recolocan alrededor de la que se fija.
 */
function LaForma({
  block,
  part,
  nombre,
  tonic,
  mode,
  capo,
  beatsPerBar,
  onForma,
}: {
  readonly block: Block;
  readonly part: Part;
  readonly nombre: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly capo: number;
  readonly beatsPerBar: number;
  readonly onForma: (forma: FormaFijada | null) => void;
}) {
  const afinacion = useCuerdas();
  const formas = useMemo(
    () => formasParaElegir(block, tonic, mode, { capo, afinacion }),
    [afinacion, block, capo, mode, tonic],
  );
  // La de la parte entera y no la del acorde solo: cuál sale depende de los de
  // al lado, igual que en la hoja.
  const enLaHoja = useMemo(
    () =>
      digitarLosBloques(part.blocks, tonic, mode, {
        capo,
        afinacion,
        pulsosPorCompas: beatsPerBar,
      }).find((digitado) => digitado.blockId === block.id)?.trastes ?? null,
    [afinacion, beatsPerBar, block.id, capo, mode, part.blocks, tonic],
  );
  const puesta = enLaHoja === null ? null : voicingToText({ frets: enLaHoja });
  const fijada = block.forma === undefined ? null : voicingToText({ frets: block.forma });

  return (
    <div role="group" aria-label={`Cómo se coge ${nombre}`} className="flex flex-col gap-2">
      <span aria-hidden="true" className="rotulo">
        Cómo se coge
      </span>
      {formas.length === 0 ? (
        <p className="text-text-muted">
          No queda mástil para este acorde{conElCapo(capo)}. Baja el capo para que salga en la tab.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1">
            {formas.map((forma) => {
              const texto = voicingToText(forma);
              return (
                <Chip
                  key={texto}
                  tamano="compacto"
                  tone="opcion"
                  pressed={texto === puesta}
                  onClick={() => onForma(forma.frets)}
                  ariaLabel={`${forma.name}: ${texto}`}
                >
                  <span className="font-mono">{texto}</span>
                </Chip>
              );
            })}
          </div>
          <p className="text-text-muted">
            {fijada === null
              ? 'La elige la aplicación, para mover la mano lo menos posible.'
              : fijada === puesta
                ? 'La fijaste tú. Los acordes de al lado se colocan a su alrededor.'
                : 'La que fijaste ya no da este acorde: la elige la aplicación.'}
          </p>
          {fijada !== null && (
            <Chip tamano="compacto" tone="quiet" onClick={() => onForma(null)} className="w-fit">
              Que la elija la aplicación
            </Chip>
          )}
        </>
      )}
    </div>
  );
}

/** Las duraciones que se ofrecen con un toque; las demás, con `Mayús` y las flechas. */
const DURACIONES: ReadonlyArray<{ readonly length: number; readonly nombre: string }> = [
  { length: 4, nombre: 'Redonda' },
  { length: 2, nombre: 'Blanca' },
  { length: 1, nombre: 'Negra' },
  { length: 0.5, nombre: 'Corchea' },
  // La corchea de tresillo: la nota pasa al tercio de pulso más cercano (adr/0291).
  { length: TRESILLO, nombre: 'Tresillo' },
];

/**
 * Cuánto dura la nota elegida, con las cuatro figuras que más se escriben y el
 * tresillo, que en la tablatura no tiene otro sitio desde donde pedirse.
 *
 * Con una nota elegida solo se podía estirar con `Mayús` y las flechas, que en un
 * teléfono no existen. Son cuatro y no las siete que guarda el punteo: una fila
 * que cabe en la columna, con nombres que se leen
 * ([adr/0210](../../../docs/adr/0210-la-tablatura-se-edita-por-trastes.md)).
 */
function LoQueDura({
  nombre,
  length,
  onDurar,
}: {
  readonly nombre: string;
  readonly length: number;
  readonly onDurar: (length: number) => void;
}) {
  return (
    <div role="group" aria-label={`Lo que dura ${nombre}`} className="flex flex-col gap-2">
      <span aria-hidden="true" className="rotulo">
        Lo que dura
      </span>
      <div className="flex flex-wrap gap-1">
        {DURACIONES.map((duracion) => (
          <Chip
            key={duracion.length}
            tamano="compacto"
            tone="opcion"
            pressed={duracion.length === length}
            onClick={() => onDurar(duracion.length)}
          >
            {duracion.nombre}
          </Chip>
        ))}
      </div>
    </div>
  );
}

/** Los trastes que salen en el teclado: los de la primera posición y la octava. */
const TRASTES_DEL_TECLADO = 12;

/**
 * El traste de la nota elegida, que es lo que se escribe en una tablatura.
 *
 * **Se cambia el número y la nota se queda en su cuerda**: es como se corrige una
 * tab a mano. Con un puntero fino van el menos y el más, y el número se teclea
 * sobre la nota; sin él sale el teclado de trastes, que es lo que hace un editor
 * de tablaturas en un teléfono
 * ([adr/0210](../../../docs/adr/0210-la-tablatura-se-edita-por-trastes.md)).
 */
function ElTraste({
  nombre,
  cuerda,
  traste,
  actual,
  tonic,
  capo,
  onTraste,
}: {
  readonly nombre: string;
  /** La altura que la nota tiene ahora. */
  readonly actual: number;
  readonly cuerda: number;
  readonly traste: number;
  readonly tonic: PitchClass;
  readonly capo: number;
  readonly onTraste: (cuerda: number, offset: number) => void;
}) {
  const afinacion = useCuerdas();
  // Lo que hace cada mando se decide **al pintar**: uno que no lleva a ninguna
  // nota sale apagado, y así no hay pulsación que no haga nada.
  const hacia = (nuevo: number) => {
    const offset = offsetEnElTraste(cuerda, nuevo, tonic, capo, afinacion);
    // Apagado no se pulsa; el destino de respaldo es quedarse donde está.
    const destino = offset ?? actual;
    return { disabled: offset === null, onClick: () => onTraste(cuerda, destino) };
  };
  const teclas = Array.from(
    { length: Math.min(TRASTES_DEL_TECLADO, ultimoTraste(capo)) + 1 },
    (_, numero) => numero,
  );

  return (
    <div className="flex flex-col gap-2">
      <Mandos etiqueta={`Traste de ${nombre}`} className="w-full">
        <Mando primero {...hacia(traste - 1)} ariaLabel="Un traste menos">
          −
        </Mando>
        <ValorDelMando>
          Cuerda {cuerda}, traste {traste}
        </ValorDelMando>
        <Mando {...hacia(traste + 1)} ariaLabel="Un traste más">
          +
        </Mando>
      </Mandos>
      {/* El teclado, **solo sin puntero fino**: con ratón y teclado el número se
          teclea sobre la nota, y trece botones más eran la mitad del panel. */}
      <div
        role="group"
        aria-label={`Escribir el traste de ${nombre}`}
        className="grid grid-cols-7 gap-1 pointer-fine:hidden"
      >
        {teclas.map((numero) => (
          <Chip
            key={numero}
            tamano="compacto"
            tone="opcion"
            pressed={numero === traste}
            {...hacia(numero)}
            ariaLabel={`Traste ${numero}`}
          >
            <span className="font-mono">{numero}</span>
          </Chip>
        ))}
      </div>
    </div>
  );
}
