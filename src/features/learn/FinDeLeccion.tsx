'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import {
  ASIGNATURAS,
  NOMBRE_DEL_MOMENTO,
  MOMENTOS,
  porAsignatura,
  type Course,
  type Progress,
  type Unit,
} from '@core/music';
import { Button, estiloBoton } from '@ui/Button';

import { LeccionHecha } from './LeccionHecha';
import type { LeccionCelebrada } from './use-progress';

/**
 * Cómo se dice de qué es una unidad en el conservatorio: «Lenguaje Musical ·
 * tema 4 de 6». El tema es su sitio entre las de su asignatura en su curso.
 */
export function temaDeLaUnidad(course: Course, unit: Unit): string {
  const deSuAsignatura = porAsignatura(course).find(
    (grupo) => grupo.asignatura === unit.asignatura,
  )!.units;
  return `${ASIGNATURAS[unit.asignatura].nombre} · tema ${deSuAsignatura.indexOf(unit) + 1} de ${
    deSuAsignatura.length
  }`;
}

/**
 * El final de una lección, y el de la unidad cuando era la tercera.
 *
 * **Dos tamaños de logro, dos finales** (`aprender-diseno.md`, 2.4): la lección
 * es de cada dos minutos y se celebra con la escena corta; la unidad, con la
 * larga, la frase de conservatorio y la medalla si cae. Los dos con la escena de
 * un segundo, una vez y quieta, sin confeti
 * ([adr/0162](../../../docs/adr/0162-el-repaso-se-espacia-de-verdad-y-la-practica-del-dia-es-gratis.md)
 * para la meta; la escena, `ui/EscenaDeCelebracion`). El sonido no va aquí: lo
 * pide quien pulsó «Continuar» en el último paso, que es la pulsación que deja
 * sonar al navegador.
 *
 * **La lección a medias no se celebra.** Si se saltó lo de la guitarra o lo de
 * oír, se dice que queda pendiente y se ofrece repetirla: no resta nada, pero
 * tampoco se apunta (adr/0161).
 *
 * Lo hecho se pinta con `LeccionHecha`, el mismo final que el repaso y la
 * práctica. El foco va al título: lo último pulsado ya no
 * está, y en el título se lee lo que ha pasado.
 */
export function FinDeLeccion({
  unit,
  course,
  numero,
  completa,
  celebrada,
  aLaPrimera,
  ejercicios,
  progress,
  day,
  onContinuar,
  continuar,
  onRepetir,
  onReto,
}: {
  readonly unit: Unit;
  readonly course: Course;
  /** La lección que se ha terminado: 0, 1 o 2. */
  readonly numero: number;
  /** Terminada sin saltarse nada. */
  readonly completa: boolean;
  /** Lo que cambió en el avance, o nulo si ya estaba hecha y no suma. */
  readonly celebrada: LeccionCelebrada | null;
  readonly aLaPrimera: number;
  /** Cuántos ejercicios tenía, sin contar las tarjetas. */
  readonly ejercicios: number;
  readonly progress: Progress;
  readonly day: string | null;
  readonly onContinuar: () => void;
  /** Qué dice «Continuar»: la siguiente lección o la siguiente unidad. */
  readonly continuar: string;
  readonly onRepetir: () => void;
  /** Abre el reto de la unidad; solo llega con la unidad hecha y sin redondear (adr/0258). */
  readonly onReto?: () => void;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus();
  }, []);

  const cerrada = celebrada?.unidadCerrada ?? false;

  if (!completa) {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col items-center gap-6 px-4 py-10 text-center">
        <h2 ref={titulo} tabIndex={-1} className="titular text-fluid-title text-text">
          Lección a medias
        </h2>
        <p className="text-text-muted max-w-prose">
          Lo que se hace con la guitarra o con sonido queda para cuando puedas. La lección se apunta
          al hacerla entera; lo demás no se pierde.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={onRepetir}>Repetirla</Button>
          <Link href="/aprender" className={estiloBoton('quiet')}>
            Volver al camino
          </Link>
        </div>
      </div>
    );
  }

  return (
    <LeccionHecha
      momento={cerrada ? 'unidad' : 'leccion'}
      titulo={cerrada ? 'Unidad cerrada' : 'Lección hecha'}
      subtitulo={
        cerrada
          ? `${course.year}º · ${temaDeLaUnidad(course, unit)}`
          : `${NOMBRE_DEL_MOMENTO[MOMENTOS[numero]!]}, ${numero + 1} de 3 · ${unit.title}`
      }
      xp={celebrada?.xp ?? null}
      aLaPrimera={aLaPrimera}
      contestados={ejercicios}
      progress={progress}
      day={day}
      metaRecienCerrada={celebrada?.goalJustMet ?? false}
      medallas={celebrada?.newBadges ?? []}
      acciones={
        <>
          <Button onClick={onContinuar} className="w-full">
            {continuar}
          </Button>
          {onReto !== undefined && (
            <Button variant="quiet" onClick={onReto}>
              El reto de la unidad
            </Button>
          )}
          <Link href="/aprender" className={estiloBoton('quiet')}>
            Volver al camino
          </Link>
        </>
      }
    />
  );
}
