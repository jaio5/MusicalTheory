'use client';

import { useRouter } from 'next/navigation';

import { can, cheapestPlanWith, nextAllowedUnit } from '@core/billing';
import { COURSES, dueReview } from '@core/music';
import {
  BarraDelDia,
  HojaDelDia,
  LearnPath,
  Tutor,
  enLetraAlEmpezar,
  useProgress,
} from '@features/learn';
import { useAccount } from '@state/account';
import { PlanLock } from '@ui/PlanLock';
import { WorkHeader } from '@ui/Screen';

/**
 * Aprender: el camino, y nada más.
 *
 * Antes esta pantalla era tres columnas —el temario, la unidad y el profesor— y eso
 * la convertía en un panel de control: se veía todo y no se estaba en nada. Ahora es
 * lo que dice ser, un camino, y cada cosa que se hace tiene su propia dirección:
 * `/aprender/una-unidad`, `/aprender/repaso`, `/aprender/practica`,
 * `/aprender/simulacro`, `/profesor`.
 * Se navega, no se mira.
 *
 * **En un teléfono, la barra del día y el camino, y nada en medio**: el nodo de
 * «aquí» lleva el botón de seguir y el camino baja solo hasta él, así que se ve al
 * entrar sin desplazar nada (adr/0165). Lo demás —la meta, la semana, por dónde
 * empiezas, las medallas, los ajustes— está en la hoja del día.
 */
export function PathScreen() {
  const router = useRouter();
  const { account, signedIn } = useAccount();
  const { progress, day, chooseStart, chooseGoal } = useProgress();

  const repasa = can(account.plan, 'repaso');
  const pendientes = day === null ? 0 : dueReview(progress.review, day).length;
  const siguiente = nextAllowedUnit(progress, account.plan);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* El número sale del temario: estaba escrito, y el temario crece. */}
      <WorkHeader
        title="Aprender"
        lead={`${enLetraAlEmpezar(COURSES.length)} cursos, y empiezas por donde quieras.`}
      />
      {/* En pantalla ancha, dos columnas: a la izquierda el día —la hoja abierta
          entera, un punto más clara— y a la derecha el camino, que es lo que se
          recorre. En estrecho, la barra del día arriba y el camino debajo, **cada
          uno a su alto**: solo se desplaza el camino, así que la barra no se va
          al bajar y el camino puede colocarse solo en su nodo de «aquí». */}
      <div className="flex min-h-0 grow flex-col lg:grid lg:grid-cols-[24rem_minmax(0,1fr)] xl:grid-cols-[27rem_minmax(0,1fr)] min-[112rem]:grid-cols-[32rem_minmax(0,1fr)]">
        <div className="border-border lg:bg-surface flex shrink-0 flex-col lg:min-h-0 lg:overflow-y-auto lg:border-r">
          <BarraDelDia progress={progress} day={day} repasa={repasa}>
            <HojaDelDia
              progress={progress}
              day={day}
              plan={account.plan}
              onReview={repasa && pendientes > 0 ? () => router.push('/aprender/repaso') : null}
              onPractica={progress.done.length > 0 ? () => router.push('/aprender/practica') : null}
              onElegirMeta={chooseGoal}
              onChooseStart={chooseStart}
            />
          </BarraDelDia>
        </div>

        <div className="flex min-h-0 grow flex-col">
          {/* Sin nada abierto por delante, se dice encima del camino: o está hecho,
              o lo que queda es del plan. */}
          {siguiente === null && (
            <div className="border-border border-b px-3 py-3">
              <p className="text-text">
                No queda nada abierto por delante.{' '}
                {can(account.plan, 'grado-profesional')
                  ? 'Has terminado el temario: puedes volver a cualquier unidad, y en otra tonalidad no es repetir.'
                  : 'Lo siguiente es el Grado Profesional.'}
              </p>
              {!can(account.plan, 'grado-profesional') && (
                <div className="mt-2">
                  <PlanLock
                    needed={cheapestPlanWith('grado-profesional')}
                    what="El Grado Profesional"
                    signedIn={signedIn}
                    compact
                  />
                </div>
              )}
            </div>
          )}
          <LearnPath
            progress={progress}
            plan={account.plan}
            day={day}
            active={siguiente}
            onPick={(unitId) => router.push(`/aprender/${unitId}`)}
            onPracticarCurso={(courseId) =>
              router.push(`/aprender/practica?curso=${encodeURIComponent(courseId)}`)
            }
            onSimulacro={() => router.push('/aprender/simulacro')}
          />
        </div>
      </div>

      {/* En el camino no avisa de nada: está por si quieres preguntar algo antes
          de meterte en una unidad. */}
      <Tutor />
    </div>
  );
}
