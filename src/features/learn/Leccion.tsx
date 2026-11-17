'use client';

import Link from 'next/link';
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';

import {
  comprobar,
  leccionCompleta,
  leccionTerminada,
  loQuePide,
  pasoActual,
  saltarLosQuePiden,
  seguir,
  type EnLaLeccion,
  type Leccion as LeccionDef,
  type Notacion,
  type PasoDeEjercicio,
  type Respuesta,
} from '@core/music';
import { useAvisosSonoros } from '@state/avisos-sonoros';
import { useNumeracion } from '@state/numeracion';
import { useEnLinea } from '@state/use-en-linea';
import { BarraDeLeccion } from '@ui/BarraDeLeccion';
import { Button, estiloBoton } from '@ui/Button';
import { Comprobar } from '@ui/Comprobar';
import { HojaDeRespuesta, type ResultadoDeRespuesta } from '@ui/HojaDeRespuesta';
import { IconoCerrar } from '@ui/icons';
import { Mascota } from '@ui/Mascota';
import { useFuncionEstable } from '@ui/use-funcion-estable';

import { useEscuchar } from './Escuchar';
import { PasoDeLeccion } from './pasos/PasoDeLeccion';
import {
  estaLista,
  laBuena,
  loQueFalta,
  oidoDelPaso,
  porqueDe,
  seContestaConElMicro,
  textoDeSaltar,
  tituloDelAcierto,
} from './pasos/respuesta';
import type { Tonalidad } from './pasos/tipos';
import { apuntarSitio, olvidarSitio, sitioDe } from './sitio-en-la-unidad';

/** El profesor llega solo si se le llama: trae el formulario y la llamada a la IA. */
const Teacher = lazy(() => import('./Teacher').then((modulo) => ({ default: modulo.Teacher })));

/** Lo que se sabe al acabar la lección, para su final. */
export interface ResumenDeLaLeccion {
  /** Terminada sin saltarse nada: entonces se apunta. */
  readonly completa: boolean;
  /** Sin fallar ninguna vez. */
  readonly sinFallos: boolean;
  readonly aLaPrimera: number;
  /** Cuántos ejercicios tenía, sin las tarjetas. */
  readonly ejercicios: number;
}

/**
 * Una lección: un paso cada vez, y la hoja de respuesta abajo.
 *
 * **Una pantalla por paso, sin nada alrededor** (`aprender-diseno.md`, 2.3):
 * arriba la ✕ y la barra de lo que llevas; en el centro el paso —una idea en su
 * tarjeta o un ejercicio con su pieza—; abajo «Comprobar», que al pulsarlo deja
 * subir la hoja con lo que pasó y «Continuar» siempre en el mismo sitio. Lo
 * fallado vuelve al final con otra cara hasta acertarlo una vez, y va además a la
 * cola del repaso (`onFallo`). Sin vidas y sin bloquear: la lección acaba siempre
 * ([adr/0161](../../../docs/adr/0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md)).
 *
 * **Quien decide si se acertó es el dominio** (`comprobar`); las piezas solo
 * llevan lo contestado. Tocar y cantar no pasan por «Comprobar»: los juzga el
 * motor de tono y avisan al terminar, y mientras están en pantalla el micro sale
 * en la barra (`usePasoQueEscucha`). Debajo llevan «Ahora sin guitarra» o «Ahora
 * sin sonido», que quita lo que queda de ese tipo sin restar nada: la lección se
 * acaba, pero no se apunta.
 *
 * **El sonido de acierto se pide en el clic** de «Comprobar» (adr/0159): es la
 * pulsación lo que deja al navegador sonar, y con el micro abierto calla solo.
 *
 * **El foco va al título del paso nuevo** al continuar: lo pulsado desaparece con
 * el paso que se va, y sin esto caía al `<body>`. Y por dónde se va se apunta en
 * cada paso (`sitio-en-la-unidad.ts`), así que recargar vuelve aquí.
 */
