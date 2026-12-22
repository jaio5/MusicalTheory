'use client';

import Link from 'next/link';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';

import { cheapestPlanWith, nextAllowedUnit, unitAccess } from '@core/billing';
import {
  empezarLeccion,
  escribeEnTonalidad,
  estaRedonda,
  findUnit,
  LECCIONES_POR_UNIDAD,
  leccionesDeLaUnidad,
  leccionesHechas,
  leccionYaPedida,
  MOMENTOS,
  NOMBRE_DEL_MOMENTO,
  pedirLaLeccion,
  retoDeLaUnidad,
  type Course,
  type EscribirLeccion,
  type LessonId,
  type Unit,
} from '@core/music';
import type { ResumenDeLaLeccion } from '@features/learn/Leccion';
import { retomar, useSitioGuardado } from '@features/learn/sitio-en-la-unidad';
import { useProgress, type LeccionCelebrada } from '@features/learn/use-progress';
import { BarraDeTonalidad } from '@features/wheel';
import { useAccount } from '@state/account';
import { useAvisosSonoros } from '@state/avisos-sonoros';
import { useNotacion } from '@state/notacion';
import {
  selectTonalidadParaAprender,
  TONALIDAD_DE_PARTIDA,
  useSessionStore,
} from '@state/session-store';
import { Button, estiloBoton } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { IconoAcierto, IconoCamino, IconoCandado } from '@ui/icons';
import { PlanLock } from '@ui/PlanLock';
import { Screen } from '@ui/Screen';
import { Vacio } from '@ui/Vacio';

import { useIrA } from './use-ir-a';

/**
 * **La lección llega aparte, y su final también.** Traen las piezas de los diez
 * tipos de ejercicio, el motor de tocar y la escena de la celebración: con la
 * pantalla viajarían también a quien llega a una unidad cerrada o sin plan
 * ([adr/0120](../../../docs/adr/0120-la-primera-visita-no-se-mueve-y-cada-pantalla-trae-lo-suyo.md)).
 * Se piden de su módulo y no del índice de `features/learn`, que lo traería todo.
 */
const Leccion = lazy(() =>
  import('@features/learn/Leccion').then((modulo) => ({ default: modulo.Leccion })),
);
const FinDeLeccion = lazy(() =>
  import('@features/learn/FinDeLeccion').then((modulo) => ({ default: modulo.FinDeLeccion })),
);
const RetoDeLaUnidad = lazy(() =>
  import('@features/learn/RetoDeLaUnidad').then((modulo) => ({ default: modulo.RetoDeLaUnidad })),
);

/** Lo que cambia al elegir otra tonalidad, dicho debajo de la rueda. */
const LO_QUE_CAMBIA: Readonly<Record<Unit['kind'], string>> = {
  theory: 'Cámbiala y las preguntas hablan de otras notas y otros acordes.',
  ear: 'Cámbiala y suena en otra, con sus notas y sus acordes.',
  play: 'Cámbiala y se toca desde otra tónica.',
  // No se ve: una práctica no enseña la barra, porque la tonalidad la pone su
  // curso (adr/0169). Está para que la tabla tenga todos los tipos.
  practica: 'Aquí la tonalidad la pone el curso.',
};

/** El sitio de lo que llega aparte, mientras llega: dicho, no un hueco. */
function Abriendo({ que }: { readonly que: string }) {
  return (
    <p role="status" className="text-text-muted p-4 text-center text-base">
      Abriendo {que}…
    </p>
  );
}

/**
 * La lección escrita de una unidad de teoría, que llega aparte.
 *
 * Con el temario entero en la pantalla, abrir una unidad —o llegar a una cerrada—
 * descargaba los generadores de todas las lecciones, 74 kB comprimidos. Ahora se
 * pide solo la suya, y solo si se puede entrar
 * ([adr/0199](../../../docs/adr/0199-la-unidad-pide-solo-su-leccion.md)).
 *
 * Devuelve quién la escribe; `null` si no hace falta ninguna —la unidad no es de
 * teoría o no se entra—, `'llegando'` mientras viaja y `'sin-red'` si el viaje
 * falló, con `otraVez` para volver a pedirla.
 */
