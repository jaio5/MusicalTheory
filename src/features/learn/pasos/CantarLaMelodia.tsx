'use client';

import { useEffect, useRef, useState } from 'react';

import { DEFAULT_TONE_MS, WebAudioReferenceTone, type ReferenceTone } from '@audio/reference-tone';
import { enNotacion, midiToFrequency, type CantarMelodia, type EarExercise } from '@core/music';
import { usePasoQueEscucha } from '@state/micro-de-la-unidad';
import { useSessionStore } from '@state/session-store';
import { useListening, type ListeningDeps } from '@state/use-listening';
import { Button } from '@ui/Button';
import { Pentagrama } from '@ui/Pentagrama';

import { HOLD_MS } from '../exercise';
import { centsDeLaNota } from './CantarLaNota';
import type { DelMicro } from './tipos';

/** Fuera del componente: una flecha nueva en cada render rehacía la escucha. */
const relojDeVerdad = () => performance.now();

/** La cola de lo que suena: lo que el micro sigue oyendo del altavoz al callarse. */
const COLA_MS = 250;

/**
 * Cantar una melodía leída, nota a nota: la entonación de la prueba de acceso.
 *
 * **Como `CantarLaNota`**, con el mismo detector y la misma regla: vale cada nota
 * sostenida afinada `HOLD_MS`, **sin contar la octava**, y entonces la marca se
 * pasa a la siguiente. Cuál toca se ve en el pentagrama —con su marca debajo— y
 * se dice en la región que avisa. Al cantar la última, avisa de que salió.
 *
 * Antes suena la referencia —el I–IV–V–I y la primera nota, con el reproductor
 * de la lección (`onOir`)— y **el micro no cuenta mientras suena** ni un cuarto
 * de segundo después: el altavoz le daría por cantada la primera nota. La
 * primera sola, con el tono de referencia, para quien se pierde a mitad. **El
 * audio no sale del equipo**: se lee la frecuencia y nada se guarda.
 */
export function CantarLaMelodia({
  ejercicio,
  notacion,
  onResuelto,
  onOir,
  corregido = false,
  createTone,
  ahora = relojDeVerdad,
  ...deps
}: { readonly ejercicio: CantarMelodia; readonly corregido?: boolean } & Pick<
  DelMicro,
  'onResuelto' | 'notacion'
> &
  ListeningDeps & {
    readonly onOir: (oido: EarExercise) => void;
    readonly createTone?: () => ReferenceTone;
    readonly ahora?: () => number;
  }) {
  const microfono = useSessionStore((state) => state.listening);
  const bpm = useSessionStore((state) => state.bpm);
  const escuchando = microfono === 'listening';
  const { start } = useListening(deps);
  usePasoQueEscucha(true);
  const [pedido, setPedido] = useState(false);
  const [cual, setCual] = useState(0);
  const [cerca, setCerca] = useState<number | null>(null);
  const corriendo = (pedido || escuchando) && !corregido;
  const sordoHasta = useRef(0);
  const tono = useRef<ReferenceTone | null>(null);
  const total = ejercicio.alturas.length;

  useEffect(() => {
    return () => {
      void tono.current?.dispose();
      tono.current = null;
    };
  }, []);

  useEffect(() => {
    if (!corriendo || cual >= total) {
      return;
    }
    const objetivo = ejercicio.alturas[cual]!;
    let desde: number | null = null;
    let avisado = false;
    return useSessionStore.subscribe((state) => {
      if (avisado || ahora() < sordoHasta.current) {
        return;
      }
      const lectura = state.hasSignal ? state.reading : null;
      const cents = lectura === null ? null : centsDeLaNota(lectura, objetivo);
      setCerca(cents === null ? null : Math.round(cents));
      if (cents === null || Math.abs(cents) > ejercicio.toleranciaCents) {
        desde = null;
        return;
      }
      desde ??= state.readingAt;
      if (state.readingAt - desde >= HOLD_MS) {
        avisado = true;
        setCerca(null);
        setCual(cual + 1);
        if (cual + 1 === total) {
          onResuelto(true, []);
        }
      }
    });
  }, [corriendo, cual, total, ejercicio, onResuelto, ahora]);

  /** Lo que dura la referencia entera: cada paso, un pulso del tempo de la sesión. */
  const oirLaReferencia = () => {
    const pasos = ejercicio.referencia.degrees.length * ejercicio.referencia.beats;
    sordoHasta.current = ahora() + (pasos * 60_000) / bpm + COLA_MS;
    onOir(ejercicio.referencia);
  };

  const oirLaPrimera = () => {
    sordoHasta.current = ahora() + DEFAULT_TONE_MS + COLA_MS;
    /* v8 ignore next -- sin fábrica se usa el tono de verdad, que en un test no suena */
    tono.current ??= createTone?.() ?? new WebAudioReferenceTone();
    void tono.current.play(midiToFrequency(ejercicio.alturas[0]!));
  };

  const nombre = (indice: number) => enNotacion(ejercicio.nombres[indice]!, notacion);

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="hueco flex w-full justify-center rounded-lg px-3 py-4">
        <Pentagrama
          pentagrama={ejercicio.pentagrama}
          marcas={ejercicio.alturas.map((_, indice) =>
            indice < cual ? 'bien' : indice === cual && corriendo ? 'actual' : null,
          )}
          className="w-full"
        />
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={oirLaReferencia}>Oír la cadencia</Button>
        <Button variant="quiet" onClick={oirLaPrimera}>
          Oír la primera
        </Button>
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
          <span className="text-text-muted">
            Escucha la cadencia y canta las {total} notas, de izquierda a derecha.
          </span>
        ) : !escuchando ? (
          <span className="text-text-muted">
            {microfono === 'requesting' ? 'Abriendo el micrófono…' : 'El micrófono está cerrado.'}
          </span>
        ) : cual >= total ? (
          <span className="text-tube-bright">Melodía completa.</span>
        ) : cerca === null ? (
          <span className="text-text-muted">
            Nota {cual + 1} de {total}: {nombre(cual)}. Cántala y sostenla.
          </span>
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
