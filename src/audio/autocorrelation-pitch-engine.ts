/**
 * Motor de tono: la autocorrelación a una cadencia fija, y lo que se decide con
 * ella (`seguidor-de-tono.ts`).
 *
 * **Corre donde pueda correr mejor**
 * ([adr/0186](../../docs/adr/0186-el-tono-se-calcula-en-el-worklet.md)). Si la
 * entrada analiza el tono en su worklet (`tono-en-el-worklet.ts`), el motor solo
 * escucha lo que el worklet manda —veinte mensajes por segundo con la nota, la
 * claridad y el nivel— y lo reparte. Si no, que es un navegador sin
 * `AudioWorklet` o una entrada de los tests, lee bloques de la entrada con un
 * reloj y los analiza aquí, como siempre (adr/0003). **Las dos maneras deciden
 * con el mismo seguidor y el mismo detector**, así que dicen lo mismo de la
 * misma señal: lo prueba `tono-en-el-worklet.equivalencia.test.ts`.
 *
 * El bucle vive fuera del ciclo de render de React: no depende de
 * requestAnimationFrame, así que sigue analizando aunque la pestaña baje de
 * prioridad o el componente se vuelva a renderizar.
 */

import { Emisor } from '@core/estado-observable';
import { crearDetectorDeTono } from './autocorrelation';
import type { AudioInput } from './audio-input';
import {
  DEFAULT_PITCH_ENGINE_OPTIONS,
  type PitchEngine,
  type PitchEngineOptions,
  type PitchFrame,
  type PitchSample,
} from './pitch-engine';
import { MENSAJE } from './procesador-de-tono';
import {
  crearSeguidorDeTono,
  SUCESO_NOTA,
  SUCESO_SILENCIO,
  type SeguidorDeTono,
  type Suceso,
} from './seguidor-de-tono';
import { tonoEnElWorkletDe, type TonoEnElWorklet } from './tono-en-el-worklet';

type PitchListener = (sample: PitchSample | null) => void;
type LevelListener = (rms: number) => void;

export interface AutocorrelationPitchEngineDeps {
  readonly options?: Partial<PitchEngineOptions>;
  /**
   * Reloj monótono. Se inyecta para poder probar el silencio y la cadencia sin
   * depender del reloj real.
   */
  readonly now?: () => number;
}

/**
 * Cuántos análisis sin mensaje del worklet hacen falta para pensar que se ha
 * parado. El contexto dormido no corre `process()`, y entonces no llega nada: el
 * motor de antes lo veía porque la entrada contestaba que no tenía bloque.
 */
const ANALISIS_SIN_MENSAJE = 3;

export class AutocorrelationPitchEngine implements PitchEngine {
  readonly options: PitchEngineOptions;

  readonly #now: () => number;
  readonly #notas = new Emisor<PitchSample | null>();
  readonly #niveles = new Emisor<number>();
  readonly #fotogramas = new Emisor<PitchFrame>();
  /** El detector del respaldo: uno por motor, con sus búferes. */
  readonly #detector = crearDetectorDeTono();

  #input: AudioInput | null = null;
  #buffer: Float32Array<ArrayBuffer> | null = null;
  #seguidor: SeguidorDeTono | null = null;
  #timer: ReturnType<typeof setInterval> | null = null;

  /** Lo de escuchar al worklet: la baja, y lo que se sabe de sus mensajes. */
  #worklet: TonoEnElWorklet | null = null;
  #dejarDeEscuchar: (() => void) | null = null;
  #ultimoMensaje = 0;
  #ultimaNota = 0;
  #callado = true;

  constructor({ options, now }: AutocorrelationPitchEngineDeps = {}) {
    this.options = { ...DEFAULT_PITCH_ENGINE_OPTIONS, ...options };
    this.#now = now ?? (() => performance.now());
  }

  get running(): boolean {
    return this.#timer !== null;
  }

  /** Si analiza en el worklet de la entrada y no aquí. Para los tests y para medir. */
  get enElWorklet(): boolean {
    return this.#worklet !== null;
  }

  async start(input: AudioInput): Promise<void> {
    if (input.state !== 'running') {
      throw new Error('La entrada de audio no está arrancada: llama antes a start().');
    }

    this.stop();
    this.#input = input;

    const worklet = tonoEnElWorkletDe(input);
    if (worklet !== null) {
      this.#escucharAlWorklet(worklet);
      return;
    }

    this.#buffer = new Float32Array(input.frameSize);
    this.#seguidor = crearSeguidorDeTono(this.#detector, this.options, this.#now());
    this.#timer = setInterval(() => this.#analyse(), this.options.analysisIntervalMs);
  }

