'use client';

import type { PlanId } from '@core/billing';
import {
  A4_MIDI,
  METAS_DIARIAS,
  NOTACIONES,
  NUMERACIONES,
  TOTAL_XP,
  comoVaLaRacha,
  conOctava,
  dueReview,
  goalCompletion,
  midiToOctave,
  nombreDeNota,
  xpEarnedOn,
  type MetaDiaria,
  type Notacion,
  type Numeracion,
  type Progress,
} from '@core/music';
import { useAvisosSonoros } from '@state/avisos-sonoros';
import { elegirNotacion, useNotacion } from '@state/notacion';
import { elegirNumeracion, useNumeracion } from '@state/numeracion';
import { volverAVerElRecorrido } from '@state/recorrido';
import { Button } from '@ui/Button';
import { IconoGrieta } from '@ui/icons';
import { ProgressRing } from '@ui/ProgressRing';
import { Segmentado } from '@ui/Segmentado';
import { SemanaDePilotos } from '@ui/SemanaDePilotos';
import { ValvulaDeRacha } from '@ui/ValvulaDeRacha';

import { Badges } from './Badges';
import { semanaDeLaRacha } from './semana-de-la-racha';
import { StartPicker } from './StartPicker';

/** «1 día» o «4 días»: la racha se cuenta en días, y el uno va en singular. */
function dias(cuantos: number): string {
  return `${cuantos} ${cuantos === 1 ? 'día' : 'días'}`;
}

/**
 * Lo que dice la racha, **sin castigar** (adr/0162): al volver tras un hueco no hay
 * un cero en rojo, hay «Has vuelto» y el récord, que no se pierde.
 */
function loQueDiceLaRacha(
  progress: Progress,
  day: string,
): { readonly titulo: string; readonly linea: string; readonly dias: number } {
  const racha = comoVaLaRacha(progress, day);
  if (racha.hasVuelto) {
    return {
      titulo: 'Has vuelto.',
      linea: `La racha empieza hoy otra vez; tu récord sigue siendo ${dias(racha.record)}.`,
      dias: 0,
    };
  }
  if (racha.dias === 0) {
    return { titulo: 'Empieza hoy.', linea: 'Una lección y la válvula se enciende.', dias: 0 };
  }
  return {
    titulo: `${dias(racha.dias)} ${racha.dias === 1 ? 'seguido' : 'seguidos'}.`,
    linea: `Tu récord, ${dias(Math.max(racha.record, racha.dias))}.`,
    dias: racha.dias,
  };
}

/**
 * La hoja del día: la racha, la semana, la meta y lo que se ajusta una vez.
 *
 * En un teléfono es lo que se abre al tocar la barra del día; en ancho es la
 * columna de la izquierda, siempre abierta (`BarraDelDia`). **Una sola copia**:
 * la misma pieza en los dos sitios, así que el ajuste que cambias en uno es el que
 * ves en el otro.
 *
 * Reúne lo que el camino tenía repartido encima del primer nodo —la meta, el
 * aviso de repaso, «Empiezo por», las medallas— y lo que no tenía dónde vivir: la
 * meta a elegir, la semana, el récord, los sonidos de la lección y la notación.
 * El camino queda para recorrerlo (adr/0165).
 */
