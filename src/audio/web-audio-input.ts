/**
 * Entrada de audio sobre Web Audio.
 *
 * Es el único sitio del proyecto que construye un AudioContext, y el único que
 * llama a getUserMedia **para analizar**. Todo lo demás habla con la interfaz
 * AudioInput.
 *
 * Presta su flujo a quien grabe (`stream-source.ts`), y por eso componer tocando
 * ya no abre un segundo micrófono para quedarse con la toma.
 */

import { errorDelMicro } from '@core/error-del-micro';
import { EstadoObservable, type Oyente } from '@core/estado-observable';
import {
  DEFAULT_FRAME_SIZE,
  DEFAULT_SPECTRUM_SIZE,
  GrabadoraDelFlujo,
  montarCadenaDeAnalisis,
  SE_QUEDO_DORMIDO,
  vigilarElContexto,
  type CadenaDeAnalisis,
} from './cadena-de-analisis';
import type { LatenciaConocida } from './latencia-conocida';
import type { AudioRecorder, Recording } from './recorder';
import type { StreamSource } from './stream-source';
import type { ConMedidor } from './medidor-de-entrada';
import {
  latenciaDeIdaYVuelta,
  montarRamaDelMonitor,
  type ConMonitor,
  type RamaDelMonitor,
} from './monitor';
import {
  escucharElPicoDe,
  montarTonoEnElWorklet,
  type ConTonoEnElWorklet,
  type TonoEnElWorklet,
} from './tono-en-el-worklet';
import {
  indiceDelCanal,
  type AudioInput,
  type AudioInputError,
  type AudioInputOptions,
  type AudioInputState,
  type CanalDeEntrada,
  type ConCanales,
} from './audio-input';

/** Se sigue exportando desde aquí: es donde lo buscan los tests de la toma. */
export { CORTE_DEL_ANALISIS_HZ } from './cadena-de-analisis';

