'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { BrowserMicInput } from '@media/browser-mic-input';
import type { MicInput } from '@media/mic-input';

import { microfonoElegido, useMicrofono } from './microfono';
import type { Recording, SessionRecorder } from '@media/session-recorder';
import { StreamRecorder } from '@media/stream-recorder';

import { latenciaDeEntrada } from '@audio/latencia-conocida';
import { canShareStream } from '@audio/stream-source';
import { WebAudioMetronome, type Metronome } from '@audio/metronome';
import { frequencyToMidi, papelDeLoOido, type FotogramaDeTono } from '@core/music';

import { useClaqueta, volumenQueSuena } from './claqueta';
import { contarAtras } from './cuenta-atras';
import { contar } from './metricas';

import {
  entradaActiva,
  motorDeTonoActivo,
  useListening,
  type ListeningDeps,
  sujetarLaEntrada,
} from './use-listening';
import { useSessionStore } from './session-store';

/**
 * Tocar y que se escriba: una sola pulsación para las tres cosas.
 *
 * Componer tocando estaba construido entero y **en dos tiempos**: se pulsaba
 * «apuntar», se tocaba, se paraba, y luego había que acordarse de pulsar «traer
 * lo grabado» para que aquello entrara en la canción. Y grabar el sonido era
 * otra herramienta en otra pestaña que no se enteraba de nada, cuando es la
 * misma acción —tocar algo y quedárselo—
 * ([adr/0034](../../docs/adr/0034-tres-maneras-de-escribir-la-misma-cancion.md)).
 *
 * Aquí se juntan: al empezar se abre el micro de análisis, se empieza a grabar y
 * se marca el tramo; al parar se cierra todo y se devuelve la toma. Lo que hace
 * falta hacer con lo apuntado —convertirlo en una parte— lo hace
 * `apuntar-lo-tocado.ts`, que es lo que comparte con el botón de siempre.
 *
 * **Es un micrófono, no dos.** Lo fueron: `audio/` abría el suyo para el tono y
 * el croma y `media/` otro para los bytes, y dos `getUserMedia` sobre el mismo
 * aparato son dos permisos y dos pilotos —y en un iPhone, el segundo puede
 * quedarse con el dispositivo y dejar al primero sin señal—. No hacía falta:
 * el grabador de `media/` **recibe** un `MediaStream`, no lo pide, así que aquí
 * se le presta el que ya está abierto (`audio/stream-source.ts`). Si la entrada
 * no tiene flujo que prestar —los dobles de los tests no lo tienen— se abre el
 * de `media/` como antes.
 *
 * **Y el sonido no sale de aquí.** Se graba para poder oírlo y descargarlo, como
 * ya hacía la grabadora.
 *
 * **El clic suena toda la toma**, no solo en la cuenta: es el mismo metrónomo,
 * que sigue después del compás uno con el tempo y el compás de la pantalla y el
 * volumen de `claqueta.ts`. Y mientras suena se apunta **cada análisis** del
 * motor de tono, no solo el historial de la sesión —que guarda veinticuatro
 * notas—: es lo que deja transcribir un punteo de la longitud que sea
 * (`transcribirPunteo`).
 *
 * **No tiene tope de compases**: se toca hasta que se para. El único tope es el de
 * diez minutos de `TOPE_DE_LA_TOMA_S`, que no es musical.
 */

/**
 * Lo más que dura una toma, en segundos: diez minutos.
 *
 * No es un límite de lo que se puede tocar sino una red para quien deja el micro
 * abierto y se va. Lo que crece con la toma son los análisis —veinte por
 * segundo, unos 130 bytes cada uno medidos en V8: megabyte y medio en diez
 * minutos— y el sonido grabado para oírlo, que en el Opus de Chromium sale a un
 * mega por minuto (236 KB una toma de catorce segundos). Diez minutos son unos
 * doce megas, que cualquier teléfono aguanta; una tarde entera, no.
 */
