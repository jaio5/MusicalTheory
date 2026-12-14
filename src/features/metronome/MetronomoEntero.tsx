'use client';

import { useEffect, useRef, useState } from 'react';

import { WebAudioMetronome, type Metronome as MetronomeEngine } from '@audio/metronome';
import { BEATS_PER_BAR, bpmFromTaps, clampBpm, MAX_BPM, MIN_BPM } from '@core/music';
import { selectActions, useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';
import { Mando, Mandos, ValorDelMando } from '@ui/Mandos';
import { Segmentado } from '@ui/Segmentado';

export interface MetronomoEnteroProps {
  /** Para pruebas: un metrónomo que no abre audio. */
  readonly createMetronome?: () => MetronomeEngine;
  /** Para pruebas: el reloj con el que se miden los toques de «Marcar el pulso». */
  readonly ahora?: () => number;
}

const COMPASES = BEATS_PER_BAR.map((pulsos) => ({ valor: String(pulsos), texto: String(pulsos) }));

/**
 * El metrónomo a toda la pantalla, que es la herramienta y no un mando de paso
 * ([adr/0211](../../../docs/adr/0211-las-herramientas-son-una-pantalla-con-pestanas.md)).
 *
 * El de componer (`Metronome.tsx`) es un triángulo y un número en la barra, con el
 * resto en un panel: ahí acompaña a la hoja. Aquí se viene **a tocar con él**, con
 * la guitarra colgada y a un metro: el tempo es lo más grande de la pantalla, los
 * pulsos se ven además de oírse y todo lo que se cambia está a la vista.
 *
 * **El tempo y el compás son los de siempre** (`session-store`): lo que se pone
 * aquí es lo que lleva la canción en componer.
 */
export function MetronomoEntero({ createMetronome, ahora }: MetronomoEnteroProps = {}) {
  const bpm = useSessionStore((state) => state.bpm);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  const actions = useSessionStore(selectActions);
  const [sonando, setSonando] = useState(false);
  const [pulso, setPulso] = useState(0);

  const motor = useRef<MetronomeEngine | null>(null);
  const fabrica = useRef(createMetronome);
  const reloj = useRef(ahora);
  useEffect(() => {
    fabrica.current = createMetronome;
    reloj.current = ahora;
  });
  /** Cuándo cayó cada toque de «Marcar el pulso». */
  const toques = useRef<number[]>([]);

  // Al salir de la pestaña se calla: un clic que sigue sonando sin botón a la
  // vista para pararlo es un clic que no se puede parar.
  useEffect(() => {
    return () => {
      void motor.current?.dispose();
      motor.current = null;
    };
  }, []);

  function elMotor(): MetronomeEngine {
    /* v8 ignore next -- sin fabrica se usa el metronomo de verdad, que es el de la aplicacion */
    motor.current ??= fabrica.current?.() ?? new WebAudioMetronome();
    return motor.current;
  }

  async function alternar(): Promise<void> {
    if (sonando) {
      elMotor().stop();
      setSonando(false);
      setPulso(0);
      return;
    }
    await elMotor().start({ bpm, beatsPerBar, onBeat: setPulso });
    setSonando(true);
  }

  function ponerTempo(nuevo: number): void {
    const valor = clampBpm(nuevo);
    actions.setTempo(valor, beatsPerBar);
    motor.current?.setBpm(valor);
  }

  async function ponerCompas(pulsos: number): Promise<void> {
    actions.setTempo(bpm, pulsos);
    // El motor no cambia de compás en marcha: se vuelve a arrancar en el uno.
    if (sonando) {
      elMotor().stop();
      setPulso(0);
      await elMotor().start({ bpm, beatsPerBar: pulsos, onBeat: setPulso });
    }
  }

  function marcar(): void {
    toques.current = [...toques.current, (reloj.current ?? (() => performance.now()))()].slice(-8);
    const tempo = bpmFromTaps(toques.current);
    if (tempo !== null) {
      ponerTempo(tempo);
    }
  }

  return (
    <section aria-label="Metrónomo" className="flex flex-col items-center gap-6">
      {/* **Encendido es borde y tinte, no relleno**: el latón relleno es de la
          acción principal, que aquí es «Empezar» (`coherencia.test.ts`). */}
      {/* Los pulsos se ven además de oírse: con el ampli alto o con auriculares,
          el uno se busca con la mirada. Es adorno para el lector de pantalla,
          que no puede seguir un pulso leído. */}
      <div aria-hidden="true" className="flex gap-3">
        {Array.from({ length: beatsPerBar }, (_, indice) => (
          <span
            key={indice}
            className={`flex h-12 w-12 items-center justify-center rounded-full border font-mono font-bold ${
              sonando && indice === pulso
                ? 'border-brass-bright bg-brass-dim text-brass-bright'
                : 'border-border-strong bg-surface text-text-muted'
            }`}
          >
            {indice + 1}
          </span>
        ))}
      </div>

      <p className="flex flex-col items-center">
        <span className="font-display text-8xl leading-none sm:text-9xl">{bpm}</span>
        <span className="text-text-muted">pulsos por minuto</span>
      </p>

      <Mandos etiqueta="Tempo" className="w-full max-w-sm">
        <Mando
          primero
          onClick={() => ponerTempo(bpm - 1)}
          disabled={bpm <= MIN_BPM}
          ariaLabel="Un pulso menos por minuto"
        >
          −
        </Mando>
        <ValorDelMando>{bpm} bpm</ValorDelMando>
        <Mando
          onClick={() => ponerTempo(bpm + 1)}
          disabled={bpm >= MAX_BPM}
          ariaLabel="Un pulso más por minuto"
        >
          +
        </Mando>
      </Mandos>

      <input
        type="range"
        aria-label="Tempo, de lento a rápido"
        min={MIN_BPM}
        max={MAX_BPM}
        value={bpm}
        onChange={(event) => ponerTempo(Number(event.target.value))}
        aria-valuetext={`${bpm} pulsos por minuto`}
        className="accent-brass min-h-tap w-full max-w-sm"
      />

      <div className="flex flex-col items-center gap-2">
        <span aria-hidden="true" className="rotulo">
          Pulsos por compás
        </span>
        <Segmentado
          etiqueta="Pulsos por compás"
          opciones={COMPASES}
          valor={String(beatsPerBar)}
          onCambiar={(valor) => void ponerCompas(Number(valor))}
        />
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="quiet" onClick={marcar}>
          Marcar el pulso
        </Button>
        <Button onClick={() => void alternar()}>{sonando ? 'Parar' : 'Empezar'}</Button>
      </div>
      <p className="text-text-muted text-center">
        Toca «Marcar el pulso» tres veces o más al ritmo que quieras y el tempo se pone solo.
      </p>

      <p className="sr-only" aria-live="polite">
        {sonando ? `Metrónomo a ${bpm} pulsos por minuto` : 'Metrónomo parado'}
      </p>
    </section>
  );
}
