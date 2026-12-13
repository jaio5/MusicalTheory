'use client';

import { useId, type ReactNode } from 'react';

import { comoVaLaRacha, dueReview, goalCompletion, xpEarnedOn, type Progress } from '@core/music';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';
import { Chevron } from '@ui/Chevron';
import { IconoCerrar, IconoGrieta } from '@ui/icons';
import { ProgressRing } from '@ui/ProgressRing';
import { ValvulaDeRacha } from '@ui/ValvulaDeRacha';

/**
 * La barra del día, arriba del camino en un teléfono, y la hoja que abre.
 *
 * **Sustituye a la meta grande.** Encima del primer nodo iban la meta con su
 * anillo, el aviso de repaso, el botón de seguir, «Empiezo por» y el resumen del
 * curso: a 390×844, el primer nodo quedaba por debajo del borde. Ahora es una fila
 * de 56 px —la válvula de la racha con sus días, el anillo de la meta y, si hay,
 * lo que espera repaso— que se toca para abrir la hoja del día (adr/0165).
 *
 * **La hoja es un `popover`** que sube desde abajo, y no un `ui/Disclosure`:
 * - es larga —la racha, la semana, la meta, lo que se ajusta, las medallas— y un
 *   desplegable que flota se queda en lo que deja la pantalla menos su marco, la
 *   mitad de un teléfono; la hoja llega hasta arriba y se desplaza dentro;
 * - y **en ancho es la columna de la izquierda, siempre abierta**. Un `<details>`
 *   cerrado no se deja abrir con una clase, y pintar la hoja dos veces —una en la
 *   barra y otra en la columna— eran dos copias de cada ajuste. Un `popover` sí:
 *   desde `lg` deja de ser capa de arriba (`lg:static lg:block`) y es una sección
 *   más de la columna. El botón que la abre solo existe por debajo de `lg`.
 *
 * Se cierra con Escape, tocando fuera, con su «Cerrar» o saliendo con el
 * tabulador (`cerrarAlSalirElFoco`), como los de componer (adr/0065).
 */
export function BarraDelDia({
  progress,
  day,
  repasa,
  children,
}: {
  readonly progress: Progress;
  /** Nulo hasta que se lee el reloj en el cliente. */
  readonly day: string | null;
  /** Si el plan incluye el repaso: sin él, lo pendiente no se anuncia. */
  readonly repasa: boolean;
  /** La hoja: lo que se abre. */
  readonly children: ReactNode;
}) {
  const hoja = useId();
  const racha = day === null ? 0 : comoVaLaRacha(progress, day).dias;
  const hoy = day === null ? 0 : xpEarnedOn(progress, day);
  const parte = day === null ? 0 : goalCompletion(progress, day);
  const pendientes = day === null || !repasa ? 0 : dueReview(progress.review, day).length;

  /*
    **Antes de leer el reloj, guiones**, y no un anillo vacío que parpadea a lleno
    ni una racha de cero que salta a cuatro: el servidor no sabe qué día es aquí.
  */
  const rachaEscrita = day === null ? '–' : `${racha} ${racha === 1 ? 'día' : 'días'}`;
  const metaEscrita = day === null ? '–' : `${hoy} de ${progress.metaDiaria} XP`;
  const nombre = [
    `${rachaEscrita} de racha`,
    metaEscrita,
    pendientes > 0 ? `${pendientes} para repasar` : null,
    'Tu día',
  ]
    .filter((trozo) => trozo !== null)
    .join(', ');

  return (
    <div data-tour="aprender-dia" className="flex min-h-0 flex-col">
      <button
        type="button"
        popoverTarget={hoja}
        aria-label={nombre}
        className="border-border hover:bg-surface flex min-h-14 w-full shrink-0 cursor-pointer items-center gap-5 border-b px-3 text-left transition-colors lg:hidden"
      >
        <span aria-hidden="true" className="flex items-center gap-2">
          <ValvulaDeRacha dias={racha} escala={2} />
          <span className={racha > 0 ? 'text-brass-bright font-medium' : 'text-text-muted'}>
            {rachaEscrita}
          </span>
        </span>
        <span aria-hidden="true" className="flex items-center gap-2">
          <ProgressRing part={parte} size={30} ancho={4} label="" />
          <span className={parte >= 1 ? 'text-tube-bright' : 'text-text'}>
            <span className="font-mono tabular-nums">{day === null ? '–' : hoy}</span>
            <span className="text-text-muted">/</span>
            <span className="font-mono tabular-nums">{progress.metaDiaria}</span> XP
          </span>
        </span>
        {pendientes > 0 && (
          <span aria-hidden="true" className="text-oxblood-bright flex items-center gap-1">
            <IconoGrieta />
            <span className="font-mono tabular-nums">{pendientes}</span>
          </span>
        )}
        <span aria-hidden="true" className="text-text-muted ml-auto flex items-center gap-1.5">
          Tu día
          <Chevron className="size-3 rotate-180" />
        </span>
      </button>

      <section
        id={hoja}
        popover="auto"
        aria-label="Tu día"
        onBlur={cerrarAlSalirElFoco}
        className="bg-surface-raised text-text border-border backdrop:bg-night/50 hoja-sube inset-x-0 top-auto bottom-0 m-0 max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-lg border-t p-0 pb-[env(safe-area-inset-bottom)] shadow-[var(--sombra-alta-arriba)] lg:static lg:block lg:max-h-none lg:animate-none lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
      >
        <div className="flex justify-end px-1 pt-1 lg:hidden">
          <button
            type="button"
            popoverTarget={hoja}
            popoverTargetAction="hide"
            aria-label="Cerrar"
            className="text-text-muted hover:text-text hover:bg-surface size-tap flex items-center justify-center rounded-full transition-colors"
          >
            <IconoCerrar />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