  stop(): void {
    if (this.#timer !== null) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
    this.#dejarDeEscuchar?.();
    this.#dejarDeEscuchar = null;
    this.#worklet = null;
    this.#input = null;
    this.#buffer = null;
    this.#seguidor = null;
    this.#emit(null);
  }

  subscribe(listener: PitchListener): () => void {
    return this.#notas.suscribir(listener);
  }

  subscribeLevel(listener: LevelListener): () => void {
    return this.#niveles.suscribir(listener);
  }

  subscribeFrames(listener: (frame: PitchFrame) => void): () => void {
    return this.#fotogramas.suscribir(listener);
  }

  /**
   * El worklet analiza; aquí se reparte. **El reloj que queda es un vigilante**:
   * no analiza nada, solo mira si los mensajes han dejado de llegar —el contexto
   * dormido no corre `process()`— para apagar la nota como la apagaba el motor de
   * antes cuando la entrada no daba bloque.
   */
  #escucharAlWorklet(worklet: TonoEnElWorklet): void {
    this.#worklet = worklet;
    const ahora = this.#now();
    this.#ultimoMensaje = ahora;
    this.#ultimaNota = ahora;
    this.#callado = true;
    // Los umbrales de este motor, que pueden no ser los de serie; y desde cero,
    // que el worklet puede llevar un rato oyendo antes de que llegara el motor.
    worklet.ordenar({ tipo: 'opciones', opciones: this.options });
    this.#dejarDeEscuchar = worklet.escuchar((mensaje) => this.#alLlegar(mensaje));
    this.#timer = setInterval(
      () => this.#vigilar(),
      this.options.analysisIntervalMs * ANALISIS_SIN_MENSAJE,
    );
  }

  #alLlegar(mensaje: Float64Array): void {
    const at = this.#now();
    this.#ultimoMensaje = at;
    const frecuencia = mensaje[MENSAJE.frecuencia]!;
    const hayNota = !Number.isNaN(frecuencia);
    this.#repartir(
      at,
      mensaje[MENSAJE.suceso]! as Suceso,
      mensaje[MENSAJE.nivel]!,
      hayNota ? frecuencia : null,
      mensaje[MENSAJE.claridad]!,
      mensaje[MENSAJE.rmsDeLaNota]!,
    );
  }

  #vigilar(): void {
    const at = this.#now();
    const sinMensajes =
      at - this.#ultimoMensaje >= this.options.analysisIntervalMs * ANALISIS_SIN_MENSAJE;
    if (this.#callado || !sinMensajes || at - this.#ultimaNota < this.options.silenceHoldMs) {
      return;
    }
    this.#callado = true;
    this.#worklet?.ordenar({ tipo: 'reiniciar' });
    this.#emit(null);
  }

  /** El respaldo: un bloque de la entrada, analizado aquí. */
  #analyse(): void {
    const input = this.#input;
    const buffer = this.#buffer;
    const seguidor = this.#seguidor;
    /* v8 ignore next 4 -- el reloj solo corre entre `start` y `stop`, y ahi los tres estan puestos */
    if (input === null || buffer === null || seguidor === null) {
      return;
    }

    const at = this.#now();

    if (!input.readTimeDomain(buffer)) {
      if (seguidor.sinDatos(at) === SUCESO_SILENCIO) {
        this.#emit(null);
      }
      return;
    }

    const suceso = seguidor.analizar(buffer, input.sampleRate, at);
    const nota = seguidor.hayNota.value ? seguidor.nota : null;
    this.#repartir(
      at,
      suceso,
      seguidor.nivel.value,
      nota?.frequency ?? null,
      nota?.clarity ?? 0,
      nota?.rms ?? 0,
    );
  }

  /** Lo mismo venga de donde venga: el nivel, el análisis y, si toca, la nota. */
  #repartir(
    at: number,
    suceso: Suceso,
    nivel: number,
    frequency: number | null,
    clarity: number,
    rmsDeLaNota: number,
  ): void {
    this.#niveles.emitir(nivel);
    this.#fotogramas.emitir({ at, frequency, clarity, rms: nivel });
    if (suceso === SUCESO_NOTA) {
      this.#ultimaNota = at;
      this.#callado = false;
      this.#emit({ frequency: frequency!, clarity, rms: rmsDeLaNota, at });
    } else if (suceso === SUCESO_SILENCIO) {
      this.#callado = true;
      this.#emit(null);
    }
  }

  #emit(sample: PitchSample | null): void {
    this.#notas.emitir(sample);
  }
}