function useLaLeccion(lesson: LessonId | null): {
  readonly escribir: EscribirLeccion | null | 'llegando' | 'sin-red';
  readonly otraVez: () => void;
} {
  // Lo que se guarda es el porqué de volver a pintar: la lección vive en la caché
  // de `a-pedir`, que solo crece, y se lee de ahí.
  const [fallida, setFallida] = useState<LessonId | null>(null);
  const [intentos, setIntentos] = useState(0);
  const [, setLlegada] = useState<LessonId | null>(null);
  const construir = lesson === null ? undefined : leccionYaPedida(lesson);

  useEffect(() => {
    if (lesson === null || leccionYaPedida(lesson) !== undefined) {
      return;
    }
    let vigente = true;
    pedirLaLeccion(lesson).then(
      () => vigente && setLlegada(lesson),
      () => vigente && setFallida(lesson),
    );
    return () => {
      vigente = false;
    };
  }, [lesson, intentos]);

  const escribir = useMemo<EscribirLeccion | undefined>(
    () => (construir === undefined ? undefined : (_id, tonic, mode) => construir(tonic, mode)),
    [construir],
  );

  return {
    escribir:
      lesson === null
        ? null
        : escribir !== undefined
          ? escribir
          : fallida === lesson
            ? 'sin-red'
            : 'llegando',
    otraVez: () => {
      setFallida(null);
      setIntentos((cuantos) => cuantos + 1);
    },
  };
}

/**
 * Una unidad, a pantalla completa y con su propia dirección: **sus tres
 * lecciones, una cada vez**
 * ([adr/0161](../../../docs/adr/0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md)).
 *
 * Con dirección propia se puede enlazar, volver atrás con el botón del navegador y
 * dejarla a medias sin perder el sitio. Y sobre todo: mientras se contesta no hay
 * nada más en pantalla, que es la mitad de por qué esto funciona.
 *
 * Aquí se decide si se puede entrar; lo de dentro es `UnidadPorLecciones`.
 */
export function UnitScreen({ unitId }: { readonly unitId: string }) {
  const { account, signedIn } = useAccount();
  const avance = useProgress();
  const { progress } = avance;

  const found = findUnit(unitId);
  const acceso = unitAccess(progress, account.plan, unitId);
  const entra = acceso === 'abierta' || acceso === 'hecha';
  const { escribir, otraVez } = useLaLeccion(
    entra && found?.unit.kind === 'theory' ? found.unit.lesson : null,
  );

  // La página ya contesta 404 a una unidad que no está en el temario; esto queda
  // para la pantalla montada suelta, que no sabe de dónde le llega el nombre.
  if (found === null) {
    return (
      <Marco titulo="Esta unidad no existe">
        {/* Con la salida escrita como botón: decir «vuelve al camino» y dejar la
            vuelta en el enlace pequeño de arriba era pedir sin ofrecer. */}
        <Vacio
          icono={<IconoCamino />}
          titulo="No está en el temario"
          accion={
            <Link href="/aprender" className={estiloBoton('primary')}>
              Volver al camino
            </Link>
          }
        >
          Puede que se haya renombrado o retirado.
        </Vacio>
      </Marco>
    );
  }

  if (acceso === 'por-plan') {
    return (
      <Marco titulo={found.unit.title}>
        <p className="text-text-muted max-w-prose text-base">
          Es del Grado Profesional, que va con plan. Los cuatro cursos del Elemental son gratis.
        </p>
        <div className="mt-4 max-w-prose">
          <PlanLock
            needed={cheapestPlanWith('grado-profesional')}
            what="El Grado Profesional"
            signedIn={signedIn}
          />
        </div>
      </Marco>
    );
  }

  if (acceso === 'por-temario') {
    // La que toca es la primera abierta y sin hacer desde tu punto de partida:
    // la misma que ofrece el botón de seguir del camino.
    const laQueToca = nextAllowedUnit(progress, account.plan);
    return (
      <Marco titulo={found.unit.title}>
        <Vacio
          icono={<IconoCandado />}
          titulo="Todavía no está abierta"
          accion={
            <div className="flex flex-wrap justify-center gap-2">
              {/* v8 ignore next 5 -- si esta está cerrada es que falta alguna antes: la que toca existe */}
              {laQueToca !== null && (
                <Link href={`/aprender/${laQueToca}`} className={estiloBoton('primary')}>
                  Ir a la que toca
                </Link>
              )}
              {/* Con `#ajustes`: el camino abre la hoja donde se cambia (adr/0203). */}
              <Link href="/aprender#ajustes" className={estiloBoton('quiet')}>
                Cambiar el punto de partida
              </Link>
            </div>
          }
        >
          Se abre al terminar la anterior, o cambiando tu punto de partida en el camino.
        </Vacio>
      </Marco>
    );
  }

  // Hasta leer el avance no se sabe qué lección toca: empezar por la primera y
  // saltar a la tercera al hidratar era enseñar una lección que no era.
  if (!avance.loaded || escribir === 'llegando') {
    return <Abriendo que="la unidad" />;
  }

  if (escribir === 'sin-red') {
    return (
      <Marco titulo={found.unit.title}>
        <Vacio
          icono={<IconoCamino />}
          titulo="No ha llegado la lección"
          accion={
            <Button variant="primary" onClick={otraVez}>
              Volver a intentarlo
            </Button>
          }
        >
          Se pide al abrir la unidad, y no ha llegado. Comprueba la conexión.
        </Vacio>
      </Marco>
    );
  }

  // `key`: otra unidad es otra unidad, aunque la pantalla siga montada al ir de
  // una a otra. Sin ella se heredaban la lección y el paso de la anterior.
  return (
    <UnidadPorLecciones
      key={unitId}
      unit={found.unit}
      course={found.course}
      avance={avance}
      escribir={escribir}
    />
  );
}

