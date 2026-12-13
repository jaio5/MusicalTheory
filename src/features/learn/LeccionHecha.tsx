'use client';

import { useEffect, useRef, type ReactNode } from 'react';

import { badgesOf, goalCompletion, xpEarnedOn, type BadgeId, type Progress } from '@core/music';
import { EscenaDeCelebracion } from '@ui/EscenaDeCelebracion';
import { Insignia } from '@ui/Insignia';

/**
 * «Lección hecha»: el final de algo que se ha hecho entero, sea una lección, la
 * unidad que cierra, el repaso o la práctica del día.
 *
 * **Uno para todos** (`aprender-diseno.md`, 2.4): la escena se enciende una vez y
 * se queda quieta, sin confeti; lo ganado en cifras grandes, cuántas a la primera,
 * una frase de cómo va, la meta del día llenándose y, si cae alguna, la medalla con
 * su insignia. Cambian el título, la escena —la de la unidad dura un segundo y la
 * de la lección seiscientos milisegundos— y lo que se ofrece después (`acciones`).
 * El sonido no va aquí: lo pide quien lo monta, con la pulsación que acabó.
 *
 * El foco va al título al llegar: lo último pulsado ya no
 * está, y en el título se lee lo que ha pasado.
 */
export function LeccionHecha({
  momento = 'leccion',
  titulo,
  subtitulo,
  xp,
  aLaPrimera,
  contestados,
  nota,
  progress,
  day,
  metaRecienCerrada,
  medallas = [],
  acciones,
}: {
  readonly momento?: 'leccion' | 'unidad';
  /** «Lección hecha», «Unidad cerrada», «Repaso hecho». */
  readonly titulo: string;
  /** De qué era: la lección y la unidad, o la asignatura y el tema. */
  readonly subtitulo?: string;
  /** Lo ganado; nulo si ya estaba hecha y no suma. */
  readonly xp: number | null;
  readonly aLaPrimera: number;
  /** Cuántos ejercicios se contestaron; con cero no se dice «a la primera». */
  readonly contestados: number;
  /** Una frase de cómo va: la racha, lo saltado. */
  readonly nota?: ReactNode;
  readonly progress: Progress;
  readonly day: string | null;
  /** Si la meta se ha cerrado justo ahora. */
  readonly metaRecienCerrada: boolean;
  readonly medallas?: readonly BadgeId[];
  /** Lo que se ofrece después, ya montado. */
  readonly acciones: ReactNode;
}) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  const meta = progress.metaDiaria;
  const llevas = day === null ? 0 : Math.min(meta, xpEarnedOn(progress, day));
  const parte = day === null ? 0 : goalCompletion(progress, day);
  const nuevas = badgesOf(medallas);

  return (
    <div className="mx-auto my-auto flex w-full max-w-160 flex-col items-center gap-6 px-4 py-8 text-center">
      <EscenaDeCelebracion momento={momento} className="max-w-full" />

      <div className="flex flex-col items-center gap-2">
        <h2
          ref={tituloRef}
          tabIndex={-1}
          className="titular text-fluid-title text-text outline-none"
        >
          {titulo}
        </h2>
        {subtitulo !== undefined && <p className="text-text-muted">{subtitulo}</p>}
      </div>

      <p className="text-text flex flex-wrap items-baseline justify-center gap-x-6 gap-y-1">
        <span className="titular text-tube-bright text-3xl tabular-nums">
          {xp === null ? 'Ya la tenías' : `+${xp} XP`}
        </span>
        {contestados > 0 && (
          <span className="inline-flex items-baseline gap-2">
            <span className="titular text-3xl tabular-nums">
              {aLaPrimera} de {contestados}
            </span>
            a la primera
          </span>
        )}
      </p>

      {nota !== undefined && <p className="text-text-muted">{nota}</p>}

      <div className="flex w-full max-w-sm flex-col gap-2">
        <div
          role="progressbar"
          aria-label="Meta del día"
          aria-valuemin={0}
          aria-valuemax={meta}
          aria-valuenow={llevas}
          aria-valuetext={`${llevas} de ${meta} XP`}
          className="bg-surface-raised border-border relative h-3 w-full overflow-hidden rounded-sm border"
        >
          <div
            className={`barra-leccion-relleno absolute inset-0 rounded-sm ${
              parte >= 1 ? 'bg-tube' : 'bg-brass'
            }`}
            style={{ translate: `-${100 - parte * 100}% 0` }}
          />
        </div>
        <p className="text-text-muted tabular-nums">
          {metaRecienCerrada || parte >= 1
            ? 'Meta cerrada. Lo de ahora es propina.'
            : `Meta del día: ${llevas} de ${meta} XP`}
        </p>
      </div>

      {nuevas.length > 0 && (
        <ul aria-label="Medallas nuevas" className="flex flex-wrap justify-center gap-6">
          {nuevas.map((medalla) => (
            <li key={medalla.id} className="flex max-w-56 flex-col items-center gap-2">
              <Insignia medalla={medalla.id} />
              <span className="titular text-brass-bright">{medalla.name}</span>
              <span className="text-text-muted">{medalla.how}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex w-full max-w-sm flex-col items-center gap-3">{acciones}</div>
    </div>
  );
}
