'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
  comprobar,
  empezarLeccion,
  leccionTerminada,
  loQuePide,
  pasoActual,
  saltarLosQuePiden,
  seguir,
  type EnLaLeccion,
  type KeyMode,
  type Origen,
  type Paso,
  type PasoDeEjercicio,
  type PitchClass,
  type Respuesta,
  type TipoDeEjercicio,
} from '@core/music';
import { useAvisosSonoros } from '@state/avisos-sonoros';
import { useNotacion } from '@state/notacion';
import { useNumeracion } from '@state/numeracion';
import { BarraDeLeccion } from '@ui/BarraDeLeccion';
import { Button } from '@ui/Button';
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

/**
 * Lo que se sabe al acabar una sesión de pasos sueltos: el repaso o la práctica.
 */
export interface FinDeLaSesion {
  /** Los pasos que tenía al empezar. */
  readonly total: number;
  readonly aLaPrimera: number;
  /** Cuántos se fallaron alguna vez, aunque luego se acertaran. */
  readonly fallados: number;
  /** Los que se quitaron con «Ahora sin guitarra» o «Ahora sin sonido». */
  readonly saltados: number;
  /** Los ids de lo fallado y de lo saltado: con ellos se puntúa el simulacro. */
  readonly idsFallados: readonly string[];
  readonly idsSaltados: readonly string[];
}

/** Un paso que se contesta: las ideas sueltas no se repasan. */
function esEjercicio(paso: Paso): paso is PasoDeEjercicio {
  return paso.clase === 'ejercicio';
}

/**
 * El repaso y la práctica del día, hechos como una lección más.
 *
 * Es el mismo ritmo que la lección de tres partes (adr/0161): una pregunta por
 * pantalla, la barra arriba, «Comprobar» abajo, la hoja de respuesta que sube y
 * dice el porqué, y **lo fallado vuelve al final** hasta acertarlo una vez, sin
 * vidas y sin bloquear. La máquina es la del dominio (`empezarLeccion`,
 * `seguir`, `comprobar`), así que aquí solo se pinta el paso que toca.
 *
 * **Los pasos los pinta la lección** (`PasoDeLeccion`): una sola manera de
 * pintar un paso, así que lo que se aprende se repasa con la misma cara, de los
 * diez tipos. Esta pieza se queda con lo suyo: la cola, la hoja y el final. Las
 * ideas sueltas, si llegan, se quitan al empezar: aquí se contesta.
 *
 * Quien la monta decide qué se apunta: `onAcierto` y `onFallo` llegan solo con
 * los pasos que salen de una pregunta guardada, y sin plan no se pasan.
 *
 * **`sinVolver` es el simulacro** de la prueba de acceso (adr/0167): cada paso se
 * contesta una vez, como en un examen, y lo fallado no vuelve al final. La hoja
 * sigue diciendo la buena y el porqué, que es una práctica.
 *
 * **`alPrimerFallo` es el reto de la unidad** (adr/0258): del tirón, y el primer
 * fallo lo acaba. La hoja dice la buena igual, y «Continuar» lleva al final.
 */
