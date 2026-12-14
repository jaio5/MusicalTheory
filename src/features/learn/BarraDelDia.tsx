'use client';

import { useEffect, useId, type ReactNode } from 'react';

import { comoVaLaRacha, dueReview, goalCompletion, xpEarnedOn, type Progress } from '@core/music';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';
import { IconoCerrar, IconoGrieta } from '@ui/icons';
import { ProgressRing } from '@ui/ProgressRing';
import { ValvulaDeRacha } from '@ui/ValvulaDeRacha';

/**
 * **El día, en una píldora de la cabecera de aprender, y las dos hojas que abre**
 * (adr/0165, adr/0203).
 *
 * **Sustituye a la meta grande.** Encima del primer nodo iban la meta con su
 * anillo, el aviso de repaso, el botón de seguir, «Empiezo por» y el resumen del
 * curso: a 390×844, el primer nodo quedaba por debajo del borde. Se hizo una fila
 * que se toca para abrir la hoja del día —la válvula de la racha con sus días, el
 * anillo de la meta y, si hay, lo que espera repaso—.
 *
 * **Y ya no es una columna en ancho.** Desde `lg` la hoja iba siempre abierta a la
 * izquierda del camino, con la racha, la semana, la meta, los ajustes y las
 * medallas a la vista: un tercio del portátil para lo que se mira una vez al
 * día. Ahora en todos los anchos es lo mismo: el progreso en una esquina,
 * pequeño y siempre, y el detalle al pulsarlo. Los ajustes, que se eligen una
 * vez, van en su propio botón.
 *
 * **Las hojas son `popover`** y no un `ui/Disclosure`: son largas, y un
 * desplegable que flota se queda en lo que deja la pantalla menos su marco. En un
 * teléfono suben desde abajo; desde `lg` son un panel a la derecha, a todo el
 * alto, que deja el camino a la vista.
 *
 * Se cierran con Escape, tocando fuera, con su «Cerrar» o saliendo con el
 * tabulador (`cerrarAlSalirElFoco`), como los de componer (adr/0065).
 */
const HOJA =
  'bg-surface-raised text-text border-border backdrop:bg-night/50 hoja-sube inset-x-0 top-auto bottom-0 m-0 max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-lg border-t p-0 pb-[env(safe-area-inset-bottom)] shadow-[var(--sombra-alta-arriba)] lg:top-0 lg:left-auto lg:h-dvh lg:max-h-none lg:w-[26rem] lg:animate-none lg:rounded-none lg:border-t-0 lg:border-l';

function Hoja({
  id,
  nombre,
  children,
}: {
  readonly id: string;
  readonly nombre: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      id={id}
      popover="auto"
      aria-label={nombre}
      onBlur={cerrarAlSalirElFoco}
      className={HOJA}
    >
      <div className="flex items-center justify-between pt-1 pr-1 pl-3">
        <p aria-hidden="true" className="titulo-apartado">
          {nombre}
        </p>
        <button
          type="button"
          popoverTarget={id}
          popoverTargetAction="hide"
          aria-label="Cerrar"
          className="text-text-muted hover:text-text hover:bg-surface size-tap flex items-center justify-center rounded-full transition-colors"
        >
          <IconoCerrar />
        </button>
      </div>
      {children}
    </section>
  );
}

export function BarraDelDia({
  progress,
  day,
  repasa,
  ajustes,
  children,
}: {
  readonly progress: Progress;
  /** Nulo hasta que se lee el reloj en el cliente. */
  readonly day: string | null;
  /** Si el plan incluye el repaso: sin él, lo pendiente no se anuncia. */
  readonly repasa: boolean;
  /** Lo que se elige una vez: va en su propia hoja, tras el botón «Ajustes». */
  readonly ajustes?: ReactNode;
  /** La hoja del día: lo que abre la píldora. */
  readonly children: ReactNode;
}) {
  const hoja = useId();
  const hojaDeAjustes = useId();

  /*
    **Quien llega a `/aprender#ajustes` los encuentra abiertos.** La unidad que
    aún no está abierta manda aquí a «Cambiar el punto de partida», y eso estaba
    a la vista en la columna; recogido tras un botón, el enlace dejaría a quien
    lo pulsa buscando dónde se cambia.
  */
  const hayAjustes = ajustes !== undefined;
  useEffect(() => {
    if (hayAjustes && window.location.hash === '#ajustes') {
      document.getElementById(hojaDeAjustes)?.showPopover();
    }
  }, [hayAjustes, hojaDeAjustes]);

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
    <div data-tour="aprender-dia" className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        popoverTarget={hoja}
        aria-label={nombre}
        className="border-border bg-surface-raised canto hover:text-brass-bright min-h-tap flex shrink-0 cursor-pointer items-center gap-4 rounded-md border px-3 text-left transition-colors active:translate-y-[2px] max-sm:gap-3"
      >
        <span aria-hidden="true" className="flex items-center gap-2">
          <ValvulaDeRacha dias={racha} escala={2} />
          <span className={racha > 0 ? 'text-brass-bright font-medium' : 'text-text-muted'}>
            {rachaEscrita}
          </span>
        </span>
        <span aria-hidden="true" className="flex items-center gap-2">
          <ProgressRing part={parte} size={26} ancho={4} label="" />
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
        <span
          aria-hidden="true"
          className="text-text-muted flex items-center gap-1.5 max-sm:hidden"
        >
          Tu día
        </span>
      </button>

      {ajustes !== undefined && (
        <button
          type="button"
          popoverTarget={hojaDeAjustes}
          className="text-text-muted hover:text-brass-bright min-h-tap shrink-0 cursor-pointer rounded-md px-3 text-sm font-medium transition-colors"
        >
          Ajustes
        </button>
      )}

      <Hoja id={hoja} nombre="Tu día">
        {children}
      </Hoja>
      {ajustes !== undefined && (
        <Hoja id={hojaDeAjustes} nombre="Ajustes">
          {ajustes}
        </Hoja>
      )}
    </div>
  );
}
