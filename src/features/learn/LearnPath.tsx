'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';

import {
  cheapestPlanWith,
  isCourseIncluded,
  unitAccess,
  type PlanId,
  type UnitAccess,
} from '@core/billing';
import {
  ASIGNATURAS,
  COURSES,
  DESTREZAS,
  GRADES,
  LECCIONES_POR_UNIDAD,
  enNotacion,
  findUnit,
  isUnitCracked,
  estaRedonda,
  isUnitDone,
  leccionesHechas,
  nextUnit,
  porAsignatura,
  resumenDe,
  type Course,
  type Progress,
  type Unit,
} from '@core/music';
import { useNotacion } from '@state/notacion';
import { Button } from '@ui/Button';
import { Disclosure } from '@ui/Disclosure';
import { IconoAcierto, IconoCofre, IconoGrieta, IconoLlave } from '@ui/icons';
import { prefersReducedMotion } from '@ui/motion';
import { PlansLink } from '@ui/PlansLink';
import { ProgressRing } from '@ui/ProgressRing';
import { Segmentado } from '@ui/Segmentado';
import { Viñeta } from '@ui/Vineta';

import { FormaDeAsignatura, FormaDelNodo, type EstadoDelNodo } from './FormaDelNodo';
import { IconoDeUnidad, NOMBRE_DEL_TIPO, cuantasHechas, tipoDe } from './TipoDeUnidad';

/**
 * El plan que abre el Grado Profesional, por su nombre de verdad.
 *
 * Lo decía el `title` de cada nodo con un nombre escrito a mano —«Estudiante»— que
 * ya no existe: los planes son Gratis, Básico y Medio. Sale de `core/billing`, así
 * que un renombrado no lo deja mintiendo otra vez. Siempre hay uno: es la
 * definición de la tabla de planes.
 */
const PLAN_DEL_PROFESIONAL = cheapestPlanWith('grado-profesional')!.name;

/**
 * Dónde cae el centro de cada nodo del zigzag: un tanto por ciento del ancho de la
 * fila y la mitad del nodo, que en el de «aquí» es mayor.
 *
 * **Más abierto que antes** (0, 14, 26, 14): el camino se leía como una lista con
 * los nodos un poco torcidos, no como un recorrido. A 390 px el extremo cae a 130
 * px del borde y al título le quedan 160 para dos renglones; en ancho lo abre más
 * `--amplitud`, que pone la caja del camino: 1 hasta 64 rem, 1,5 hasta 80 y 2
 * desde ahí. Los dos que lo usan —el sangrado y el tramo— leen la misma variable,
 * así que la línea sigue cayendo en el centro del nodo a cualquier ancho.
 *
 * Lo comparten el sangrado de la fila y el tramo de camino que la une con la
 * anterior: si cada uno tuviera su tabla, la línea acabaría un poco al lado del
 * nodo en cuanto alguien tocara una.
 */
const ZIGZAG = [0, 18, 36, 18] as const;
const MITAD_NODO = 32;
const MITAD_NODO_AQUI = 44;

/** Cómo se mira el camino: entero, en zigzag, o el curso partido por asignaturas. */
type Vista = 'camino' | 'asignaturas';

/**
 * El camino: los grados, sus cursos y sus unidades, una debajo de otra.
 *
 * Un camino y no una lista. La lista que había antes decía lo mismo y no
 * conseguía que apeteciera seguir: todas las filas pesaban igual, así que no
 * había un «aquí estoy» ni un «esto es lo siguiente», y con nueve de cada diez
 * unidades bloqueadas al empezar, lo que se veía era un muro de candados.
 *
 * El camino resuelve las dos cosas con la misma pieza: los nodos van en zigzag
 * —así se lee como un recorrido y no como una tabla—, el que toca es más grande,
 * respira y **lleva debajo el botón de seguir**, y lo bloqueado se queda en su
 * contorno (adr/0165).
 *
 * **La forma de cada nodo dice la asignatura** (`FormaDelNodo`): círculo para
 * Lenguaje Musical, anillo para Armonía, hexágono para Análisis y rombo para
 * Guitarra. Y alrededor, tres muescas, una por lección.
 *
 * Cuatro estados de acceso y no dos: **el candado del temario y el del plan no se
 * abren igual**. Uno se abre terminando la unidad anterior y el otro pagando. Lo
 * cerrado por temario es solo el contorno con su icono —lo que viene—, y lo cerrado
 * por plan lleva la llave. Y una unidad hecha puede estar **agrietada**: superada,
 * pero con preguntas esperando repaso.
 */
