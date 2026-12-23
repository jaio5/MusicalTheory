'use client';

import { memo, useCallback, useRef, useState, type ReactNode } from 'react';

import {
  HARMONIC_ROLES,
  blockChord,
  bloquesEnDuda,
  capoDe,
  findBlock,
  esDeTresillo,
  findNote,
  isDoubtful,
  opcionesParaCorregir,
  propuestasDeTeoria,
  tonicaDe,
  type PropuestaDeTeoria as Propuesta,
  type Block,
  type DegreeSymbol,
  type BajoDelBloque,
  type EspecieDeBloque,
  type KeyMode,
  type PitchClass,
} from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useBancoStore } from '@state/banco';
import { selectActiveKey, selectEscala, useSessionStore } from '@state/session-store';
import { elegirVistaDeLaHoja, useVistaDeLaHoja } from '@state/vista-de-la-hoja';
import { Button } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { EmpezarPorTonalidad } from '@ui/EmpezarPorTonalidad';
import { IconoCanciones } from '@ui/icons';
import { useFuncionEstable } from '@ui/use-funcion-estable';
import { Vacio } from '@ui/Vacio';

import { BarraDelLienzo } from './BarraDelLienzo';
import { ChordEntry } from './ChordEntry';
import { CorregirAcorde } from '@ui/CorregirAcorde';
import { dondeEsta, dondeEstaElPulso } from './donde-esta';
import { PropuestaDeTeoria } from './PropuestaDeTeoria';
import { FantasmaDeBloque, FantasmaDeSugerencia } from './Fantasmas';
import { LoElegido } from './LoElegido';
import { NotaSiguiente } from './NotaSiguiente';
import { esHoja, PartRow, type Punteo } from './PartRow';
import { Sugerencias } from './Sugerencias';
import { useArrangementPlayer } from './use-arrangement-player';
import { useArrastreDeBloques } from './use-arrastre-de-bloques';
import { useArrastreDeSugerencias } from './use-arrastre-de-sugerencias';
import { useEleccion } from './use-eleccion';
import { useFocoPendiente } from './use-foco-pendiente';
import { usePorPulso } from './use-por-pulso';
import { useTeclasDelLienzo } from './use-teclas-del-lienzo';

/**
 * El lienzo: la canción como bloques que se arrastran, se estiran y suenan.
 *
 * Es la segunda cara de componer. La primera —la de siempre— responde a «qué
 * acorde tengo delante»: la rueda, sus formas, a dónde ir. Esta responde a «cómo
 * va mi canción», y esa pregunta es horizontal y en el tiempo.
 *
 * ## Qué hace falta saber de música para usarlo
 *
 * Nada. Los bloques traen el cifrado y el grado, el filo de color dice si el
 * acorde reposa, sale o tensa, y la columna de la derecha propone los que suelen
 * venir después **con su porqué en una línea**. Poner un acorde es pulsar el que
 * te gusta de esa lista.
 *
 * ## Cómo está partido
 *
 * Era una sola función de casi mil ochocientas líneas, y cada acorde que sonaba la
 * repintaba entera. Ahora cada pieza se entera de lo suyo: la barra lee el micro
 * y el deshacer, «Lo elegido» lee lo elegido, cada fila lee por dónde va la
 * reproducción (`cabezal.ts`) y los gestos viven en sus ganchos
 * ([adr/0119](../../../docs/adr/0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md)).
 * Aquí queda lo que reparte: la escala, la parte de destino y lo que va a cada
 * fila.
 *
 * ## Lo que no está aquí
 *
 * Ni tonalidad ni tempo: los pone la pantalla, y son los mismos que en la otra
 * cara. Cambiar de tonalidad en la rueda cambia todos los bloques a la vez sin
 * tocar el montaje, porque lo que hay guardado son grados.
 */

/**
 * La leyenda de los papeles armónicos, **con la palabra de `HARMONIC_ROLES`** y
 * no una escrita aquí: la de la subdominante decía «salida», al lado del panel
 * «Salidas», que es otra cosa —lo que propone la IA—.
 */
const LEYENDA_DE_PAPELES: ReadonlyArray<readonly [string, string]> = Object.values(
  HARMONIC_ROLES,
).map(({ short, word }) => [short, word]);

/**
 * Con `memo` y sin props: la pantalla de componer se repinta con cada cambio del
 * banco —cada movimiento de un divisor, cada área que se pliega— y el lienzo se
 * entera de lo suyo por los almacenes, no por quien lo monta.
 */