/** Lo que se está viendo: una lección, el final de la que se acaba de hacer o el reto. */
type Fase =
  | { readonly es: 'leccion' }
  | { readonly es: 'reto' }
  | {
      readonly es: 'fin';
      readonly resumen: ResumenDeLaLeccion;
      readonly celebrada: LeccionCelebrada | null;
    };

/**
 * Las tres lecciones de una unidad, y el final de cada una.
 *
 * Se entra en la que toca —la primera sin hacer— o en la que se dejó a medias en
 * esta pestaña (adr/0123). Con la unidad hecha se entra por la primera, y
 * cualquiera de las hechas se puede rehacer desde las muescas de arriba.
 *
 * La tonalidad está aquí porque casi todo se genera con los acordes de la
 * tonalidad en la que estés. En una barra que se despliega y **sin pedirla**:
 * mientras no elijas una, la unidad va en Do mayor (`TONALIDAD_DE_PARTIDA`,
 * [adr/0109](../../../docs/adr/0109-lo-que-se-da-por-hecho-al-empezar.md)). Y
 * solo donde la unidad escribe en ella (`escribeEnTonalidad`, adr/0146).
 * Cambiarla a mitad rehace la lección en la nueva **por el mismo paso**: lo
 * guardado son posiciones, no textos.
 */