export function SesionDePasos({
  pasos,
  tonic,
  mode,
  onAcierto,
  onFallo,
  onTerminar,
  onSalir,
  sinVolver = false,
  alPrimerFallo = false,
  alDejar = 'Lo contestado ya se ha guardado.',
}: {
  readonly pasos: readonly Paso[];
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly onAcierto?: (origen: Origen) => void;
  readonly onFallo?: (origen: Origen) => void;
  readonly onTerminar: (fin: FinDeLaSesion) => void;
  readonly onSalir: () => void;
  /** Lo fallado no vuelve: el simulacro. */
  readonly sinVolver?: boolean;
  /** El primer fallo acaba la sesión: el reto de la unidad (adr/0258). */
  readonly alPrimerFallo?: boolean;
  /** Lo que se dice al preguntar si se deja, tras «¿Lo dejas?». */
  readonly alDejar?: string;
}) {
  const [estado, setEstado] = useState<EnLaLeccion>(() =>
    empezarLeccion({ pasos: pasos.filter(esEjercicio) }, { sinVolver, alPrimerFallo }),
  );
  const [idsSaltados, setIdsSaltados] = useState<readonly string[]>([]);
  const [total] = useState(() => estado.cola.length);
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [resultado, setResultado] = useState<ResultadoDeRespuesta | null>(null);
  // «Vuelve al final de la lección» se dice la primera vez y ya.
  const [vueltaDicha, setVueltaDicha] = useState(false);
  const [dejando, setDejando] = useState(false);
  const avisos = useAvisosSonoros();
  // Do-Re-Mi o C-D-E, como lo haya elegido cada uno (adr/0163): el dominio
  // escribe en cifrado y aquí se dice en la notación elegida.
  const notacion = useNotacion();
  // Y las octavas, como las cuente cada uno (adr/0177).
  const numeracion = useNumeracion();
  // Un reproductor para toda la sesión, no uno por pregunta (adr/0131).
  const escuchar = useEscuchar(tonic, mode);

  const actual = pasoActual(estado) as PasoDeEjercicio | null;

  // Al pasar a otro paso, el foco va a su enunciado: quien usa el lector oye la
  // pregunta nueva y no se queda en un «Continuar» que ya no está.
  const enunciadoRef = useRef<HTMLHeadingElement>(null);
  const primero = useRef(true);
  const idActual = actual?.id ?? null;
  const vuelta = estado.hechos;
  useEffect(() => {
    if (primero.current) {
      primero.current = false;
      return;
    }
    enunciadoRef.current?.focus();
  }, [idActual, vuelta]);

  // Terminada la sesión, se avisa una vez. En un efecto y no al pulsar porque la
  // última puede acabar también saltando lo que queda.
  const avisado = useRef(false);
  useEffect(() => {
    if (leccionTerminada(estado) && !avisado.current) {
      avisado.current = true;
      onTerminar({
        total,
        aLaPrimera: estado.aLaPrimera,
        fallados: estado.fallados.length,
        saltados: estado.saltados,
        idsFallados: estado.fallados,
        idsSaltados,
      });
    }
  }, [estado, total, idsSaltados, onTerminar]);

  /**
   * Lo que pasa al saber si se acertó. En tocar llegan además las posiciones que
   * costaron (`tropiezos`): se apuntan ellas, que son la llave de la cola de las
   * unidades de tocar, y no la primera nota del tramo.
   */
  const corregir = useFuncionEstable((acierto: boolean, tropiezos: readonly number[] = []) => {
    const paso = actual!;
    const origen = paso.origen;
    if (origen !== null) {
      const apuntes: readonly Origen[] =
        tropiezos.length === 0
          ? [origen]
          : tropiezos.map((index) => ({ unitId: origen.unitId, index }));
      for (const apunte of apuntes) {
        (acierto ? onAcierto : onFallo)?.(apunte);
      }
    }
    const porque = porqueDe(paso.ejercicio, notacion, numeracion);
    if (acierto) {
      void avisos.acierto(tonic);
      setResultado({
        acierto: true,
        titulo: tituloDelAcierto(paso.ejercicio, estado.seguidas + 1),
        ...(porque === undefined ? {} : { porque }),
      });
      return;
    }
    setResultado({
      acierto: false,
      buena: laBuena(paso.ejercicio, notacion, numeracion),
      ...(porque === undefined ? {} : { porque }),
      vuelve: !vueltaDicha && !sinVolver && !alPrimerFallo,
    });
    setVueltaDicha(true);
  });

  if (actual === null) {
    return null;
  }

  const ejercicio = actual.ejercicio;

  function continuar(): void {
    setEstado(seguir(estado, resultado!.acierto));
    setRespuesta(null);
    setResultado(null);
  }

  const pide = loQuePide(actual);
  const textoSaltar = textoDeSaltar(pide);
  const saltar =
    textoSaltar === undefined ? null : (
      <Button
        variant="quiet"
        className="mt-2 w-full"
        onClick={() => {
          const sigue = saltarLosQuePiden(estado, pide);
          setIdsSaltados([
            ...idsSaltados,
            ...estado.cola.filter((paso) => !sigue.cola.includes(paso)).map((paso) => paso.id),
          ]);
          setEstado(sigue);
          setRespuesta(null);
        }}
      >
        {textoSaltar}
      </Button>
    );

  const accion: ReactNode = seContestaConElMicro(actual) ? (
    <div className="mt-3 flex flex-col">
      {/* Tocar y cantar no se comprueban: los juzga el micro. */}
      <p className="text-text-muted text-center">Te escucha el micro; sostén cada nota.</p>
      {saltar}
    </div>
  ) : (
    <div className="mt-3 flex flex-col">
      <Comprobar
        listo={estaLista(ejercicio, respuesta)}
        falta={loQueFalta(ejercicio)}
        onComprobar={() => corregir(comprobar(ejercicio, respuesta!))}
      />
      {saltar}
    </div>
  );
  const oido = oidoDelPaso(actual);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 grow overflow-y-auto">
        <div className="mx-auto flex w-full max-w-160 flex-col gap-6 px-4 pt-3 pb-8">
          <div className="flex items-center gap-3">
            {/* A mano y no con `ui/Button`: el relleno de lado del botón le dejaba
                cuatro píxeles al icono, y la equis se veía como un punto. */}
            <button
              type="button"
              aria-label="Dejarlo"
              aria-expanded={dejando}
              onClick={() => setDejando(!dejando)}
              className="size-tap text-text-muted hover:text-text hover:bg-surface-raised flex shrink-0 cursor-pointer items-center justify-center rounded-full"
            >
              <IconoCerrar />
            </button>
            <BarraDeLeccion hechos={estado.hechos} total={estado.hechos + estado.cola.length} />
            {estado.seguidas >= 3 && (
              <p className="text-brass-bright shrink-0 tabular-nums">{estado.seguidas} seguidas</p>
            )}
          </div>

          {dejando && (
            <div
              role="group"
              aria-label="Dejar la sesión"
              className="border-border flex flex-col gap-3 border-y py-3"
            >
              <p className="text-text">¿Lo dejas? {alDejar}</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setDejando(false)}>Seguir</Button>
                <Button variant="quiet" onClick={onSalir}>
                  Salir
                </Button>
              </div>
            </div>
          )}

          <PasoDeLeccion
            key={`${actual.id}|${estado.vueltas[actual.id] ?? 0}`}
            paso={actual}
            corregido={resultado !== null}
            onResponder={setRespuesta}
            notacion={notacion}
            tonalidad={{ tonic, mode }}
            onOir={escuchar}
            onResuelto={corregir}
            tituloRef={enunciadoRef}
          />
        </div>
      </div>

      <HojaDeRespuesta
        className="shrink-0"
        resultado={resultado}
        accion={accion}
        onContinuar={continuar}
        valvula={
          resultado === null ? undefined : (
            <Mascota gesto={resultado.acierto ? 'contenta' : 'pensando'} decorativa />
          )
        }
        {...(oido === undefined ? {} : { onOirOtraVez: () => escuchar(oido) })}
      />
    </div>
  );
}

