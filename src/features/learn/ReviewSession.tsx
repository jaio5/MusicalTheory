'use client';

import { useMemo, useState, type ReactNode } from 'react';

import {
  earExercises,
  dueReview,
  findUnit,
  lessonNotes,
  type EarExercise,
  type Exercise,
  type KeyMode,
  type PitchClass,
  type Progress,
  type ReviewItem,
} from '@core/music';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';
import { CuatroTonalidades } from '@ui/EmpezarPorTonalidad';

import { Escuchar, useEscuchar } from './Escuchar';
import { ejercicioDeLaUnidad, type ExerciseStep } from './exercise';
import { PlayNote } from './PlayNote';
import { Question } from './Question';
import { HUECO_DEL_TUTOR, Tutor } from './Tutor';

/**
 * El repaso: lo que fallaste, otra vez.
 *
 * Las preguntas no estaban guardadas. Lo que se guardó al fallarlas fue su sitio
 * —la unidad y la posición dentro de su lección— y aquí se vuelven a generar en la
 * tonalidad en la que estés ahora. Así el repaso pregunta lo mismo con otros
 * acordes, que es lo que distingue haber entendido el V grado de haberse aprendido
 * que la respuesta era Sol.
 *
 * El precio de esta decisión: si una unidad desaparece del temario, o su lección
 * se queda con menos preguntas, lo pendiente que apuntaba allí desaparece con
 * ella. Es correcto —no hay nada que preguntar— y por eso `parseProgress` lo tira
 * al leer: si se quedara, contaría como pendiente en el camino sin que aquí
 * saliera nunca.
 *
 * **Se repasan las tres cosas.** Una unidad de teoría trae su pregunta; una de
 * oído, la suya, que **vuelve a sonar**; una de tocar, la nota que se te
 * atragantó, y esa se contesta con la guitarra. Van mezcladas en la misma cola y
 * en el mismo orden, porque son lo mismo: cosas de un día que no se quedaron.
 */
