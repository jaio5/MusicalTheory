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
import type { AudioRecorder, Recording } from './recorder';
import type { StreamSource } from './stream-source';
import type {
  AudioInput,
  AudioInputError,
  AudioInputOptions,
  AudioInputState,
} from './audio-input';

/** Se sigue exportando desde aquí: es donde lo buscan los tests de la toma. */
export { CORTE_DEL_ANALISIS_HZ } from './cadena-de-analisis';

export class WebAudioInput implements AudioInput, AudioRecorder, StreamSource {
  readonly frameSize: number;
  readonly spectrumSize: number;

  readonly #deviceId: string | undefined;
  readonly #estado = new EstadoObservable<AudioInputState>('idle');

  #error: AudioInputError | null = null;
  #context: AudioContext | null = null;
  #stream: MediaStream | null = null;
  #cadena: CadenaDeAnalisis | null = null;
  /** Lo que hay que soltar al parar: el vigilante del contexto. */
  #soltarVigilancia: (() => void) | null = null;
  readonly #grabadora = new GrabadoraDelFlujo();

  constructor(options: AudioInputOptions = {}) {
    this.frameSize = options.frameSize ?? DEFAULT_FRAME_SIZE;
    this.spectrumSize = options.spectrumSize ?? DEFAULT_SPECTRUM_SIZE;
    this.#deviceId = options.deviceId;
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

    try {
      // Las tres opciones desactivadas están pensadas para videollamadas y
      // estropean el análisis. El razonamiento, en docs/AUDIO-PITCH.md.
      this.#stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          ...(this.#deviceId === undefined ? {} : { deviceId: { exact: this.#deviceId } }),
        },
        video: false,
      });
    } catch (cause) {
      this.#fail(describeCaptureError(cause));
      return;
    }

    try {
      const context = new AudioContext();
      this.#context = context;
      // Chrome puede entregar el contexto suspendido aunque la llamada venga de
      // un gesto del usuario.
      if (context.state === 'suspended') {
        await context.resume();
      }

      // La misma cadena que la entrada de escritorio (`cadena-de-analisis.ts`).
      this.#cadena = montarCadenaDeAnalisis(
        context,
        context.createMediaStreamSource(this.#stream),
        {
          frameSize: this.frameSize,
          spectrumSize: this.spectrumSize,
        },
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
    return this.#grabadora.parar(this.#context);
  }

  async stop(): Promise<void> {
    this.#grabadora.cortar();
    this.#soltarVigilancia?.();
    this.#soltarVigilancia = null;
    this.#cadena = null;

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
function describeCaptureError(cause: unknown): AudioInputError {
  const { motivo, mensaje } = errorDelMicro(cause);
  return { state: motivo === 'denegado' ? 'denied' : 'error', message: mensaje };
}

// Las entradas de audio disponibles viven en `entradas-de-audio.ts`: listarlas
// no necesita abrir nada, y desde aquí arrastraban esta entrada entera a /afinar
// y a la portada.
