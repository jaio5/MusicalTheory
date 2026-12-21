'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { can, cheapestPlanWith, needsPlanMessage } from '@core/billing';
import { dueReview, posicionesDeLaUnidad, type Progress } from '@core/music';
import { ComoFuncionaElRepaso, LaColaDeHoy } from '@features/learn/ComoFuncionaElRepaso';
import { FinDeLaPractica } from '@features/learn/FinDeLaPractica';
import { POR_TANDA, ReviewSession, tandaDelRepaso } from '@features/learn/ReviewSession';
import { resumenDePasos, type FinDeLaSesion } from '@features/learn/SesionDePasos';
import { useProgress } from '@features/learn/use-progress';
import { BarraDeTonalidad } from '@features/wheel';
import { useAccount } from '@state/account';
import {
  selectTonalidadParaAprender,
  TONALIDAD_DE_PARTIDA,
  useSessionStore,
} from '@state/session-store';
import { Button, estiloBoton } from '@ui/Button';
import { Mascota } from '@ui/Mascota';
import { PlansLink } from '@ui/PlansLink';
import { Screen, WorkHeader } from '@ui/Screen';
import { Vacio } from '@ui/Vacio';

import { useIrA } from './use-ir-a';

/**
 * El repaso, en su propia pantalla, hecho como una lección más.
 *
 * Propia porque es una sesión con principio y final: se ve qué vuelve hoy, se
 * empieza, se contesta una tanda con la barra y la hoja de respuesta de la
 * lección, y al final se cuenta lo ganado como en una lección hecha. **No pide
 * tonalidad**: va en la de la unidad o en Do mayor de partida, con la barra
 * plegada arriba para quien quiera otra (adr/0109, adr/0164). La rueda a
 * pantalla completa y los cuatro botones de tonalidad que salían antes de empezar
 * se han ido.
 *
 * Con plan, **la cola espaciada de verdad** (adr/0162): lo que toca hoy, sin pasar
 * del tope diario, en tandas de ocho. Sin plan, el aviso del plan, y la salida
 * gratis: la práctica del día.
 */
export function ReviewScreen() {
  const irA = useIrA();
  const tonalidad = useSessionStore(selectTonalidadParaAprender);
  const { account } = useAccount();
  const {
    progress,
    loaded,
    day,
    celebration,
    dismissCelebration,
    hit,
    miss,
    finishReview,
    soltarLoMuerto,
  } = useProgress();
  const [haciendo, setHaciendo] = useState(false);
  // Cada tanda es una sesión nueva: el número es su `key`.
  const [tanda, setTanda] = useState(0);
  const [fin, setFin] = useState<FinDeLaSesion | null>(null);
  const [tapadoPorLaRueda, setTapadoPorLaRueda] = useState(false);

  /*
    **Al entrar, la cola suelta lo que ya no se puede preguntar.** Una lección que
    se reescribe puede quedarse con menos preguntas, y lo fallado en una que ya no
    existe seguía contando como pendiente en el camino y aquí, sin poder acertarse
    nunca. El servidor lo suelta al guardar; el navegador no puede al leer el
    avance, porque contar las preguntas trae el temario entero. Esta pantalla ya lo
    trae, así que lo hace ella, una vez con el avance leído.
  */
  useEffect(() => {
    if (loaded) {
      soltarLoMuerto(posicionesDeLaUnidad);
    }
  }, [loaded, soltarLoMuerto]);

  if (!can(account.plan, 'repaso')) {
    return <SinPlan progress={progress} day={day} />;
  }

  const volver = () => irA('/aprender');
  const { tonic, mode } = tonalidad;

  if (fin !== null && celebration !== null && celebration.unitId === 'repaso' && day !== null) {
    // Recontada con el avance de ahora: lo acertado ya ha salido de hoy.
    const otra = tandaDelRepaso(progress, day, tonic, mode);
    const quedan = otra.pasos.length + otra.quedan;
    return (
      <FinDeLaPractica
        titulo="Repaso hecho"
        celebration={celebration}
        fin={fin}
        progress={progress}
        day={day}
        tonic={tonic}
        acciones={
          <>
            {quedan > 0 && (
              <Button
                onClick={() => {
                  dismissCelebration();
                  setFin(null);
                  setTanda(tanda + 1);
                  setHaciendo(true);
                }}
              >
                Otra tanda · {Math.min(quedan, POR_TANDA)} más
              </Button>
            )}
            <Button
              variant={quedan > 0 ? 'quiet' : 'primary'}
              onClick={() => {
                dismissCelebration();
                volver();
              }}
            >
              Volver al camino
            </Button>
          </>
        }
      />
    );
  }

  if (haciendo && day !== null) {
    return (
      <ReviewSession
        key={tanda}
        progress={progress}
        day={day}
        tonic={tonic}
        mode={mode}
        onHit={hit}
        onMiss={miss}
        onDone={(lo, cleared) => {
          setFin(lo);
          setHaciendo(false);
          finishReview(cleared);
        }}
        onLeave={volver}
      />
    );
  }

  const deHoy = day === null ? null : tandaDelRepaso(progress, day, tonic, mode);
  const cuantas = deHoy === null ? 0 : deHoy.pasos.length + deHoy.quedan;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WorkHeader
        title="Repaso"
        lead="Lo que fallaste, otra vez y con otros acordes."
        back={{ href: '/aprender', label: 'Camino' }}
      />
      <BarraDeTonalidad
        className="border-border bg-surface shrink-0 border-b px-4"
        onAbrirse={setTapadoPorLaRueda}
        dePartida={TONALIDAD_DE_PARTIDA}
      >
        <p className="text-text-muted max-w-prose text-center text-base">
          Cámbiala y las mismas preguntas hablan de otros acordes.
        </p>
      </BarraDeTonalidad>

      <div
        className="flex min-h-0 grow overflow-y-auto inert:opacity-50 inert:saturate-50"
        inert={tapadoPorLaRueda}
      >
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 p-4 lg:flex-row lg:gap-16 lg:py-10">
          <div className="flex min-w-0 grow flex-col gap-8">
            {deHoy === null ? (
              // El día se lee después de pintar, igual que el avance. Un instante.
              <p className="text-text-muted">Un momento...</p>
            ) : cuantas === 0 ? (
              <Vacio
                icono={<Mascota gesto="contenta" decorativa className="size-16" />}
                titulo="Nada que repasar hoy"
                accion={
                  <Link href="/aprender/practica" className={estiloBoton('primary')}>
                    Práctica del día
                  </Link>
                }
              >
                Lo que falles en una lección volverá aquí.
              </Vacio>
            ) : (
              <>
                <div className="flex flex-col items-start gap-4">
                  <p className="text-fluid-subtitle text-text">
                    {cuantas === 1 ? 'Hoy vuelve 1 pregunta' : `Hoy vuelven ${cuantas} preguntas`}
                  </p>
                  <p className="text-text-muted max-w-prose">
                    {resumenDePasos(deHoy.pasos)}
                    {deHoy.quedan > 0 ? `, en tandas de ${POR_TANDA}.` : '.'} Lo fallado vuelve al
                    final hasta que lo aciertes.
                  </p>
                  <Button
                    className="w-full sm:w-auto sm:min-w-48"
                    onClick={() => setHaciendo(true)}
                  >
                    Empezar
                  </Button>
                </div>
                <LaColaDeHoy progress={progress} day={day} />
              </>
            )}
          </div>
          <aside
            aria-label="Lo que acompaña al repaso"
            className="flex shrink-0 flex-col gap-8 lg:w-80"
          >
            <ComoFuncionaElRepaso />
          </aside>
        </div>
      </div>
    </div>
  );
}

