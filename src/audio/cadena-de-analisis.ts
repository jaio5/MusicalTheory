/**
 * Lo que las dos entradas comparten: **la misma cadena de análisis**, el mismo
 * vigilante del contexto y la misma grabadora.
 *
 * Existe porque hay dos maneras de traer el sonido —la del navegador
 * (`web-audio-input.ts`, con `getUserMedia`) y la del escritorio
 * (`native-audio-input.ts`, con `cpal` por debajo)— y **lo que se hace con él
 * tiene que ser idéntico**. Los motores de tono y de acordes están medidos con
 * estos dos pasos bajos y estas dos ventanas (adr/0152); si la nativa montara su
 * propia cadena, un filtro distinto o un suavizado de más dejarían esas medidas
 * sin valor sin que ningún test lo notara. Escrita una vez, la cambia quien la
 * cambie para las dos.
 */

import { MAX_RECORDING_SECONDS, type Recording } from './recorder';

/** Ventana de análisis por defecto. El porqué está en docs/AUDIO-PITCH.md. */
export const DEFAULT_FRAME_SIZE = 2048;

/**
 * Ventana del espectro. A 48 kHz son 5,9 Hz por casilla, que es lo que hace
 * falta para no confundir dos notas vecinas en las cuerdas graves.
 */
export const DEFAULT_SPECTRUM_SIZE = 8192;

/**
 * Por encima de esto no se analiza nada, en hercios.
 *
 * **Lo pide el clic del metrónomo**, que ahora suena durante toda la toma y el
 * micro lo oye. Es un golpe de ruido por encima de 4,5 kHz (`metronome.ts`), y
 * con dos pasos bajos aquí delante llega al análisis unos veinte decibelios más
 * abajo. No se pierde nada que se mire: el motor de tono llega a 1400 Hz y el de
 * acordes a mil; a 2,2 kHz, lo más alto que mira el croma por defecto, se quedan
 * dos decibelios.
 *
 * Es la segunda red, no la primera. Lo que deja fuera al clic es que no tiene
 * altura y que su golpe no llega a la mitad del ataque de una nota
 * (`transcribirPunteo`): medido con una guitarra sintética y el clic sumado a su
 * volumen de fuga, sin el filtro la toma ya sale entera. El filtro cubre lo que
 * esa medida no prueba —un clic más fuerte que la cuerda— y le quita al croma lo
 * que no es suyo. La toma que se graba para oírla no pasa por aquí: se graba el
 * micro tal cual.
 */
export const CORTE_DEL_ANALISIS_HZ = 3000;

/** Los dos analizadores que leen los motores. */
export interface CadenaDeAnalisis {
  /** El del tono: ventana corta y sin suavizado. */
  readonly analizador: AnalyserNode;
  /** El del espectro: ventana larga y un poco de suavizado. */
  readonly delEspectro: AnalyserNode;
  /**
   * La salida del segundo paso bajo, que es lo que oyen los dos analizadores. De
   * aquí cuelga el tono en el worklet (`tono-en-el-worklet.ts`), para oír lo mismo.
   */
  readonly filtrado: AudioNode;
}

/**
 * Cuelga de `fuente` los dos pasos bajos y los dos analizadores.
 *
 * La fuente no se conecta a los altavoces a propósito: con el ampli abierto
 * sería un acople inmediato.
 */
export function montarCadenaDeAnalisis(
  context: BaseAudioContext,
  fuente: AudioNode,
  { frameSize, spectrumSize }: { readonly frameSize: number; readonly spectrumSize: number },
): CadenaDeAnalisis {
  const analizador = context.createAnalyser();
  analizador.fftSize = frameSize;
  // El análisis es en el dominio del tiempo: cualquier suavizado entre bloques
  // solo emborronaría el ataque de la nota.
  analizador.smoothingTimeConstant = 0;

  // El segundo analizador es solo para el espectro, con ventana larga: el tono
  // quiere responder rápido y el acorde quiere ver fino, y no hay una ventana que
  // haga las dos cosas.
  const delEspectro = context.createAnalyser();
  delEspectro.fftSize = spectrumSize;
  delEspectro.smoothingTimeConstant = 0.2;

  // Dos pasos bajos seguidos: con uno solo, el clic llegaba a medias.
  const filtros = [0, 1].map(() => {
    const filtro = context.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = CORTE_DEL_ANALISIS_HZ;
    return filtro;
  });
  fuente.connect(filtros[0]!).connect(filtros[1]!);
  filtros[1]!.connect(analizador);
  filtros[1]!.connect(delEspectro);
  return { analizador, delEspectro, filtrado: filtros[1]! };
}

/**
 * Mantiene el contexto despierto mientras dure la escucha. Devuelve con qué
 * dejar de vigilarlo.
 *
 * **Reanudarlo una vez al crearlo no basta**, y esto es un fallo que llegó a
 * notarse tocando: el sistema suspende el contexto solo —al bloquear la
 * pantalla, al cambiar de dispositivo de sonido, al entrar en reposo— y
 * entonces `getFloatTimeDomainData` sigue contestando, pero escribe ceros. El
 * motor no detecta nada, la pantalla sigue diciendo «escuchando» y no se oye
 * nada: había que parar y volver a arrancar, que es lo que crea un contexto
 * nuevo.
 *
 * Se vigila por dos caminos porque avisan en momentos distintos:
 * `statechange` salta en cuanto el contexto cambia, y `visibilitychange` es el
 * que hace falta cuando el navegador lo suspendió al perder la pestaña de
 * vista y no vuelve solo al recuperarla.
 */