function UnidadPorLecciones({
  unit,
  course,
  avance,
  escribir,
}: {
  readonly unit: Unit;
  readonly course: Course;
  readonly avance: ReturnType<typeof useProgress>;
  /** La lección escrita, si la unidad es de teoría (`useLaLeccion`). */
  readonly escribir: EscribirLeccion | null;
}) {
  const irA = useIrA();
  const { account } = useAccount();
  const { progress, day, completarLeccion, redondear, miss } = avance;
  const avisos = useAvisosSonoros();
  const notacion = useNotacion();
  const tonalidad = useSessionStore(selectTonalidadParaAprender);
  const sitio = useSitioGuardado(unit.id);
  const hechas = leccionesHechas(progress, unit.id);
  /** La última que se puede abrir: la que toca, o la tercera con la unidad hecha. */
  const abierta = Math.min(hechas, LECCIONES_POR_UNIDAD - 1);

  // La de partida: la que se dejó a medias si sigue abierta, o la que toca.
  const [numero, setNumero] = useState(() =>
    sitio !== null && sitio.leccion <= abierta
      ? sitio.leccion
      : hechas >= LECCIONES_POR_UNIDAD
        ? 0
        : abierta,
  );
  const [fase, setFase] = useState<Fase>({ es: 'leccion' });
  // Cada vez que se empieza una lección es otra: «Repetirla» la monta de cero.
  const [intento, setIntento] = useState(0);
  /**
   * Si la rueda está abierta tapando la lección.
   *
   * La barra flota sobre el paso, así que abierta lo tapa: verlo no se ve, pero
   * seguía recibiendo el foco, y el tabulador caía en botones que no se veían
   * (WCAG 2.4.11). Mientras dura, lo de abajo va `inert`, como en componer.
   */
  const [tapado, setTapado] = useState(false);

  const lecciones = useMemo(
    () => leccionesDeLaUnidad(unit, tonalidad.tonic, tonalidad.mode, escribir),
    [unit, tonalidad, escribir],
  );
  const leccion = lecciones[numero]!;
  const unidadHecha = hechas >= LECCIONES_POR_UNIDAD;
  const redonda = estaRedonda(progress, unit.id);

  function abrir(otra: number): void {
    setNumero(otra);
    setIntento((cuantos) => cuantos + 1);
    setFase({ es: 'leccion' });
  }

  function terminada(resumen: ResumenDeLaLeccion): void {
    const celebrada = resumen.completa
      ? completarLeccion(unit.id, numero, resumen.sinFallos)
      : null;
    // Desde la pulsación que acaba la lección, que es la que deja sonar.
    if (resumen.completa) {
      void (celebrada?.unidadCerrada
        ? avisos.unidadCerrada(tonalidad.tonic)
        : avisos.leccionHecha(tonalidad.tonic));
    }
    setFase({ es: 'fin', resumen, celebrada });
  }

  // El reto, con la unidad hecha: sus preguntas del tirón (adr/0258).
  if (fase.es === 'reto') {
    return (
      <Suspense fallback={<Abriendo que="el reto" />}>
        <RetoDeLaUnidad
          titulo={unit.title}
          pasos={retoDeLaUnidad(lecciones)}
          tonic={tonalidad.tonic}
          mode={tonalidad.mode}
          yaRedonda={redonda}
          onGanado={() => redondear(unit.id)}
          onSeguir={() => irA('/aprender')}
          onSalir={() => setFase({ es: 'leccion' })}
        />
      </Suspense>
    );
  }

  if (fase.es === 'fin') {
    const ultima = numero >= LECCIONES_POR_UNIDAD - 1;
    return (
      <div className="flex h-full min-h-0 flex-col overflow-y-auto">
        <Suspense fallback={<Abriendo que="el final" />}>
          <FinDeLeccion
            unit={unit}
            course={course}
            numero={numero}
            completa={fase.resumen.completa}
            celebrada={fase.celebrada}
            aLaPrimera={fase.resumen.aLaPrimera}
            ejercicios={fase.resumen.ejercicios}
            progress={progress}
            day={day}
            continuar={
              ultima
                ? 'Siguiente unidad'
                : `Seguir con ${NOMBRE_DEL_MOMENTO[MOMENTOS[numero + 1]!]}`
            }
            onContinuar={() => {
              if (!ultima) {
                abrir(numero + 1);
                return;
              }
              const siguiente = nextAllowedUnit(progress, account.plan);
              irA(siguiente === null ? '/aprender' : `/aprender/${siguiente}`);
            }}
            onRepetir={() => abrir(numero)}
            // Se ofrece al cerrar la unidad, y mientras no esté redonda.
            {...(ultima && unidadHecha && !redonda
              ? { onReto: () => setFase({ es: 'reto' }) }
              : {})}
          />
        </Suspense>
      </div>
    );
  }

  // Retomada solo si lo guardado es de esta lección.
  const inicial =
    sitio !== null && sitio.leccion === numero
      ? retomar(leccion.pasos, sitio)
      : empezarLeccion(leccion);

  return (
    <Suspense fallback={<Abriendo que="la lección" />}>
      <Leccion
        // Otra tonalidad es otra lista de pasos: se rehace por el mismo sitio.
        key={`${numero}|${intento}|${tonalidad.tonic}|${tonalidad.mode}`}
        unitId={unit.id}
        leccion={leccion}
        inicial={inicial}
        tonalidad={tonalidad}
        notacion={notacion}
        tapado={tapado}
        // Se apunta con plan y sin él: sin plan queda en este navegador, esperando
        // en el repaso, que es lo que se cobra (decidido el 21 de diciembre de 2026).
        onFallo={miss}
        onTerminada={terminada}
        titulo={unit.title}
        encabezado={
          <MuescasDeLaUnidad
            numero={numero}
            hechas={hechas}
            abierta={abierta}
            onAbrir={abrir}
            {...(unidadHecha ? { reto: { redonda, onAbrir: () => setFase({ es: 'reto' }) } } : {})}
          />
        }
        {...(escribeEnTonalidad(unit)
          ? {
              debajo: (
                <BarraDeTonalidad
                  className="shrink-0"
                  onAbrirse={setTapado}
                  dePartida={TONALIDAD_DE_PARTIDA}
                >
                  <p className="text-text-muted max-w-prose text-center text-base">
                    {LO_QUE_CAMBIA[unit.kind]}
                  </p>
                </BarraDeTonalidad>
              ),
            }
          : {})}
      />
    </Suspense>
  );
}

