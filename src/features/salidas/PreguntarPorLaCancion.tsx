'use client';

import { useMemo, useRef, useState } from 'react';

import type { AiErrorCode } from '@core/ai-errors';
import {
  afinacionDe,
  blockChord,
  cancionParaLaIa,
  nombreConPapel,
  scheduleProgression,
  writtenBlock,
  type CancionParaLaIa,
} from '@core/music';
import type { ProgressionPlayer } from '@audio/progression-player';
import { apiErrorOf } from '@state/api-error';
import { nuevoId, useArrangementStore } from '@state/arrangement-store';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { useProgressionPlayer } from '@state/use-progression-player';
import { Button } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { TextField } from '@ui/TextField';

import { CambiosEnLaCancion } from './CambiosEnLaCancion';
import {
  ERRORES_DE_LA_CANCION,
  hayCancion,
  loAnteriorDe,
  MAX_PREGUNTA_POR_LA_CANCION,
  ponerVariante,
  PREGUNTAS_HECHAS,
  type AcordeDeLaVariante,
  type LoAnterior,
  type RespuestaPorLaCancion,
  type Variante,
} from './pregunta-por-la-cancion';

/** Lo que se dice siempre debajo de un consejo del modelo: de quién es y cuánto vale. */
export const ES_UNA_OPINION =
  'Es la opinión de una IA y puede equivocarse. Los acordes de las variantes sí están comprobados.';

/** Lo que se dice bajo una respuesta del modelo: que la siguiente pregunta parte de ella. */
export const LA_SIGUIENTE_LA_RECUERDA =
  'Si sigues preguntando, la IA recordará esta pregunta y lo que te ha contestado.';

/** Lo que sube: la canción, la pregunta y, si la conversación viene de antes, la vez anterior. */
export interface CuerpoDeLaPregunta {
  readonly cancion: CancionParaLaIa;
  readonly pregunta: string;
  readonly anterior?: LoAnterior;
}

export interface PreguntarPorLaCancionProps {
  /** Se inyecta en los tests para no llamar al servidor de verdad. */
  readonly fetchCancion?: (cuerpo: CuerpoDeLaPregunta) => Promise<Response>;
  /** Se inyecta en los tests: jsdom no tiene `AudioContext`. */
  readonly createPlayer?: () => ProgressionPlayer;
}