export const ArrangeCanvas = memo(function ArrangeCanvas({
  pie,
}: {
  /** Lo que la pantalla pone a la derecha del transporte: el tempo y «Tocar». */
  readonly pie?: ReactNode;
}) {
  const activeKey = useSessionStore(selectActiveKey);

  if (activeKey === null) {
    return (
      // Se centra con `my-auto` **en el hijo**, que es lo que pide
      // `docs/ESTILO.md`: con `justify-center` en la caja que se desplaza, lo que
      // no cabe se sale por los dos lados y no hay forma de bajar hasta ello.
      <div className="flex min-h-0 grow flex-col overflow-y-auto p-3">
        <div className="my-auto">
          <EmpezarPorTonalidad />
        </div>
      </div>
    );
  }
  // Una pieza aparte para lo que necesita tonalidad: así ninguno de sus ganchos
  // tiene que preguntar si la hay, y lo que mide su caja empieza a medir cuando
  // la caja existe.
  return <Lienzo tonic={activeKey.tonic} mode={activeKey.mode} pie={pie} />;
});

/**
 * Devuelve la canción a la pantalla después de poner un acorde.
 *
 * En ancho no hace nada, porque el lienzo y el carril de acordes son dos
 * columnas con su propio desplazamiento. En estrecho **son la misma columna**,
 * así que al pulsar un acorde del carril el navegador lo trae a la vista y se
 * lleva la canción por encima del borde: ponías tu primer acorde y no lo veías.
 *
 * Se espera un fotograma porque el bloque nuevo todavía no está pintado, y se
 * mira antes de mover: si ya se ve, no se toca la vista de nadie.
 *
 * **Y «se ve» no es `top >= 0`.** En el móvil, encima de la canción flotan la
 * barra de tonalidad y las tiras de área, así que la parte podía estar en el
 * píxel 116 y **debajo de las barras**. Se pregunta quién hay en su borde de
 * arriba; si no es ella, la tapa algo, y `scroll-margin-top` sale del alto de lo
 * que tapa, no de un número escrito a mano que caducaría al mover una barra.
 */
