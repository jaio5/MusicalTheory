'use client';

import { useId, useState, type ReactNode } from 'react';

import {
  NOTE_LENGTHS,
  TRESILLO,
  PAPELES_DE_TOMA,
  arrangementBeats,
  barsLabel,
  type PapelDeLaToma,
} from '@core/music';
import { apuntarLoTocado } from '@state/apuntar-lo-tocado';
import { dejarDeOirLoApuntado, empezarAOirLoApuntado } from '@state/oir-lo-apuntado';
import { motorDeTonoActivo, type ListeningDeps } from '@state/use-listening';
import { selectCanUndo, useArrangementStore } from '@state/arrangement-store';
import {
  descargarElSonido,
  descargarLaCancion,
  descargarLaPartitura,
  descargarLaTab,
  hayPunteo,
} from '@state/descargar-la-cancion';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';
import { IconoParar, IconoSonar } from '@ui/icons';
import { Segmentado } from '@ui/Segmentado';
import { useTraerALaVista } from '@ui/use-traer-a-la-vista';

import { Figura, nombreDeFigura } from './Figura';
import { MandoDeLaBanda } from './MandoDeLaBanda';
import { MandoDeLasCapas } from './MandoDeLasCapas';
import { useCapaEncima } from './use-capa-encima';
import { MandoDelCapo } from './MandoDelCapo';
import { PUNTEOS, type Punteo } from './PartRow';
import type { ArrangementPlayback } from './use-arrangement-player';

/**
 * La raya entre dos grupos de la barra del lienzo.
 *
 * La barra son tres filas de cajas con el mismo borde —la vista, las figuras,
 * «Deshacer»— y, sin nada entre ellas, se leía como una sola lista de doce
 * botones. Una raya fina basta para que se lean como tres cosas, y no pide la
 * atención que pediría un rótulo por grupo.
 */
function Separador() {
  return (
    <span
      aria-hidden="true"
      data-separador
      className="bg-border mx-1 w-px self-stretch max-sm:hidden"
    />
  );
}

export interface BarraDelLienzoProps {
  readonly player: ArrangementPlayback;
  readonly punteo: Punteo;
  readonly onPunteo: (punteo: Punteo) => void;
  readonly onlyScale: boolean;
  readonly onOnlyScale: (onlyScale: boolean) => void;
  readonly figura: number;
  readonly onFigura: (length: number) => void;
  readonly onAnadirParte: () => void;
  /** Lo que hay que contar debajo de la barra, o nulo para callarlo. */
  readonly onAviso: (aviso: string | null) => void;
  /** Lo traído de una toma ha caído en esa parte. */
  readonly onTraido: (partId: string) => void;
  /** Lo que la pantalla pone a la derecha del transporte: el tempo y «Tocar». */
  readonly pie?: ReactNode;
  /** Con qué se abre el micro al grabar una capa. Solo lo pasan los tests. */
  readonly escucha?: ListeningDeps;
}

/**
 * Lo que se puede traer de una toma: lo que escribe algo en la canción.
 *
 * «Solo grabar» es un papel de la toma pero **no escribe nada**
 * (`apuntarLoTocado` lo devuelve vacío a propósito), y como pastilla salía
 * «Traer solo grabar»: una frase rota que, pulsada, no hacía nada.
 */
const PAPELES_QUE_ESCRIBEN = (Object.keys(PAPELES_DE_TOMA) as PapelDeLaToma[]).filter(
  (papel) => papel !== 'solo-grabar',
);

/**
 * La barra del lienzo: oír, llevarse, cómo se ve el punteo y lo que se escribe.
 *
 * Se entera de lo suyo por los almacenes —si el micro está abierto, si hay algo
 * grabado, si se puede deshacer— y no por el lienzo: con el micro abierto esas
 * cosas cambian a su ritmo, y repintar el lienzo entero por ellas era repintar
 * todas las filas para encender un botón.
 */
