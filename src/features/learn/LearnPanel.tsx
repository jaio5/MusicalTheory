'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { WebAudioReferenceTone, type ReferenceTone } from '@audio/reference-tone';
import { ARPEGIOS, midiToFrequency, SCALES, type ArpegioId, type ScaleId } from '@core/music';
import { selectEscala, selectTonalidadParaAprender, useSessionStore } from '@state/session-store';
import { useListening, type ListeningDeps } from '@state/use-listening';
import { Button } from '@ui/Button';
import { Panel } from '@ui/Panel';

import {
  advanceExercise,
  stumbledSteps,
  createArpeggioExercise,
  createExercise,
  exerciseCompletion,
  INITIAL_PROGRESS,
  type ExerciseProgress,
  type ExerciseStep,
} from './exercise';

export interface LearnPanelProps extends ListeningDeps {
  readonly createTone?: () => ReferenceTone;
  /**
   * La escala que pide la unidad del temario. Sin ella se practica la que esté
   * elegida en los ajustes, que es como funciona el panel suelto.
   */
  readonly scaleId?: ScaleId;
  /**
   * El arpegio que pide la unidad, si es de arpegio. Manda sobre la escala: una
   * unidad trae uno u otro, nunca los dos (`PlayUnit`).
   */
  readonly arpegio?: ArpegioId;
  /**
   * Se avisa una vez, cuando se termina la escala —o el arpegio— entera.
   *
   * `stumbled` son los pasos que costaron —los que se soltaron dos veces o más
   * antes de contar—, para que puedan volver en el repaso. Hasta ahora una
   * unidad de tocar no dejaba rastro de qué te había salido regular: o la
   * hacías o no la hacías.
   */
  readonly onDone?: (stumbled: readonly number[]) => void;
}

