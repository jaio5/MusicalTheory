'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { WebAudioReferenceTone, type ReferenceTone } from '@audio/reference-tone';
import { enNotacion, midiToFrequency, type Tocar } from '@core/music';
import { usePasoQueEscucha } from '@state/micro-de-la-unidad';
import { useSessionStore } from '@state/session-store';
import { useListening, type ListeningDeps } from '@state/use-listening';
import { Button } from '@ui/Button';

import {
  advanceExercise,
  createArpeggioExercise,
  createExercise,
  INITIAL_PROGRESS,
  stumbledSteps,
  type ExerciseProgress,
} from '../exercise';
import type { DelMicro } from './tipos';

/**
 * Tocar un tramo de la escala o del arpegio de la unidad, con el micro.
 *
 * **Es el motor de siempre** (`exercise.ts`, el que movía la escala entera): la
 * misma nota por clase de altura, sostenida `HOLD_MS` y afinada a 25 cents. Lo
 * que cambia es el tamaño: cuatro notas de una vez, que se leen de un vistazo, y
 * la escala entera solo en la última lección.
 *
 * **El micro se abre al pulsar «Empezar»**, y si ya estaba abierto —el tramo de
 * antes— se empieza solo: tocar un tramo detrás de otro no pide pulsar nada. Al
 * terminar avisa una vez con las notas que costaron, en su posición en el
 * ejercicio entero (`desde` más su sitio), que es lo que guarda la cola de las
 * unidades de tocar. «No me sale» lo da por fallado, apunta la nota en la que se
 * estaba y vuelve al final.
 */
export function TocarUnTramo({
  ejercicio,
  tonalidad,
  notacion,
  onResuelto,
  corregido = false,
  createTone,
  ...deps
}: { readonly ejercicio: Tocar; readonly corregido?: boolean } & DelMicro &
  ListeningDeps & { readonly createTone?: () => ReferenceTone }) {
  const microfono = useSessionStore((state) => state.listening);
  const escuchando = microfono === 'listening';
  const { start } = useListening(deps);
  // Mientras está en pantalla, el micro sale en la barra (adr/0147).
  usePasoQueEscucha(true);

  const tramo = useMemo(() => {
    const entero =
      ejercicio.que.escala !== undefined
        ? createExercise(tonalidad.tonic, ejercicio.que.escala, tonalidad.mode)
        : createArpeggioExercise(tonalidad.tonic, tonalidad.mode, ejercicio.que.arpegio);
    return { ...entero, steps: entero.steps.slice(ejercicio.desde, ejercicio.hasta) };
  }, [ejercicio, tonalidad]);

  const [pedido, setPedido] = useState(false);
  const [progreso, setProgreso] = useState<ExerciseProgress>(INITIAL_PROGRESS);
  // Con el micro ya abierto se toca sin pulsar nada; si no, al pedirlo.
  const corriendo = (pedido || escuchando) && !corregido;

  useEffect(() => {
    if (!corriendo) {
      return;
    }
    // Suscrito al almacén y no a la nota con un selector: así no se repinta
    // veinte veces por segundo, solo cuando el ejercicio avanza.
    return useSessionStore.subscribe((state) => {
      setProgreso((actual) =>
        advanceExercise(actual, tramo, state.hasSignal ? state.reading : null, state.readingAt),
      );
    });
  }, [corriendo, tramo]);

  // Se avisa desde un efecto: terminar es apuntar en el avance, y eso no se hace
  // dentro de un render.
  const avisado = useRef(false);
  useEffect(() => {
    if (!progreso.done || avisado.current) {
      return;
    }
    avisado.current = true;
    onResuelto(
      true,
      stumbledSteps(progreso).map((sitio) => ejercicio.desde + sitio),
    );
  }, [progreso, onResuelto, ejercicio.desde]);

  const tono = useRef<ReferenceTone | null>(null);
  useEffect(() => {
    return () => {
      void tono.current?.dispose();
      tono.current = null;
    };
  }, []);

  const actual = tramo.steps[progreso.index] ?? null;
  const escrita = (nombre: string) => enNotacion(nombre, notacion);

  return (
    <div className="flex flex-col gap-5">
      <ol aria-label="Notas del tramo" className="flex flex-wrap justify-center gap-2">
        {tramo.steps.map((paso, sitio) => {
          const hecha = sitio < progreso.index;
          const ahora = corriendo && sitio === progreso.index;
          return (
            <li
              key={paso.index}
              aria-current={ahora ? 'step' : undefined}
              className={`min-w-tap rounded-md border-2 px-3 py-2 text-center font-mono text-2xl ${
                ahora
                  ? 'border-brass-bright text-brass-bright piloto'
                  : hecha
                    ? 'border-tube text-tube-bright'
                    : 'border-border-strong text-text'
              }`}
            >
              {escrita(paso.name)}
              {paso.descending && <span aria-hidden> ↓</span>}
              {paso.acorde !== undefined && (
                <span className="text-text-muted block font-sans text-base">
                  {escrita(paso.acorde)}
                </span>
              )}
              {hecha && <span className="sr-only">, tocada</span>}
            </li>
          );
        })}
      </ol>

      <p aria-live="polite" className="text-center">
        {actual === null ? (
          <span className="text-tube-bright">Tramo completo.</span>
        ) : corregido ? (
          ''
        ) : !corriendo ? (
          <span className="text-text-muted">El micrófono te escucha nota a nota.</span>
        ) : microfono === 'requesting' ? (
          <span className="text-text-muted">Abriendo el micrófono…</span>
        ) : !escuchando ? (
          // Pedido y sin abrir: permiso denegado o cerrado desde la barra. Se dice
          // y se ofrece otra vez, en vez de dejar «Toca C» esperando a nadie.
          <span className="text-text-muted">
            El micrófono está cerrado.{' '}
            <button type="button" onClick={() => void start()} className="enlace cursor-pointer">
              Abrirlo
            </button>
            .
          </span>
        ) : (
          <span className="text-text">
            Toca {escrita(actual.name)}
            {progreso.heldSince !== null && <span className="text-tube-bright">, sostenla</span>}
          </span>
        )}
      </p>

      <div className="flex flex-wrap justify-center gap-2">
        {!corriendo && !corregido && (
          <Button
            onClick={() => {
              setPedido(true);
              void start();
            }}
          >
            Empezar
          </Button>
        )}
        {actual !== null && (
          <Button
            variant="quiet"
            onClick={() => {
              /* v8 ignore next -- sin fabrica se usa el tono de verdad, que en un test no suena */
              tono.current ??= createTone?.() ?? new WebAudioReferenceTone();
              void tono.current.play(midiToFrequency(actual.midi));
            }}
          >
            Oír la nota
          </Button>
        )}
        {actual !== null && !corregido && (
          // Apunta la nota en la que se estaba, que es la que costó.
          <Button
            variant="quiet"
            onClick={() => onResuelto(false, [ejercicio.desde + progreso.index])}
          >
            No me sale
          </Button>
        )}
      </div>
    </div>
  );
}
