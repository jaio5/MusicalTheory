'use client';

import { can, cheapestPlanWith, nextAllowedUnit } from '@core/billing';
import { COURSES, dueReview } from '@core/music';
import {
  AjustesDeAprender,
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

import { useIrA } from './use-ir-a';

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
  const irA = useIrA();
  const { account, signedIn } = useAccount();
  const { progress, day, chooseStart, chooseGoal } = useProgress();

  const repasa = can(account.plan, 'repaso');
  const pendientes = day === null ? 0 : dueReview(progress.review, day).length;
  const siguiente = nextAllowedUnit(progress, account.plan);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* El número sale del temario: estaba escrito, y el temario crece. */}
      {/* **El día va en la cabecera, en una píldora** (adr/0203): la racha, la meta
          y lo que espera repaso, pequeño y siempre a la vista; el detalle y los
          ajustes se abren al pulsarlos. Debajo, el camino, que es lo que se
          recorre, con toda la pantalla. */}
      <WorkHeader
        title="Aprender"
        lead={`${enLetraAlEmpezar(COURSES.length)} cursos, y empiezas por donde quieras.`}
        // En un teléfono la línea bajaba a un tercer renglón de cabecera, encima
        // del camino: ahí se queda el título con la píldora del día, en una fila.
        lineaSoloEnElBanco
        // Y el título se recoge, como en componer: con él, la píldora y «Ajustes»
        // no cabían en 390 px. Dónde se está lo dice la barra de abajo.
        tituloRecogidoEnElTelefono
        actions={
          <BarraDelDia
            progress={progress}
            day={day}
            repasa={repasa}
            ajustes={
              <AjustesDeAprender
                progress={progress}
                plan={account.plan}
                onChooseStart={chooseStart}
              />
            }
          >
            <HojaDelDia
              progress={progress}
              day={day}
              onReview={repasa && pendientes > 0 ? () => irA('/aprender/repaso') : null}
              onPractica={progress.done.length > 0 ? () => irA('/aprender/practica') : null}
              onElegirMeta={chooseGoal}
            />
          </BarraDelDia>
        }
      />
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
          onPick={(unitId) => irA(`/aprender/${unitId}`)}
          onPracticarCurso={(courseId) =>
            irA(`/aprender/practica?curso=${encodeURIComponent(courseId)}`)
          }
          onSimulacro={() => irA('/aprender/simulacro')}
        />
      </div>

      {/* En el camino no avisa de nada: está por si quieres preguntar algo antes
          de meterte en una unidad. **Solo desde `lg`** (adr/0284): flotando sobre
          una columna que ocupa el ancho entero tapaba el final de los títulos
          —medido a 390: «El pentagrama y las claves»—, y reservarle sitio dejaba
          82 px a los títulos del zigzag. Por debajo, al profesor se llega por su
          pestaña de la barra, que está a un pulgar. */}
      <div className="max-lg:hidden">
        <Tutor />
      </div>
    </div>
  );
}