export class WebAudioInput
  implements
    AudioInput,
    AudioRecorder,
    StreamSource,
    LatenciaConocida,
    ConTonoEnElWorklet,
    ConCanales,
    ConMedidor,
    ConMonitor
{
  readonly frameSize: number;
  readonly spectrumSize: number;

  readonly #deviceId: string | undefined;
  /** El canal pedido; el que suena puede ser otro si el aparato no lo tiene. */
  #canalPedido: CanalDeEntrada;
  readonly #estado = new EstadoObservable<AudioInputState>('idle');

  #error: AudioInputError | null = null;
  #context: AudioContext | null = null;
  #stream: MediaStream | null = null;
  #cadena: CadenaDeAnalisis | null = null;
  #tono: TonoEnElWorklet | null = null;
  /** El aparato, antes de elegir canal. */
  #fuente: MediaStreamAudioSourceNode | null = null;
  /** Lo que va de la fuente a la cadena: el canal elegido, o la mezcla. */
  #puente: GainNode | null = null;
  #separador: ChannelSplitterNode | null = null;
  #canales: number | null = null;
  /** Si la pista abierta se pidió con dos canales: con la mezcla no se piden. */
  #pidioDos = false;
  #latenciaMs: number | null = null;
  /** La rama de oírse, colgada del puente (adr/0189). */
  #monitor: RamaDelMonitor | null = null;
  /** Lo pedido para oírse, que se aplica también al abrir. Apagado de fábrica. */
  #oirse = { encendido: false, volumen: 0 };
  /** Lo que hace la rama de verdad, para no contarlo dos veces en el registro. */
  #monitorSonando = false;
  /** Lo que hay que soltar al parar: el vigilante del contexto. */
  #soltarVigilancia: (() => void) | null = null;
  readonly #grabadora = new GrabadoraDelFlujo();

  constructor(options: AudioInputOptions = {}) {
    this.frameSize = options.frameSize ?? DEFAULT_FRAME_SIZE;
    this.spectrumSize = options.spectrumSize ?? DEFAULT_SPECTRUM_SIZE;
    this.#deviceId = options.deviceId;
    this.#canalPedido = options.canal ?? 'mezcla';
  }

  get state(): AudioInputState {
    return this.#estado.valor;
  }

  get error(): AudioInputError | null {
    return this.#error;
  }

  /** No se conoce hasta arrancar: la decide el navegador, no nosotros. */
  get sampleRate(): number {
    return this.#context?.sampleRate ?? 0;
  }

  /**
   * El flujo abierto, para prestárselo a quien grabe.
   *
   * Prestar no es ceder: quien lo recibe **no cierra las pistas**. Las suelta
   * esta entrada al pararse, que es quien las abrió.
   */
  get stream(): MediaStream | null {
    return this.#stream;
  }

  /** El tono en el worklet, si este navegador lo tiene (adr/0186). */
  get tonoEnElWorklet(): TonoEnElWorklet | null {
    return this.#tono;
  }

  /** El pico de lo que entra, del worklet; sin worklet, nada (adr/0187). */
  escucharElPico(oyente: (pico: number) => void): () => void {
    return escucharElPicoDe(this.#tono, oyente);
  }

  /**
   * **Lo que el navegador dice que tarda el sonido en llegar al análisis**, en ms,
   * o nulo si no dice nada (adr/0187).
   *
   * Dos partes, las dos del navegador: la de la pista (`getSettings().latency`,
   * lo que tarda del aparato al navegador, que Chromium da) y la del contexto
   * (`baseLatency`, lo que espera el sonido en el grafo antes de procesarse).
   * **`outputLatency` no**: es lo que tarda en salir por los altavoces, y eso ya
   * lo cuenta el metrónomo al decir cuándo suena cada clic (`metronome.ts`).
   * Sumarlo aquí lo descontaría dos veces.
   */
  get latenciaDeEntradaMs(): number | null {
    return this.#latenciaMs;
  }

  /**
   * Enciende o apaga oírse (adr/0189). Lo pedido se recuerda: si llega antes de
   * abrir, se aplica al abrir.
   */
  oirse(encendido: boolean, volumen: number): void {
    this.#oirse = { encendido, volumen };
    this.#aplicarOirse();
  }

  /** Lleva lo pedido a la rama, si la hay, y cuenta en el registro cuándo cambia. */
  #aplicarOirse(): void {
    if (this.#monitor === null) {
      return;
    }
    const { encendido, volumen } = this.#oirse;
    this.#monitor.ajustar(encendido, volumen);
    if (this.#monitorSonando !== encendido) {
      this.#monitorSonando = encendido;
      const ms = this.latenciaDeIdaYVueltaMs;
      console.info(
        `monitor-oirse: ${encendido ? 'encendido' : 'apagado'}; ida y vuelta ${ms === null ? 'sin saber' : `${ms.toFixed(1)} ms`}`,
      );
    }
  }

  /**
   * **Lo que tarda lo tocado en volver a los oídos**, según el navegador: la
   * entrada (`latenciaDeEntradaMs`) más `outputLatency`, que aquí sí cuenta porque
   * el sonido sale por los altavoces. Se lee cada vez: `outputLatency` cambia
   * mientras el contexto suena.
   */
  get latenciaDeIdaYVueltaMs(): number | null {
    return latenciaDeIdaYVuelta(this.#latenciaMs, this.#context?.outputLatency);
  }

  get canalesDelAparato(): number | null {
    return this.#canales;
  }

  get canal(): CanalDeEntrada {
    return this.#canalQueSuena(this.#canalPedido);
  }

  async start(): Promise<void> {
    if (this.#estado.valor === 'running' || this.#estado.valor === 'requesting') {
      return;
    }

    if (typeof navigator === 'undefined' || navigator.mediaDevices?.getUserMedia === undefined) {
      this.#fail({
        state: 'unsupported',
        message:
          'Este navegador no puede capturar audio. Prueba con Chrome, Edge o Firefox actualizados.',
      });
      return;
    }

    this.#error = null;
    this.#estado.cambiarA('requesting');

    const pidioDos = this.#canalPedido !== 'mezcla';
    try {
      // Las tres opciones desactivadas están pensadas para videollamadas y
      // estropean el análisis. El razonamiento, en docs/AUDIO-PITCH.md.
      this.#stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          // **Dos canales solo si se ha elegido uno** (adr/0187): con la mezcla se
          // pide lo de siempre, que es lo que miden las cifras del adr/0152.
          ...(pidioDos ? { channelCount: { ideal: 2 } } : {}),
          ...(this.#deviceId === undefined ? {} : { deviceId: { exact: this.#deviceId } }),
        },
        video: false,
      });
    } catch (cause) {
      this.#fail(describeCaptureError(cause));
      return;
    }

    try {
      // `interactive` es lo que da el navegador si no se dice nada, y se dice para
      // que no dependa de él: es el búfer más corto que aguanta el aparato.
      const context = new AudioContext({ latencyHint: 'interactive' });
      this.#context = context;
      // Chrome puede entregar el contexto suspendido aunque la llamada venga de
      // un gesto del usuario.
      if (context.state === 'suspended') {
        await context.resume();
      }

      // `latency` lo da Chromium y no lo trae el tipo de TypeScript todavía.
      const ajustes = this.#stream.getAudioTracks()[0]?.getSettings() as
        (MediaTrackSettings & { readonly latency?: number }) | undefined;
      this.#canales = ajustes?.channelCount ?? null;
      this.#pidioDos = pidioDos;
      this.#latenciaMs = latenciaQueDiceElNavegador(ajustes?.latency, context.baseLatency);

      // El canal elegido pasa por un puente antes de la cadena: cambiar de canal es
      // cambiar lo que entra en él, sin tocar la cadena ni los motores.
      this.#fuente = context.createMediaStreamSource(this.#stream);
      this.#puente = context.createGain();
      this.#conectarElCanal();

      // La misma cadena que la entrada de escritorio (`cadena-de-analisis.ts`).
      this.#cadena = montarCadenaDeAnalisis(context, this.#puente, {
        frameSize: this.frameSize,
        spectrumSize: this.spectrumSize,
      });
      // Oírse cuelga del puente, antes de los pasos bajos: la guitarra se oye
      // entera, y la cadena no se toca (adr/0189).
      this.#monitor = montarRamaDelMonitor(context, this.#puente);
      this.#aplicarOirse();
      this.#tono = await montarTonoEnElWorklet(
        context,
        this.#cadena.filtrado,
        this.#puente,
        this.frameSize,
      );

      this.#soltarVigilancia = vigilarElContexto(
        context,
        () => this.#context === context && this.#estado.valor === 'running',
        () => this.#fail({ state: 'error', message: SE_QUEDO_DORMIDO }),
      );
    } catch {
      await this.stop();
      this.#fail({
        state: 'error',
        message:
          'No se ha podido abrir la entrada de audio. Comprueba que ninguna otra aplicación la esté usando en exclusiva y vuelve a intentarlo.',
      });
      return;
    }

    this.#estado.cambiarA('running');
  }

  /** Empieza a guardar el sonido crudo (`cadena-de-analisis.ts`, `GrabadoraDelFlujo`). */
  startRecording(): boolean {
    return this.#grabadora.empezar(this.#stream);
  }

  stopRecording(): Promise<Recording | null> {
    // Lo grabado lleva todos los canales del aparato: se vuelve a analizar el que
    // se estaba oyendo.
    return this.#grabadora.parar(this.#context, indiceDelCanal(this.canal) ?? 0);
  }

  /**
   * Cambia de canal en caliente: solo se reconecta lo que entra en el puente. La
   * toma que graba no se entera, porque graba el aparato entero.
   */
  elegirCanal(canal: CanalDeEntrada): void {
    this.#canalPedido = canal;
    if (this.#fuente === null) {
      return;
    }
    this.#fuente.disconnect();
    this.#separador?.disconnect();
    this.#separador = null;
    this.#conectarElCanal();
  }

  /**
   * **Si para oír ese canal hay que abrir el aparato otra vez.** Con la mezcla no
   * se piden dos canales, y la pista puede llegar en mono aunque la tarjeta tenga
   * dos: el navegador ya los ha mezclado, y ni el 2 existe ni el 1 es el 1. Se
   * abre de nuevo pidiéndolos, que es lo que hace el cambio de micro; la mezcla
   * sigue abriéndose como siempre (adr/0187). Una pista que se pidió con dos y
   * trajo uno es que el aparato tiene uno: abrirla otra vez daría lo mismo.
   */
  hayQueAbrirDeNuevoPara(canal: CanalDeEntrada): boolean {
    return (
      canal !== 'mezcla' &&
      this.#fuente !== null &&
      !this.#pidioDos &&
      (this.#canales === null || this.#canales < 2)
    );
  }

  /** El canal que se puede oír: el segundo de un aparato de uno es el primero. */
  #canalQueSuena(pedido: CanalDeEntrada): CanalDeEntrada {
    return pedido === 'canal-2' && this.#canales !== null && this.#canales < 2 ? 'canal-1' : pedido;
  }

  #conectarElCanal(): void {
    const fuente = this.#fuente!;
    const puente = this.#puente!;
    const indice = indiceDelCanal(this.canal);
    if (indice === null) {
      fuente.connect(puente);
      return;
    }
    const separador = this.#context!.createChannelSplitter(2);
    fuente.connect(separador);
    separador.connect(puente, indice);
    this.#separador = separador;
  }

  async stop(): Promise<void> {
    this.#grabadora.cortar();
    this.#soltarVigilancia?.();
    this.#soltarVigilancia = null;
    this.#tono?.soltar();
    this.#tono = null;
    this.#monitor?.soltar();
    this.#monitor = null;
    this.#monitorSonando = false;
    this.#cadena = null;
    this.#fuente = null;
    this.#puente = null;
    this.#separador = null;
    this.#latenciaMs = null;
    this.#canales = null;
    this.#pidioDos = false;

    for (const track of this.#stream?.getTracks() ?? []) {
      track.stop();
    }
    this.#stream = null;

    const context = this.#context;
    this.#context = null;
    if (context !== null && context.state !== 'closed') {
      await context.close();
    }

    if (this.#estado.valor === 'running' || this.#estado.valor === 'requesting') {
      this.#estado.cambiarA('idle');
    }
  }

  /**
   * Si el contexto está despierto de verdad.
   *
   * Se comprueba antes de leer porque un contexto suspendido **no falla**:
   * escribe ceros en el buffer y devuelve como si nada. Eso llega al motor como
   * silencio, y silencio es indistinguible de no estar tocando. Devolviendo
   * `false` el motor sabe que no hay dato, que no es lo mismo.
   */
  get #despierto(): boolean {
    return this.#estado.valor === 'running' && this.#context?.state === 'running';
  }

  readTimeDomain(target: Float32Array<ArrayBuffer>): boolean {
    if (this.#cadena === null || !this.#despierto) {
      return false;
    }
    this.#cadena.analizador.getFloatTimeDomainData(target);
    return true;
  }

  readSpectrum(target: Float32Array<ArrayBuffer>): boolean {
    if (this.#cadena === null || !this.#despierto) {
      return false;
    }
    this.#cadena.delEspectro.getFloatFrequencyData(target);
    return true;
  }

  subscribe(listener: Oyente<AudioInputState>): () => void {
    return this.#estado.suscribir(listener);
  }

  #fail(error: AudioInputError): void {
    this.#error = error;
    this.#estado.cambiarA(error.state);
  }
}