export function Leccion({
  unitId,
  leccion,
  inicial,
  tonalidad,
  notacion,
  onFallo,
  onTerminada,
  titulo: tituloDeLaUnidad,
  encabezado,
  debajo,
  tapado = false,
}: {
  /** La unidad que se está haciendo: la llave de por dónde se va. */
  readonly unitId: string;
  readonly leccion: LeccionDef;
  /** Por dónde empieza: de cero, o retomada de lo guardado. */
  readonly inicial: EnLaLeccion;
  readonly tonalidad: Tonalidad;
  readonly notacion: Notacion;
  /** Un fallo de una pregunta guardada: la unidad y su posición, para el repaso. */
  readonly onFallo: (unitId: string, index: number) => void;
  /** Se llama desde la pulsación que acaba la lección: puede sonar. */
  readonly onTerminada: (resumen: ResumenDeLaLeccion) => void;
  /**
   * El nombre de la unidad: el `h1` de la pantalla, discreto, porque lo que se
   * lee es el paso. Sin cabecera de taller: en la lección arriba solo va la ✕ y
   * la barra (`aprender-diseno.md`, 2.3).
   */
  readonly titulo: string;
  /** Lo que va a la derecha del nombre: en qué lección se está. */
  readonly encabezado?: ReactNode;
  /** Lo que va debajo, a lo ancho: la barra de la tonalidad. */
  readonly debajo?: ReactNode;
  /** Si algo del encabezado se ha abierto encima del paso: lo de debajo va `inert`. */
  readonly tapado?: boolean;
}) {
  const [estado, setEstado] = useState(inicial);
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [resultado, setResultado] = useState<ResultadoDeRespuesta | null>(null);
  const [yaDichoQueVuelve, setYaDichoQueVuelve] = useState(false);
  const avisos = useAvisosSonoros();
  // Las octavas de la hoja de respuesta, como las cuente cada uno (adr/0177).
  const numeracion = useNumeracion();
  const enLinea = useEnLinea();
  const escuchar = useEscuchar(tonalidad.tonic, tonalidad.mode);
  // «¿Lo dejas?» y el profesor se abren en la propia pantalla, no flotando: la
  // lección no se desplaza por debajo, y así no hace falta un `popover` (adr/0065).
  const [dejando, setDejando] = useState(false);
  const [explicando, setExplicando] = useState(false);
  const profesor = useRef<HTMLElement>(null);
  // Abierto, el foco va a él: el botón que lo pidió sigue, pero lo nuevo está abajo.
  useEffect(() => {
    if (explicando) {
      profesor.current?.focus();
    }
  }, [explicando]);
  const titulo = useRef<HTMLHeadingElement>(null);

  const paso = pasoActual(estado);
  const vuelta = paso === null ? 0 : (estado.vueltas[paso.id] ?? 0);
  const llave = paso === null ? 'fin' : `${paso.id}|${vuelta}`;
  const pide = paso === null ? 'nada' : loQuePide(paso);

  /*
    **Al cambiar de paso, el foco al título del nuevo.** Se compara con el último
    paso enfocado y no con «es el primer render»: así el doble montaje del modo
    estricto no roba el foco al llegar a la pantalla.
  */
  const enfocado = useRef(llave);
  useEffect(() => {
    if (enfocado.current === llave) {
      return;
    }
    enfocado.current = llave;
    titulo.current?.focus();
  }, [llave]);

  const ejercicios = leccion.pasos.filter((otro) => otro.clase === 'ejercicio').length;

  /** Pasa al siguiente paso, lo apunta y, si era el último, acaba. */
  function avanzar(siguiente: EnLaLeccion): void {
    setExplicando(false);
    setRespuesta(null);
    setResultado(null);
    setEstado(siguiente);
    if (leccionTerminada(siguiente)) {
      olvidarSitio(unitId);
      onTerminada({
        completa: leccionCompleta(siguiente),
        sinFallos: siguiente.fallados.length === 0,
        aLaPrimera: siguiente.aLaPrimera,
        ejercicios,
      });
      return;
    }
    apuntarSitio(unitId, sitioDe(leccion.numero, leccion.pasos, siguiente));
  }

  /** Lo que pasa al saber si se acertó: la hoja, el aviso y, si se falló, el repaso. */
  function resolver(acierto: boolean, tropiezos: readonly number[] = []): void {
    // Solo se resuelve con un ejercicio en pantalla.
    const actual = paso as PasoDeEjercicio;
    const ejercicio = actual.ejercicio;
    const origen = actual.origen;
    if (origen !== null) {
      // Lo que costó al tocar entra en la cola aunque el tramo saliera, con la
      // llave de siempre: la posición de la nota.
      for (const index of tropiezos) {
        onFallo(origen.unitId, index);
      }
      // Sin tropiezos, fallar apunta la pregunta de la que sale el paso.
      if (!acierto && tropiezos.length === 0) {
        onFallo(origen.unitId, origen.index);
      }
    }
    const porque = porqueDe(ejercicio, notacion, numeracion);
    if (acierto) {
      void avisos.acierto(tonalidad.tonic);
      setResultado({
        acierto: true,
        titulo: tituloDelAcierto(ejercicio, estado.seguidas + 1),
        ...(porque === undefined ? {} : { porque }),
      });
      return;
    }
    setResultado({
      acierto: false,
      buena: laBuena(ejercicio, notacion, numeracion),
      ...(porque === undefined ? {} : { porque }),
      vuelve: !yaDichoQueVuelve,
    });
    setYaDichoQueVuelve(true);
  }

  const resolverDelMicro = useFuncionEstable((acierto: boolean, tropiezos: readonly number[]) =>
    resolver(acierto, tropiezos),
  );

  function comprobarAhora(): void {
    const actual = paso as PasoDeEjercicio;
    resolver(comprobar(actual.ejercicio, respuesta!));
  }

  /*
    **Intro comprueba y Esc pregunta si lo dejas** (`aprender-diseno.md`, 3.3).
    Intro solo cuando el foco no está en un botón, que ya contesta él al Intro; y
    al comprobar el foco va a «Continuar», así que otro Intro sigue.
  */
  const teclas = useFuncionEstable((evento: KeyboardEvent) => {
    if (evento.key === 'Escape') {
      setDejando(true);
      return;
    }
    const enUnMando = (evento.target as HTMLElement).closest('button, a, input, textarea');
    if (
      evento.key === 'Enter' &&
      enUnMando === null &&
      paso?.clase === 'ejercicio' &&
      !seContestaConElMicro(paso) &&
      resultado === null &&
      estaLista(paso.ejercicio, respuesta)
    ) {
      evento.preventDefault();
      comprobarAhora();
    }
  });
  useEffect(() => {
    document.addEventListener('keydown', teclas);
    return () => document.removeEventListener('keydown', teclas);
  }, [teclas]);

  /* v8 ignore next 3 -- al acabar la lección quien la monta pinta su final y esta se desmonta */
  if (paso === null) {
    return null;
  }

  const saltar = textoDeSaltar(pide);
  const botonSaltar = saltar !== undefined && (
    <Button
      variant="quiet"
      className="mt-2 w-full"
      onClick={() => avanzar(saltarLosQuePiden(estado, pide))}
    >
      {saltar}
    </Button>
  );

  let accion: ReactNode;
  if (paso.clase === 'tarjeta') {
    accion = (
      <Button className="w-full" onClick={() => avanzar(seguir(estado))}>
        Continuar
      </Button>
    );
  } else if (seContestaConElMicro(paso)) {
    // Sin «Comprobar»: lo juzga el micro. Queda la salida de no poder ahora.
    accion = botonSaltar;
  } else {
    const ejercicio = paso.ejercicio;
    accion = (
      <>
        <Comprobar
          listo={estaLista(ejercicio, respuesta)}
          falta={loQueFalta(ejercicio)}
          onComprobar={comprobarAhora}
        />
        {botonSaltar}
      </>
    );
  }

  const oido = oidoDelPaso(paso);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-border bg-background shrink-0 border-b px-4 py-2">
        <div className="mx-auto flex w-full max-w-160 items-center gap-3">
          <button
            type="button"
            className="size-tap text-text-muted hover:text-text hover:bg-surface-raised flex shrink-0 cursor-pointer items-center justify-center rounded-full"
            onClick={() => setDejando(!dejando)}
            aria-expanded={dejando}
            aria-label="Cerrar la lección"
          >
            <IconoCerrar />
          </button>
          <BarraDeLeccion
            hechos={estado.hechos}
            total={estado.hechos + estado.cola.length}
            className="flex-1"
          />
          <span
            aria-hidden={estado.seguidas < 3}
            className={`rotulo w-20 shrink-0 text-right tabular-nums ${
              estado.seguidas >= 3 ? 'text-tube-bright' : 'invisible'
            }`}
          >
            {estado.seguidas} seguidas
          </span>
        </div>
        <div className="mx-auto flex w-full max-w-160 flex-col gap-1 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h1 className="text-text-muted min-w-0 truncate text-base font-normal">
              {tituloDeLaUnidad}
            </h1>
            {encabezado}
          </div>
          {debajo}
        </div>
        {/* «¿Lo dejas?»: sin culpa. Lo hecho ya está apuntado paso a paso. */}
        {dejando && (
          <div
            role="group"
            aria-label="¿Lo dejas?"
            className="mx-auto flex w-full max-w-160 flex-col gap-3 pt-3"
          >
            <p className="text-text">¿Lo dejas? Lo hecho se guarda y vuelves a este paso.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setDejando(false)}>Seguir</Button>
              <Link href="/aprender" className={`${estiloBoton('quiet')} shrink-0`}>
                Salir
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Tapado se ve apagado, y no se alcanza con el tabulador (WCAG 2.4.11). */}
      <div className="flex min-h-0 grow flex-col inert:opacity-50 inert:saturate-50" inert={tapado}>
        <div className="min-h-0 grow overflow-y-auto">
          <div className="mx-auto flex min-h-full w-full max-w-160 flex-col px-4 py-6">
            <div className="my-auto flex flex-col gap-6">
              <PasoDeLeccion
                key={llave}
                paso={paso}
                corregido={resultado !== null}
                onResponder={setRespuesta}
                notacion={notacion}
                tonalidad={tonalidad}
                onOir={escuchar}
                onResuelto={resolverDelMicro}
                tituloRef={titulo}
              />
              {/* El profesor, al pulsar «¿Te lo explico?»: en la lección no flota,
                  va debajo del paso, que sigue a la vista. */}
              {explicando && (
                <section
                  ref={profesor}
                  aria-label="El profesor"
                  tabIndex={-1}
                  className="outline-none"
                >
                  <Suspense fallback={<p role="status">Llamando al profesor…</p>}>
                    <Teacher unitId={unitId} compact />
                  </Suspense>
                </section>
              )}
            </div>
          </div>
        </div>

        <HojaDeRespuesta
          className="shrink-0"
          resultado={resultado}
          accion={accion}
          // Con la hoja arriba hay resultado: «Continuar» solo sale entonces.
          onContinuar={() => avanzar(seguir(estado, resultado!.acierto))}
          valvula={
            <Mascota
              gesto={resultado?.acierto ? 'contenta' : 'pensando'}
              decorativa
              className="size-16"
            />
          }
          {...(oido === undefined ? {} : { onOirOtraVez: () => escuchar(oido) })}
          onExplicar={() => setExplicando(true)}
          sinConexion={!enLinea}
        />
      </div>
    </div>
  );
}