export function HojaDelDia({
  progress,
  day,
  plan,
  onReview,
  onPractica,
  onElegirMeta,
  onChooseStart,
}: {
  readonly progress: Progress;
  /** Nulo hasta que se lee el reloj en el cliente. */
  readonly day: string | null;
  readonly plan: PlanId;
  /** Nulo cuando el plan no incluye el repaso. */
  readonly onReview: (() => void) | null;
  /** Nulo mientras no hay nada hecho con lo que practicar. */
  readonly onPractica: (() => void) | null;
  readonly onElegirMeta: (meta: MetaDiaria) => void;
  readonly onChooseStart: (courseId: string | null) => void;
}) {
  const notacion = useNotacion();
  const numeracion = useNumeracion();
  const avisos = useAvisosSonoros();
  const pendientes = day === null ? 0 : dueReview(progress.review, day).length;
  const hoy = day === null ? 0 : xpEarnedOn(progress, day);
  const parte = day === null ? 0 : goalCompletion(progress, day);
  const racha = day === null ? null : loQueDiceLaRacha(progress, day);

  return (
    <div className="flex flex-col gap-6 px-3 py-4">
      {/* **La racha es la válvula calentándose**, no una llama: el muñeco ya es
          una válvula, y «caliente» es la metáfora de la casa. Va con su frase al
          lado, que es la que dice el número: el dibujo no es el único canal. */}
      <div className="flex items-center gap-4">
        <ValvulaDeRacha dias={racha?.dias ?? 0} escala={4} />
        <div className="min-w-0">
          {racha === null ? (
            <p className="titulo-apartado text-text-muted">La racha</p>
          ) : (
            <>
              <p className="titulo-apartado">{racha.titulo}</p>
              <p className="text-text-muted">{racha.linea}</p>
            </>
          )}
        </div>
      </div>

      {day !== null && <SemanaDePilotos {...semanaDeLaRacha(progress, day)} />}

      {/* **La meta del día, y se elige.** Cuarenta era fija; quien tiene diez
          minutos en el autobús no llega, y quien estudia para la prueba de
          acceso la cumplía antes del café. El anillo es el mismo de la barra. */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-4">
          <ProgressRing
            part={parte}
            size={56}
            label={`${hoy} de ${progress.metaDiaria} XP de la meta de hoy`}
          >
            <span className={parte >= 1 ? 'text-tube-bright' : 'text-text'}>
              {parte >= 1 ? '✓' : <span className="font-mono tabular-nums">{hoy}</span>}
            </span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-text font-medium">La meta de hoy</p>
            <p className={parte >= 1 ? 'text-tube-bright' : 'text-text-muted'}>
              {parte >= 1 ? (
                'Meta cerrada. Lo de ahora es propina.'
              ) : (
                <>
                  Te faltan {/* La mono solo para la cifra (adr/0024). */}
                  <span className="text-brass-bright">
                    <span className="font-mono tabular-nums">{progress.metaDiaria - hoy}</span> XP
                  </span>
                  .
                </>
              )}
            </p>
          </div>
        </div>
        <Segmentado<`${MetaDiaria}`>
          etiqueta="La meta de cada día"
          valor={`${progress.metaDiaria}`}
          onCambiar={(valor) => onElegirMeta(Number(valor) as MetaDiaria)}
          opciones={METAS_DIARIAS.map((meta) => ({
            valor: `${meta.xp}`,
            texto: (
              <>
                {meta.nombre} <span className="font-mono tabular-nums">{meta.xp}</span>
              </>
            ),
            title: `${meta.xp} XP al día`,
          }))}
        />
        <p className="text-text-muted">
          Llevas <span className="font-mono tabular-nums">{progress.xp}</span> de{' '}
          <span className="font-mono tabular-nums">{TOTAL_XP}</span> XP del temario.
        </p>
      </div>

      {/* Lo que se hace hoy además del camino. **Lo que no se puede hacer no se
          ve** (adr/0145): sin plan no hay repaso que ofrecer, y sin nada hecho no
          hay con qué practicar. */}
      {((pendientes > 0 && onReview !== null) || onPractica !== null) && (
        <div className="flex flex-col gap-3">
          {pendientes > 0 && onReview !== null && (
            <button
              type="button"
              onClick={onReview}
              className="border-oxblood-bright text-text hover:bg-surface-raised min-h-tap flex w-full items-center gap-2 rounded-md border px-3 text-left text-base transition-colors"
            >
              <IconoGrieta />
              <span className="grow">
                {pendientes === 1
                  ? 'Tienes una pregunta para repasar'
                  : `Tienes ${pendientes} preguntas para repasar`}
              </span>
              <span className="text-brass-bright shrink-0 font-semibold">Repasar</span>
            </button>
          )}
          {onPractica !== null && (
            <div className="flex items-center gap-3">
              <p className="text-text-muted grow">Cinco minutos con lo que ya sabes.</p>
              <Button variant="quiet" onClick={onPractica} className="shrink-0">
                Práctica del día
              </Button>
            </div>
          )}
        </div>
      )}

      <StartPicker progress={progress} plan={plan} onChange={onChooseStart} />

      {/* **Lo que se ajusta una vez**: cómo se escriben las notas (adr/0163),
          cómo se numeran las octavas (adr/0177) y si la lección suena
          (adr/0159). Los tres son de este aparato, no de la cuenta, y se aplican
          en toda la aplicación. Las octavas se preguntan al empezar, en la
          bienvenida, y la bienvenida dice que se cambian aquí. */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-text">Las notas</p>
          <Segmentado<Notacion>
            etiqueta="Cómo se escriben las notas"
            valor={notacion}
            onCambiar={elegirNotacion}
            opciones={NOTACIONES.map((una) => ({ valor: una.id, texto: una.nombre }))}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-text">Las octavas</p>
          <Segmentado<Numeracion>
            etiqueta="Cómo se numeran las octavas"
            valor={numeracion}
            onCambiar={elegirNumeracion}
            opciones={NUMERACIONES.map((una) => ({
              valor: una.id,
              // El ejemplo es el La de 440 Hz, escrito como lo escribe cada una.
              texto: `${una.nombre} (${conOctava(nombreDeNota('A', notacion), midiToOctave(A4_MIDI), una.id)})`,
              title: una.paraQuien,
            }))}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-text">Sonidos de la lección</p>
          <Segmentado<'si' | 'no'>
            etiqueta="Sonidos de la lección"
            valor={avisos.encendidos ? 'si' : 'no'}
            onCambiar={(valor) => avisos.cambiar(valor === 'si')}
            opciones={[
              { valor: 'si', texto: 'Con sonido' },
              { valor: 'no', texto: 'Sin sonido' },
            ]}
          />
        </div>
      </div>

      <Badges progress={progress} />

      {/* **El recorrido se vuelve a ver desde aquí**, como enlace de texto al pie:
          se usa una vez, y con forma de botón competía con la acción. Lleva
          `data-recorrido` para que el foco vuelva aquí al acabar. */}
      <button
        type="button"
        onClick={volverAVerElRecorrido}
        data-recorrido="volver"
        className="text-text-muted hover:text-brass-bright decoration-border-strong hover:decoration-brass-bright min-h-tap self-start underline underline-offset-4 transition-colors"
      >
        Ver otra vez el recorrido
      </button>
    </div>
  );
}