/**
 * Qué lleva una sesión, dicho antes de empezar: «2 de oído, 1 con la guitarra y
 * 2 de leer». Lo que pide sonido o guitarra va dicho para que nadie empiece en el
 * autobús una práctica que no puede hacer, aunque se pueda saltar.
 */
export function resumenDePasos(pasos: readonly Paso[]): string {
  const cuenta = new Map<string, number>();
  for (const paso of pasos.filter(esEjercicio)) {
    const clase = CLASE_DEL_PASO[paso.ejercicio.tipo];
    const deOido = paso.ejercicio.tipo === 'verdadero-o-falso' && paso.ejercicio.oido !== undefined;
    const nombre = deOido ? 'de oído' : clase;
    cuenta.set(nombre, (cuenta.get(nombre) ?? 0) + 1);
  }
  const partes = [...cuenta].map(([nombre, cuantos]) => `${cuantos} ${nombre}`);
  return partes.length < 2
    ? partes.join('')
    : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

const CLASE_DEL_PASO: Readonly<Record<TipoDeEjercicio, string>> = {
  elegir: 'de teoría',
  'verdadero-o-falso': 'de teoría',
  ordenar: 'de teoría',
  emparejar: 'de teoría',
  'leer-pentagrama': 'de leer en el pentagrama',
  'escuchar-y-elegir': 'de oído',
  'dictado-ritmico': 'de oído',
  cantar: 'de cantar',
  'cantar-melodia': 'de cantar',
  'leer-ritmo': 'de ritmo',
  'dictado-melodico': 'de oído',
  'lectura-rapida': 'de leer en el pentagrama',
  'marcar-mastil': 'con la guitarra',
  tocar: 'con la guitarra',
};
