'use client';

import Link from 'next/link';
import { useState } from 'react';

import { can } from '@core/billing';
import {
  COURSES,
  FAMILIAS_DE_OIDO,
  familiasDeOidoHechas,
  practicaDelDia,
  practicaDeOido,
  repasoDeHoy,
  repasoDelCurso,
  REVIEW_XP,
  type FamiliaDeOido,
  type Practica,
} from '@core/music';
import { FinDeLaPractica } from '@features/learn/FinDeLaPractica';
import { resumenDePasos, SesionDePasos, type FinDeLaSesion } from '@features/learn/SesionDePasos';
import { useProgress } from '@features/learn/use-progress';
import { BarraDeTonalidad } from '@features/wheel';
import { useAccount } from '@state/account';
import {
  selectTonalidadParaAprender,
  TONALIDAD_DE_PARTIDA,
  useSessionStore,
} from '@state/session-store';
import { Button, estiloBoton } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { IconoCamino } from '@ui/icons';
import { WorkHeader } from '@ui/Screen';
import { Vacio } from '@ui/Vacio';

import { useIrA } from './use-ir-a';

/**
 * La práctica del día, y el repaso de un curso con `?curso=…`: **gratis**, con lo
 * que ya has hecho (adr/0162).
 *
 * Cinco minutos que se construyen solos para el día que no toca avanzar: oído,
 * leer en el pentagrama y un tramo con la guitarra, de las unidades terminadas.
 * Los arma el dominio (`practicaDelDia`, `repasoDelCurso`); aquí se pintan como
 * una lección más (`SesionDePasos`) y al acabar cuentan como un repaso: XP de
 * repaso y la racha.
 *
 * **Con plan, delante va la cola guardada** de lo que toca hoy, y sus aciertos y
 * fallos se apuntan como en el repaso. Sin plan no se apunta nada, igual que en
 * una unidad: fallar se explica igual. **El repaso del curso no examina ni coloca
 * a nadie**: no suspende, no abre ni cierra nada, y no lleva la cola.
 *
 * **Con `?solo=oido`, solo escuchar** (adr/0217): las unidades de oído hechas,
 * sin la cola, con «Otra distinta» para sacar otra el mismo día. Cuenta igual:
 * la misma XP de repaso y la misma racha.
 *
 * Sin nada hecho no hay con qué construirla, y se dice así, con la salida al
 * camino. El porqué de que no lleve `loading` propio, en adr/0120.
 */
