'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { can, cheapestPlanWith, nextAllowedUnit } from '@core/billing';
import { COURSES, dueReview, findUnit } from '@core/music';
import {
  Badges,
  DailyGoal,
  IconoDeUnidad,
  LearnPath,
  StartPicker,
  Tutor,
  enLetraAlEmpezar,
  useProgress,
} from '@features/learn';
import { useAccount } from '@state/account';
import { volverAVerElRecorrido } from '@state/recorrido';
import { estiloBoton } from '@ui/Button';
import { PlanLock } from '@ui/PlanLock';
import { WorkHeader } from '@ui/Screen';

/**
 * Aprender: el camino, y nada más.
 *
 * Antes esta pantalla era tres columnas —el temario, la unidad y el profesor— y eso
 * la convertía en un panel de control: se veía todo y no se estaba en nada. Ahora es
 * lo que dice ser, un camino, y cada cosa que se hace tiene su propia dirección:
 * `/aprender/una-unidad`, `/aprender/repaso`, `/profesor`. Se navega, no se mira.
 *
 * Una columna estrecha y centrada a propósito. El camino se lee de arriba abajo con
 * el pulgar, no en horizontal.
 */
export function PathScreen() {
  const router = useRouter();
  const { account, signedIn } = useAccount();
  const { progress, day, chooseStart } = useProgress();

  const repasa = can(account.plan, 'repaso');
  const pendientes = day === null ? 0 : dueReview(progress.review, day).length;
  const siguiente = nextAllowedUnit(progress, account.plan);
  const found = siguiente === null ? null : findUnit(siguiente);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* El número sale del temario: estaba escrito, y el temario crece. */}
      <WorkHeader
        title="Aprender"
        lead={`${enLetraAlEmpezar(COURSES.length)} cursos, y empiezas por donde quieras.`}
      />
      {/* En pantalla ancha, dos columnas: a la izquierda lo que se consulta —la
          meta, el botón de seguir y por dónde empiezas— y a la derecha el camino,
          que es lo que se recorre. Antes era una columna de 576 px centrada, así
          que en un portátil media pantalla era fondo vacío y había que desplazarse
          para ver lo que ya cabía.

          En estrecho se apila en el orden de siempre: primero la meta, porque lo
          primero que se mira al abrir es si hoy ya has hecho algo. */}
      {/* El hueco del final es el del muñeco (`HUECO_DEL_TUTOR`): flota abajo a la
          derecha, y sin él lo último de la columna quedaba siempre debajo de él,
          sin forma de desplazarlo a la vista. Son 10 % de la altura más lo que
          mide, no un `pb-24`: a 390 de ancho y 844 de alto no llegaba. En ancho el hueco lo lleva
          el camino, que es la columna sobre la que flota. */}
      <div className="grid min-h-0 grow grid-cols-1 overflow-y-auto pb-[calc(10dvh+4rem)] lg:grid-cols-[24rem_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden lg:pb-0 xl:grid-cols-[27rem_minmax(0,1fr)] min-[112rem]:grid-cols-[32rem_minmax(0,1fr)]">
        {/* La columna de la izquierda, un punto más clara que el camino.

            Estaban las dos sobre el mismo negro, separadas por una línea de un
            píxel: desde lejos, una pared. Con el tono se ve de un vistazo que a un
            lado está lo que se consulta y al otro lo que se recorre, que es lo que
            este proyecto ya dice de la profundidad. */}
        <div
          className="border-border lg:bg-surface flex flex-col lg:col-start-1 lg:row-start-1 lg:border-r"
          data-tour="aprender-hoy"
        >
          <DailyGoal
            progress={progress}
            day={day}
            onReview={repasa && pendientes > 0 ? () => router.push('/aprender/repaso') : null}
          />

          <div className="border-border flex flex-col gap-4 border-b px-3 py-4 lg:border-b-0">
            {/* **El botón de seguir, lo primero debajo de la meta.** Es lo que se
                pulsa nueve de cada diez veces que se abre esta pantalla, e iba
                tercero, detrás de «Empiezo por» y su explicación. Con
                `estiloBoton`, como toda acción: escrito a mano ya divergía del
                botón de la casa —otro relleno, sin el filo de luz— (adr/0142). */}
            {found !== null ? (
              <Link
                href={`/aprender/${found.unit.id}`}
                className={estiloBoton('primary', 'w-full')}
              >
                <span aria-hidden="true">
                  <IconoDeUnidad kind={found.unit.kind} />
                </span>
                {/* `grow` y alineado a la izquierda: la base del botón centra, y
                    dos renglones centrados en una barra ancha no se leen de un
                    vistazo. Sin `opacity-80`: sobre el latón del tema claro dejaba
                    la línea de arriba en 3,74:1. */}
                <span className="min-w-0 grow text-left">
                  <span className="block text-sm font-medium">
                    {found.course.year}º de{' '}
                    {found.course.grade === 'elemental' ? 'Elemental' : 'Profesional'} · seguir
                  </span>
                  <span className="block truncate">{found.unit.title}</span>
                </span>
              </Link>
            ) : (
              <div>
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

            <StartPicker progress={progress} plan={account.plan} onChange={chooseStart} />
          </div>
        </div>

        {/*
          El camino va **antes que las medallas** en el orden del documento: en un
          teléfono se lee meta, seguir, por dónde empiezas, **camino**, y lo que se
          mira de pasada al final. En ancho la izquierda se parte en dos filas y el
          camino ocupa las dos a su derecha.

          **Con el hueco del muñeco a la derecha también**, desde `lg`: flota
          sobre esta columna, y el título de una unidad que caía en el extremo del
          zigzag quedaba debajo de él. En ancho sobran los 84 px; en estrecho no, y
          ahí se apartan solo los renglones que se leen (`LearnPath`).
        */}
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:pr-[calc(4rem+1.25rem)] lg:pb-[calc(10dvh+4rem)]">
          <LearnPath
            progress={progress}
            plan={account.plan}
            day={day}
            active={siguiente}
            onPick={(unitId) => router.push(`/aprender/${unitId}`)}
          />
        </div>

        {/*
          **Las medallas, plegadas en una línea, y el recorrido al pie.** En ancho
          esta media columna se desplaza sola; apilado va después del camino.

          Las medallas iban abiertas en ancho —quince renglones con su cómo al
          lado del botón de seguir— y plegadas en estrecho, en dos copias. Ahora
          van plegadas siempre, en una sola (adr/0149).

          **El recorrido se vuelve a ver desde aquí**, y no desde la barra ni desde
          la cuenta: aprender es la pantalla por la que se empieza y la que está en
          la navegación con cualquier ancho. **Como enlace de texto al pie**, y no
          con forma de botón debajo del de seguir: se usa una vez, y ahí competía
          con la acción de la pantalla. Subrayado y con su alto de dedo, para que
          se vea que se pulsa. Lleva `data-recorrido` para que el foco vuelva
          aquí al acabar aunque la pantalla se haya vuelto a pintar.
        */}
        <div className="border-border lg:bg-surface flex flex-col gap-2 px-3 py-2 lg:col-start-1 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto lg:border-r">
          <Badges progress={progress} />
          <button
            type="button"
            onClick={volverAVerElRecorrido}
            data-recorrido="volver"
            className="text-text-muted hover:text-brass-bright decoration-border-strong hover:decoration-brass-bright min-h-tap self-start underline underline-offset-4 transition-colors"
          >
            Ver otra vez el recorrido
          </button>
        </div>
      </div>

      {/* En el camino no avisa de nada: está por si quieres preguntar algo antes
          de meterte en una unidad. */}
      <Tutor />
    </div>
  );
}