export function ReviewSession({
  progress,
  day,
  onHit,
  onMiss,
  onDone,
  onLeave,
}: {
  readonly progress: Progress;
  readonly day: string;
  readonly onHit: (unitId: string, index: number) => void;
  readonly onMiss: (unitId: string, index: number) => void;
  /** Se avisa al terminar, diciendo si no quedaba nada más pendiente para hoy. */
  readonly onDone: (cleared: boolean) => void;
  readonly onLeave: () => void;
}) {
  const activeKey = useSessionStore(selectActiveKey);
  // Se pide aquí y no dentro de la pregunta: así el reproductor dura lo que el
  // repaso y no se abre un contexto de audio nuevo por cada pregunta de oído.
  // Sin tonalidad no se llega a usar —se ofrecen cuatro antes—, y la de Do no
  // suena nunca.
  const escuchar = useEscuchar(activeKey?.tonic ?? 0, activeKey?.mode ?? 'major');

  // La cola se congela al abrir el repaso, a propósito. Si se recalculase a cada
  // acierto, las preguntas irían desapareciendo de debajo y la sesión no tendría
  // ni final ni cuenta: se contestaría una, la lista se acortaría y no habría
  // forma de saber cuántas quedan.
  const [items] = useState<readonly ReviewItem[]>(() => dueReview(progress.review, day));
  // Lo que el muñeco dice por su cuenta. Nulo mientras no haya nada que decir.
  const [aviso, setAviso] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [fallos, setFallos] = useState(0);

  const preguntas = useMemo(
    () =>
      activeKey === null
        ? []
        : items.flatMap((item) => {
            const tarea = taskFor(item, activeKey.tonic, activeKey.mode);
            return tarea === null ? [] : [tarea];
          }),
    [items, activeKey],
  );

  if (activeKey === null) {
    // La barra de la tonalidad **flota sobre esta caja** y se abre sola cuando no
    // hay ninguna puesta, así que un aviso pegado arriba cae justo debajo de
    // ella. Y decía «está en la rueda de aquí arriba», debajo de la rueda que lo
    // tapaba: señalar no es ofrecer. Cuatro botones caben y resuelven el paso,
    // como en la unidad y en componer.
    //
    // Abajo con **margen automático**, no con `justify-end`: es la trampa de
    // flexbox que este repositorio ya tiene escrita en `docs/ESTILO.md`, y aquí
    // volvió a morder. Alineando la caja que recorta, lo que no cabe se sale por
    // el lado contrario y el desplazamiento no llega hasta ello: en una ventana
    // de 600 px de alto —un portátil bajo— el rótulo y los cuatro botones se
    // iban por arriba y **no había forma de empezar un repaso**. Lo cazó la
    // sonda del skill `arrancar`, cinco elementos inalcanzables. Con el margen,
    // cuando sobra sitio baja y cuando falta se queda arriba y se desplaza.
    //
    // **Con el relleno de la columna a los lados** (`px-4`, el mismo `p-4` de los
    // otros estados). `CuatroTonalidades` no lleva el suyo porque cuenta con el
    // del panel que la contiene, y aquí no había panel: a 390 los cuatro botones
    // iban de canto a canto, a cuatro píxeles del borde de la pantalla.
    //
    // **Desde `lg`, arriba.** Abajo es para el pulgar, con la rueda en la franja
    // de encima; desde `lg` la rueda está en la columna de al lado y lo de aquí
    // eran 700 px de columna vacía con los cuatro botones al fondo, lejos de todo
    // lo que se mira.
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="mt-auto px-4 lg:mt-0 lg:pt-4">
          <CuatroTonalidades>Elige una tonalidad para repasar:</CuatroTonalidades>
        </div>
      </div>
    );
  }

  if (preguntas.length === 0) {
    return (
      <div className="p-4">
        <h2 className="text-text text-lg">No hay nada que repasar.</h2>
        <p className="text-text-muted mt-2 max-w-prose text-base">
          Lo que falles se apunta aquí y vuelve el mismo día, y otra vez al día siguiente. Cuando lo
          aciertas dos veces seguidas, sale de la cola.
        </p>
        <div className="mt-4">
          <Button variant="quiet" onClick={onLeave}>
            Volver al camino
          </Button>
        </div>
      </div>
    );
  }

  const actual = preguntas[Math.min(at, preguntas.length - 1)]!;
  const last = at >= preguntas.length - 1;

  function contestar(correct: boolean): void {
    if (correct) {
      onHit(actual.item.unitId, actual.item.index);
      return;
    }
    setFallos((current) => current + 1);
    onMiss(actual.item.unitId, actual.item.index);
    setAviso(AVISO_AL_FALLAR[actual.kind]);
  }

  function siguiente(): void {
    if (last) {
      // «Limpio» es haber acertado todas: lo fallado sigue pendiente para hoy,
      // así que la cola no se ha quedado vacía.
      onDone(fallos === 0);
      return;
    }
    setAt(at + 1);
  }

  return (
    <div className={`min-h-0 grow overflow-y-auto p-4 ${HUECO_DEL_TUTOR}`}>
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h2 className="text-text text-lg">Repaso</h2>
          <p className="text-text-muted">
            {/* v8 ignore start -- lo que no lleva a una unidad se ha quedado fuera al armar la lista */}
            {findUnit(actual.item.unitId)?.unit.title ?? 'Una unidad de antes'}
            {/* v8 ignore stop */}
          </p>
        </div>
        <Button variant="quiet" onClick={onLeave}>
          Dejarlo
        </Button>
      </div>

      <div className="border-border mt-4 max-w-prose border-t pt-4">
        {actual.kind === 'theory' ? (
          <Question
            exercise={actual.exercise}
            position={at + 1}
            total={preguntas.length}
            lastLabel="Terminar el repaso"
            onAnswered={contestar}
            onNext={siguiente}
          />
        ) : actual.kind === 'ear' ? (
          /*
            Con `key` por posición: el botón de la pregunta siguiente empieza
            diciendo «Escuchar», no «otra vez», aunque las dos sean de oído.
          */
          <PreguntaDeOido
            key={at}
            exercise={actual.exercise}
            tonic={activeKey.tonic}
            mode={activeKey.mode}
            escuchar={escuchar}
          >
            <Question
              exercise={actual.exercise}
              position={at + 1}
              total={preguntas.length}
              lastLabel="Terminar el repaso"
              onAnswered={contestar}
              onNext={siguiente}
            />
          </PreguntaDeOido>
        ) : (
          <PlayNote
            step={actual.step}
            position={at + 1}
            total={preguntas.length}
            lastLabel="Terminar el repaso"
            onAnswered={contestar}
            onNext={siguiente}
          />
        )}
      </div>
      <Tutor unitId={actual.item.unitId} aviso={aviso} onAvisoVisto={() => setAviso(null)} />
    </div>
  );
}