export function vigilarElContexto(
  context: AudioContext,
  sigueEscuchando: () => boolean,
  alNoPoderDespertarlo: () => void,
): () => void {
  const despertar = () => {
    // Solo mientras se supone que estamos escuchando: si ya se paró, dejarlo
    // dormido es lo correcto.
    /* v8 ignore next 3 -- al parar se quita el oyente, asi que esto solo protege de una carrera */
    if (!sigueEscuchando()) {
      return;
    }
    if (context.state !== 'suspended') {
      return;
    }
    // Si no se puede despertar, decirlo: lo peor que puede hacer esta pantalla
    // es seguir diciendo que escucha mientras no oye nada.
    void context.resume().catch(alNoPoderDespertarlo);
  };

  context.addEventListener('statechange', despertar);
  /* v8 ignore next 3 -- en el servidor no hay `document`, y alli esto no se monta */
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', despertar);
  }

  return () => {
    context.removeEventListener('statechange', despertar);
    /* v8 ignore next 3 -- en el servidor no hay `document`, y alli esto no se monta */
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', despertar);
    }
  };
}

/** La frase de cuando el contexto se queda dormido y no vuelve. */
export const SE_QUEDO_DORMIDO =
  'El sonido se ha quedado dormido y no hemos podido despertarlo. Para la escucha y vuelve a arrancarla.';

/**
 * Guarda el sonido crudo de un flujo para volver a mirarlo al parar.
 *
 * Con `MediaRecorder` y no leyendo bloques del analizador, que es lo que
 * parecía más directo y no vale: el analizador contesta *el último bloque*, y
 * leerlo cada tanto deja huecos y repeticiones. Un espectro calculado sobre una
 * señal con costuras se llena de faldas que no existen. `MediaRecorder` da el
 * flujo entero y seguido, que es lo único que sirve para volver a analizarlo.
 *
 * Es además lo que ya usa `media/stream-recorder.ts` para grabar la toma que
 * te descargas, así que no entra una pieza nueva en el proyecto.
 */
export class GrabadoraDelFlujo {
  /** La grabación en curso, si la hay. */
  #grabadora: MediaRecorder | null = null;
  #trozos: Blob[] = [];
  /** El reloj del tope de duración. Se apaga al parar, o quedaría suelto. */
  #relojDelTope: ReturnType<typeof setTimeout> | null = null;

  /** Empieza a guardar. Falso si no hay flujo o el navegador no sabe. */
  empezar(stream: MediaStream | null): boolean {
    if (stream === null || typeof MediaRecorder === 'undefined') {
      return false;
    }
    this.cortar();

    try {
      this.#trozos = [];
      const grabadora = new MediaRecorder(stream);
      grabadora.addEventListener('dataavailable', (evento) => {
        if (evento.data.size > 0) {
          this.#trozos.push(evento.data);
        }
      });
      grabadora.start();
      this.#grabadora = grabadora;

      // El tope no es una regla musical: son 34 MB de memoria por cada tres
      // minutos a 48 kHz. Se para sola por si alguien deja el botón puesto.
      //
      // **El reloj para esta grabadora y solo esta.** Estuvo leyendo
      // `this.#grabadora` al disparar, que es la de entonces y no la de ahora:
      // grabar diez segundos, parar, y volver a grabar dejaba un reloj vivo que
      // a los tres minutos del primero cortaba la segunda grabación por la
      // mitad, sin motivo visible. Se cierra sobre la suya y se apaga al parar.
      this.#relojDelTope = setTimeout(() => {
        /* v8 ignore next 3 -- al parar se apaga el reloj, asi que cuando salta la grabadora sigue viva */
        if (grabadora.state !== 'inactive') {
          grabadora.stop();
        }
      }, MAX_RECORDING_SECONDS * 1000);
      return true;
    } catch {
      this.#grabadora = null;
      return false;
    }
  }

  /**
   * Para y devuelve lo guardado, decodificado con `context`, en un canal: el
   * `canal` (desde cero) si lo trae, o el primero.
   */
  async parar(context: BaseAudioContext | null, canal = 0): Promise<Recording | null> {
    const grabadora = this.#grabadora;
    this.#grabadora = null;
    this.#apagarReloj();
    if (grabadora === null || context === null) {
      return null;
    }

    if (grabadora.state !== 'inactive') {
      await new Promise<void>((listo) => {
        grabadora.addEventListener('stop', () => listo(), { once: true });
        grabadora.stop();
      });
    }

    const trozos = this.#trozos;
    this.#trozos = [];
    if (trozos.length === 0) {
      return null;
    }

    try {
      const datos = await new Blob(trozos).arrayBuffer();
      const decodificado = await context.decodeAudioData(datos);
      // Un solo canal: el micro de una guitarra es mono, y si viniera estéreo
      // los dos canales dicen lo mismo para lo que hace falta aquí. **Salvo en una
      // tarjeta con dos entradas**, donde cada canal es un aparato: entonces el
      // que se eligió para escuchar (adr/0187).
      const samples = decodificado.getChannelData(
        canal < decodificado.numberOfChannels ? canal : 0,
      );
      return {
        samples: samples as Float32Array<ArrayBuffer>,
        sampleRate: decodificado.sampleRate,
      };
    } catch {
      // Un formato que el propio navegador no sabe decodificar, o el contexto
      // cerrado mientras tanto. No se enseña error: lo que se pierde es la
      // mejora, y los acordes que el motor oyó en vivo siguen ahí.
      return null;
    }
  }

  /** Corta una grabación anterior sin esperar a nada. */
  cortar(): void {
    if (this.#grabadora !== null && this.#grabadora.state !== 'inactive') {
      this.#grabadora.stop();
    }
    this.#grabadora = null;
    this.#trozos = [];
    this.#apagarReloj();
  }

  #apagarReloj(): void {
    if (this.#relojDelTope !== null) {
      clearTimeout(this.#relojDelTope);
      this.#relojDelTope = null;
    }
  }
}