/**
 * Sin plan: lo que cuesta, la salida gratis y cómo funciona.
 *
 * **Y dice la verdad.** Sin plan la unidad no apunta lo fallado (`UnitScreen`, y
 * lo fijan sus pruebas); lo que sí puede haber es una cola de antes —de cuando
 * hubo plan, o traída de la cuenta—, y esa se cuenta. **La práctica del día es
 * gratis** con lo hecho (adr/0162), y se ofrece aquí: quien llega al candado
 * buscando repasar tiene dónde hacerlo hoy.
 */
function SinPlan({ progress, day }: { readonly progress: Progress; readonly day: string | null }) {
  const esperando = day === null ? 0 : dueReview(progress.review, day).length;
  return (
    <Screen
      cabecera="compacta"
      title="El repaso va con plan"
      lead="Lo que fallas vuelve espaciado, hasta que lo aciertas."
      back={{ href: '/aprender', label: 'Camino' }}
      ancho="lectura"
    >
      <div className="flex max-w-prose flex-col gap-10">
        <div className="flex flex-col items-start gap-3">
          <p className="text-text">
            {needsPlanMessage(cheapestPlanWith('repaso'), 'El repaso de lo que fallaste')} Sin plan,
            fallar se explica igual, pero la pregunta no se apunta.
          </p>
          {esperando > 0 && (
            <p className="text-text">
              Aun así,{' '}
              <span className="text-brass-bright tabular-nums">
                {esperando === 1 ? 'hay 1 pregunta' : `hay ${esperando} preguntas`}
              </span>{' '}
              esperando en tu cola de antes.
            </p>
          )}
          <PlansLink label="Ver los planes" />
        </div>
        <div className="flex flex-col items-start gap-3">
          <h2 className="titulo-apartado text-text">Gratis: la práctica del día</h2>
          <p className="text-text">
            Cinco minutos con lo que ya has terminado: oído, leer y un poco de guitarra.
          </p>
          <Link href="/aprender/practica" className={estiloBoton('quiet')}>
            Ir a la práctica del día
          </Link>
        </div>
        <ComoFuncionaElRepaso />
        <LaColaDeHoy progress={progress} day={day} />
      </div>
    </Screen>
  );
}