/**
 * Traduce el error del navegador a algo que se le pueda enseñar a una persona:
 * qué ha pasado y qué hacer. La frase la escribe `core/error-del-micro.ts`, la
 * misma que usa el micro de grabar; aquí solo se decide el estado.
 */
/**
 * La latencia de entrada que da el navegador, en ms: la de la pista más la del
 * contexto, o nulo si no da ninguna. Lo que no es un número finito y positivo no
 * cuenta: Firefox da `baseLatency` y no la de la pista, Safari a veces cero.
 */
export function latenciaQueDiceElNavegador(
  deLaPista: number | undefined,
  delContexto: number | undefined,
): number | null {
  const partes = [deLaPista, delContexto].filter(
    (parte): parte is number => parte !== undefined && Number.isFinite(parte) && parte > 0,
  );
  if (partes.length === 0) {
    return null;
  }
  return partes.reduce((suma, parte) => suma + parte, 0) * 1000;
}

function describeCaptureError(cause: unknown): AudioInputError {
  const { motivo, mensaje } = errorDelMicro(cause);
  return { state: motivo === 'denegado' ? 'denied' : 'error', message: mensaje };
}

// Las entradas de audio disponibles viven en `entradas-de-audio.ts`: listarlas
// no necesita abrir nada, y desde aquí arrastraban esta entrada entera a /afinar
// y a la portada.
