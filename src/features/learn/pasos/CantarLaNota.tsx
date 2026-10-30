'use client';

import { useEffect, useRef, useState } from 'react';

import { DEFAULT_TONE_MS, WebAudioReferenceTone, type ReferenceTone } from '@audio/reference-tone';
import { midiToFrequency, type Cantar, type PitchReading } from '@core/music';
import { usePasoQueEscucha } from '@state/micro-de-la-unidad';
import { useSessionStore } from '@state/session-store';
import { useListening, type ListeningDeps } from '@state/use-listening';
import { Button } from '@ui/Button';

import { HOLD_MS } from '../exercise';
import type { DelMicro } from './tipos';

/**
 * Cuánto se aparta lo cantado de la nota pedida, en cents, **sin contar la
 * octava**: una voz grave canta el Do una octava por debajo del de una aguda, y
 * los dos han cantado Do. De −600 a +600.
 */
export function centsDeLaNota(lectura: PitchReading, objetivo: number): number {
  const cents = (lectura.midi - objetivo) * 100 + lectura.cents;
  return ((((cents + 600) % 1200) + 1200) % 1200) - 600;
}

/**
 * Lo que se tarda en dejar de oír la referencia después de que suene: el tono
 * más su cola. Mientras, lo que entra por el micro es el altavoz y no la voz.
 */
const SORDO_TRAS_LA_REFERENCIA_MS = DEFAULT_TONE_MS + 250;

/** Fuera del componente: una flecha nueva en cada render rehacía la escucha. */
const relojDeVerdad = () => performance.now();

/**
 * Cantar una nota sobre otra que suena: el intervalo de oído, entonado.
 *
 * **Con el detector de tono del afinador** —el mismo almacén, la misma lectura—,
 * y con la tolerancia del ejercicio (`toleranciaCents`, medio semitono): se da
 * por cantada cuando se sostiene afinada lo mismo que una nota de la guitarra
 * (`HOLD_MS`). Se valida la altura, no la sílaba. **El audio no sale del equipo**:
 * el motor lee la frecuencia aquí y no guarda nada.
 *
 * Mientras suena la referencia el micro no cuenta: el altavoz le daría la nota
 * de referencia por cantada, y cantar la misma nota que suena es justo uno de
 * los ejercicios.
 */
export function CantarLaNota({
  ejercicio,
  onResuelto,
  corregido = false,
  createTone,
  ahora = relojDeVerdad,
  ...deps
}: { readonly ejercicio: Cantar; readonly corregido?: boolean } & Pick<DelMicro, 'onResuelto'> &
  ListeningDeps & {
    readonly createTone?: () => ReferenceTone;
    /** El reloj con el que se calla el micro mientras suena la referencia. */
    readonly ahora?: () => number;
  }) {
  const microfono = useSessionStore((state) => state.listening);
  const escuchando = microfono === 'listening';
  const { start } = useListening(deps);
  usePasoQueEscucha(true);
  const [pedido, setPedido] = useState(false);
  const [cerca, setCerca] = useState<number | null>(null);
  const corriendo = (pedido || escuchando) && !corregido;
  const sordoHasta = useRef(0);
  const tono = useRef<ReferenceTone | null>(null);

  useEffect(() => {
    return () => {
      void tono.current?.dispose();
      tono.current = null;
    };
  }, []);

  useEffect(() => {
    if (!corriendo) {
      return;
    }
    let desde: number | null = null;
    let avisado = false;
    return useSessionStore.subscribe((state) => {
      if (avisado || ahora() < sordoHasta.current) {
        return;
      }
      const lectura = state.hasSignal ? state.reading : null;
      const cents = lectura === null ? null : centsDeLaNota(lectura, ejercicio.objetivo);
      setCerca(cents === null ? null : Math.round(cents));
      if (cents === null || Math.abs(cents) > ejercicio.toleranciaCents) {
        desde = null;
        return;
      }
      desde ??= state.readingAt;
      if (state.readingAt - desde >= HOLD_MS) {
        avisado = true;
        onResuelto(true, []);
      }
    });
  }, [corriendo, ejercicio, onResuelto, ahora]);

  function sonar(midi: number): void {
    sordoHasta.current = ahora() + SORDO_TRAS_LA_REFERENCIA_MS;
    /* v8 ignore next -- sin fabrica se usa el tono de verdad, que en un test no suena */
    tono.current ??= createTone?.() ?? new WebAudioReferenceTone();
    void tono.current.play(midiToFrequency(midi));
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => sonar(ejercicio.referencia)}>Oír la referencia</Button>
        {!corriendo && (
          <Button
            variant="quiet"
            onClick={() => {
              setPedido(true);
              void start();
            }}
          >
            Abrir el micro y cantar
          </Button>
        )}
      </div>

      <p aria-live="polite" className="text-center">
        {!corriendo ? (
          <span className="text-text-muted">Escucha la referencia y canta la otra.</span>
        ) : !escuchando ? (
          <span className="text-text-muted">
            {microfono === 'requesting' ? 'Abriendo el micrófono…' : 'El micrófono está cerrado.'}
          </span>
        ) : cerca === null ? (
          <span className="text-text-muted">Canta y sostén la nota.</span>
        ) : Math.abs(cerca) <= ejercicio.toleranciaCents ? (
          <span className="text-tube-bright">Ahí. Sostenla.</span>
        ) : (
          <span className="text-text">
            {cerca < 0 ? 'Un poco más arriba.' : 'Un poco más abajo.'}
          </span>
        )}
      </p>

      {!corregido && (
        <Button variant="quiet" onClick={() => onResuelto(false, [])}>
          No me sale
        </Button>
      )}
    </div>
  );
}