export function LearnPanel({
  createTone,
  scaleId: asked,
  arpegio,
  onDone,
  ...deps
}: LearnPanelProps = {}) {
  // Sin tonalidad elegida, la de partida: la escala se toca sin esperar a elegir.
  const activeKey = useSessionStore(selectTonalidadParaAprender);
  const chosen = useSessionStore(selectEscala);
  const scaleId = asked ?? chosen;

  /*
    El ejercicio se contesta con la guitarra, así que **lo enciende él**.

    Leía la nota del micro y no lo abría ni decía que hiciera falta: se pulsaba
    «Empezar», salía «Toca C» y no pasaba nada nunca, con el micro tachado en la
    cabecera y sin una palabra que lo relacionara. Quien llega aquí es alguien
    que acaba de terminar su primera unidad de teoría.

    El micro es uno y lo sujeta `state/use-listening`, que cuenta cuántos lo
    piden y lo suelta cuando no queda ninguno; aquí se pide como lo pide el
    afinador.
  */
  const microfono = useSessionStore((state) => state.listening);
  const escuchando = microfono === 'listening';
  const { start } = useListening(deps);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<ExerciseProgress>(INITIAL_PROGRESS);

  const toneRef = useRef<ReferenceTone | null>(null);
  const factoryRef = useRef(createTone);
  useEffect(() => {
    factoryRef.current = createTone;
  });

  // El arpegio mira también el modo: sus acordes son los de la tonalidad, y en
  // menor los tonales son i, iv y V. La escala trae el suyo puesto.
  const exercise = useMemo(
    () =>
      arpegio === undefined
        ? createExercise(activeKey.tonic, scaleId, activeKey.mode)
        : createArpeggioExercise(activeKey.tonic, activeKey.mode, arpegio),
    [activeKey, scaleId, arpegio],
  );

  // Al cambiar de escala o de tonalidad, el ejercicio anterior ya no vale. Se
  // ajusta durante el render comparando con el anterior, que es lo que React
  // recomienda para esto: hacerlo en un efecto provoca un render en cascada.
  const [trackedExercise, setTrackedExercise] = useState(exercise);
  if (trackedExercise !== exercise) {
    setTrackedExercise(exercise);
    setProgress(INITIAL_PROGRESS);
    setRunning(false);
  }

  useEffect(() => {
    if (!running) {
      return;
    }
    // Suscribirse al store y actualizar el estado desde su aviso es justo para
    // lo que están los efectos. Además, así este panel no se suscribe a la nota
    // que suena y no se repinta veinte veces por segundo: solo cuando
    // advanceExercise devuelve un progreso distinto.
    return useSessionStore.subscribe((state) => {
      setProgress((current) =>
        advanceExercise(current, exercise, state.hasSignal ? state.reading : null, state.readingAt),
      );
    });
  }, [running, exercise]);

  // Se avisa desde un efecto y no al detectar la nota: apuntar una unidad como
  // superada es escribir en el equipo, y eso no se hace dentro de un render.
  const notified = useRef(false);
  useEffect(() => {
    if (!progress.done) {
      notified.current = false;
      return;
    }
    /* v8 ignore next 3 -- al terminar, el efecto se rehace y vuelve arriba antes de llegar aqui */
    if (notified.current) {
      return;
    }
    notified.current = true;
    onDone?.(stumbledSteps(progress));
  }, [progress, onDone]);

  useEffect(() => {
    return () => {
      void toneRef.current?.dispose();
      toneRef.current = null;
    };
  }, []);

  const step = exercise.steps[progress.index] ?? null;

  async function playReference() {
    /* v8 ignore next 3 -- el boton de oir la nota solo se pinta con una nota delante */
    if (step === null) {
      return;
    }
    /* v8 ignore next -- sin fabrica se usa el tono de verdad, que en un test no suena */
    toneRef.current ??= factoryRef.current?.() ?? new WebAudioReferenceTone();
    await toneRef.current.play(midiToFrequency(step.midi));
  }

  return (
    /*
      **Sin franja de título** (`rotuloOculto`, `docs/ESTILO.md`). Decía «Aprender»
      dentro de una unidad que ya se llama por su escala y bajo un «Tócala»: chapa.
      El nombre queda para quien no ve la pantalla, y los dos botones, que iban en
      la franja, bajan al cuerpo, debajo de lo que piden hacer.
    */
    <Panel
      id="aprender"
      title={arpegio === undefined ? 'La escala, nota a nota' : 'El arpegio, nota a nota'}
      rotuloOculto
    >
      <p className="text-text-muted text-base">
        {arpegio === undefined
          ? `${SCALES[scaleId].name} de ${exercise.steps[0]!.name}, subiendo y bajando.`
          : `${ARPEGIOS[arpegio].nombre}: cada acorde nota a nota, empezando por la que va en el bajo. El micro oye qué nota es, no en qué octava: que la primera sea la más grave depende de ti.`}{' '}
        Cada nota cuenta cuando suena limpia y la sostienes un momento.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          onClick={() => {
            setProgress(INITIAL_PROGRESS);
            setRunning((current) => !current);
            // Empezar un ejercicio que se contesta tocando **es** abrir el
            // micro. Si ya está abierto no se toca: lo puede estar por otra
            // pantalla, y pedirlo dos veces no cuesta nada pero tampoco vale.
            if (!escuchando) {
              void start();
            }
          }}
        >
          {running ? 'Empezar de nuevo' : 'Empezar'}
        </Button>
        <Button variant="quiet" onClick={() => void playReference()}>
          Oír la nota
        </Button>
      </div>

      {arpegio === undefined ? (
        <ol className="mt-6 flex flex-wrap gap-2" aria-label="Notas del ejercicio">
          {exercise.steps.map((item) => (
            <Nota key={item.index} step={item} index={progress.index} running={running} />
          ))}
        </ol>
      ) : (
        /*
          **Agrupadas por acorde, con su cifrado delante.** Doce notas seguidas
          no dicen dónde acaba un acorde y empieza el siguiente, y saberlo es lo
          que se practica: la E de C/E no es la de C, es su bajo.
        */
        <ol className="mt-6 flex flex-col gap-3" aria-label="Acordes del arpegio">
          {porAcorde(exercise.steps).map(({ acorde, pasos }) => (
            <li key={pasos[0]!.index} className="flex flex-wrap items-center gap-2">
              <span className="text-text w-24 shrink-0 font-mono">{acorde}</span>
              <ol className="flex flex-wrap gap-2" aria-label={`Notas de ${acorde}`}>
                {pasos.map((item) => (
                  <Nota key={item.index} step={item} index={progress.index} running={running} />
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}

      <p className="mt-6" aria-live="polite">
        {!running ? (
          <span className="text-text-muted">Pulsa «Empezar» y toca la primera nota.</span>
        ) : microfono === 'requesting' ? (
          // Mientras el navegador pregunta, el micro no está cerrado: se está
          // abriendo. Decía «está cerrado. Abrirlo.» justo cuando se acababa de
          // pulsar «Empezar», y ofrecía pedir otra vez lo que ya se estaba pidiendo.
          <span className="text-text-muted">Abriendo el micrófono…</span>
        ) : !escuchando ? (
          // Y si el micro no llegó a abrirse —permiso denegado, o cerrado desde
          // la cabecera—, se dice y se ofrece dónde, en vez de dejar «Toca C»
          // esperando algo que nadie está oyendo.
          <span className="text-text-muted">
            Esto se contesta tocando, y el micrófono está cerrado.{' '}
            <button type="button" onClick={() => void start()} className="enlace cursor-pointer">
              Abrirlo
            </button>
            .
          </span>
        ) : progress.done ? (
          <span className="text-tube-bright">
            {arpegio === undefined ? 'Escala completa' : 'Arpegio completo'}. Otra vez, más rápido.
          </span>
        ) : (
          <span className="text-text">
            {/* v8 ignore start -- si hay escala que tocar hay paso: el «hecho» se pinta en la rama de arriba */}
            Toca {step?.name}
            {/* v8 ignore stop */}
            {step?.acorde !== undefined && (
              <span className="text-text-muted"> · de {step.acorde}</span>
            )}
            {progress.heldSince !== null && <span className="text-tube-bright"> · sostenla</span>}
          </span>
        )}
      </p>

      <div
        className="border-border mt-4 h-2 w-full overflow-hidden rounded-full border"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={exercise.steps.length}
        aria-valuenow={progress.index}
        aria-label="Avance del ejercicio"
      >
        <div
          className="bg-tube h-full transition-[width] duration-200"
          style={{ width: `${exerciseCompletion(progress, exercise) * 100}%` }}
        />
      </div>
    </Panel>
  );
}

/** Una nota del ejercicio, pintada según si ya pasó, si es la de ahora o si falta. */
function Nota({
  step,
  index,
  running,
}: {
  readonly step: ExerciseStep;
  /** Por qué paso va el ejercicio. */
  readonly index: number;
  readonly running: boolean;
}) {
  const passed = step.index < index;
  const current = running && step.index === index;

  return (
    <li
      aria-current={current ? 'step' : undefined}
      className={`rounded-md border px-3 py-2 text-base ${
        current
          ? 'border-brass-bright text-brass-bright'
          : passed
            ? 'border-tube text-tube-bright'
            : 'border-border text-text-muted'
      }`}
    >
      {step.name}
      {step.descending && <span aria-hidden="true"> ↓</span>}
    </li>
  );
}

/**
 * Los pasos de un arpegio, en tramos seguidos del mismo acorde.
 *
 * Por tramos y no por cifrado: el arpegio de los tonales empieza y acaba en el
 * I, y agrupar por nombre juntaría las dos tónicas en un solo acorde de seis
 * notas. Ningún arpegio del catálogo repite un acorde dos veces seguidas, que es
 * lo único que esto no sabría separar.
 */
function porAcorde(
  steps: readonly ExerciseStep[],
): { readonly acorde: string; readonly pasos: ExerciseStep[] }[] {
  const tramos: { acorde: string; pasos: ExerciseStep[] }[] = [];
  for (const step of steps) {
    // Todo paso de un arpegio lleva su acorde: lo pone `createArpeggioExercise`.
    const acorde = step.acorde!;
    const ultimo = tramos.at(-1);
    if (ultimo?.acorde === acorde) {
      ultimo.pasos.push(step);
    } else {
      tramos.push({ acorde, pasos: [step] });
    }
  }
  return tramos;
}