export const TOPE_DE_LA_TOMA_S = 600;

export type FaseDeTocar = 'quieto' | 'preparando' | 'contando' | 'tocando';

export interface Toma {
  readonly recording: Recording;
  /** La dirección para oírla. La suelta quien la recibe. */
  readonly url: string;
  /**
   * Cuándo empezó a grabarse, en la escala de `performance.now`: lo que hace
   * falta para poner en la rejilla de la toma lo que se lea después del sonido
   * (adr/0234).
   */
  readonly grabadaDesde: number;
}

/** Lo que se oyó durante la toma, para transcribirlo al parar. */
export interface LecturaDeLaToma {
  /** Cada análisis del motor de tono. Vacío si el motor no sabe darlos. */
  readonly fotogramas: readonly FotogramaDeTono[];
  /** Cuándo sonó cada clic desde el compás uno, en la escala de `performance.now`. */
  readonly clics: readonly number[];
  /** Dónde cayó el compás uno. */
  readonly empiezaEn: number;
  readonly acabaEn: number;
  /**
   * El tempo y el compás **con los que se contó**, que son contra los que se
   * tocó. No los de la pantalla al parar: medir con otros pondría la rejilla de
   * lo transcrito en un tempo y lo tocado en otro.
   */
  readonly bpm: number;
  readonly beatsPerBar: number;
}

/** Lo que devuelve parar: el sonido, si se grabó, y lo que se oyó. */
export interface Parada {
  readonly toma: Toma | null;
  readonly lectura: LecturaDeLaToma;
}

export interface TocarYApuntar {
  readonly fase: FaseDeTocar;
  /** Qué ha ido mal, si algo ha ido mal. */
  readonly mensaje: string | null;
  /** Cuántos segundos llevas tocando. */
  readonly segundos: number;
  /**
   * Golpes que quedan de la cuenta atrás, o nulo si no está contando.
   *
   * Se enseña además de oírse: un número que baja dice cuándo entrar mejor que
   * cuatro clics a los que hay que ponerle la cuenta uno mismo.
   */
  readonly cuenta: number | null;
  /**
   * El pulso del compás que acaba de sonar, de 0 en adelante, o nulo si no hay
   * clic: se enseña como una luz, para quien toca con el volumen quitado.
   */
  readonly pulso: number | null;
  /**
   * Lo que parece la toma mientras suena —rasgueo o punteo—, o nulo si aún no
   * ha sonado lo bastante (`papelDeLoOido`, adr/0228). Es para enseñar lo que se
   * va oyendo; lo que se escribe se decide al parar, con la toma entera.
   */
  readonly oido: 'ritmica' | 'punteo' | null;
  /**
   * Empieza. Con `conCuenta` en falso no cuenta los dos compases ni pone clic.
   *
   * Lo pide «solo grabar»: ahí no se escribe nada, así que no hay rejilla que
   * cuadrar y la cuenta solo sería esperar por esperar
   * ([adr/0056](../../docs/adr/0056-grabar-es-un-papel-de-la-toma.md)).
   */
  readonly empezar: (conCuenta?: boolean) => Promise<void>;
  /** Para, y devuelve la toma de audio si la hubo y lo que se oyó. */
  readonly parar: () => Promise<Parada>;
}

export interface TocarDeps extends ListeningDeps {
  readonly createMic?: () => MicInput;
  readonly createRecorder?: () => SessionRecorder;
  readonly createMetronome?: () => Metronome;
}

/**
 * El flujo del micro que ya está abierto para analizar, si lo hay.
 *
 * Nulo cuando la entrada no puede prestarlo: los dobles de los tests no tienen
 * `MediaStream` detrás, y entonces se abre el de `media/` como siempre.
 */
function flujoPrestado(): MediaStream | null {
  const entrada = entradaActiva();
  return canShareStream(entrada) ? entrada.stream : null;
}