/**
 * Las tres lecciones de la unidad, como tres muescas: hecha, la de ahora o por
 * hacer. **Las hechas y la que toca se pulsan** para ir a ellas; la que aún no
 * toca no, y no se pinta como botón (ESTILO, «lo que no se puede hacer no se
 * ve»: adr/0145). **Con la unidad hecha sale además su reto**, que es donde se
 * vuelve a por él (adr/0258).
 */
function MuescasDeLaUnidad({
  numero,
  hechas,
  abierta,
  onAbrir,
  reto,
}: {
  readonly numero: number;
  readonly hechas: number;
  readonly abierta: number;
  readonly onAbrir: (numero: number) => void;
  /** El reto de la unidad, si está hecha: si ya se ganó y cómo se abre. */
  readonly reto?: { readonly redonda: boolean; readonly onAbrir: () => void };
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <ol aria-label="Lecciones de la unidad" className="flex items-center gap-1">
        {MOMENTOS.map((momento, indice) => {
          const hecha = indice < hechas;
          const nombre = NOMBRE_DEL_MOMENTO[momento];
          const contenido = (
            <>
              {hecha && <IconoAcierto />}
              {nombre}
              {hecha && <span className="sr-only">, hecha</span>}
            </>
          );
          return (
            <li key={momento} aria-current={indice === numero ? 'step' : undefined}>
              {indice <= abierta && indice !== numero ? (
                <Chip tone="quiet" tamano="compacto" onClick={() => onAbrir(indice)}>
                  {contenido}
                </Chip>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-base [&_svg]:size-4 ${
                    indice === numero ? 'text-text piloto font-medium' : 'text-text-muted'
                  }`}
                >
                  {contenido}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {reto !== undefined && (
        <Chip tone="quiet" tamano="compacto" onClick={reto.onAbrir}>
          {reto.redonda && <IconoAcierto />}
          Reto
          {reto.redonda && <span className="sr-only">, ganado</span>}
        </Chip>
      )}
    </div>
  );
}

/**
 * El marco de las pantallas de «aquí no puedes entrar»: el de todas —`ui/Screen`—,
 * con la vuelta al camino arriba.
 */
function Marco({
  titulo,
  children,
}: {
  readonly titulo: string;
  readonly children: React.ReactNode;
}) {
  return (
    <Screen
      title={titulo}
      cabecera="compacta"
      back={{ href: '/aprender', label: 'Camino' }}
      ancho="lectura"
    >
      {children}
    </Screen>
  );
}