export function PracticaScreen({
  cursoId = null,
  soloOido = false,
}: {
  readonly cursoId?: string | null;
  readonly soloOido?: boolean;
}) {
  const irA = useIrA();
  const tonalidad = useSessionStore(selectTonalidadParaAprender);
  const { account } = useAccount();
  const { progress, day, celebration, dismissCelebration, hit, miss, finishReview } = useProgress();
  // Congelada al empezar: el avance cambia con cada acierto, y la práctica no
  // puede rehacerse debajo de quien la está contestando.
  const [haciendo, setHaciendo] = useState<Practica | null>(null);
  const [fin, setFin] = useState<FinDeLaSesion | null>(null);
  const [tapadoPorLaRueda, setTapadoPorLaRueda] = useState(false);
  /** Cuántas veces se ha pedido otra práctica de oído: cada una sale distinta. */
  const [ronda, setRonda] = useState(0);
  /** De qué se practica el oído: nulo es mezclado, que es como sale sin elegir (adr/0223). */
  const [familia, setFamilia] = useState<FamiliaDeOido | null>(null);

  // Solo oído manda sobre el curso: son dos direcciones, y esta no lleva curso.
  const curso =
    cursoId === null || soloOido ? undefined : COURSES.find((uno) => uno.id === cursoId);
  const repasa = can(account.plan, 'repaso');
  const { tonic, mode } = tonalidad;
  const volver = () => irA('/aprender');
  const titulo = soloOido
    ? 'Práctica de oído'
    : curso === undefined
      ? 'Práctica del día'
      : 'Repaso del curso';
  const tituloHecho = soloOido
    ? 'Práctica de oído hecha'
    : curso === undefined
      ? 'Práctica hecha'
      : 'Repaso del curso hecho';

  if (fin !== null && celebration !== null && celebration.unitId === 'repaso' && day !== null) {
    return (
      <FinDeLaPractica
        titulo={tituloHecho}
        celebration={celebration}
        fin={fin}
        progress={progress}
        day={day}
        tonic={tonic}
        acciones={
          <Button
            onClick={() => {
              dismissCelebration();
              volver();
            }}
          >
            Volver al camino
          </Button>
        }
      />
    );
  }

  if (haciendo !== null) {
    return (
      <SesionDePasos
        pasos={haciendo.pasos}
        tonic={tonic}
        mode={mode}
        {...(repasa
          ? {
              onAcierto: (origen) => hit(origen.unitId, origen.index),
              onFallo: (origen) => miss(origen.unitId, origen.index),
            }
          : {})}
        onTerminar={(lo) => {
          setFin(lo);
          setHaciendo(null);
          // Practicar no deja la cola al día: eso lo dice el repaso.
          finishReview(false);
        }}
        onSalir={volver}
      />
    );
  }

  // La cola va delante solo con plan, y nunca en el repaso de un curso.
  const cola =
    day !== null && repasa && curso === undefined && !soloOido
      ? repasoDeHoy(progress.review, day)
      : [];
  const familias = familiasDeOidoHechas(progress);
  const practica =
    day === null
      ? null
      : soloOido
        ? practicaDeOido(progress, day, tonic, mode, ronda, familia)
        : curso === undefined
          ? practicaDelDia(progress, day, tonic, mode, cola)
          : repasoDelCurso(progress, curso.id, day, tonic, mode);
  const deLaCola =
    practica === null
      ? 0
      : practica.pasos.filter((paso) =>
          cola.some(
            (item) => item.unitId === paso.origen?.unitId && item.index === paso.origen.index,
          ),
        ).length;
  const nombreDelCurso =
    curso === undefined
      ? ''
      : `${curso.year}º de ${curso.grade === 'elemental' ? 'Elemental' : 'Profesional'}`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WorkHeader
        title={titulo}
        lead={
          soloOido
            ? 'Solo escuchar, con lo que ya sabes.'
            : curso === undefined
              ? 'Cinco minutos con lo que ya sabes.'
              : `Todo lo de ${nombreDelCurso}, mezclado.`
        }
        back={{ href: '/aprender', label: 'Camino' }}
      />
      <BarraDeTonalidad
        className="border-border bg-surface shrink-0 border-b px-4"
        onAbrirse={setTapadoPorLaRueda}
        dePartida={TONALIDAD_DE_PARTIDA}
      >
        <p className="text-text-muted max-w-prose text-center text-base">
          Cámbiala y los mismos pasos suenan y se escriben en otra.
        </p>
      </BarraDeTonalidad>

      <div
        className="flex min-h-0 grow overflow-y-auto inert:opacity-50 inert:saturate-50"
        inert={tapadoPorLaRueda}
      >
        <div className="mx-auto my-auto flex w-full max-w-160 flex-col gap-8 p-4 lg:py-10">
          {day === null ? (
            <p className="text-text-muted">Un momento...</p>
          ) : practica === null ? (
            <Vacio
              icono={<IconoCamino />}
              titulo={
                soloOido
                  ? 'Todavía no hay oído con qué practicar'
                  : curso === undefined
                    ? 'Todavía no hay con qué practicar'
                    : `Nada hecho de ${nombreDelCurso} todavía`
              }
              accion={
                <Link href="/aprender" className={estiloBoton('primary')}>
                  Ir al camino
                </Link>
              }
            >
              {soloOido
                ? 'Se hace con las unidades de oído que termines: en cuanto acabes una, aquí se practica.'
                : 'Se hace con las unidades que termines: en cuanto acabes una, aquí hay práctica.'}
            </Vacio>
          ) : (
            <div className="flex flex-col items-start gap-4">
              {curso !== undefined && (
                <p className="text-brass-bright">
                  {nombreDelCurso} · {curso.title}
                </p>
              )}
              <p className="text-fluid-subtitle text-text">
                {practica.pasos.length} pasos: {resumenDePasos(practica.pasos)}.
              </p>
              <p className="text-text-muted max-w-prose">
                {deLaCola > 0 &&
                  `Delante, ${deLaCola === 1 ? '1 pregunta' : `${deLaCola} preguntas`} de tu repaso. `}
                {soloOido
                  ? 'Solo de oído: elegir o escribir lo que suena.'
                  : curso === undefined
                    ? 'Hoy sale esta; mañana, otra.'
                    : 'No examina ni coloca: es para volver sobre lo hecho.'}{' '}
                Da {REVIEW_XP} XP y cuenta para la racha.
              </p>
              {/*
                **Solo con dos familias hechas o más** (adr/0223): con una sola,
                elegirla es lo mismo que no elegir, y sería un mando que no hace nada.
              */}
              {soloOido && familias.length > 1 && (
                <div role="group" aria-label="Qué practicar" className="flex flex-wrap gap-2">
                  <Chip pressed={familia === null} onClick={() => setFamilia(null)}>
                    Todo
                  </Chip>
                  {FAMILIAS_DE_OIDO.filter((una) => familias.includes(una.id)).map((una) => (
                    <Chip
                      key={una.id}
                      pressed={familia === una.id}
                      onClick={() => setFamilia(una.id)}
                    >
                      {una.nombre}
                    </Chip>
                  ))}
                </div>
              )}
              <Button
                className="w-full sm:w-auto sm:min-w-48"
                onClick={() => setHaciendo(practica)}
              >
                Empezar
              </Button>
              {soloOido ? (
                <div className="flex flex-wrap gap-2">
                  <Button variant="quiet" onClick={() => setRonda(ronda + 1)}>
                    Otra distinta
                  </Button>
                  <Link href="/aprender/practica" className={estiloBoton('quiet')}>
                    La práctica del día
                  </Link>
                </div>
              ) : (
                curso === undefined && (
                  <Link href="/aprender/practica?solo=oido" className={estiloBoton('quiet')}>
                    Solo oído
                  </Link>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
