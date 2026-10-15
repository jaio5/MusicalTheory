'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';

import { cheapestPlanWith, unitAccess, type PlanId, type UnitAccess } from '@core/billing';
import { Disclosure } from '@ui/Disclosure';
import { IconoCandado, IconoGrieta, IconoLlave } from '@ui/icons';
import { prefersReducedMotion } from '@ui/motion';
import { PlansLink } from '@ui/PlansLink';
import { ProgressRing } from '@ui/ProgressRing';
import {
  COURSES,
  GRADES,
  findUnit,
  isUnitCracked,
  isUnitDone,
  nextUnit,
  resumenDe,
  type Course,
  type Progress,
  type Unit,
} from '@core/music';

import {
  IconoDeUnidad,
  NOMBRE_DEL_TIPO,
  TIPOS,
  cuantasDeCadaTipo,
  cuantasHechas,
  cuantasUnidades,
} from './TipoDeUnidad';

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
 * fila y la mitad del círculo, que en el nodo de «aquí» es mayor.
 *
 * El tanto por ciento se multiplica por `--amplitud`, que pone la caja del camino
 * según lo que mida: 1 hasta 64 rem, 1,5 hasta 80 y 2 desde ahí. Los dos
 * que lo usan —el sangrado y el tramo— leen la misma variable, así que la línea
 * sigue cayendo en el centro del nodo a cualquier ancho.
 *
 * Lo comparten el sangrado de la fila y el tramo de camino que la une con la
 * anterior: si cada uno tuviera su tabla, la línea acabaría un poco al lado del
 * nodo en cuanto alguien tocara una.
 */
const ZIGZAG = [0, 14, 26, 14] as const;
const MITAD_NODO = 24;
const MITAD_NODO_AQUI = 32;

/**
 * El camino: los grados, sus cursos y sus unidades, una debajo de otra.
 *
 * Un camino y no una lista. La lista que había antes decía lo mismo y no
 * conseguía que apeteciera seguir: todas las filas pesaban igual, así que no
 * había un «aquí estoy» ni un «esto es lo siguiente», y con nueve de cada diez
 * unidades bloqueadas al empezar, lo que se veía era un muro de candados.
 *
 * El camino resuelve las dos cosas con la misma pieza: los nodos van en zigzag
 * —así se lee como un recorrido y no como una tabla—, el que toca es más grande y
 * lleva su cartel, y lo bloqueado se atenúa hasta quedar de fondo.
 *
 * Cuatro estados y no dos, y esto es lo que la lista no distinguía: **el candado
 * del temario y el candado del plan no se abren igual**. Uno se abre terminando la
 * unidad anterior y el otro pagando. Con el mismo icono, quien va por el cuarto
 * curso del Elemental cree que le falta estudiar cuando lo que le falta es un
 * plan. Y una unidad hecha puede estar **agrietada**: superada, pero con preguntas
 * esperando repaso.
 */
