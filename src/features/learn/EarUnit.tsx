'use client';

import { useMemo, useState, type ReactNode } from 'react';

import { earExercises, type EarUnit as EarUnitDef } from '@core/music';
import { selectTonalidadParaAprender, useSessionStore } from '@state/session-store';

import { Escuchar, useEscuchar } from './Escuchar';
import { Question } from './Question';
import { usePreguntaEnCurso } from './sitio-en-la-unidad';
import { HUECO_DEL_TUTOR, Tutor } from './Tutor';
import { UnidadPorMomentos } from './UnidadPorMomentos';

/**
 * Una unidad de oído: suena algo y hay que decir qué era.
 *
 * Primero la presentación —qué se va a oír y qué hay que decir— y luego la prueba
 * (`UnidadPorMomentos`). No hay teoría escrita en medio: lo que enseña se
 * aprende oyendo, y la explicación de cada respuesta sale al contestarla.
 *
 * Es la tercera manera de preguntar, y la que le faltaba al camino. `theory` se
 * contesta leyendo y `play` con la guitarra; las dos dan por hecho que ya sabes
 * cómo suena lo que estás estudiando.
 *
 * ## Se escucha las veces que haga falta
 *
 * El botón no se gasta ni antes ni después de contestar. Un entrenamiento
 * auditivo que solo deja oír una vez mide la memoria, no el oído, y aquí lo que
 * se está aprendiendo es a reconocer: hay que poder repetirlo, y sobre todo hay
 * que poder **volver a oírlo con la respuesta delante**, que es donde se aprende
 * de verdad.
 *
 * ## La referencia suena y se dice
 *
 * Un acorde suelto no tiene grado: lo tiene dentro de una tonalidad. Cuando la
 * pregunta es «qué grado ha sonado», la tónica suena antes y se enseña escrita,
 * porque no es parte de la pregunta: es el suelo desde el que se mide.
 */
export function EarUnit({
  unit,
  onDone,
  onMiss,
}: {
  readonly unit: EarUnitDef;
  readonly onDone: (flawless: boolean) => void;
  /** Se avisa de cada pregunta fallada, con su posición dentro de la unidad. */
  readonly onMiss?: (index: number) => void;
}) {
  // Sin tonalidad elegida, la de partida: la unidad no espera a que se elija.
  const activeKey = useSessionStore(selectTonalidadParaAprender);

  const ejercicios = useMemo(
    () => earExercises(unit.ear, activeKey.tonic, activeKey.mode),
    [activeKey, unit.ear],
  );

  // Retomada de donde se dejó si se recarga a mitad (`sitio-en-la-unidad.ts`).
  const { at, failed, fallar, siguiente } = usePreguntaEnCurso(unit.id, ejercicios.length);
  /** Si esta pregunta ya se ha oído alguna vez, para saber qué decir en el botón. */
  const [oido, setOido] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const ejercicio = ejercicios[at];
  // El reproductor es el mismo que el del repaso (`Escuchar.tsx`): la pregunta
  // tiene que sonar igual en los dos sitios.
  const escuchar = useEscuchar(activeKey.tonic, activeKey.mode);

  /*
    La prueba se escribe aquí y no en un componente aparte porque es la única que
    hay y comparte con la unidad todo su estado: la pregunta en la que se está, si
    ya se oyó y el reproductor. Separada, iría con nueve propiedades a cuestas.
  */
  let prueba: ReactNode;
  /* v8 ignore start -- las clases de oido del catalogo traen sus preguntas */
  if (ejercicio === undefined) {
    prueba = <p className="text-text-muted text-base">Esta unidad no tiene nada que oír.</p>;
    /* v8 ignore stop */
  } else {
    const last = at >= ejercicios.length - 1;

    prueba = (
      <div className="max-w-prose">
        <div className="mt-4">
          <Escuchar
            ejercicio={ejercicio}
            tonic={activeKey.tonic}
            mode={activeKey.mode}
            oido={oido}
            onEscuchar={() => {
              setOido(true);
              escuchar(ejercicio);
            }}
          />
        </div>

        <div className="mt-4">
          <Question
            exercise={ejercicio}
            position={at + 1}
            total={ejercicios.length}
            lastLabel="Terminar la unidad"
            onAnswered={(correct) => {
              if (!correct) {
                fallar();
                onMiss?.(at);
                setAviso('Vuelve a darle a escuchar con la respuesta delante: es donde se pilla.');
              }
            }}
            onNext={() => {
              if (last) {
                onDone(!failed);
                return;
              }
              // La siguiente suena en el mismo gesto: aquí sí, porque quien pulsa
              // «siguiente» en una unidad de oído está pidiendo justo eso.
              siguiente();
              setOido(true);
              // Hay siguiente: esta no era la última.
              escuchar(ejercicios[at + 1]!);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-0 grow overflow-y-auto p-4 ${HUECO_DEL_TUTOR}`}>
      {/*
        **Qué hay que hacer se dice una vez, en la presentación.** Iba encima de
        cada pregunta y la primera lo repetía con otras palabras —«Suenan dos
        notas, una detrás de otra…» dos veces seguidas—, y con la referencia,
        tres. Delante de la pregunta queda lo que cambia: qué suena y qué se
        pregunta. Y dentro de la presentación, una vez también: debajo del
        resumen iba la frase de la clase, que contaba lo mismo con otras
        palabras; queda solo que luego suena y que se repite.
      */}
      <UnidadPorMomentos unit={unit} prueba={prueba} bajoElTutor />

      <Tutor unitId={unit.id} aviso={aviso} onAvisoVisto={() => setAviso(null)} />
    </div>
  );
}