async function defaultFetch(cuerpo: CuerpoDeLaPregunta): Promise<Response> {
  return fetch('/api/cancion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
}

/** Si lo que ha llegado tiene la forma de una respuesta: un 200 con otro cuerpo no se pinta. */
function esRespuesta(payload: unknown): payload is RespuestaPorLaCancion {
  const leido = payload as { consejo?: unknown; variantes?: unknown } | null;
  return typeof leido?.consejo === 'string' && Array.isArray(leido.variantes);
}

/**
 * **Pregúntale por tu canción** (adr/0208): la IA lee la canción entera —en
 * símbolos, nunca el sonido— y contesta con un consejo y hasta tres maneras de
 * tocar una parte, que se pueden oír y poner en la canción.
 *
 * Vive en Ideas, debajo de pedir ideas. **No lleva puertas**: Ideas solo lo pinta
 * con cuenta, correo confirmado y red, que es lo que ya dice arriba en el sitio de
 * su botón, y dos avisos iguales en una pantalla son uno de más. Es de los tres
 * planes, así que no cuelga del candado del plan Medio; lo que no pase la ruta
 * —el cupo, el minuto— lo dice ella y aquí se lee.
 */
export function PreguntarPorLaCancion({
  fetchCancion = defaultFetch,
  createPlayer,
}: PreguntarPorLaCancionProps = {}) {
  const activeKey = useSessionStore(selectActiveKey);
  const bpm = useSessionStore((state) => state.bpm);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  const montaje = useArrangementStore((state) => state.arrangement);
  const acciones = useArrangementStore((state) => state.actions);
  const { pedir: player, parar } = useProgressionPlayer(createPlayer);

  const [escrito, setEscrito] = useState('');
  const [preguntando, setPreguntando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [llegado, setLlegado] = useState<{
    readonly pregunta: string;
    readonly respuesta: RespuestaPorLaCancion;
    /** La pregunta de la vez de antes, si esta ya seguía una conversación (adr/0264). */
    readonly antes?: string;
  } | null>(null);
  const [sonando, setSonando] = useState<Variante | null>(null);
  const [puesta, setPuesta] = useState<Variante | null>(null);
  const [yaNoEsta, setYaNoEsta] = useState<Variante | null>(null);
  /** Cómo quedó la canción al poner la variante: solo se deshace si sigue así. */
  const despues = useRef<unknown>(null);

  const cancion = useMemo(
    () =>
      activeKey === null
        ? null
        : cancionParaLaIa({
            arrangement: montaje,
            tonic: activeKey.tonic,
            mode: activeKey.mode,
            pulsosPorCompas: beatsPerBar,
            tempo: bpm,
            // La de la canción, que es la que escribe la tab que se ve (adr/0256).
            afinacion: afinacionDe(montaje),
          }),
    [activeKey, montaje, beatsPerBar, bpm],
  );

  async function preguntar(pregunta: string) {
    /* v8 ignore next 3 -- sin canción no se pinta ni el botón ni las preguntas hechas */
    if (cancion === null) {
      return;
    }
    // **Que siga la conversación** (adr/0213): lo que hay delante viaja con la
    // pregunta nueva. Se lee antes de limpiar, que es cuando aún se sabe si se puso
    // una variante.
    const anterior = loAnteriorDe(llegado, puesta !== null, cancion);
    parar();
    setSonando(null);
    setError(null);
    setPuesta(null);
    setYaNoEsta(null);
    setPreguntando(true);
    try {
      const response = await fetchCancion({
        cancion,
        pregunta,
        ...(anterior === null ? {} : { anterior }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const { code, message } = apiErrorOf<AiErrorCode>(payload, '');
        // La frase del servidor lleva lo concreto —cuántas eran, qué plan—; sin
        // ella, la del contrato.
        setError(message !== '' ? message : ERRORES_DE_LA_CANCION[code ?? 'model_unavailable']);
        return;
      }
      if (!esRespuesta(payload)) {
        setError(ERRORES_DE_LA_CANCION.unparseable_response);
        return;
      }
      // Si esta seguía a otra, la de antes se guarda para la siguiente (adr/0264).
      setLlegado({
        pregunta,
        respuesta: payload,
        ...(anterior === null ? {} : { antes: anterior.pregunta }),
      });
    } catch {
      setError(ERRORES_DE_LA_CANCION.model_unavailable);
    } finally {
      setPreguntando(false);
    }
  }

  function cifrar(acorde: AcordeDeLaVariante): string {
    return blockChord(
      activeKey!.tonic,
      activeKey!.mode,
      writtenBlock('', acorde.grado, acorde.pulsos, acorde.especie),
    ).symbol;
  }

  async function escuchar(variante: Variante) {
    if (sonando === variante) {
      parar();
      setSonando(null);
      return;
    }
    const programa = scheduleProgression(
      variante.acordes.map((acorde) => {
        const chord = blockChord(
          activeKey!.tonic,
          activeKey!.mode,
          writtenBlock('', acorde.grado, acorde.pulsos, acorde.especie),
        );
        return { root: chord.root, notes: chord.notes, beats: acorde.pulsos };
      }),
      bpm,
    );
    setSonando(variante);
    await player().play(programa, (step) => {
      if (step === null) {
        setSonando(null);
      }
    });
  }

  /** Un solo paso del deshacer; poner otra quita antes la anterior. */
  function poner(variante: Variante) {
    quitar();
    const nuevo = ponerVariante(useArrangementStore.getState().arrangement, variante, nuevoId);
    if (nuevo === null) {
      setYaNoEsta(variante);
      return;
    }
    acciones.replace(nuevo);
    despues.current = useArrangementStore.getState().arrangement;
    setPuesta(variante);
    setYaNoEsta(null);
  }

  function quitar() {
    // Solo si la canción sigue como la dejó la variante: no se deshace nada ajeno.
    if (
      despues.current !== null &&
      useArrangementStore.getState().arrangement === despues.current
    ) {
      acciones.undo();
    }
    despues.current = null;
    setPuesta(null);
  }

  const titulo = (
    <h2 id="pregunta-por-la-cancion" className="titulo-apartado">
      Pregúntale por tu canción
    </h2>
  );

  if (cancion === null || !hayCancion(cancion)) {
    return (
      <section aria-labelledby="pregunta-por-la-cancion" className="flex flex-col gap-3">
        {titulo}
        <p className="text-text-muted">
          Toca o escribe algún acorde y la IA podrá leer tu canción y decirte por dónde seguir.
        </p>
      </section>
    );
  }

  // Con su papel delante, que aquí no hay selector que lo diga (adr/0296).
  const nombreDe = (id: string) => {
    const parte = montaje.parts.find((una) => una.id === id);
    return parte === undefined ? '' : nombreConPapel(parte);
  };

  return (
    <section aria-labelledby="pregunta-por-la-cancion" className="flex flex-col gap-3">
      {titulo}
      <p className="text-text-muted">
        La IA lee tu canción entera —los acordes y el punteo, nunca el sonido— y te dice qué probar.
        Tú decides.
      </p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(evento) => {
          evento.preventDefault();
          if (escrito.trim() !== '') {
            void preguntar(escrito.trim());
          }
        }}
      >
        <div className="flex flex-wrap gap-2">
          {PREGUNTAS_HECHAS.map((hecha) => (
            <Chip key={hecha} disabled={preguntando} onClick={() => void preguntar(hecha)}>
              {hecha}
            </Chip>
          ))}
        </div>
        <TextField
          label="O pregúntalo con tus palabras"
          value={escrito}
          maxLength={MAX_PREGUNTA_POR_LA_CANCION}
          onChange={(evento) => setEscrito(evento.target.value)}
        />
        <Button
          type="submit"
          variant="quiet"
          cargando={preguntando}
          disabled={escrito.trim() === ''}
          className="max-sm:w-full sm:self-start"
        >
          Preguntar
        </Button>
      </form>

      <div role="status" className="flex flex-col gap-3">
        {error !== null && <p className="text-text">{error}</p>}
        {llegado !== null && error === null && (
          <>
            <p className="text-text-muted">«{llegado.pregunta}»</p>
            <p className="text-text">{llegado.respuesta.consejo}</p>
            {llegado.respuesta.fuente === undefined && (
              <p className="text-text-muted">{ES_UNA_OPINION}</p>
            )}
            {loAnteriorDe(llegado, false, cancion) !== null && (
              <p className="text-text-muted">{LA_SIGUIENTE_LA_RECUERDA}</p>
            )}
          </>
        )}
      </div>

      {llegado !== null && error === null && (llegado.respuesta.cambios?.length ?? 0) > 0 && (
        // Con la pregunta por llave: otra respuesta es otra lista, sin lo hecho en la anterior.
        <CambiosEnLaCancion key={llegado.pregunta} cambios={llegado.respuesta.cambios!} />
      )}

      {llegado !== null && error === null && llegado.respuesta.variantes.length > 0 && (
        <ul className="flex flex-col gap-4">
          {llegado.respuesta.variantes.map((variante, i) => (
            <li key={i} className="border-border flex flex-col gap-2 border-t pt-3">
              <h3 className="text-text font-semibold">
                {variante.nueva ? 'Una parte nueva' : nombreDe(variante.parte)}:{' '}
                {variante.acordes.map(cifrar).join(' · ')}
              </h3>
              <p className="text-text-muted">{variante.porque}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="quiet" onClick={() => void escuchar(variante)}>
                  {sonando === variante ? 'Parar' : 'Escuchar'}
                </Button>
                {puesta === variante ? (
                  <Button variant="quiet" onClick={quitar}>
                    Quitarla
                  </Button>
                ) : (
                  <Button variant="quiet" onClick={() => poner(variante)}>
                    Ponerla en la canción
                  </Button>
                )}
              </div>
              {puesta === variante && (
                <p className="text-text-muted">
                  {variante.nueva
                    ? 'Puesta al final de tu canción.'
                    : `Puesta en «${nombreDe(variante.parte)}».`}
                </p>
              )}
              {yaNoEsta === variante && (
                <p className="text-text">
                  {variante.nueva
                    ? 'En tu canción no cabe otra parte.'
                    : 'Esa parte ya no está en tu canción.'}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