export function BarraDelLienzo({
  player,
  punteo,
  onPunteo,
  onlyScale,
  onOnlyScale,
  figura,
  onFigura,
  onAnadirParte,
  onAviso,
  onTraido,
  pie,
  escucha,
}: BarraDelLienzoProps) {
  const idHoja = useId();
  const capa = useCapaEncima(player, escucha);
  const pulsos = useArrangementStore((state) => arrangementBeats(state.arrangement));
  const hayAlgo = useArrangementStore((state) => state.arrangement.parts.length > 0);
  const conFiguras = punteo !== 'oculto' && punteo !== 'tab' && hayAlgo;
  /** Si hay punteo: sin él no hay tablatura que bajar, y «Tab en texto» no tendría qué (adr/0145). */
  const conPunteo = useArrangementStore((state) => hayPunteo(state.arrangement));
  /** Hacer el sonido de la canción tarda un momento, y entonces el botón lo dice. */
  const [haciendoElSonido, setHaciendoElSonido] = useState(false);
  const llevarseElSonido = async () => {
    setHaciendoElSonido(true);
    const sonido = await player.enUnFichero();
    setHaciendoElSonido(false);
    if (sonido === null) {
      onAviso('No se ha podido hacer el sonido de la canción en este navegador.');
      return;
    }
    descargarElSonido(sonido);
  };
  const puedeDeshacer = useArrangementStore(selectCanUndo);
  const deshacer = useArrangementStore((state) => state.actions.undo);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  const capturing = useSessionStore((state) => state.capturing);
  const listening = useSessionStore((state) => state.listening);
  /**
   * Si hay algo que traer: acordes **o** punteo.
   *
   * Miraba solo los acordes, y eso dejaba fuera el caso de puntear sin rasguear
   * —que es la mitad de lo que se hace con una guitarra—.
   *
   * **Y se pide el sí o el no, no las listas.** Las notas apuntadas crecen con
   * cada nota que oye el motor: suscrito a la lista, con el micro abierto todo se
   * repintaba veinte veces por segundo sin que cambiara nada de lo que enseña.
   */
  const hayGrabado = useSessionStore(
    (state) =>
      !state.capturing &&
      state.captureEndedAt > 0 &&
      (state.captured.length > 0 || state.capturedNotes.length > 0),
  );
  /** La barra se desplaza de lado en un teléfono: lo enfocado se trae entero. */
  const traerALaVista = useTraerALaVista();

  /**
   * Empieza o para de apuntar lo que suena.
   *
   * **Vive aquí y no solo en Salidas.** Apuntar acordes no cuesta IA ni gasta
   * cupo: lo hace el motor de croma en el propio equipo. El muro de plan es para
   * pedirle salidas a un modelo, no para escribir en tu canción lo que acabas de
   * tocar.
   *
   * **`performance.now` y no `Date.now`**: es el reloj con el que se apuntan los
   * acordes que llegan del motor y las notas del historial, y mezclarlos deja los
   * instantes a mil millones de distancia.
   */
  function apuntar(): void {
    const acciones = useSessionStore.getState().actions;
    if (capturing) {
      acciones.stopCapture(performance.now());
      dejarDeOirLoApuntado();
    } else {
      onAviso(null);
      // Cada análisis, y no solo las notas de la sesión: de ahí salen los
      // ataques y los silencios al traer el punteo.
      empezarAOirLoApuntado(motorDeTonoActivo());
      acciones.startCapture(performance.now());
    }
  }

  /**
   * Trae al lienzo lo que se acaba de tocar, con las duraciones que se midieron.
   *
   * La conversión vive en `state/apuntar-lo-tocado.ts` porque la comparten dos
   * entradas: este botón y el espacio de tocar. **Y el papel se dice aquí
   * también**: los dos motores corren a la vez sobre la misma entrada, así que
   * traer «lo grabado» sin decir qué era escribía acordes encima de un punteo.
   */
  function traerGrabado(papel: PapelDeLaToma): void {
    const sesion = useSessionStore.getState();
    const activeKey = selectActiveKey(sesion);
    /* v8 ignore next 3 -- la barra solo se pinta con tonalidad */
    if (activeKey === null) {
      return;
    }
    const {
      partId,
      aviso,
      papel: leido,
    } = apuntarLoTocado({
      tonic: activeKey.tonic,
      mode: activeKey.mode,
      bpm: sesion.bpm,
      beatsPerBar: sesion.beatsPerBar,
      papel,
    });
    if (partId !== null) {
      onTraido(partId);
    }
    // **Sin papel dicho, se dice cuál salió** (adr/0228): los otros botones siguen
    // al lado para traerlo como lo que era si no acierta.
    const comoQue =
      papel === 'lo-que-toques' && partId !== null
        ? `Lo he leído como ${leido === 'punteo' ? 'punteo' : 'acordes'}.`
        : null;
    onAviso([comoQue, aviso].filter((texto) => texto !== null).join(' ') || null);
  }

  const hayQueTraer = listening === 'listening' || hayGrabado;
  return (
    /*
      **El transporte: una fila al pie de la hoja, y lo demás recogido**
      (adr/0202).

      Esta barra iba arriba con todo a la vista —exportar, la banda, el capo, las
      cinco vistas, las figuras—, y con la del reto y la de los espacios eran
      seis franjas antes de la primera nota. Ahora lleva lo que se usa mientras se
      escribe: oír la canción, deshacer y, a la derecha, lo que le ponga la
      pantalla (el tempo y «Tocar»). Lo que se toca una vez por canción vive en
      «Hoja», un `popover` como los de la banda y el capo, que van dentro.

      En estrecho **lo de la izquierda se desplaza a lo largo** en vez de
      envolverse: una fila que crece hacia arriba le quita compases a la hoja.
      Lo de la pantalla —el tempo y «Tocar»— queda fuera de ese desplazamiento,
      siempre a la vista: es la acción principal y no puede quedar tras un gesto.
    */
    <div
      data-transporte
      className="border-border bg-surface flex shrink-0 items-center gap-2 border-t px-3 py-2 max-sm:gap-1 max-sm:px-2"
    >
      <div
        onFocus={traerALaVista}
        className="hay-mas-al-lado flex min-w-0 grow items-center gap-2 overflow-x-auto max-sm:gap-1 [&>*]:shrink-0"
      >
        <Button variant="quiet" popoverTarget={idHoja} tamano="compacto" className="max-sm:px-3">
          Hoja
        </Button>
        <div
          id={idHoja}
          popover="auto"
          // Lleva velo y parece modal: si el tabulador se sale, se cierra.
          onBlur={cerrarAlSalirElFoco}
          role="region"
          aria-label="La hoja: vista, banda y exportar"
          className="superficie-alta text-text backdrop:bg-night/50 m-auto max-h-[calc(100dvh-2rem)] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto p-3"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <h3 className="rotulo">Cómo se ve</h3>
              <div className="hay-mas-al-lado flex overflow-x-auto">
                <Segmentado
                  etiqueta="Cómo llevar el punteo"
                  opciones={PUNTEOS.map((candidato) => ({
                    valor: candidato.id,
                    texto: candidato.name,
                  }))}
                  valor={punteo}
                  onCambiar={onPunteo}
                />
              </div>
              {/* Solo en bloques: en una partitura no hay notas que esconder. */}
              {punteo === 'bloques' && (
                <Chip
                  onClick={() => onOnlyScale(!onlyScale)}
                  pressed={onlyScale}
                  tone="quiet"
                  tamano="compacto"
                  title="Solo las notas de la escala que tienes puesta"
                  className="self-start"
                >
                  Solo la escala
                </Chip>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="rotulo">La canción</h3>
              <div className="flex flex-wrap items-center gap-2">
                <Chip onClick={onAnadirParte} tone="quiet" tamano="compacto">
                  + Parte
                </Chip>
                {pulsos > 0 && <MandoDeLaBanda />}
                {pulsos > 0 && (
                  <MandoDeLasCapas
                    capa={capa}
                    // Al empezar se quita la hoja de en medio: lo que hay que
                    // ver mientras se graba es la canción.
                    onGrabando={() => {
                      const hoja = document.getElementById(idHoja);
                      if (typeof hoja?.hidePopover === 'function') {
                        hoja.hidePopover();
                      }
                    }}
                  />
                )}
                {pulsos > 0 && <MandoDelCapo />}
              </div>
            </div>

            {/* **Lo que saca la canción de aquí, solo cuando hay canción**
              (adr/0142): el MIDI lleva lo que suena; el MusicXML, lo que se lee
              (adr/0197); y la tab en texto, solo con punteo, que es lo único que
              lleva tab. Se llama «Tab en texto» porque «Tab» es una de las vistas
              (adr/0193). */}
            {pulsos > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="rotulo">Llevársela</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="quiet"
                    tamano="compacto"
                    onClick={() => descargarLaCancion()}
                    title="Guardar la canción como fichero MIDI"
                  >
                    MIDI
                  </Button>
                  <Button
                    variant="quiet"
                    tamano="compacto"
                    onClick={() => descargarLaPartitura()}
                    title="Guardar la partitura y la tab como MusicXML, para MuseScore o Guitar Pro"
                  >
                    MusicXML
                  </Button>
                  {/* Lo que se oye al escuchar, hecho fichero (adr/0300). */}
                  <Button
                    variant="quiet"
                    tamano="compacto"
                    disabled={haciendoElSonido}
                    onClick={() => void llevarseElSonido()}
                    title="Guardar cómo suena la canción, con la banda y las capas, en un fichero de sonido"
                  >
                    {haciendoElSonido ? 'Haciendo el sonido…' : 'Sonido'}
                  </Button>
                  {conPunteo && (
                    <Button
                      variant="quiet"
                      tamano="compacto"
                      onClick={() => descargarLaTab()}
                      title="Guardar la tablatura del punteo como texto"
                    >
                      Tab en texto
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* **Lo tocado con el micro abierto, que se trae a la hoja.** Solo sale
              cuando hay micro o hay algo grabado: sin eso no promete nada. */}
            {hayQueTraer && (
              <div className="flex flex-col gap-2">
                <h3 className="rotulo">Lo que tocas</h3>
                <div className="flex flex-wrap items-center gap-2">
                  {listening === 'listening' && (
                    <Chip
                      onClick={apuntar}
                      pressed={capturing}
                      tone="quiet"
                      tamano="compacto"
                      title="Apunta los acordes que vayas tocando"
                    >
                      {capturing ? 'Parar de apuntar' : 'Apuntar lo que toco'}
                    </Chip>
                  )}
                  {hayGrabado &&
                    PAPELES_QUE_ESCRIBEN.map((papel) => (
                      <Chip
                        key={papel}
                        onClick={() => traerGrabado(papel)}
                        tone="quiet"
                        tamano="compacto"
                        title={PAPELES_DE_TOMA[papel].what}
                      >
                        {papel === 'lo-que-toques'
                          ? 'Traer lo tocado'
                          : `Traer ${PAPELES_DE_TOMA[papel].name.toLowerCase()}`}
                      </Chip>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {(hayAlgo || puedeDeshacer) && (
          <Chip onClick={deshacer} tone="quiet" disabled={!puedeDeshacer} tamano="compacto">
            Deshacer
          </Chip>
        )}

        {/* **Oír y medir la canción, solo cuando hay canción** (adr/0142): con el
          lienzo en blanco no hay nada que escuchar, y lo que no se ve no promete
          nada. */}
        {pulsos > 0 && (
          <>
            <Separador />
            <Button
              onClick={() => player.toggle(null)}
              tamano="compacto"
              aria-label={
                player.playing && player.playingPartId === null ? 'Parar' : 'Escuchar la canción'
              }
            >
              {player.playing && player.playingPartId === null ? <IconoParar /> : <IconoSonar />}
              <span className="max-sm:sr-only">
                {player.playing && player.playingPartId === null ? 'Parar' : 'Escuchar'}
              </span>
            </Button>
            <span className="text-text-muted font-mono text-xs max-sm:hidden">
              {barsLabel(pulsos, beatsPerBar)}
            </span>
            {/* Mientras se graba una capa se dice aquí, junto al botón que la
              para: el mando que la empezó ya se ha cerrado. En un teléfono, el
              punto solo: la frase no cabe en la barra y saldría cortada. */}
            {capa.fase === 'grabando' && (
              <span
                role="status"
                className="text-oxblood-bright flex shrink-0 items-center gap-2 font-medium"
              >
                <span aria-hidden="true" className="bg-oxblood-bright size-2.5 rounded-full" />
                <span className="max-sm:sr-only">Grabando capa</span>
              </span>
            )}
          </>
        )}

        {/* **Las figuras, solo donde hay pentagrama**: en la tab y en los bloques
          la duración se pone de otra manera, y siete botones más eran media
          barra para quien no los usa. */}
        {conFiguras && (
          <>
            <Separador />
            <span
              role="group"
              aria-label="Duración de la nota"
              className="border-border flex items-center gap-1 rounded-md border px-1"
            >
              {[...NOTE_LENGTHS, TRESILLO].map((length) => (
                <button
                  key={length}
                  type="button"
                  onClick={() => onFigura(length)}
                  aria-pressed={figura === length}
                  aria-label={nombreDeFigura(length)}
                  title={nombreDeFigura(length)}
                  className={`focus-visible:outline-brass-bright min-h-tap min-w-tap cursor-pointer rounded-md px-1 focus-visible:outline-2 ${
                    figura === length ? 'text-brass-bright' : 'text-text-muted hover:text-text'
                  }`}
                >
                  <Figura length={length} />
                </button>
              ))}
            </span>
          </>
        )}
      </div>

      {/* Lo que pone la pantalla: el tempo y «Tocar». Va a la derecha, que es
          donde cae el pulgar. */}
      {pie !== undefined && <span className="flex shrink-0 items-center gap-2">{pie}</span>}
    </div>
  );
}