export function LearnPath({
  progress,
  plan,
  day,
  active,
  onPick,
}: {
  readonly progress: Progress;
  readonly plan: PlanId;
  /** Nulo hasta que se lee el reloj en el cliente. */
  readonly day: string | null;
  readonly active: string | null;
  readonly onPick: (unitId: string) => void;
}) {
  // La siguiente del temario, que es la que lleva el cartel de «aquí». Se calcula
  // una vez y no por nodo: es la misma para todos.
  const siguiente = nextUnit(progress);
  // La unidad cerrada que se acaba de tocar, para decir debajo qué la abre. Una
  // sola a la vez: la nueva sustituye a la anterior en vez de apilarse.
  const [explicada, setExplicada] = useState<string | null>(null);

  /*
    **Abierto, solo el curso por el que vas.** Con cuarenta unidades el camino ya
    era largo; con el doble, quien va por el sexto curso bajaba por sesenta nodos
    hechos para llegar a su sitio, y quien empieza veía setenta candados. Cada
    curso es ahora un bloque con su cartel —título, de qué va, cuántas llevas— y
    sus unidades plegadas debajo, en un `ui/Disclosure` que empuja y no flota: el
    camino no es una barra encima de una caja que crece, es la propia columna que
    se desplaza, así que abrir un curso alarga la columna y no tapa nada.

    El que va abierto es el de la unidad activa o, si no la hay —lo que queda lo
    cierra el plan—, el de la de «aquí», para que el candado del plan se vea donde
    está. Sin ninguna de las dos el temario está hecho, y van todos plegados.
  */
  const cursoAbierto = findUnit(active ?? siguiente ?? '')?.course.id ?? null;

  /*
    **Y el camino baja solo hasta él, una vez, al entrar.** Abrir el curso por el
    que vas no servía de mucho si estaba debajo de cinco carteles: quien va por
    el sexto curso entraba viendo el primero y tenía que ir a buscarse.

    Una vez y no cada vez que cambia: si al subir el avance a la cuenta cambia
    la unidad de «aquí», mover el camino debajo de quien ya está mirándolo es la
    sacudida que no se quiere. Se espera a `day`, que llega con el avance leído
    del navegador: antes, el abierto es el primero de todos y no el tuyo.
  */
  const raiz = useRef<HTMLDivElement>(null);
  const bajado = useRef(false);
  useEffect(() => {
    if (bajado.current || day === null || cursoAbierto === null) {
      return;
    }
    bajado.current = true;
    // Los dos existen: la raíz está montada y el curso abierto es uno de los pintados.
    const camino = raiz.current!;
    bajarAlCurso(camino, camino.querySelector<HTMLElement>(`[data-curso="${cursoAbierto}"]`)!);
  }, [day, cursoAbierto]);

  /*
    **El camino se tabula una vez por curso y se recorre con las flechas**
    (`docs/ESTILO.md`, como la rueda de quintas). Cada nodo era una parada del
    tabulador —cuarenta y una, treinta y nueve de ellas cerradas— y pasar de
    largo del camino con el teclado era un viaje.

    **Una por curso y no una en todo el camino**, desde que los cursos se
    pliegan: la única parada caía casi siempre en un curso cerrado, y quien abría
    otro con el teclado no tenía cómo entrar en sus unidades. Así el tabulador va
    de cartel en cartel y, en un curso abierto, a uno de sus nodos: el último
    enfocado, el activo, el de «aquí» o el primero. Lo plegado no cuenta, porque
    el navegador no enfoca lo que no se ve. Desde ahí, arriba y abajo van de nodo
    en nodo —también entre cursos, si hay dos abiertos— e Inicio y Fin a los
    extremos de lo que se ve.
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

  return (
    <div ref={raiz} className="@container min-h-0 grow overflow-y-auto" onKeyDown={conLasFlechas}>
      {/* El camino es **uno y vertical**. Llegó a partirse en dos columnas para
          llenar el ancho de un portátil y dejó de ser un camino: dos rutas
          paralelas no se recorren, se comparan.

          **Y el ancho se llena como un mapa, no como una cinta.** Era una cinta de
          672 px centrada: a 1920 la columna del camino medía 1490 y dos tercios
          eran negro. Ahora, en cuanto la caja pasa de 48 rem, cada curso pone su
          cartel a la izquierda —y lo deja pegado mientras bajas por sus
          unidades— y el sendero serpentea a la derecha, más abierto cuanto más
          sitio hay (`--amplitud`). Sigue siendo un solo camino que se recorre de
          arriba abajo; lo que ha crecido es el paisaje alrededor. Todo medido
          sobre la caja, porque al lado va la columna de la meta y la ventana no
          sabe cuánto deja. */}
      <div className="@min-[48rem]:px-margen mx-auto w-full max-w-2xl @min-[48rem]:max-w-[110rem] @min-[64rem]:[--amplitud:1.5] @min-[80rem]:[--amplitud:2]">
        {/* La leyenda de los iconos del nodo. Los candados se distinguían solo en
            el `title`, que en una pantalla táctil no existe, y con el nombre del
            nodo a un lado nada decía qué era cada icono. Los mismos iconos que
            los nodos, a la vista y antes del primero: primero qué se hace en
            cada unidad y después qué la abre. */}
        <ul className="text-text-muted flex flex-wrap gap-x-4 gap-y-1 px-3 pt-3 text-xs">
          {TIPOS.map((kind) => (
            <li key={kind} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="[&_svg]:size-4">
                <IconoDeUnidad kind={kind} />
              </span>
              {NOMBRE_DEL_TIPO[kind]}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="[&_svg]:size-4">
              <IconoCandado />
            </span>
            Se abre terminando la anterior
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="[&_svg]:size-4">
              <IconoLlave />
            </span>
            Se abre con un plan
          </li>
        </ul>

        {GRADES.map((grade) => (
          <section key={grade.id} aria-label={grade.name}>
            {/* La cabecera se queda pegada arriba mientras recorres el grado, y
              lleva un filo de latón: es el rótulo de la sección, no una fila
              más de la lista.

              **Con el mismo sangrado que las tarjetas.** Iba de lado a lado de la
              columna y las tarjetas doce píxeles más adentro, así que los bordes
              no casaban por ningún lado y la franja parecía de otra pantalla.
              El sangrado lo pone una caja del color del fondo, y no un margen,
              porque es pegajosa: con margen, las tarjetas que pasan por debajo
              asomarían por los dos lados. */}
            <div className="bg-background sticky top-0 z-10 px-3 pt-3" data-cabecera-del-grado>
              <div className="bg-surface-raised border-border rounded-md border px-4 py-2.5">
                <div className="border-brass-dim border-l-2 pl-3">
                  <h2 className="titulo-apartado">{grade.name}</h2>
                  <p className="text-text-muted text-xs">{grade.summary}</p>
                </div>
              </div>
            </div>

            <ol>
              {COURSES.filter((course) => course.grade === grade.id).map((course) => {
                const hechas = course.units.filter((unit) => isUnitDone(progress, unit.id)).length;
                const total = course.units.length;
                const terminado = hechas === total;
                const parada = paradaDe(course);

                return (
                  <li
                    key={course.id}
                    data-curso={course.id}
                    className="px-3 py-4 @min-[48rem]:grid @min-[48rem]:grid-cols-[minmax(15rem,20rem)_minmax(0,1fr)] @min-[48rem]:items-start @min-[48rem]:gap-x-[clamp(2rem,4vw,5rem)] @min-[48rem]:px-0 @min-[48rem]:py-8"
                  >
                    {/* El curso es una parada del camino, no un encabezado: tarjeta
                      con su anillo de avance, para saber de un vistazo cuánto te
                      queda de este tramo antes de meterte en él. */}
                    {/* Pegado debajo de la cabecera del grado mientras se bajan sus
                        unidades: es el cartel del tramo por el que vas. */}
                    <div
                      className={`flex items-center gap-3 p-3 @min-[48rem]:sticky @min-[48rem]:top-20 ${
                        hechas > 0 && !terminado ? 'superficie-viva' : 'superficie'
                      }`}
                    >
                      {/* **El anillo lleva el número del curso, y el avance va en
                          palabras al lado.** Llevaba el tanto por ciento dentro, y
                          «56» no dice cuánto falta: «5 de 9» sí, y aguanta igual
                          un curso de tres unidades que uno de doce. El anillo se
                          queda con lo que se ve de lejos —cuánto de la vuelta está
                          hecho— y con la marca de terminado. */}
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

                      <div className="min-w-0">
                        <p className="rotulo tabular-nums">{cuantasHechas(hechas, total)}</p>
                        <h3 className="text-text text-base">{course.title}</h3>
                        <p className="text-text-muted mt-0.5 text-xs">{course.summary}</p>
                      </div>
                    </div>

                    {/* **Las unidades, plegadas debajo del cartel**, y el rótulo
                        dice qué hay dentro antes de abrirlo: cuántas y de qué
                        tipo. Es lo que decide si abrir un curso que no es el
                        tuyo —«dos con la guitarra» pide tenerla a mano—. */}
                    <Disclosure
                      abierto={course.id === cursoAbierto}
                      className="mt-1 @min-[48rem]:mt-0"
                      summary={<QueHayDentro units={course.units} />}
                    >
                      <ul className="mt-2 flex flex-col items-start">
                        {course.units.map((unit, index) => {
                          // Una sola vez por unidad: `unitAccess` recorre todos
                          // los cursos y el orden entero de unidades, y se llamaba tres
                          // veces por nodo con los mismos argumentos.
                          const acceso = unitAccess(progress, plan, unit.id);

                          return (
                            <li
                              key={unit.id}
                              className={`relative w-full pl-[calc(var(--zigzag)*var(--amplitud,1))] ${index > 0 ? 'pt-8' : ''}`}
                              // El zigzag: cuatro posiciones que van y vuelven, en
                              // porcentaje del ancho para que aguante una columna
                              // estrecha sin salirse.
                              // El sangrado va en una variable y la cuenta en la clase:
                              // así la multiplica `--amplitud`, que pone la caja.
                              style={{ '--zigzag': `${ZIGZAG[index % 4]}%` } as CSSProperties}
                            >
                              {/* El tramo de camino que llega a este nodo: **une el
                            centro del anterior con el de este**. Eran trazos
                            verticales cortos en la columna del nodo de abajo, y
                            con los nodos en zigzag no tocaban al de arriba. Sale
                            del estado de la unidad, así que el sendero se enciende
                            por donde has pasado y queda de puntos por donde no.
                            El primero no lo lleva: no viene de ningún sitio. */}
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
                                    mitad: siguiente === unit.id ? MITAD_NODO_AQUI : MITAD_NODO,
                                  }}
                                  access={acceso}
                                />
                              )}
                              <UnitNode
                                unit={unit}
                                access={acceso}
                                cracked={
                                  day !== null && isUnitCracked(progress.review, unit.id, day)
                                }
                                here={siguiente === unit.id}
                                active={active === unit.id}
                                explained={explicada === unit.id}
                                parada={parada === unit.id}
                                onPick={onPick}
                                onExplain={setExplicada}
                                onFocus={setEnfocada}
                              />
                            </li>
                          );
                        })}
                      </ul>
                    </Disclosure>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}

/**
 * Baja la caja que desplaza el camino hasta que el curso queda arriba, justo
 * debajo de la cabecera pegada de su grado.
 *
 * **Solo la caja que es del camino, nunca la pantalla entera.** En ancho el
 * camino tiene columna propia y bajarla no mueve nada más. En un teléfono la caja
 * que se desplaza es la pantalla, con la meta del día y el botón de seguir
 * encima del camino: bajarla escondería el botón que se pulsa nueve de cada diez
 * veces y la pieza que señala el recorrido de la primera visita
 * (`data-tour="aprender-hoy"`). Se distingue sin preguntar por anchos: la caja
 * del camino es la que empieza con él.
 *
 * Y no baja si ya no hace falta: si quien entra ya se ha movido, o si el curso
 * ya se ve en la mitad de arriba. No mueve el foco —desplazar no enfoca— y con
 * `prefers-reduced-motion` salta en vez de deslizarse.
 */
function bajarAlCurso(camino: HTMLElement, curso: HTMLElement): void {
  const caja = cajaQueSeDesplaza(camino);
  if (caja === null || caja.scrollTop > 0) {
    return;
  }
  if (camino.getBoundingClientRect().top - caja.getBoundingClientRect().top > 1) {
    return;
  }
  // Todo curso va en la sección de su grado, y toda sección lleva su cabecera.
  const cabecera = curso
    .closest('section')!
    .querySelector('[data-cabecera-del-grado]')!
    .getBoundingClientRect().height;
  // Dónde empieza el curso dentro de lo que se desplaza, y no en la ventana: así
  // no cambia mientras la caja se va moviendo.
  const donde = () =>
    curso.getBoundingClientRect().top - caja.getBoundingClientRect().top + caja.scrollTop;
  // Ya se ve, y arriba: el primer curso, o el segundo en una ventana alta.
  if (donde() < caja.clientHeight / 2) {
    return;
  }
  const behavior = prefersReducedMotion() ? 'instant' : 'smooth';
  const colocar = () => caja.scrollTo({ top: donde() - cabecera, behavior });
  colocar();

  /*
    **Y se recoloca mientras lo de encima termina de plegarse.** Lo que llega del
    servidor trae abierto el primer curso —no sabe tu avance— y al leerlo se
    pliega con su transición: 160 ms en los que sigue ocupando su alto, y de golpe
    deja de ocuparlo. Bajando una sola vez, el curso acababa quinientos píxeles
    por encima de la vista. Así que durante un segundo cada cambio de tamaño del
    camino vuelve a apuntar al curso; y en cuanto quien mira toca, rueda o pulsa
    una tecla, se deja de hacer, que entonces manda él.

    **Sin limpiar al desmontar**, a propósito: el modo estricto monta y desmonta
    dos veces, y como baja una sola vez, la limpieza le cortaba la recolocación
    antes de empezar. Se suelta solo en un segundo, y en una caja que ya no está
    no pasa nada.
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
 * **Los números van en variables y la cuenta en la clase**, y no en un `calc`
 * escrito en el `style`: la cuenta multiplica por `--amplitud`, y un `var()`
 * dentro de un `calc` en línea tumbaba a jsdom al calcular estilos —toda la
 * pantalla del camino dejaba de poder probarse—. En una clase no lo evalúa nadie
 * más que el navegador.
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
        <line
          x1={haciaLaDerecha ? 0 : 1}
          y1={0}
          x2={haciaLaDerecha ? 1 : 0}
          y2={1}
          vectorEffect="non-scaling-stroke"
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray={access === 'hecha' || access === 'abierta' ? undefined : '2 5'}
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

/**
 * El rótulo del curso plegado: cuántas unidades y de qué tipo, con su icono.
 *
 * Con palabras al lado de cada icono y no solo el dibujo con su número: el
 * rótulo de un `<details>` es lo que el lector de pantalla dice del control, y
 * tres iconos mudos con un «5», un «2» y un «2» no dicen nada. A 360 px las
 * piezas bajan de línea enteras, sin partir «2 de oído» por la mitad.
 */
function QueHayDentro({ units }: { readonly units: readonly Unit[] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
      <span className="text-text">{cuantasUnidades(units.length)}</span>
      {cuantasDeCadaTipo(units).map(({ kind, texto }, indice) => (
        <span key={kind} className="inline-flex items-center gap-1 whitespace-nowrap">
          {/* La pausa que a la vista dan los huecos, para el lector de pantalla:
              sin ella lee «5 unidades 2 de teoría 1 de oído» de un tirón. */}
          <span className="sr-only">{indice === 0 ? ':' : ','}</span>
          <span aria-hidden="true" className="[&_svg]:size-4">
            <IconoDeUnidad kind={kind} />
          </span>
          {texto}
        </span>
      ))}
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

function UnitNode({
  unit,
  access,
  cracked,
  here,
  active,
  explained,
  parada,
  onPick,
  onExplain,
  onFocus,
}: {
  readonly unit: Unit;
  readonly access: UnitAccess;
  readonly cracked: boolean;
  readonly here: boolean;
  readonly active: boolean;
  /** Si se acaba de tocar y toca decir qué la abre. */
  readonly explained: boolean;
  /** Si es la parada del tabulador: una sola en todo el camino. */
  readonly parada: boolean;
  readonly onPick: (unitId: string) => void;
  readonly onExplain: (unitId: string) => void;
  readonly onFocus: (unitId: string) => void;
}) {
  const entrable = access === 'abierta' || access === 'hecha';

  // El tipo se ve antes de entrar, a propósito: la guitarra significa que hay que
  // tocar y la oreja que hay que escuchar, y las dos cambian si la haces ahora o
  // cuando estés a solas. Las de oído llevaban el libro de la teoría.
  const Marca =
    access === 'hecha'
      ? cracked
        ? IconoGrieta
        : null
      : access === 'por-plan'
        ? IconoLlave
        : access === 'por-temario'
          ? IconoCandado
          : null;

  // El relieve va con el estado, y es lo que hace que el camino se lea de un
  // vistazo sin contar nada: lo hecho es verde y macizo, lo que toca brilla en
  // latón con su halo, y lo cerrado se hunde en el fondo.
  //
  // «Se hunde» con el color y el candado, **no con media opacidad encima**. La
  // llevaba —un 45 %— y eso multiplica el contraste de un gris que ya era el
  // suave: en el tema claro, el nombre de una unidad cerrada se quedaba en 2,6:1.
  // Y son las que hay que poder leer para saber a dónde lleva el camino.
  const anillo = active
    ? 'border-brass-bright bg-surface-raised halo-latón'
    : access === 'hecha'
      ? cracked
        ? 'border-oxblood-bright bg-surface text-oxblood-bright'
        : 'border-tube bg-tube/15 text-tube-bright'
      : access === 'abierta'
        ? here
          ? 'border-brass-bright bg-surface-raised text-brass-bright halo-aquí'
          : 'border-brass-dim bg-surface-raised text-text'
        : 'border-border bg-surface text-text-muted';

  const idAviso = `${unit.id}-aviso`;
  const idResumen = `${unit.id}-resumen`;
  // **El tipo va en la descripción y no en el nombre.** El nombre empieza por lo
  // que se ve (`docs/ESTILO.md`) y dice el estado; el tipo se oye después, con
  // la pausa de la descripción, igual que se ve debajo del título.
  const idTipo = `${unit.id}-tipo`;
  const describe = [idTipo, explained ? idAviso : null, here ? idResumen : null].filter(
    (id) => id !== null,
  );

  return (
    <div>
      <div className="flex items-center gap-2">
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
          aria-label={`${unit.title}${COMO_SE_LEE[access]}${cracked ? ', para repasar' : ''}`}
          title={
            access === 'por-plan'
              ? `El Grado Profesional entra con el plan ${PLAN_DEL_PROFESIONAL}`
              : access === 'por-temario'
                ? 'Termina la unidad anterior para abrir esta'
                : cracked
                  ? 'Superada, pero hay preguntas de esta unidad esperando repaso'
                  : unit.title
          }
          className={`relative flex shrink-0 items-center justify-center rounded-full border-2 transition-transform duration-150 ${
            entrable ? 'cursor-pointer hover:scale-105 active:scale-100' : 'cursor-default'
          } ${anillo} ${here ? 'h-16 w-16 text-2xl' : 'h-12 w-12 text-lg'}`}
        >
          <span aria-hidden="true">
            {access === 'hecha' && !cracked ? (
              '✓'
            ) : Marca === null ? (
              <IconoDeUnidad kind={unit.kind} />
            ) : (
              <Marca />
            )}
          </span>
        </button>

        <div className="min-w-0">
          <p
            className={`truncate text-base ${
              entrable || access === 'por-plan' ? 'text-text' : 'text-text-muted'
            }`}
          >
            {unit.title}
          </p>
          <p className="text-text-muted flex flex-wrap items-center gap-x-2 text-xs">
            {here && (
              <span className="border-brass-bright text-brass-bright rounded-full border px-2 py-0.5">
                aquí
              </span>
            )}
            {/* El tipo con su icono pequeño también aquí: en el nodo lo tapan el
                candado o la marca de hecha, y es justo en lo cerrado donde se
                mira qué viene. */}
            <span id={idTipo} className="inline-flex items-center gap-1">
              <span aria-hidden="true" className="[&_svg]:size-3.5">
                <IconoDeUnidad kind={unit.kind} />
              </span>
              {NOMBRE_DEL_TIPO[unit.kind]}
            </span>
            <span>· {unit.xp} XP</span>
            {cracked && <span className="text-oxblood-bright">· para repasar</span>}
          </p>
          {/* **De qué va, solo en la de «aquí».** Es la que se va a pulsar, y
              saber de antemano qué trae es lo que convence de entrar. En todas
              serían cuarenta párrafos y el camino dejaría de leerse como un
              camino. Dos líneas como mucho: más alto que el nodo, la fila se
              separa del tramo que baja a la siguiente; el resumen entero está
              en la presentación de la unidad y, para el lector, en la
              descripción del nodo. */}
          {here && (
            <p id={idResumen} className="text-text-muted mt-1 line-clamp-2 max-w-prose text-xs">
              {resumenDe(unit.id)}
            </p>
          )}
        </div>
      </div>

      {/* Lo que abre esta unidad, en una línea visible. Solo la de la unidad
          tocada, y alineada con el texto del nodo y no con el círculo. */}
      {explained && !entrable && (
        <p id={idAviso} className="text-text-muted mt-1 pl-14 text-xs">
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