function traerLaCancionALaVista(caja: HTMLElement | null): void {
  requestAnimationFrame(() => {
    /* v8 ignore next 3 -- se llama al poner un acorde, y para eso el lienzo esta pintado */
    if (caja === null) {
      return;
    }
    const { top, left, width } = caja.getBoundingClientRect();
    const enSuBorde = document.elementFromPoint(left + width / 2, top + 2);
    const tapa = enSuBorde !== null && !caja.contains(enSuBorde) ? enSuBorde : null;

    if (top >= 0 && tapa === null) {
      return;
    }
    caja.style.scrollMarginTop =
      tapa === null ? '' : `${Math.ceil(tapa.getBoundingClientRect().bottom)}px`;
    caja.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
}

/** Con cuántos compases escritos sale «¿Atascado? Pide ideas» (adr/0153). */
const COMPASES_PARA_PEDIR_IDEAS = 4;

function Lienzo({
  tonic,
  mode,
  pie,
}: {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly pie: ReactNode;
}) {
  const bpm = useSessionStore((state) => state.bpm);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  const scaleId = useSessionStore(selectEscala);
  const arrangement = useArrangementStore((state) => state.arrangement);
  const acciones = useArrangementStore((state) => state.actions);

  const { selectedBlockId, selectedNoteId, elegirBloque, elegirNota, soltarTodo } = useEleccion();
  const [activePartId, setActivePartId] = useState<string | null>(null);
  /**
   * La partitura con su tab es lo primero que se ve: es donde se escribe, los
   * acordes van encima, las notas dentro y debajo dónde se tocan, que es lo que
   * lee un guitarrista que no lee el pentagrama. Quien no lea ninguna de las
   * dos tiene los bloques a un toque.
   */
  // Elegida una vez, se recuerda: es de quien lee, no de la canción (adr/0193).
  const punteo: Punteo = useVistaDeLaHoja();
  const setPunteo = elegirVistaDeLaHoja;
  /** Lo que hay que contar de la última grabación traída, o de un botón sin nada. */
  const [aviso, setAviso] = useState<string | null>(null);
  // Encendida se dibujan solo las notas de la escala, y no hay manera de escribir
  // una que desafine. Es el mismo eje que separa los bloques de la partitura.
  const [onlyScale, setOnlyScale] = useState(true);
  /**
   * Con qué figura se escribe la nota siguiente. Elegir antes de escribir es
   * como se monta un punteo: se decide la duración y se pone, no se pone y se
   * arregla. Y con una nota elegida, le cambia la duración.
   */
  const [figura, setFigura] = useState<number>(1);
  const [pedido, setPedido] = useState(false);

  const listaRef = useRef<HTMLDivElement | null>(null);
  const { anchoRef, porPulso } = usePorPulso(arrangement, beatsPerBar);
  const apuntarFoco = useFocoPendiente(listaRef);
  const { teclaEnPunteo, teclaEnBloque } = useTeclasDelLienzo({
    tonic,
    selectedNoteId,
    elegirBloque,
    elegirNota,
    apuntarFoco,
  });
  const { drag, fantasma, cogerBloque } = useArrastreDeBloques({
    listaRef,
    porPulso,
    alSoltar: setActivePartId,
  });

  const player = useArrangementPlayer(arrangement, tonic, mode, bpm);
  /*
    Lo que reciben las filas, **las mismas funciones en cada pintado**: van con
    `memo`, y una flecha nueva escrita aquí lo anula sin que falle nada
    (adr/0059). Cada fila recibe la parte como argumento y la ata a la suya; lo
    vigila `PartRow.test.tsx` contando pintados.
  */
  const tocarParte = useFuncionEstable((partId: string) => player.toggle(partId));
  const ponerCompases = useCallback(
    (partId: string, bars: number) => acciones.setBars(partId, bars, beatsPerBar),
    [acciones, beatsPerBar],
  );
  const elegirBloqueDeLaParte = useCallback(
    (partId: string, blockId: string) => {
      elegirBloque(blockId);
      setActivePartId(partId);
    },
    [elegirBloque],
  );
  // La acción del estado recibe `(bloque, parte, sitio)` y la fila manda
  // `(parte, bloque, sitio)`. Los tres son del mismo tipo, así que cambiarlos de
  // orden compila y no mueve nada.
  const moverBloqueDeLaParte = useCallback(
    (partId: string, blockId: string, to: number) => acciones.moveBlock(blockId, partId, to),
    [acciones],
  );
  /** Escribir una nota con la figura puesta, y dejarla elegida para alterarla. */
  const escribirNota = useCallback(
    (partId: string, offset: number, start: number, exacto?: number) => {
      // Una de tresillo cae en el tercio de pulso más cercano a donde se pulsó,
      // no en la corchea (adr/0291); el carril de bloques no da el sitio exacto.
      const donde = esDeTresillo(figura) ? (exacto ?? start) : start;
      elegirNota(acciones.addNote(partId, offset, donde, figura));
      setActivePartId(partId);
    },
    [acciones, elegirNota, figura],
  );

  const elegirFigura = (length: number) => {
    setFigura(length);
    if (selectedNoteId !== null) {
      acciones.resizeNote(selectedNoteId, length);
    }
  };

  /**
   * La parte a la que van los acordes que se pulsan: la última tocada, y si no
   * la última que haya. Sin esto habría que elegir parte antes de cada acorde, y
   * montando se encadenan cinco seguidos.
   */
  const parteDestino =
    arrangement.parts.find((part) => part.id === activePartId) ?? arrangement.parts.at(-1) ?? null;

  /**
   * Mete un acorde: detrás del que esté elegido, o al final si no hay ninguno.
   *
   * Con una partitura delante, elegir un compás y escribir un acorde solo puede
   * significar «aquí». Escribiendo seguido, cada acorde queda elegido y el
   * siguiente entra detrás: se encadena sin tener que apuntar a nada. Por eso
   * **escribir no sustituye**: cambiar un acorde es «Cambiar por…», en lo
   * elegido (adr/0119).
   */
  const ponerAcorde = (degree: DegreeSymbol, especie?: EspecieDeBloque, bajo?: BajoDelBloque) => {
    const donde = selectedBlockId === null ? null : findBlock(arrangement, selectedBlockId);
    const partId = donde?.part.id ?? parteDestino?.id ?? acciones.addPart('Estrofa');
    elegirBloque(
      acciones.addBlock(
        partId,
        degree,
        beatsPerBar,
        donde === null ? null : donde.index + 1,
        especie,
        bajo,
      ),
    );
    setActivePartId(partId);
    traerLaCancionALaVista(listaRef.current);
  };

  const soltarSugerencia = useCallback(
    (partId: string, degree: DegreeSymbol, at: number | null) => {
      elegirBloque(acciones.addBlock(partId, degree, beatsPerBar, at));
      setActivePartId(partId);
    },
    [acciones, beatsPerBar, elegirBloque],
  );
  const sugerencias = useArrastreDeSugerencias(soltarSugerencia);

  /**
   * Una parte nueva, y **pasa a ser la de destino**; se suelta lo elegido, o el
   * acorde siguiente caería detrás de un bloque de la parte de la que se acaba
   * de salir. La piden la barra y el hueco del final de la canción.
   */
  const anadirParte = () => {
    setActivePartId(acciones.addPart());
    elegirBloque(null);
  };

  /**
   * De qué acorde se pregunta: el elegido si es dudoso, y si no, **el primero que
   * lo sea** —uno, y cuántos quedan—. Preguntar solo del elegido obligaba a ir a
   * buscarlos, y quien no supiera que están marcados no los arreglaba nunca
   * ([adr/0048](../../../docs/adr/0048-una-toma-dice-lo-que-es.md)).
   */
  const cola = bloquesEnDuda(arrangement);
  const bloqueElegido = selectedBlockId === null ? null : findBlock(arrangement, selectedBlockId);
  const enDuda: Block | null =
    bloqueElegido !== null &&
    isDoubtful(bloqueElegido.block) &&
    bloqueElegido.block.alternatives.length > 0
      ? bloqueElegido.block
      : (cola[0] ?? null);
  const sitioEnDuda = enDuda === null ? null : findBlock(arrangement, enDuda.id);

  /**
   * Lo que la teoría propone cambiar (adr/0194): de lo elegido si tiene, y si no,
   * la primera, como la cola de «No lo oí claro». Se calcula aquí con la canción
   * entera porque la tarjeta es una; cada fila calcula lo suyo para pintarlo.
   */
  const propuestas = propuestasDeTeoria(arrangement, tonic, mode);
  const propuesta =
    propuestas.find((una) => una.id === selectedBlockId || una.id === selectedNoteId) ??
    propuestas[0] ??
    null;
  const dondeLaPropuesta = (() => {
    if (propuesta === null) {
      return '';
    }
    if (propuesta.tipo === 'acorde') {
      return dondeEsta(findBlock(arrangement, propuesta.id)!, beatsPerBar);
    }
    const sitio = findNote(arrangement, propuesta.id)!;
    return dondeEstaElPulso(sitio.part, sitio.note.start, beatsPerBar);
  })();
  const cambiarLaPropuesta = (una: Propuesta) => {
    if (una.tipo === 'acorde') {
      acciones.fixBlock(una.id, una.degree);
    } else {
      acciones.moveNote(una.id, findNote(arrangement, una.id)!.note.start, una.offset);
    }
  };
  const dejarLaPropuesta = (una: Propuesta) => {
    if (una.tipo === 'acorde') {
      acciones.confirmBlock(una.id);
    } else {
      acciones.confirmNote(una.id);
    }
  };

  /*
    Lo elegido, lo que se corrige y lo que se arrastra, **solo a la fila donde
    está**. Pasar el mismo identificador a todas las filas hacía que elegir un
    acorde las repintara todas. Lo que suena ni siquiera pasa por aquí: cada fila
    lo lee del cabezal.
  */
  const parteElegida = bloqueElegido?.part.id ?? null;
  /**
   * El tono en el que se escriben y se proponen los acordes del panel: el de la
   * parte que los va a recibir, que puede subir sobre el de la canción (adr/0253).
   */
  const laQueRecibe = bloqueElegido?.part ?? parteDestino;
  const tonoDelPanel = laQueRecibe === null ? tonic : tonicaDe(tonic, laQueRecibe);
  const parteDeLaNota =
    selectedNoteId === null ? null : (findNote(arrangement, selectedNoteId)?.part.id ?? null);
  const arrastrado = drag === null ? null : findBlock(arrangement, drag.blockId);
  const destinoDeSugerencia = sugerencias.soltando?.destino ?? null;

  // Los compases de la canción entera, por si toca el empujón a Ideas.
  /**
   * **«Qué poner ahora» se abre al pedirlo** (adr/0202).
   *
   * Era una columna fija a la derecha, y con ella la hoja se quedaba en dos
   * tercios del ancho para enseñar seis sugerencias que solo se miran al añadir
   * un acorde. Ahora sale cuando hace falta: con la canción en blanco —lo único
   * que hay que hacer es pulsar un acorde de ahí—, al pedir el siguiente acorde y
   * mientras hay algo elegido, que es cuando «Lo elegido» tiene algo que decir.
   * Se cierra soltando lo elegido.
   */
  const conPanel =
    arrangement.parts.length === 0 || pedido || selectedBlockId !== null || selectedNoteId !== null;
  const cerrarElPanel = () => {
    setPedido(false);
    soltarTodo();
  };
  const porRevisar = cola.length + propuestas.length;

  const compases =
    arrangement.parts.reduce(
      (suma, part) => suma + part.blocks.reduce((pulsos, block) => pulsos + block.beats, 0),
      0,
    ) / beatsPerBar;

  return (
    // **Con el área sin alto, se desplaza el lienzo entero.** Con el mástil y
    // las canciones abiertos a la vez en un portátil bajo, al área le quedaban
    // 183 px, la barra se llevaba 167 y las dos columnas de abajo se quedaban
    // en 16: el panel de lo elegido —con «Dónde se toca»— caía fuera de
    // cualquier cosa que se pudiera desplazar. Las columnas tienen un suelo
    // (`min-h-48`) y lo que no cabe se alcanza desplazando esta caja; con alto
    // de sobra no hay nada que desplazar y no cambia nada.
    <div className="flex min-h-0 grow flex-col overflow-y-auto">
      {/*
        La caja de fuera va siempre, aunque no haya nada que contar: un lector
        anuncia lo que **entra** en una región que ya estaba, y no siempre una
        región que nace con el texto dentro. Vacía no ocupa.
      */}
      <div aria-live="polite">
        {aviso !== null && (
          <p className="border-border text-text-muted flex items-start gap-3 border-b px-3 py-2">
            <span className="min-w-0 grow">{aviso}</span>
            <Chip
              onClick={() => setAviso(null)}
              tone="quiet"
              tamano="compacto"
              className="shrink-0"
            >
              Vale
            </Chip>
          </p>
        )}
      </div>

      {/*
        En pantalla estrecha se desplaza la caja entera; en ancha, cada columna.
        Apilado, la columna de propuestas no se deja encoger y se comía el alto:
        la partitura no llegaba a dibujarse. Nunca baja de doce rem: por debajo,
        cada columna era una rendija y lo de dentro no se alcanzaba.
      */}
      <div className="flex min-h-48 grow flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* Las teclas del punteo se escuchan en la caja entera y no en cada nota:
            en el pentagrama la nota es un `<g>` de SVG, y un grupo de SVG no
            recibe el foco igual en todos los navegadores. */}
        <div
          ref={(nodo) => {
            listaRef.current = nodo;
            anchoRef.current = nodo;
          }}
          className="min-h-0 shrink-0 grow lg:shrink lg:overflow-y-auto"
          onKeyDown={teclaEnPunteo}
          role="presentation"
        >
          {/* **Con las letras de los bloques, su leyenda**, con las mismas
              palabras que «A dónde ir», que en Escribir viene plegada. */}
          {punteo === 'bloques' && arrangement.parts.length > 0 && (
            <p className="text-text-muted flex flex-wrap items-center gap-x-3 gap-y-1 px-3 pt-2">
              {LEYENDA_DE_PAPELES.map(([letra, palabra]) => (
                <span key={letra} className="flex items-center gap-1">
                  <span className="border-border rounded-sm border px-1 font-mono">{letra}</span>
                  {palabra}
                </span>
              ))}
            </p>
          )}
          {arrangement.parts.length === 0 ? (
            // «De «Para empezar»» y no «de la lista»: la lista está a la derecha
            // en el banco y debajo en un teléfono, y el rótulo se encuentra en
            // los dos sitios. **Solo lo que falta y dónde se pone**: cómo se
            // arrastra, se estira y se escucha lo enseñan los bloques en cuanto
            // hay uno (adr/0142).
            <Vacio icono={<IconoCanciones />} titulo="La canción está en blanco">
              Pulsa un acorde de «Para empezar» y empieza la primera parte.
            </Vacio>
          ) : (
            arrangement.parts.map((part) => (
              <PartRow
                key={part.id}
                part={part}
                tonic={tonic}
                mode={mode}
                beatsPerBar={beatsPerBar}
                porPulso={porPulso}
                playing={player.playing && player.playingPartId === part.id}
                cabezal={player.cabezal}
                reloj={player.reloj}
                selectedBlockId={parteElegida === part.id ? selectedBlockId : null}
                corrigiendoBlockId={sitioEnDuda?.part.id === part.id ? sitioEnDuda.block.id : null}
                draggingBlockId={arrastrado?.part.id === part.id ? arrastrado.block.id : null}
                dropIndex={drag?.target?.partId === part.id ? drag.target.index : null}
                punteo={punteo}
                capo={capoDe(arrangement)}
                dropPart={destinoDeSugerencia?.partId === part.id}
                dropAt={destinoDeSugerencia?.partId === part.id ? destinoDeSugerencia.at : null}
                scaleId={scaleId}
                onlyScale={onlyScale}
                selectedNoteId={parteDeLaNota === part.id ? selectedNoteId : null}
                onPlay={tocarParte}
                onRename={acciones.renamePart}
                onSetRole={acciones.setPartRole}
                onSetSube={acciones.setPartSube}
                onRemove={acciones.removePart}
                onSetBars={ponerCompases}
                onBlockPointerDown={cogerBloque}
                onBlockClick={elegirBloqueDeLaParte}
                onBlockKeyDown={teclaEnBloque}
                onResizeBlock={acciones.resizeBlock}
                onMoveBlock={moverBloqueDeLaParte}
                onAddNote={escribirNota}
                onSelectNote={elegirNota}
                onMoveNote={acciones.moveNote}
                onResizeNote={acciones.resizeNote}
                onGestureStart={acciones.beginGesture}
                onGestureEnd={acciones.endGesture}
              />
            ))
          )}

          {/*
            El hueco del final, que dice que la canción sigue: con una sola parte
            quedaban quinientos píxeles de negro debajo del pentagrama, y ese
            vacío no decía que una canción se hace de partes. Al final de la
            lista, que es donde continúa, y en trazo discontinuo porque es un
            sitio por llenar y no una parte más.
          */}
          {arrangement.parts.length > 0 && (
            <div className="flex flex-col gap-2 p-3">
              {/* **El siguiente acorde se pide aquí, donde acaba la canción**: abre
                  «Qué poner ahora» con lo que puede venir después. Y si hay
                  acordes en duda o propuestas de la teoría, lo dice, que con el
                  panel cerrado no se verían. */}
              {!conPanel && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={() => setPedido(true)} tamano="compacto">
                    <span aria-hidden="true">+</span>
                    Siguiente acorde
                  </Button>
                  {porRevisar > 0 && (
                    <Chip onClick={() => setPedido(true)} tone="quiet" tamano="compacto">
                      {porRevisar === 1 ? '1 cosa por revisar' : `${porRevisar} cosas por revisar`}
                    </Chip>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={anadirParte}
                className="border-border text-text-muted hover:border-brass-dim hover:text-brass-bright hover:bg-surface min-h-tap flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed text-sm transition-colors"
              >
                <span aria-hidden="true" className="text-base">
                  +
                </span>
                Añadir otra parte
              </button>
              {/*
                **El empujón a Ideas**, cuando ya hay algo que seguir: cuatro
                compases son una frase entera, y es ahí donde uno se atasca. Una
                línea y no un botón de latón: la acción de Escribir sigue siendo
                «Escuchar la canción» (adr/0153).
              */}
              {compases >= COMPASES_PARA_PEDIR_IDEAS && (
                <p className="text-text-muted mt-2 flex flex-wrap items-center justify-center gap-x-2">
                  ¿Atascado?
                  <button
                    type="button"
                    onClick={() => useBancoStore.getState().actions.espacio('ideas')}
                    className="enlace min-h-tap cursor-pointer"
                  >
                    Pide ideas
                  </button>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Lo que puede venir después. En pantalla ancha es una columna a la
            derecha; apilado, va debajo, porque lo que se mira todo el rato es la
            canción. Una región y no un `aside`: vive dentro del área del arreglo,
            que ya es una región con nombre, y axe lo marcaba como complementario
            anidado. Con la canción en blanco, apilado va ENCIMA: lo único que
            hay que hacer es pulsar un acorde de aquí, y debajo del vacío quedaba
            bajo el pliegue de un teléfono (adr/0150). Cuando es columna y no
            cabe entera —a 1024×600, cuatro acordes de seis—, `hay-mas-abajo`
            funde el borde por el que sigue. */}
        <section
          aria-label="Qué poner ahora"
          data-tour="componer-que-poner"
          hidden={!conPanel}
          className={`hay-mas-abajo border-border bg-surface shrink-0 p-3 lg:w-80 lg:overflow-y-auto lg:border-t-0 lg:border-b-0 lg:border-l ${
            arrangement.parts.length === 0 ? 'border-b max-lg:order-first' : 'border-t'
          }`}
        >
          {/* Con la canción en blanco no se cierra: es lo único que hay que usar. */}
          {arrangement.parts.length > 0 && (
            <div className="mb-2 flex justify-end">
              <Chip onClick={cerrarElPanel} tone="quiet" tamano="compacto">
                Cerrar
              </Chip>
            </div>
          )}
          {/* Lo elegido va arriba del todo: cuando hay algo elegido, lo que se
              quiere hacer es con eso. */}
          <LoElegido
            tonic={tonic}
            mode={mode}
            beatsPerBar={beatsPerBar}
            selectedNoteId={selectedNoteId}
            conTab={punteo === 'partitura-tab' || punteo === 'tab'}
            onSoltar={soltarTodo}
            onLlevado={setActivePartId}
          />

          <CorregirAcorde
            enDuda={
              enDuda === null
                ? null
                : {
                    id: enDuda.id,
                    degree: enDuda.degree,
                    // Lo del motor y, detrás, los de la tonalidad: el bueno puede
                    // no estar entre lo que el motor consideró.
                    alternatives: opcionesParaCorregir(mode, enDuda.degree, enDuda.alternatives),
                  }
            }
            cuantos={cola.length}
            donde={sitioEnDuda === null ? '' : dondeEsta(sitioEnDuda, beatsPerBar)}
            tonic={sitioEnDuda === null ? tonic : tonicaDe(tonic, sitioEnDuda.part)}
            mode={mode}
            onCorregir={acciones.fixBlock}
            onConfirmar={acciones.confirmBlock}
          />

          <PropuestaDeTeoria
            propuesta={propuesta}
            cuantas={propuestas.length}
            donde={dondeLaPropuesta}
            onCambiar={cambiarLaPropuesta}
            onDejar={dejarLaPropuesta}
            enVerde={esHoja(punteo)}
          />

          {/* Escribir va antes que elegir: quien sabe cómo se llama el acorde no
              tiene por qué buscarlo en una lista. */}
          <ChordEntry tonic={tonoDelPanel} mode={mode} onPick={ponerAcorde} />

          <Sugerencias
            tonic={tonoDelPanel}
            mode={mode}
            parteDestino={parteDestino}
            enBlanco={arrangement.parts.length === 0}
            onPoner={ponerAcorde}
            onArrastrar={sugerencias.arrastrarSugerencia}
            fueArrastre={sugerencias.fueArrastre}
          />

          {parteDestino !== null && (
            <NotaSiguiente
              tonic={tonic}
              mode={mode}
              scaleId={scaleId}
              parteDestino={parteDestino}
              selectedNoteId={selectedNoteId}
              onEscrita={elegirNota}
            />
          )}
        </section>
      </div>

      {/* El transporte, al pie: la hoja va arriba y entera (adr/0202). */}
      <BarraDelLienzo
        player={player}
        punteo={punteo}
        onPunteo={setPunteo}
        onlyScale={onlyScale}
        onOnlyScale={setOnlyScale}
        figura={figura}
        onFigura={elegirFigura}
        onAnadirParte={anadirParte}
        onAviso={setAviso}
        onTraido={setActivePartId}
        pie={pie}
      />

      {sugerencias.soltando !== null && (
        <FantasmaDeSugerencia
          nodo={sugerencias.fantasma}
          symbol={sugerencias.soltando.symbol}
          cae={sugerencias.soltando.destino !== null}
        />
      )}
      {arrastrado !== null && (
        <FantasmaDeBloque
          nodo={fantasma}
          symbol={blockChord(tonicaDe(tonic, arrastrado.part), mode, arrastrado.block).symbol}
          beats={arrastrado.block.beats}
          porPulso={porPulso}
        />
      )}
    </div>
  );
}
