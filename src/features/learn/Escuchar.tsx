'use client';

import { useCallback, useEffect, useRef } from 'react';

import { WebAudioProgressionPlayer, type ProgressionPlayer } from '@audio/progression-player';
import {
  enNotacion,
  NOTACION_DE_PARTIDA,
  programaDe,
  tonalidadAlSonar,
  sonidoDe,
  type EarExercise,
  type KeyMode,
  type Notacion,
  type PitchClass,
} from '@core/music';
import { useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';

/**
 * Hacer sonar una pregunta de oído, en una tonalidad.
 *
 * Lo comparten la unidad de oído y el repaso, y por eso vive aparte: el repaso
 * enseñaba lo fallado de oído **escrito y sin sonido**, y una pregunta que pide
 * oír dos notas no se puede contestar sin oírlas. Con una sola pieza, la pregunta
 * suena igual en los dos sitios —mismo reproductor, mismo programa, mismo pulso—
 * y no hay dos copias que se separen.
 *
 * El reproductor se crea en la primera pulsación y no antes: creado al montar, la
 * política de autoreproducción del navegador lo deja suspendido. Y se suelta al
 * desmontar, que cada uno abre su propio contexto de audio.
 */
export function useEscuchar(tonic: PitchClass, mode: KeyMode): (ejercicio: EarExercise) => void {
  const bpm = useSessionStore((state) => state.bpm);
  const playerRef = useRef<ProgressionPlayer | null>(null);

  useEffect(() => {
    return () => {
      void playerRef.current?.dispose();
      playerRef.current = null;
    };
  }, []);

  return useCallback(
    (ejercicio: EarExercise) => {
      playerRef.current ??= new WebAudioProgressionPlayer();
      // `programaDe` y no construir los pasos aquí con el grado a secas: un paso
      // puede llevar séptima —con `resolveDegree` la unidad de cuatríadas sonaba
      // dos veces la misma tríada— o ser notas sueltas, y en un intervalo la
      // octava importa: una sexta que bajara a su clase de altura sonaría tercera.
      // Lo que suena lo decide el dominio, con las alturas exactas.
      //
      // Sin estado de «sonando». El reproductor avisa cuando acaba, pero si el
      // navegador no deja abrir el audio ese aviso no llega nunca y el botón se
      // queda diciendo «Sonando…» para siempre. Aquí lo único que hace falta es
      // poder volver a pulsarlo, y eso no necesita saber si suena.
      // Una melodía de las prácticas de curso trae su tonalidad (adr/0262).
      const suena = tonalidadAlSonar(ejercicio, tonic, mode);
      void playerRef.current.play(programaDe(ejercicio, suena.tonic, suena.mode, bpm));
    },
    [tonic, mode, bpm],
  );
}

/**
 * El botón de escuchar y, si la pregunta la lleva, la referencia dicha.
 *
 * **No suena solo al entrar, y el botón no se gasta** (adr/0022). Sonar sin que
 * nadie lo pida es meter ruido en una pantalla en la que se acaba de entrar. Y
 * poder repetirlo **con la respuesta delante** es donde se aprende de verdad: un
 * entrenamiento que deja oír una sola vez mide la memoria, no el oído.
 *
 * La referencia suena y se enseña escrita: un acorde suelto no tiene grado, lo
 * tiene dentro de una tonalidad, y la tónica que suena antes no es parte de la
 * pregunta sino el suelo desde el que se mide.
 */
export function Escuchar({
  ejercicio,
  tonic,
  mode,
  oido,
  onEscuchar,
  notacion = NOTACION_DE_PARTIDA,
}: {
  readonly ejercicio: EarExercise;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  /** Cómo se escribe la referencia: Do-Re-Mi o C-D-E (adr/0163). */
  readonly notacion?: Notacion;
  /** Si esta pregunta ya se ha oído alguna vez, para saber qué decir en el botón. */
  readonly oido: boolean;
  readonly onEscuchar: () => void;
}) {
  const referencia = ejercicio.degrees
    .slice(0, ejercicio.reference)
    .map((step) => enNotacion(sonidoDe(step, tonic, mode).symbol, notacion));

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={onEscuchar} className="px-5 py-2">
        {oido ? 'Escuchar otra vez' : 'Escuchar'}
      </Button>
      {referencia.length > 0 && (
        <p className="text-text-muted text-base">
          Primero suena{' '}
          <span className="text-brass-bright font-mono">{referencia.join(' y ')}</span>, la
          referencia.
        </p>
      )}
    </div>
  );
}