export function useTocarYApuntar(deps: TocarDeps = {}): TocarYApuntar {
  const acciones = useSessionStore((state) => state.actions);
  // Con acordes encendidos: sin el croma no hay progresión que apuntar, que es
  // la mitad de lo que se viene a hacer aquí.
  const escucha = useListening({ ...deps, chords: true });

  const [fase, setFase] = useState<FaseDeTocar>('quieto');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [segundos, setSegundos] = useState(0);
  const [cuenta, setCuenta] = useState<number | null>(null);
  const [pulso, setPulso] = useState<number | null>(null);
  const [oido, setOido] = useState<'ritmica' | 'punteo' | null>(null);

  const micRef = useRef<MicInput | null>(null);
  const soltarRef = useRef<(() => void) | null>(null);
  const grabadorRef = useRef<SessionRecorder | null>(null);
  const metronomoRef = useRef<Metronome | null>(null);
  /** Cómo cortar la cuenta atrás si se para en mitad. Nulo si no está contando. */
  const cortarCuentaRef = useRef<(() => void) | null>(null);
  /** Lo que se va oyendo: se llena durante la toma y se entrega al parar. */
  const fotogramasRef = useRef<FotogramaDeTono[]>([]);
  const clicsRef = useRef<number[]>([]);
  const empiezaEnRef = useRef(0);
  const grabadaDesdeRef = useRef(0);
  const tempoRef = useRef({ bpm: 0, beatsPerBar: 0 });
  const dejarDeOirRef = useRef<(() => void) | null>(null);
  /**
   * La fase y la escucha, para la limpieza: el efecto que limpia se escribe una
   * vez y tiene que leer las de ahora, no las del primer render.
   */
  const faseRef = useRef<FaseDeTocar>('quieto');
  const escuchaRef = useRef(escucha);
  useEffect(() => {
    faseRef.current = fase;
    escuchaRef.current = escucha;
  });

  // Las fábricas en una referencia, y no en las dependencias: un componente que
  // pase funciones anónimas las cambia en cada render, y ahí dentro eso cerraría
  // el micrófono cada vez.
  const fabricas = useRef(deps);
  useEffect(() => {
    fabricas.current = deps;
  });

  // El volumen se puede mover mientras suena, y se oye en el siguiente clic.
  const volumen = useClaqueta(volumenQueSuena);
  useEffect(() => {
    metronomoRef.current?.setVolume?.(volumen);
  }, [volumen]);

  // El contador se pone a cero al empezar, no aquí: reiniciarlo dentro del
  // efecto es escribir estado durante una sincronización y encadena renders.
  // Aquí solo se enchufa y se desenchufa el reloj.
  const tocando = fase === 'tocando';
  useEffect(() => {
    if (!tocando) {
      return;
    }
    const desde = Date.now();
    const tic = setInterval(() => {
      setSegundos(Math.floor((Date.now() - desde) / 1000));
      setOido(papelDeLoOido(fotogramasRef.current));
    }, 500);
    return () => {
      clearInterval(tic);
    };
  }, [tocando]);

  /**
   * Cuenta los dos compases, dice dónde cae el compás uno **y deja el clic
   * sonando**.
   *
   * El tempo sale del ajuste que ya hay y no se pregunta aquí: es el mismo con el
   * que después se miden los pulsos de cada acorde, así que dos sitios donde
   * elegirlo serían dos tempos distintos para la misma toma.
   */
  const contarAntesDeApuntar = useCallback(async (): Promise<{
    readonly fase: 'contada' | 'cortada';
    readonly empiezaEn: number;
  }> => {
    const { bpm, beatsPerBar } = useSessionStore.getState();
    tempoRef.current = { bpm, beatsPerBar };
    const metronomo = fabricas.current.createMetronome?.() ?? new WebAudioMetronome();
    metronomoRef.current = metronomo;
    clicsRef.current = [];
    // **La toma empieza en la cuenta, no en el compás uno.** Marcada ya, el
    // metrónomo de la barra se calla y no deja cambiar el tempo durante los dos
    // compases: sonarían dos pulsos, y el que se oye al contar es el que manda.
    useClaqueta.getState().acciones.marcarToma(true);
    setFase('contando');

    // La luz del pulso: cuántos clics han sonado, contando la cuenta. Como la
    // cuenta son compases enteros, el primero de la toma vuelve a ser el uno.
    let sonados = 0;
    const cuentaAtras = contarAtras({
      metronomo,
      bpm,
      beatsPerBar,
      volumen: volumenQueSuena(useClaqueta.getState()),
      alQuedar: (quedan) => {
        setCuenta(quedan);
      },
      alClic: (instante) => {
        clicsRef.current.push(instante);
        setPulso(sonados % beatsPerBar);
        sonados += 1;
      },
    });
    cortarCuentaRef.current = cuentaAtras.cortar;

    const empiezaEn = await cuentaAtras.terminada;

    cortarCuentaRef.current = null;
    setCuenta(null);

    if (empiezaEn === null) {
      metronomoRef.current = null;
      setPulso(null);
      useClaqueta.getState().acciones.marcarToma(false);
      await metronomo.dispose();
      return { fase: 'cortada', empiezaEn: 0 };
    }
    return { fase: 'contada', empiezaEn };
  }, []);

  const empezar = useCallback(
    async (conCuenta = true) => {
      setMensaje(null);
      setSegundos(0);
      setOido(null);
      setFase('preparando');

      // Primero el análisis: es lo que de verdad hace falta para escribir. Si el
      // sonido no se puede grabar se sigue sin él, pero sin motor no hay nada que
      // apuntar y entonces no se empieza.
      await escucha.start();
      const { listening, message } = useSessionStore.getState();
      if (listening !== 'listening') {
        // **El porqué, aquí y no solo en la barra.** La barra lo enseñaba en
        // rojo pequeño en su esquina —en un teléfono, ni eso— y quien había
        // pulsado «Tocar» veía que el botón volvía a su sitio sin más.
        setMensaje(message ?? 'No se ha podido abrir el micrófono. Vuelve a pulsar.');
        setFase('quieto');
        return;
      }

      // **La cuenta atrás va aquí: con el micro ya abierto y antes de grabar.**
      //
      // Antes del micro no puede ir, porque abrirlo pide permiso y puede tardar: la
      // cuenta se quedaría sonando mientras el navegador pregunta. Y antes de
      // grabar porque así lo descargado empieza en el compás uno y no con dos
      // compases de cuenta. **La claqueta sí entra en la toma** si sale por los
      // altavoces, porque sigue sonando mientras se toca: es un golpe de ruido
      // agudo y corto, como en cualquier grabación hecha con claqueta.
      // Sin cuenta cuando no se va a escribir nada: no hay rejilla que cuadrar, así
      // que contar sería esperar por esperar.
      // La entrada queda sujeta hasta que el grabador pare: elegir otro micro a
      // mitad espera a que acabe (`use-listening.ts`, `sujetarLaEntrada`).
      soltarRef.current?.();
      soltarRef.current = sujetarLaEntrada();
      const cuentaAtras = conCuenta
        ? await contarAntesDeApuntar()
        : ({ fase: 'contada', empiezaEn: performance.now() } as const);
      if (cuentaAtras.fase === 'cortada') {
        soltarRef.current?.();
        soltarRef.current = null;
        await escucha.stop();
        setFase('quieto');
        return;
      }
      // **Lo que tarda el sonido en llegar, descontado** (adr/0072 lo dejaba
      // fuera, adr/0157 lo trae): lo tocado en el compás uno llega al análisis
      // esos milisegundos después, así que la rejilla se corre lo mismo. La de
      // escritorio lo sabe por `cpal`; la del navegador dice lo que da el
      // navegador (adr/0187), y si no da nada es cero. Lo de los altavoces no va
      // aquí: `empiezaEn` ya es cuando se oye el clic (`metronome.ts`).
      const empiezaEn = cuentaAtras.empiezaEn + latenciaDeEntrada(entradaActiva());

      // El micro de análisis ya está abierto: se le pide prestado el flujo en vez
      // de abrir otro. Solo si no tiene —una entrada de mentira en un test, o un
      // navegador raro— se cae al micrófono de `media/`, que es lo que se hacía
      // siempre.
      const prestado = flujoPrestado();
      let flujo = prestado;
      let motivo: string | null = null;

      if (flujo === null) {
        const mic = fabricas.current.createMic?.() ?? new BrowserMicInput();
        micRef.current = mic;
        // El micro elegido en la barra, también por este camino: abrir el del
        // sistema aquí grabaría de otro aparato que el que se está oyendo. Salvo
        // si el elegido no está y se oye por el del sistema: pedirlo fallaría.
        const elegido = useMicrofono.getState().cayo ? null : microfonoElegido();
        await mic.start(elegido === null ? {} : { deviceId: elegido });
        if (mic.state === 'running' && mic.stream !== null) {
          flujo = mic.stream;
        } else {
          motivo = mic.errorMessage;
          micRef.current = null;
        }
      }

      if (flujo !== null) {
        const grabador = fabricas.current.createRecorder?.() ?? new StreamRecorder();
        grabadorRef.current = grabador;
        await grabador.start({ audio: flujo });
        grabadaDesdeRef.current = performance.now();
        if (grabador.state !== 'recording') {
          motivo = grabador.errorMessage;
          grabadorRef.current = null;
          await micRef.current?.stop();
          micRef.current = null;
        }
      }

      if (grabadorRef.current === null) {
        // Se sigue: lo que se viene a hacer es escribir la canción, y quedarse sin
        // la toma de audio no impide ninguna de las dos cosas.
        setMensaje(motivo ?? 'No he podido grabar el sonido, pero te sigo oyendo.');
      }

      // **El tramo empieza donde cae el compás uno**, que es un pulso después del
      // último clic y lo calcula la cuenta atrás. Puesto en el instante del último
      // clic, todo lo tocado saldría desplazado un pulso.
      //
      // **`performance.now` y no `Date.now`.** Es el reloj con el que se apuntan
      // los acordes del motor y las notas del historial, y mezclarlos deja los
      // instantes a mil millones de distancia: el punteo se quedaría entero fuera
      // del tramo y no aparecería ni una nota.
      // **Cada análisis, desde el compás uno.** Se apunta aquí y no en el estado de
      // la sesión porque son veinte por segundo y nadie los pinta: meterlos en el
      // almacén repintaría a todos los suscritos a ese ritmo.
      fotogramasRef.current = [];
      empiezaEnRef.current = empiezaEn;
      if (!conCuenta) {
        // Sin cuenta no hay rejilla, pero la lectura lleva su tempo igual.
        const { bpm, beatsPerBar } = useSessionStore.getState();
        tempoRef.current = { bpm, beatsPerBar };
      }
      dejarDeOirRef.current =
        motorDeTonoActivo()?.subscribeFrames?.((fotograma) => {
          fotogramasRef.current.push({
            at: fotograma.at,
            midi: fotograma.frequency === null ? null : frequencyToMidi(fotograma.frequency),
            clarity: fotograma.clarity,
            rms: fotograma.rms,
          });
        }) ?? null;

      // **Y el acorde que ya suena entra como el primero, en el compás uno.** Quien
      // rasguea durante la cuenta ya lo tiene puesto al llegar, y el croma solo
      // avisa cuando cambia: sin esto el primero no se escribía nunca. Sin cuenta
      // no hay compás uno donde ponerlo (`OpcionesDeCaptura`).
      acciones.startCapture(empiezaEn, { conElQueSuena: conCuenta });
      // Se cuenta al arrancar de verdad, pasada la cuenta atrás: una toma cortada
      // en la cuenta no es una toma. Solo el evento, nada de lo que suena (adr/0110).
      contar('toma-grabada');
      setFase('tocando');
    },
    [acciones, contarAntesDeApuntar, escucha],
  );

  const parar = useCallback(async (): Promise<Parada> => {
    // **Parar en mitad de la cuenta la corta y no empieza nada.** Sin esto, el
    // botón no hacía nada durante dos compases y luego arrancaba solo: pulsar
    // para no grabar y acabar grabando es lo contrario de lo que se pidió.
    cortarCuentaRef.current?.();

    const acabaEn = performance.now();
    acciones.stopCapture(acabaEn);

    dejarDeOirRef.current?.();
    dejarDeOirRef.current = null;
    const lectura: LecturaDeLaToma = {
      fotogramas: fotogramasRef.current,
      clics: clicsRef.current,
      empiezaEn: empiezaEnRef.current,
      acabaEn,
      ...tempoRef.current,
    };
    fotogramasRef.current = [];
    clicsRef.current = [];

    // El clic se calla con la toma, y la barra recupera su metrónomo.
    const metronomo = metronomoRef.current;
    metronomoRef.current = null;
    setPulso(null);
    useClaqueta.getState().acciones.marcarToma(false);
    await metronomo?.dispose();

    const grabador = grabadorRef.current;
    grabadorRef.current = null;
    const mic = micRef.current;
    micRef.current = null;

    // **El grabador primero y la escucha después**, que es lo que cambia al
    // compartir el micro: ahora graba sobre el flujo de la entrada de análisis,
    // y cerrarla antes le cortaba la toma por el final.
    const recording = grabador === null ? null : await grabador.stop();
    soltarRef.current?.();
    soltarRef.current = null;

    await escucha.stop();
    await mic?.stop();
    setFase('quieto');

    return {
      toma:
        recording === null
          ? null
          : {
              recording,
              url: URL.createObjectURL(recording.blob),
              grabadaDesde: grabadaDesdeRef.current,
            },
      lectura,
    };
  }, [acciones, escucha]);

  // Irse de la pantalla en mitad de una toma no puede dejar el micrófono
  // abierto: en una aplicación cuya primera promesa es que el audio no sale de
  // aquí, un micro que sigue encendido cuando ya no se ve es el peor fallo.
  useEffect(() => {
    return () => {
      void grabadorRef.current?.stop();
      void micRef.current?.stop();
      // La claqueta también: irse de la pantalla contando dejaba el clic sonando
      // encima de la pantalla siguiente.
      cortarCuentaRef.current?.();
      void metronomoRef.current?.dispose();
      dejarDeOirRef.current?.();
      dejarDeOirRef.current = null;
      useClaqueta.getState().acciones.marcarToma(false);
      soltarRef.current?.();
      soltarRef.current = null;
      grabadorRef.current = null;
      micRef.current = null;
      metronomoRef.current = null;

      // **Y lo que la toma había puesto en la sesión.** El micro ya no se cierra
      // al cambiar de pantalla —lo sujeta la barra, que no se va—, así que irse a
      // mitad de una toma dejaba la sesión «capturando» con el análisis abierto:
      // la barra encendida en `/afinar` sobre una toma que ya no existía.
      // Se para como al pulsar «Parar»: la captura y la escucha que abrió la toma.
      // Estando quieto no se toca: ese micro, si lo hay, es de la barra.
      if (useSessionStore.getState().capturing) {
        useSessionStore.getState().actions.stopCapture(performance.now());
      }
      if (faseRef.current !== 'quieto') {
        void escuchaRef.current.stop();
      }
    };
  }, []);

  return { fase, mensaje, segundos, cuenta, pulso, oido, empezar, parar };
}