/** Lo que hay que hacer para repasar un apunte de la cola. */
type ReviewTask =
  | { readonly kind: 'theory'; readonly item: ReviewItem; readonly exercise: Exercise }
  | { readonly kind: 'ear'; readonly item: ReviewItem; readonly exercise: EarExercise }
  | { readonly kind: 'play'; readonly item: ReviewItem; readonly step: ExerciseStep };

/** Lo que dice el muñeco al fallar, según cómo se contesta lo que se falló. */
const AVISO_AL_FALLAR: Readonly<Record<ReviewTask['kind'], string>> = {
  theory: 'Otra vez esa. Pregúntame y lo vemos con los acordes de hoy.',
  ear: 'Vuelve a darle a escuchar con la respuesta delante: es donde se pilla.',
  play: 'Esa nota se resiste. Pregúntame dónde cae en el mástil.',
};

/**
 * Una pregunta de oído del repaso: la misma que en su unidad, sonando igual.
 *
 * **No suena sola al llegar, tampoco al pasar desde la anterior.** En la unidad
 * de oído la siguiente suena en el mismo gesto que «Siguiente», porque allí
 * quien lo pulsa está pidiendo oír. Aquí la cola mezcla teoría, oído y tocar, y
 * quien pulsa «Siguiente» no sabe qué viene: que suene sin pedirlo es el ruido
 * que adr/0022 no quiere al entrar en una pantalla.
 */
function PreguntaDeOido({
  exercise,
  tonic,
  mode,
  escuchar,
  children,
}: {
  readonly exercise: EarExercise;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly escuchar: (ejercicio: EarExercise) => void;
  readonly children: ReactNode;
}) {
  const [oido, setOido] = useState(false);

  return (
    <div>
      <Escuchar
        ejercicio={exercise}
        tonic={tonic}
        mode={mode}
        oido={oido}
        onEscuchar={() => {
          setOido(true);
          escuchar(exercise);
        }}
      />
      <div className="mt-4">{children}</div>
    </div>
  );
}

/**
 * Lo que le toca a un apunte de la cola, en la tonalidad de ahora.
 *
 * De una unidad de teoría, su pregunta, regenerada con los acordes de hoy. De una
 * de oído, la suya, que suena en la tonalidad de hoy. De una de tocar, la nota
 * que se te atragantó, recolocada en la escala —o el arpegio— de hoy: el apunte
 * guarda el **paso** dentro del ejercicio, no la nota, así que en otra tonalidad
 * vuelve a preguntar por el mismo sitio con otra nota. Es la misma idea que
 * sostiene el repaso de teoría.
 *
 * Devuelve nulo cuando el sitio ya no existe: la unidad se retiró, cambió de tipo
 * o su lección tiene menos preguntas que antes. Nulo y no algo inventado, porque
 * preguntar otra cosa no es repasar lo que se falló.
 */
function taskFor(item: ReviewItem, tonic: PitchClass, mode: KeyMode): ReviewTask | null {
  const found = findUnit(item.unitId);
  if (found === null) {
    return null;
  }

  if (found.unit.kind === 'theory') {
    const exercise = lessonNotes(found.unit.lesson, tonic, mode).exercises[item.index];
    return exercise === undefined ? null : { kind: 'theory', item, exercise };
  }

  /**
   * Lo fallado de oído **vuelve a sonar**, con su botón de escuchar.
   *
   * Volvía como pregunta escrita, con la idea de que lo que se olvida es qué
   * hace cada acorde y no cómo suena. No aguantó al dictado de intervalos: la
   * pregunta pide oír dos notas y, escrita, no tiene respuesta más que de
   * memoria. Y lo que se falló fue reconocerlo al oírlo, así que repasarlo es
   * volver a oírlo. El porqué sigue saliendo al contestar, como en la unidad.
   *
   * La posición es la de `earExercises`, la misma lista que recorre la unidad
   * de oído al apuntar el fallo.
   */
  if (found.unit.kind === 'ear') {
    const exercise = earExercises(found.unit.ear, tonic, mode)[item.index];
    return exercise === undefined ? null : { kind: 'ear', item, exercise };
  }

  const step = ejercicioDeLaUnidad(found.unit, tonic, mode).steps[item.index];
  return step === undefined ? null : { kind: 'play', item, step };
}