export function LearnPath({
  progress,
  plan,
  day,
  active,
  onPick,
  onPracticarCurso,
  onSimulacro,
}: {
  readonly progress: Progress;
  readonly plan: PlanId;
  /** Nulo hasta que se lee el reloj en el cliente. */
  readonly day: string | null;
  readonly active: string | null;
  readonly onPick: (unitId: string) => void;
  /** El repaso de un curso: una lección mezclada con lo hecho de ese curso. */
  readonly onPracticarCurso: (courseId: string) => void;
  /** El simulacro de la prueba de acceso, al final del Elemental (adr/0167). */
  readonly onSimulacro?: () => void;
}) {
  const notacion = useNotacion();
  const enLetra = (texto: string) => enNotacion(texto, notacion);

  // La siguiente del temario, la de «aquí», que lleva el nodo grande. Se calcula
  // una vez y no por nodo: es la misma para todos.
  const siguiente = nextUnit(progress);
  // Lo cerrado que se acaba de tocar, para decir debajo qué lo abre. Uno solo a la
  // vez: el nuevo sustituye al anterior en vez de apilarse.
  const [explicada, setExplicada] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>('camino');

  /*
    **Abierto, solo el curso por el que vas.** Con cuarenta unidades el camino ya
    era largo; con el doble, quien va por el sexto curso bajaba por sesenta nodos
    hechos para llegar a su sitio, y quien empieza veía setenta candados. Cada
    curso es un bloque con su cartel —el anillo, el título y cuántas llevas— y
    sus unidades plegadas debajo, en un `ui/Disclosure` que empuja y no flota: el
    camino es la propia columna que se desplaza, así que abrir un curso la alarga
    y no tapa nada.

    El que va abierto es el de la unidad activa o, si no la hay —lo que queda lo
    cierra el plan—, el de la de «aquí», para que el candado del plan se vea donde
    está. Sin ninguna de las dos el temario está hecho, y van todos plegados.
  */
  const unidadDeAhora = active ?? siguiente;
  const cursoAbierto = findUnit(unidadDeAhora ?? '')?.course.id ?? null;

  /*
    Los cursos que están abiertos ahora, para enseñar su viñeta y su resumen y no
    los de los demás. Lo dice el propio desplegable (`onAbrirse`), que avisa al
    montar y al cambiar: quien abre otro curso con la mano ve también de qué va.
    Devuelve el mismo conjunto si no cambia nada, porque el aviso llega en cada
    pintado.

    **Empieza con el que va abierto, y no vacío.** El aviso llega después de
    montar, y hasta entonces el curso abierto salía sin viñeta ni resumen: al
    llegar empujaban el camino entero hacia abajo. Medido en un teléfono de 390
    contra la compilación de producción, un salto de 0,25 (CLS) al cargar; el
    servidor ya sabe cuál va abierto y lo pinta de una vez.
  */
  const [abiertos, setAbiertos] = useState<ReadonlySet<string>>(
    () => new Set(cursoAbierto === null ? [] : [cursoAbierto]),
  );
  function alAbrirse(courseId: string, abierto: boolean): void {
    setAbiertos((antes) => {
      if (antes.has(courseId) === abierto) {
        return antes;
      }
      const despues = new Set(antes);
      if (abierto) {
        despues.add(courseId);
      } else {
        despues.delete(courseId);
      }
      return despues;
    });
  }

  /*
    **Y al entrar, el nodo de «aquí» se ve sin buscarlo**, con su botón de
    seguir. El camino baja solo hasta dejarlo en el tercio de arriba, una vez.

    Una vez y no cada vez que cambia: si al subir el avance a la cuenta cambia
    la unidad de «aquí», mover el camino debajo de quien ya está mirándolo es la
    sacudida que no se quiere. Se espera a `day`, que llega con el avance leído
    del navegador: antes, el de «aquí» es el primero de todos y no el tuyo.
  */
  const raiz = useRef<HTMLDivElement>(null);
  const bajado = useRef(false);
  useEffect(() => {
    if (bajado.current || day === null || unidadDeAhora === null) {
      return;
    }
    bajado.current = true;
    // Los dos existen: la raíz está montada y el curso de la unidad está pintado,
    // con su nodo dentro aunque esté plegado.
    const camino = raiz.current!;
    bajarAlNodo(camino, camino.querySelector<HTMLElement>(`[data-unidad="${unidadDeAhora}"]`)!);
  }, [day, unidadDeAhora]);

  /*
    **El camino se tabula una vez por curso y se recorre con las flechas**
    (`docs/ESTILO.md`, como la rueda de quintas). Cada nodo era una parada del
    tabulador, y pasar de largo del camino con el teclado era un viaje.

    **Una por curso y no una en todo el camino**, desde que los cursos se
    pliegan: así el tabulador va de cartel en cartel y, en un curso abierto, a uno
    de sus nodos: el último enfocado, el activo, el de «aquí» o el primero. Lo
    plegado no cuenta, porque el navegador no enfoca lo que no se ve. Desde ahí,
    arriba y abajo van de nodo en nodo —también entre cursos, si hay dos
    abiertos— e Inicio y Fin a los extremos de lo que se ve.
  */
  const [enfocada, setEnfocada] = useState<string | null>(null);
  function paradaDe(course: Course): string {
    const propia = [enfocada, active, siguiente].find(
      (id) => id !== null && course.units.some((unit) => unit.id === id),
    );
    return propia ?? course.units[0]!.id;
  }

  function conLasFlechas(evento: KeyboardEvent<HTMLDivElement>): void {
    const paso =
      evento.key === 'ArrowDown' || evento.key === 'ArrowRight'
        ? 1
        : evento.key === 'ArrowUp' || evento.key === 'ArrowLeft'
          ? -1
          : evento.key === 'Home'
            ? -Infinity
            : evento.key === 'End'
              ? Infinity
              : null;
    if (paso === null) {
      return;
    }
    // Solo los de los cursos abiertos: saltar a un nodo plegado es mandar el foco
    // a algo que no se ve, y el navegador lo deja caer en el `<body>`.
    const nodos = [
      ...evento.currentTarget.querySelectorAll<HTMLButtonElement>('[data-nodo]'),
    ].filter((nodo) => nodo.closest('details')!.open);
    const desde = nodos.findIndex((nodo) => nodo === document.activeElement);
    if (desde === -1) {
      return;
    }
    evento.preventDefault();
    const hasta = Math.min(nodos.length - 1, Math.max(0, desde + paso));
    nodos[hasta]!.focus();
  }

  /** Lo que comparten todos los nodos de una unidad, en las dos vistas. */
  function propsDelNodo(unit: Unit, parada: string) {
    // Una sola vez por unidad: `unitAccess` recorre todos los cursos y el orden
    // entero de unidades.
    const acceso = unitAccess(progress, plan, unit.id);
    return {
      unit,
      titulo: enLetra(unit.title),
      access: acceso,
      lecciones: leccionesHechas(progress, unit.id),
      cracked: day !== null && isUnitCracked(progress.review, unit.id, day),
      redonda: estaRedonda(progress, unit.id),
      here: siguiente === unit.id,
      active: active === unit.id,
      explained: explicada === unit.id,
      parada: parada === unit.id,
      resumen: siguiente === unit.id ? enLetra(resumenDe(unit.id)) : '',
      onPick,
      onExplain: setExplicada,
      onFocus: setEnfocada,
    };
  }

  return (
    <div
      ref={raiz}
      className="@container min-h-0 grow overflow-y-auto pb-[calc(10dvh+4rem)] lg:pr-[calc(4rem+1.25rem)]"
      onKeyDown={conLasFlechas}
    >
      {/* El camino es **uno y vertical**. Llegó a partirse en dos columnas para
          llenar el ancho de un portátil y dejó de ser un camino: dos rutas
          paralelas no se recorren, se comparan.

          **Y el ancho se llena como un mapa, no como una cinta.** En cuanto la
          caja pasa de 48 rem, cada curso pone su cartel a la izquierda —y lo deja
          pegado mientras bajas por sus unidades— y el sendero serpentea a la
          derecha, más abierto cuanto más sitio hay (`--amplitud`). Todo medido
          sobre la caja, porque al lado va la columna del día y la ventana no
          sabe cuánto deja.

          **El hueco del muñeco va aquí**, abajo y, desde `lg`, a la derecha: flota
          sobre esta columna, y lo último del camino —o el título de una unidad
          en el extremo del zigzag— quedaba debajo de él. Son 10 % de la altura
          más lo que mide, no un `pb-24`: a 390×844 no llegaba. */}
      <div className="@min-[48rem]:px-margen mx-auto w-full max-w-2xl @min-[48rem]:max-w-[110rem] @min-[64rem]:[--amplitud:1.5] @min-[80rem]:[--amplitud:2]">
        {/* **Dos maneras de mirar el mismo camino.** Quien estudia en un
            conservatorio no dice «voy por la unidad veintitrés», dice «voy por el
            tema 4 de Lenguaje y el 2 de Guitarra». «Por asignatura» parte cada
            curso así; lo cerrado sigue cerrado, porque es otra forma de mirar y no
            de saltarse el orden. */}
        <div className="px-3 pt-3 @min-[48rem]:px-0">
          <Segmentado<Vista>
            etiqueta="Cómo ver el camino"
            valor={vista}
            onCambiar={setVista}
            opciones={[
              { valor: 'camino', texto: 'Camino' },
              { valor: 'asignaturas', texto: 'Por asignatura' },
            ]}
          />
        </div>

        {GRADES.map((grade) => (
          <section key={grade.id} aria-label={grade.name}>
            {/* La cabecera se queda pegada arriba mientras recorres el grado.
                **Un `h2` y nada más** (adr/0142). El fondo es el de la columna,
                porque es pegajosa: sin él, los cursos que pasan por debajo se
                verían a través. */}
            <div
              className="bg-background sticky top-0 z-10 px-3 pt-4 pb-2 @min-[48rem]:px-0"
              data-cabecera-del-grado
            >
              <h2 className="titulo-apartado">{grade.name}</h2>
            </div>

            <ol>
              {COURSES.filter((course) => course.grade === grade.id).map((course) => {
                const hechas = course.units.filter((unit) => isUnitDone(progress, unit.id)).length;
                const total = course.units.length;
                const terminado = hechas === total;
                const parada = paradaDe(course);
                const abierto = abiertos.has(course.id);

                return (
                  <li
                    key={course.id}
                    data-curso={course.id}
                    // **El aire, según esté abierto.** Plegado es una línea y con
                    // 32 px arriba y abajo diez cursos plegados eran más aire que
                    // camino. Abierto sí los lleva, que separan su sendero del
                    // curso de al lado.
                    className={`px-3 @min-[48rem]:grid @min-[48rem]:grid-cols-[minmax(15rem,20rem)_minmax(0,1fr)] @min-[48rem]:items-start @min-[48rem]:gap-x-[clamp(2rem,4vw,5rem)] @min-[48rem]:px-0 ${abierto ? 'py-4 @min-[48rem]:py-8' : 'py-2'}`}
                  >
                    {/* El cartel del curso: el anillo, el título y, **solo con el
                        curso abierto**, su viñeta y de qué va (adr/0149). La viñeta
                        es un rincón de la sala en píxel; plegado no se pinta, así
                        que no se descarga.

                        Pegado debajo de la cabecera del grado mientras se bajan
                        sus unidades: es el cartel del tramo por el que vas. */}
                    <div className="@min-[48rem]:sticky @min-[48rem]:top-14">
                      {abierto && <Viñeta curso={course.id} className="mb-3 max-w-full" />}
                      <div className="flex items-start gap-3">
                        {/* **El anillo lleva el número del curso**, y el avance va
                            en palabras en el rótulo de abajo: «5 de 9» dice cuánto
                            falta y el tanto por ciento no. */}
                        <ProgressRing
                          part={hechas / total}
                          size={48}
                          ancho={4}
                          label={`${course.year}º curso${terminado ? ', terminado' : ''}`}
                        >
                          <span
                            aria-hidden="true"
                            className={terminado ? 'text-tube-bright' : 'text-text-muted'}
                          >
                            {terminado ? '✓' : `${course.year}º`}
                          </span>
                        </ProgressRing>

                        <div className="min-w-0 pt-2.5">
                          <h3 className="text-text text-base">{enLetra(course.title)}</h3>
                          {/* Apartado del muñeco por debajo de `lg`: flota abajo a
                              la derecha y, a 390, tapaba el final de cada renglón
                              del resumen al llegar. */}
                          {abierto && (
                            <p className="text-text-muted mt-1 max-lg:pr-[4.5rem]">
                              {enLetra(course.summary)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* **Las unidades, plegadas debajo del cartel**, y el rótulo
                        dice cuántas llevas: «5 de 9 hechas». El título va oculto
                        en el rótulo para quien lo oye: sin él, diez controles se
                        llamarían igual. */}
                    <Disclosure
                      abierto={course.id === cursoAbierto}
                      onAbrirse={(sigue) => alAbrirse(course.id, sigue)}
                      className="mt-1 @min-[48rem]:mt-0"
                      summary={
                        <>
                          <span className="sr-only">{enLetra(course.title)}: </span>
                          <span className="tabular-nums">{cuantasHechas(hechas, total)}</span>
                        </>
                      }
                    >
                      {vista === 'camino' ? (
                        <ul className="mt-2 flex flex-col items-start">
                          {course.units.map((unit, index) => {
                            const nodo = propsDelNodo(unit, parada);
                            return (
                              <li
                                key={unit.id}
                                data-unidad={unit.id}
                                className={`relative w-full pl-[calc(var(--zigzag)*var(--amplitud,1))] ${index > 0 ? 'pt-8' : ''}`}
                                // El sangrado va en una variable y la cuenta en la
                                // clase: así la multiplica `--amplitud`, que pone
                                // la caja.
                                style={{ '--zigzag': `${ZIGZAG[index % 4]}%` } as CSSProperties}
                              >
                                {/* El tramo de camino que llega a este nodo: **une
                                    el centro del anterior con el de este**. Sale
                                    del estado de la unidad, así que el sendero se
                                    enciende por donde has pasado y queda de
                                    puntos por donde no. El primero no lo lleva. */}
                                {index > 0 && (
                                  <Tramo
                                    desde={{
                                      pct: ZIGZAG[(index - 1) % 4]!,
                                      mitad:
                                        siguiente === course.units[index - 1]!.id
                                          ? MITAD_NODO_AQUI
                                          : MITAD_NODO,
                                    }}
                                    hasta={{
                                      pct: ZIGZAG[index % 4]!,
                                      mitad: nodo.here ? MITAD_NODO_AQUI : MITAD_NODO,
                                    }}
                                    access={nodo.access}
                                  />
                                )}
                                <UnitNode {...nodo} />
                              </li>
                            );
                          })}
                          <HitoDelCurso
                            course={course}
                            plan={plan}
                            hechas={hechas}
                            index={course.units.length}
                            desdeAqui={siguiente === course.units.at(-1)!.id}
                            explained={explicada === `repaso:${course.id}`}
                            onExplain={setExplicada}
                            onPracticar={onPracticarCurso}
                          />
                        </ul>
                      ) : (
                        <PorAsignatura
                          course={course}
                          progress={progress}
                          nodo={(unit) => propsDelNodo(unit, parada)}
                        />
                      )}
                    </Disclosure>
                  </li>
                );
              })}
            </ol>
            {grade.id === 'elemental' && onSimulacro !== undefined && (
              <SimulacroAlFinal onAbrir={onSimulacro} />
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

/**
 * Lleva el nodo de «aquí» al tercio de arriba de la caja que desplaza el camino.
 *
 * **Solo la caja que es del camino, nunca la pantalla entera**: la caja del
 * camino es la que empieza con él, y si lo que se desplaza empieza más arriba
 * —una pantalla con algo encima— se deja quieto, porque bajarla escondería eso.
 *
 * Y no baja si ya no hace falta: si quien entra ya se ha movido, o si el nodo y su
 * botón ya caben a la vista. No mueve el foco —desplazar no enfoca— y con
 * `prefers-reduced-motion` salta en vez de deslizarse.
 */
function bajarAlNodo(camino: HTMLElement, nodo: HTMLElement): void {
  const caja = cajaQueSeDesplaza(camino);
  if (caja === null || caja.scrollTop > 0) {
    return;
  }
  if (camino.getBoundingClientRect().top - caja.getBoundingClientRect().top > 1) {
    return;
  }
  // Dónde empieza el nodo dentro de lo que se desplaza, y no en la ventana: así
  // no cambia mientras la caja se va moviendo.
  const donde = () =>
    nodo.getBoundingClientRect().top - caja.getBoundingClientRect().top + caja.scrollTop;
  // Ya se ve con su botón: el nodo grande y el botón de debajo miden unos 150 px.
  if (donde() + ALTO_DEL_NODO_CON_BOTON <= caja.clientHeight) {
    return;
  }
  const behavior = prefersReducedMotion() ? 'instant' : 'smooth';
  const colocar = () =>
    caja.scrollTo({ top: donde() - Math.round(caja.clientHeight / 3), behavior });
  colocar();

  /*
    **Y se recoloca mientras lo de encima termina de plegarse.** Lo que llega del
    servidor trae abierto el primer curso —no sabe tu avance— y al leerlo se
    pliega con su transición: 160 ms en los que sigue ocupando su alto, y de golpe
    deja de ocuparlo. Bajando una sola vez, el nodo acababa quinientos píxeles
    por encima de la vista. Así que durante un segundo cada cambio de tamaño del
    camino vuelve a apuntar al nodo; y en cuanto quien mira toca, rueda o pulsa
    una tecla, se deja de hacer, que entonces manda él.

    **Sin limpiar al desmontar**, a propósito: el modo estricto monta y desmonta
    dos veces, y como baja una sola vez, la limpieza le cortaba la recolocación
    antes de empezar. Se suelta solo en un segundo.
  */
  if (typeof ResizeObserver === 'undefined') {
    return;
  }
  const observador = new ResizeObserver(colocar);
  observador.observe(camino);
  const soltar = () => {
    observador.disconnect();
    clearTimeout(plazo);
    for (const gesto of GESTOS_DE_QUIEN_MIRA) {
      caja.removeEventListener(gesto, soltar);
    }
  };
  const plazo = setTimeout(soltar, 1000);
  for (const gesto of GESTOS_DE_QUIEN_MIRA) {
    caja.addEventListener(gesto, soltar, { passive: true });
  }
}

/** Lo que mide el nodo de «aquí» con el botón de seguir debajo, y un respiro. */
const ALTO_DEL_NODO_CON_BOTON = 160;

/** Lo que dice que quien mira ya está moviendo el camino por su cuenta. */
const GESTOS_DE_QUIEN_MIRA = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** El primer antepasado que se desplaza de verdad: el que tiene más de lo que enseña. */
function cajaQueSeDesplaza(desde: HTMLElement): HTMLElement | null {
  for (let caja: HTMLElement | null = desde; caja !== null; caja = caja.parentElement) {
    const { overflowY } = getComputedStyle(caja);
    if ((overflowY === 'auto' || overflowY === 'scroll') && caja.scrollHeight > caja.clientHeight) {
      return caja;
    }
  }
  return null;
}

/**
 * Un tramo del sendero: una diagonal del centro de un nodo al del siguiente.
 *
 * Una caja absoluta que cubre el ancho de la fila y deja ocho de alto sobre el
 * nodo, y dentro un SVG que se estira de un extremo al otro. Las posiciones
 * mezclan tanto por ciento y píxeles, que un trazo suelto no puede sumar: por eso
 * la caja del SVG se coloca con `calc` y lo que se dibuja dentro es solo una
 * diagonal en coordenadas de 0 a 1. `non-scaling-stroke` mantiene el grosor y el
 * punteado en píxeles de pantalla aunque la caja se estire.
 *
 * **Como un cable**: tres píxeles y su sombra de uno debajo, encendido en verde
 * por donde has pasado. **Los números van en variables y la cuenta en la clase**:
 * un `var()` dentro de un `calc` en línea tumbaba a jsdom al calcular estilos.
 */
function Tramo({
  desde,
  hasta,
  access,
}: {
  readonly desde: { readonly pct: number; readonly mitad: number };
  readonly hasta: { readonly pct: number; readonly mitad: number };
  readonly access: UnitAccess;
}) {
  // Los dos extremos están siempre en columnas distintas —la tabla del zigzag no
  // repite una posición seguida—, así que el sentido sale del porcentaje.
  const haciaLaDerecha = hasta.pct > desde.pct;
  const izquierda = haciaLaDerecha ? desde : hasta;
  const derecha = haciaLaDerecha ? hasta : desde;
  const encendido = access === 'hecha' || access === 'abierta';
  const linea = {
    x1: haciaLaDerecha ? 0 : 1,
    y1: 0,
    x2: haciaLaDerecha ? 1 : 0,
    y2: 1,
    vectorEffect: 'non-scaling-stroke',
    strokeLinecap: 'round',
    strokeDasharray: encendido ? undefined : '2 6',
  } as const;

  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-8">
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className="absolute inset-y-0 left-[calc(var(--desde)*var(--amplitud,1)_+_var(--desde-px))] h-full w-[calc(var(--tramo)*var(--amplitud,1)_+_var(--tramo-px))] overflow-visible"
        style={
          {
            '--desde': `${izquierda.pct}%`,
            '--desde-px': `${izquierda.mitad}px`,
            '--tramo': `${derecha.pct - izquierda.pct}%`,
            '--tramo-px': `${derecha.mitad - izquierda.mitad}px`,
          } as CSSProperties
        }
      >
        {encendido && (
          <line
            {...linea}
            strokeWidth={5}
            className="stroke-text/10"
            transform="translate(0 0.04)"
          />
        )}
        <line
          {...linea}
          strokeWidth={3}
          className={
            access === 'hecha'
              ? 'stroke-tube'
              : access === 'abierta'
                ? 'stroke-brass'
                : 'stroke-border-strong'
          }
        />
      </svg>
    </span>
  );
}

/** Lo que dice el lector de pantalla de cada estado, después del título. */
const COMO_SE_LEE: Readonly<Record<UnitAccess, string>> = {
  hecha: ', superada',
  abierta: '',
  'por-temario': ', bloqueada',
  'por-plan': ', bloqueada por el plan',
};

/** «Lenguaje Musical, ritmo», o solo la asignatura donde no hay destreza. */
function materiaDe(unit: Unit): string {
  const asignatura = ASIGNATURAS[unit.asignatura].nombre;
  return unit.destreza === undefined
    ? asignatura
    : `${asignatura}, ${DESTREZAS[unit.destreza].nombre.toLowerCase()}`;
}

/** El estado que pinta el dibujo del nodo. */
function estadoDelNodo(
  access: UnitAccess,
  {
    cracked,
    here,
    active,
    redonda,
  }: { cracked: boolean; here: boolean; active: boolean; redonda: boolean },
): EstadoDelNodo {
  if (access === 'hecha') {
    // Lo que espera repaso se dice antes que el aro: es lo que pide hacer algo.
    return cracked ? 'agrietada' : redonda ? 'redonda' : 'hecha';
  }
  if (access === 'abierta') {
    return here ? 'aqui' : active ? 'activa' : 'abierta';
  }
  return 'cerrada';
}

/** El color del icono de dentro, que acompaña al trazo de la forma. */
const TINTA: Readonly<Record<EstadoDelNodo, string>> = {
  hecha: 'text-tube-bright',
  redonda: 'text-brass-bright',
  agrietada: 'text-oxblood-bright',
  aqui: 'text-brass-bright',
  activa: 'text-brass-bright',
  abierta: 'text-text',
  cerrada: 'text-text-muted',
};

interface PropsDelNodo {
  readonly unit: Unit;
  /** El título ya en la notación elegida. */
  readonly titulo: string;
  readonly access: UnitAccess;
  /** Las lecciones hechas de la unidad, de 0 a 3. */
  readonly lecciones: number;
  readonly cracked: boolean;
  /** Si tiene su reto ganado (adr/0258). */
  readonly redonda: boolean;
  readonly here: boolean;
  readonly active: boolean;
  /** Si se acaba de tocar y toca decir qué la abre. */
  readonly explained: boolean;
  /** Si es la parada del tabulador de su curso. */
  readonly parada: boolean;
  /** De qué va, solo en la de «aquí» y ya en la notación elegida. */
  readonly resumen: string;
  readonly onPick: (unitId: string) => void;
  readonly onExplain: (unitId: string) => void;
  readonly onFocus: (unitId: string) => void;
  /** En la vista por asignatura: un nodo de 44 px y el número del tema delante. */
  readonly tema?: number;
}

function UnitNode({
  unit,
  titulo,
  access,
  lecciones,
  cracked,
  redonda,
  here,
  active,
  explained,
  parada,
  resumen,
  onPick,
  onExplain,
  onFocus,
  tema,
}: PropsDelNodo) {
  const entrable = access === 'abierta' || access === 'hecha';
  const compacto = tema !== undefined;
  const estado = estadoDelNodo(access, { cracked, here, active, redonda });
  // **El candado solo lo lleva el plan**, y es la llave de siempre: lo cerrado
  // por temario se queda en su contorno con el icono de lo que viene, que es lo
  // que se mira en lo cerrado. Setenta candados grises eran un muro.
  const Marca =
    access === 'por-plan'
      ? IconoLlave
      : estado === 'agrietada'
        ? IconoGrieta
        : estado === 'hecha' || estado === 'redonda'
          ? IconoAcierto
          : null;
  const grande = here && !compacto;

  const idAviso = `${unit.id}-aviso`;
  const idResumen = `${unit.id}-resumen`;
  // **La asignatura y el tipo van en la descripción y no en el nombre.** El
  // nombre empieza por lo que se ve (`docs/ESTILO.md`) y dice el estado; lo
  // demás se oye después, con la pausa de la descripción. A la vista lo dicen
  // la forma y el icono del nodo.
  const idTipo = `${unit.id}-tipo`;
  const describe = [idTipo, explained ? idAviso : null, here ? idResumen : null].filter(
    (id) => id !== null,
  );
  const aMedias = entrable && lecciones > 0 && lecciones < LECCIONES_POR_UNIDAD;
  // El botón de seguir va en la de «aquí» o, si esa la cierra el plan, en la
  // activa: la que de verdad se puede hacer ahora. Son la misma casi siempre, y
  // cuando no, la de «aquí» no se puede entrar.
  const seSigue = access === 'abierta' && (here || active);

  return (
    <div data-tour={seSigue ? 'aprender-hoy' : undefined}>
      <div className="flex items-center gap-3">
        {/* **`aria-disabled` y no `disabled`.** Un nodo cerrado no hacía nada al
            pulsarlo, y en táctil, sin `title`, quien lo tocaba no tenía forma de
            saber por qué. Con `aria-disabled` se puede enfocar —con las
            flechas— y recibe el toque, y lo que hace es decir debajo qué lo abre. */}
        <button
          type="button"
          data-nodo
          tabIndex={parada ? 0 : -1}
          onFocus={() => onFocus(unit.id)}
          aria-disabled={!entrable}
          aria-describedby={describe.join(' ')}
          onClick={() => (entrable ? onPick(unit.id) : onExplain(unit.id))}
          aria-current={active}
          aria-label={`${titulo}${COMO_SE_LEE[access]}${cracked ? ', para repasar' : ''}${
            estado === 'redonda' ? ', redonda' : ''
          }${aMedias ? `, ${lecciones} de ${LECCIONES_POR_UNIDAD} lecciones` : ''}`}
          title={
            access === 'por-plan'
              ? `El Grado Profesional entra con el plan ${PLAN_DEL_PROFESIONAL}`
              : access === 'por-temario'
                ? 'Termina la unidad anterior para abrir esta'
                : cracked
                  ? 'Superada, pero hay preguntas de esta unidad esperando repaso'
                  : estado === 'redonda'
                    ? `${titulo}: superada y con su reto ganado`
                    : titulo
          }
          className={`relative flex shrink-0 items-center justify-center rounded-full transition-transform duration-150 ${
            entrable ? 'cursor-pointer hover:scale-105 active:scale-100' : 'cursor-default'
          } ${TINTA[estado]} ${grande ? 'size-22 [&>span>svg]:size-8' : compacto ? 'size-tap [&>span>svg]:size-4' : 'size-16 [&>span>svg]:size-6'}`}
        >
          <FormaDelNodo
            asignatura={unit.asignatura}
            estado={estado}
            lecciones={entrable ? lecciones : null}
            className={grande ? 'latido' : ''}
          />
          <span aria-hidden="true" className="relative">
            {Marca === null ? <IconoDeUnidad kind={tipoDe(unit)} /> : <Marca />}
          </span>
        </button>

        <div className="min-w-0">
          {/* El título, en dos renglones como mucho: al lado de un zigzag más
              abierto la línea es más corta, y cortado a la mitad no se lee. */}
          <p
            className={`text-base ${cracked ? 'truncate' : 'line-clamp-2'} ${
              entrable || access === 'por-plan' ? 'text-text' : 'text-text-muted'
            }`}
          >
            {compacto && <span className="text-text-muted">{`${tema}. `}</span>}
            {titulo}
          </p>
          {cracked && <p className="text-oxblood-bright">Para repasar</p>}
          {compacto && unit.destreza !== undefined && (
            <p className="text-text-muted">{DESTREZAS[unit.destreza].nombre}</p>
          )}
          <span id={idTipo} className="sr-only">
            {materiaDe(unit)} · {NOMBRE_DEL_TIPO[tipoDe(unit)]}
          </span>
          {/* **De qué va, solo en la de «aquí», y solo para quien lo oye.** A la
              vista lo dicen el resumen del curso, abierto justo encima, y la
              presentación de la unidad. */}
          {here && (
            <span id={idResumen} className="sr-only">
              {resumen}
            </span>
          )}
        </div>
      </div>

      {/* **El botón de seguir vive en el nodo de «aquí»**, como en los caminos de
          este tipo: era un botón ancho encima de todo, a 780 px del primer nodo en
          un teléfono, y el nodo grande no hacía nada distinto de los demás. Dice
          por qué lección vas (adr/0165). */}
      {seSigue && (
        <Button onClick={() => onPick(unit.id)} className={compacto ? 'mt-2 ml-14' : 'mt-3'}>
          {lecciones === 0
            ? 'Empezar'
            : `Seguir · lección ${lecciones + 1} de ${LECCIONES_POR_UNIDAD}`}
        </Button>
      )}

      {/* Lo que abre esta unidad, en una línea visible, alineada con el texto del
          nodo y no con su forma. */}
      {explained && !entrable && (
        <p id={idAviso} className={`text-text-muted mt-1 ${compacto ? 'pl-14' : 'pl-19'}`}>
          {access === 'por-plan' ? (
            <>
              Se abre con el plan {PLAN_DEL_PROFESIONAL} ·{' '}
              <PlansLink tono="enlace" label="Ver planes" />
            </>
          ) : (
            'Termina la anterior para abrirla.'
          )}
        </p>
      )}
    </div>
  );
}

/**
 * El hito del final de cada curso: **el repaso del curso**, una lección con lo
 * hecho de ese curso mezclado.
 *
 * Es un hito y no un examen (CLAUDE.md: «ni examina a nadie»): no suspende, no
 * coloca de nivel ni cierra nada, y se puede hacer cuantas veces se quiera. Se
 * abre con la primera unidad hecha del curso, porque se repasa lo hecho y sin
 * nada hecho no hay qué; con el curso entero hecho se pinta en verde. Lo de un
 * grado que el plan no incluye se queda con la llave, como sus unidades.
 */
function HitoDelCurso({
  course,
  plan,
  hechas,
  index,
  desdeAqui,
  explained,
  onExplain,
  onPracticar,
}: {
  readonly course: Course;
  readonly plan: PlanId;
  readonly hechas: number;
  readonly index: number;
  /** Si la última unidad es la de «aquí», que es más grande y mueve el tramo. */
  readonly desdeAqui: boolean;
  readonly explained: boolean;
  readonly onExplain: (id: string) => void;
  readonly onPracticar: (courseId: string) => void;
}) {
  const incluido = isCourseIncluded(plan, course);
  const access: UnitAccess = !incluido
    ? 'por-plan'
    : hechas === course.units.length
      ? 'hecha'
      : hechas > 0
        ? 'abierta'
        : 'por-temario';
  const entrable = access === 'hecha' || access === 'abierta';
  const estado: EstadoDelNodo =
    access === 'hecha' ? 'hecha' : access === 'abierta' ? 'abierta' : 'cerrada';
  const id = `repaso:${course.id}`;
  const idAviso = `${course.id}-repaso-aviso`;

  return (
    <li
      className="relative w-full pt-8 pl-[calc(var(--zigzag)*var(--amplitud,1))]"
      style={{ '--zigzag': `${ZIGZAG[index % 4]}%` } as CSSProperties}
    >
      <Tramo
        desde={{ pct: ZIGZAG[(index - 1) % 4]!, mitad: desdeAqui ? MITAD_NODO_AQUI : MITAD_NODO }}
        hasta={{ pct: ZIGZAG[index % 4]!, mitad: MITAD_NODO }}
        access={access === 'hecha' ? 'hecha' : 'por-temario'}
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          data-nodo
          tabIndex={-1}
          aria-disabled={!entrable}
          aria-describedby={explained ? idAviso : undefined}
          aria-label={`Repaso del curso, ${course.year}º de ${course.grade === 'elemental' ? 'Elemental' : 'Profesional'}${entrable ? '' : COMO_SE_LEE[access]}`}
          onClick={() => (entrable ? onPracticar(course.id) : onExplain(id))}
          className={`relative flex size-16 shrink-0 items-center justify-center rounded-full transition-transform duration-150 [&>span>svg]:size-6 ${
            entrable ? 'cursor-pointer hover:scale-105 active:scale-100' : 'cursor-default'
          } ${TINTA[estado]}`}
        >
          <FormaDelNodo asignatura="hito" estado={estado} lecciones={null} />
          <span aria-hidden="true" className="relative">
            {access === 'por-plan' ? <IconoLlave /> : <IconoCofre />}
          </span>
        </button>
        <div className="min-w-0">
          <p className={entrable || access === 'por-plan' ? 'text-text' : 'text-text-muted'}>
            Repaso del curso
          </p>
          <p className="text-text-muted">Lo de {course.year}º, mezclado</p>
        </div>
      </div>
      {explained && !entrable && (
        <p id={idAviso} className="text-text-muted mt-1 pl-19">
          {access === 'por-plan' ? (
            <>
              Se abre con el plan {PLAN_DEL_PROFESIONAL} ·{' '}
              <PlansLink tono="enlace" label="Ver planes" />
            </>
          ) : (
            'Haz una unidad de este curso y aquí la repasas.'
          )}
        </p>
      )}
    </li>
  );
}

/**
 * Al final del Elemental, **el simulacro de la prueba de acceso** a 1.º de
 * Profesional (adr/0167): lo que separa un grado del otro en el conservatorio.
 *
 * No es un nodo del camino ni se abre al terminar: **siempre está abierto**,
 * porque no examina para colocar ni cierra nada, y quien se prepara la prueba lo
 * quiere antes de acabar el temario. Por eso va fuera del zigzag, debajo del
 * último curso del grado, y dice que es una práctica.
 */
function SimulacroAlFinal({ onAbrir }: { readonly onAbrir: () => void }) {
  return (
    <div className="px-3 py-4 @min-[48rem]:px-0 @min-[48rem]:py-8">
      <div className="superficie flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="text-brass-bright mt-0.5 shrink-0 [&>svg]:size-6">
            <IconoCofre />
          </span>
          <div className="min-w-0">
            <h3 className="text-text text-base font-medium">Simulacro de la prueba de acceso</h3>
            <p className="text-text-muted">
              Las cuatro partes de la prueba para entrar en 1.º de Profesional, con nota. Es una
              práctica: no te coloca ni cierra nada.
            </p>
          </div>
        </div>
        <Button variant="quiet" className="shrink-0" onClick={onAbrir}>
          Hacer el simulacro
        </Button>
      </div>
    </div>
  );
}

/**
 * El curso partido por asignaturas, **como habla un profesor de conservatorio**:
 * «Lenguaje Musical, vas por el tema 4 de 6». Cada asignatura con su forma —la de
 * sus nodos, así que esta vista es también la leyenda del camino—, sus temas
 * numerados en el orden del camino y, en Lenguaje, la destreza de cada uno. Decía
 * también la destreza que el curso no tenía —entonar no se enseñaba (adr/0160)—;
 * desde que cada curso de Lenguaje tiene las cuatro (adr/0169, y lo vigila
 * `curriculum.test.ts`), no queda ninguna que decir.
 */
function PorAsignatura({
  course,
  progress,
  nodo,
}: {
  readonly course: Course;
  readonly progress: Progress;
  readonly nodo: (unit: Unit) => PropsDelNodo;
}) {
  return (
    <div className="mt-3 flex flex-col gap-6">
      {porAsignatura(course).map(({ asignatura, units }) => {
        const hechas = units.filter((unit) => isUnitDone(progress, unit.id)).length;
        const idTitulo = `${course.id}-${asignatura}`;
        return (
          <section key={asignatura} aria-labelledby={idTitulo}>
            <h4 id={idTitulo} className="text-text flex items-center gap-2 text-base font-medium">
              <FormaDeAsignatura asignatura={asignatura} />
              {ASIGNATURAS[asignatura].nombre}
            </h4>
            <p className="text-text-muted">
              {hechas === units.length
                ? `${units.length} de ${units.length}: la tienes hecha`
                : `Vas por el tema ${hechas + 1} de ${units.length}`}
            </p>
            <ol className="mt-3 flex flex-col gap-3">
              {units.map((unit, i) => (
                <li key={unit.id} data-unidad={unit.id}>
                  <UnitNode {...nodo(unit)} tema={i + 1} />
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
