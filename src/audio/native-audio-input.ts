/**
 * Entrada de audio de la ventana de escritorio, con el sonido capturado por el
 * propio programa (`escritorio/src-tauri`, `cpal` sobre WASAPI) y no por el
 * navegador. La decisión y lo que gana y no gana, en adr/0157.
 *
 * **El análisis es el mismo, nodo por nodo.** Las muestras que llegan del
 * programa se meten en un `AudioWorkletNode` y de ahí salen a la cadena de
 * `cadena-de-analisis.ts`, la misma que usa la entrada del navegador: dos pasos
 * bajos y los dos analizadores. Así los motores leen lo mismo que en la web y
 * siguen valiendo las medidas del adr/0152. Calcular la FFT en Rust habría
 * obligado a medir el motor otra vez.
 *
 * **El `AudioContext` va a la frecuencia del aparato** (44,1 o 48 kHz, la que
 * diga `cpal`), y no a la de los altavoces. Así no hay que remuestrear nada aquí:
 * el analizador ve las muestras tal como salieron de la tarjeta, y cuando el
 * contexto tiene que sonar —no suena, no va a los altavoces— lo remuestrea el
 * navegador. La otra opción, remuestrear en el worklet, era código propio que
 * probar en cada paquete para no ganar nada.
 *
 * **Lo que sí hay que aguantar es la deriva**: el contexto lleva el reloj de la
 * tarjeta de salida y el aparato el suyo, y aunque los dos digan 48 kHz no son
 * el mismo (medido: 48 011 Hz). La cola del worklet se mantiene entre dos
 * marcas tirando o repitiendo **una muestra** cada ocho bloques de 128 cuando
 * se sale, que no se oye ni se ve en el afinador; solo si se vacía del todo mete silencio y vuelve a llenarse.
 *
 * Presta su flujo a quien grabe, como la del navegador: un
 * `MediaStreamAudioDestinationNode` colgado del worklet. El micrófono sigue
 * siendo uno (adr/0079).
 *
 * **No deja oírse al tocar** (no es `ConMonitor`, adr/0189): lo que sale de la
 * cola llega con sus 50 ms más la captura y la salida, y oírse tan tarde estorba
 * más que no oírse. Quien toca con tarjeta tiene su monitorización directa.
 */

import { Channel, invoke } from '@tauri-apps/api/core';

import { EstadoObservable, type Oyente } from '@core/estado-observable';

import type {
  AudioInput,
  AudioInputError,
  AudioInputOptions,
  AudioInputState,
} from './audio-input';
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
  escucharElPicoDe,
  montarTonoEnElWorklet,
  type ConTonoEnElWorklet,
  type TonoEnElWorklet,
} from './tono-en-el-worklet';

/**
 * Lo que la entrada necesita de Tauri: llamar a un comando y abrir un canal.
 *
 * Se inyecta para que los tests corran sin ventana: el canal de verdad se
 * registra en `window.__TAURI_INTERNALS__`, que solo existe dentro de ella.
 */
export interface PuenteNativo {
  invocar<T>(orden: string, argumentos?: Record<string, unknown>): Promise<T>;
  /** Un canal que llama a `alLlegar` con cada mensaje. Se pasa como argumento. */
  abrirCanal(alLlegar: (mensaje: unknown) => void): unknown;
}

/* v8 ignore start -- el puente de verdad solo funciona dentro de la ventana de Tauri; los tests pasan uno falso */
const PUENTE_DE_TAURI: PuenteNativo = {
  invocar: (orden, argumentos) => invoke(orden, argumentos),
  // El oyente va en el constructor y no después: lo que llegue antes de tenerlo
  // no se repite.
  abrirCanal: (alLlegar) => new Channel<unknown>(alLlegar),
};
/* v8 ignore stop */

/** Una entrada tal como la cuenta `entradas_nativas` (`escritorio/src-tauri/src/captura.rs`). */
export interface EntradaNativa {
  /** El `DeviceId` de `cpal`, estable entre arranques: `wasapi:{...}`. */
  readonly id: string;
  readonly nombre: string;
  readonly por_defecto: boolean;
  readonly frecuencia: number | null;
  readonly canales: number | null;
}

/** Lo que contesta `abrir_entrada` al abrir. */
interface EntradaAbierta {
  readonly id: string;
  readonly nombre: string;
  readonly frecuencia: number;
  readonly canales: number;
}

/** Por qué no se abrió, tal como lo dice `captura.rs` (`Fallo`). */
interface FalloNativo {
  readonly motivo: 'no-esta' | 'denegada' | 'ocupada' | 'otro';
  readonly detalle: string;
}

/**
 * Las entradas del aparato, **con la forma que da el navegador**.
 *
 * Con esa forma, el mando de la barra (`ElegirMicro`), el almacén del micrófono y
 * el cambio en caliente funcionan sin saber de dónde vienen. La del sistema va
 * delante con el identificador `default`, como la pone Chromium, para que el
 * mando diga cuál es.
 *
 * Si el programa no contesta, la lista sale vacía: el mando enseña «el del
 * sistema» y se puede escuchar igual.
 */
export async function entradasNativas(
  puente: PuenteNativo = PUENTE_DE_TAURI,
): Promise<MediaDeviceInfo[]> {
  let lista: readonly EntradaNativa[];
  try {
    lista = await puente.invocar<EntradaNativa[]>('entradas_nativas');
  } catch {
    return [];
  }
  const comoDelNavegador = (deviceId: string, label: string) =>
    ({ deviceId, label, kind: 'audioinput', groupId: '' }) as unknown as MediaDeviceInfo;
  const porDefecto = lista.find((entrada) => entrada.por_defecto);
  return [
    ...(porDefecto === undefined ? [] : [comoDelNavegador('default', porDefecto.nombre)]),
    ...lista.map((entrada) => comoDelNavegador(entrada.id, entrada.nombre)),
  ];
}

/** Un paquete del canal, ya leído. */
export interface PaqueteNativo {
  /** `muestras` trae sonido; `perdida`, que el aparato se ha ido. */
  readonly tipo: 'muestras' | 'perdida';
  /** Lo que tardó el último bloque desde el aparato hasta el programa, o NaN. */
  readonly latenciaMs: number;
  /** Muestras que el programa tuvo que tirar porque nadie las recogía. */
  readonly perdidas: number;
  readonly muestras: Float32Array<ArrayBuffer>;
}

/** Lo que mide la cabecera de cada paquete, en bytes (`captura.rs`, `CABECERA`). */
const CABECERA = 12;

/**
 * Lee un paquete del canal, venga como venga.
 *
 * **Llega de dos maneras, y las dos son la misma.** Por el protocolo propio de
 * Tauri, como `ArrayBuffer`. Pero la CSP de la aplicación (`connect-src 'self'`,
 * `src/proxy.ts`) no deja a la página hacer `fetch` a `ipc.localhost`, y entonces
 * Tauri cae a `postMessage` de WebView2 y los mismos bytes llegan como un array
 * de números. Se decidió no abrir la CSP para esto (adr/0157), así que el camino
 * normal es el segundo.
 *
 * Formato, en little-endian: `u32` tipo (0 sonido, 1 el aparato se fue), `f32`
 * latencia de captura en ms, `u32` muestras perdidas, y detrás el sonido en mono
 * como `f32`. Lo que no cuadre se ignora.
 */
export function leerPaquete(mensaje: unknown): PaqueteNativo | null {
  let bytes: ArrayBuffer;
  if (mensaje instanceof ArrayBuffer) {
    bytes = mensaje;
  } else if (Array.isArray(mensaje)) {
    bytes = Uint8Array.from(mensaje as number[]).buffer;
  } else {
    return null;
  }
  if (bytes.byteLength < CABECERA || (bytes.byteLength - CABECERA) % 4 !== 0) {
    return null;
  }
  const vista = new DataView(bytes);
  const tipo = vista.getUint32(0, true);
  if (tipo > 1) {
    return null;
  }
  return {
    tipo: tipo === 0 ? 'muestras' : 'perdida',
    latenciaMs: vista.getFloat32(4, true),
    perdidas: vista.getUint32(8, true),
    muestras: new Float32Array(bytes, CABECERA),
  };
}

/** El nombre con el que se registra el procesador del worklet. */
const PROCESADOR = 'entrada-nativa';

/**
 * El procesador del worklet, como texto: se carga de un `blob:`.
 *
 * Como texto y no como fichero porque un worklet no pasa por el empaquetador: un
 * `.ts` aparte no se compilaría, y uno en `public/` quedaría fuera de los tests.
 * El `blob:` lo admite la CSP tal como está (`'strict-dynamic'`), comprobado en
 * Chromium y en la ventana de escritorio. Los tests lo ejecutan de verdad, con
 * un `AudioWorkletProcessor` de mentira (`native-audio-input.test.ts`).
 *
 * La cola: se llena hasta `objetivo` antes de sonar; por encima de `techo` tira
 * una muestra cada `cadaAjuste` bloques y por debajo de `bajo` repite la última,
 * hasta volver a la franja; vacía, mete silencio y vuelve a llenarse; una ráfaga muy
 * por encima del techo —la página estuvo parada— se recorta al objetivo de una
 * vez. Cada `cadaCuanto` bloques cuenta cómo va al hilo principal.
 */
export const CODIGO_DEL_PROCESADOR = `
class EntradaNativa extends AudioWorkletProcessor {
  constructor(opciones) {
    super();
    const o = opciones.processorOptions;
    this.cola = new Float32Array(o.capacidad);
    this.escrito = 0;
    this.leido = 0;
    this.objetivo = o.objetivo;
    this.bajo = o.bajo;
    this.techo = o.techo;
    this.cadaCuanto = o.cadaCuanto;
    this.cadaAjuste = o.cadaAjuste;
    this.desdeElAjuste = 0;
    this.llenando = true;
    this.ultima = 0;
    this.descartadas = 0;
    this.repetidas = 0;
    this.huecos = 0;
    this.sumaDeOcupacion = 0;
    this.vueltas = 0;
    this.port.onmessage = (evento) => this.meter(evento.data);
  }

  meter(muestras) {
    const capacidad = this.cola.length;
    for (let i = 0; i < muestras.length; i++) {
      this.cola[this.escrito % capacidad] = muestras[i];
      this.escrito++;
    }
    const hay = this.escrito - this.leido;
    if (hay > this.techo * 2 || hay > capacidad) {
      this.descartadas += hay - this.objetivo;
      this.leido = this.escrito - this.objetivo;
    }
  }

  process(entradas, salidas) {
    const canales = salidas[0];
    const salida = canales[0];
    const n = salida.length;
    const capacidad = this.cola.length;
    const hay = this.escrito - this.leido;
    if (this.llenando && hay >= this.objetivo) {
      this.llenando = false;
    }
    if (!this.llenando && hay < n) {
      this.llenando = true;
      this.huecos++;
    }
    if (this.llenando) {
      salida.fill(0);
    } else {
      let desde = 0;
      this.desdeElAjuste++;
      const toca = this.desdeElAjuste >= this.cadaAjuste;
      if (toca && hay > this.techo) {
        this.leido++;
        this.descartadas++;
        this.desdeElAjuste = 0;
      } else if (toca && hay < this.bajo) {
        salida[0] = this.ultima;
        desde = 1;
        this.repetidas++;
        this.desdeElAjuste = 0;
      }
      for (let i = desde; i < n; i++) {
        salida[i] = this.cola[this.leido % capacidad];
        this.leido++;
      }
      this.ultima = salida[n - 1];
    }
    for (let c = 1; c < canales.length; c++) {
      canales[c].set(salida);
    }
    this.sumaDeOcupacion += this.escrito - this.leido;
    this.vueltas++;
    if (this.vueltas >= this.cadaCuanto) {
      this.port.postMessage({
        ocupacion: this.sumaDeOcupacion / this.vueltas,
        descartadas: this.descartadas,
        repetidas: this.repetidas,
        huecos: this.huecos,
      });
      this.sumaDeOcupacion = 0;
      this.vueltas = 0;
    }
    return true;
  }
}
registerProcessor('${PROCESADOR}', EntradaNativa);
`;

/** Las marcas de la cola, a partir de la frecuencia del aparato. */
export function marcasDeLaCola(frecuencia: number): {
  readonly capacidad: number;
  readonly objetivo: number;
  readonly bajo: number;
  readonly techo: number;
  readonly cadaCuanto: number;
  readonly cadaAjuste: number;
} {
  // 50 ms: el programa manda cada 10 ms y el `postMessage` de WebView2 llega a
  // ráfagas; con menos, la cola se vacía a la primera ráfaga lenta.
  const objetivo = Math.round(frecuencia * 0.05);
  return {
    capacidad: frecuencia,
    objetivo,
    bajo: Math.floor(objetivo / 2),
    techo: Math.round(objetivo * 1.5),
    // Una cuenta por segundo, más o menos: bloques de 128.
    cadaCuanto: Math.max(1, Math.round(frecuencia / 128)),
    // Una muestra cada ocho bloques de 128 es mover el tono 1,7 cents mientras
    // se corrige: el afinador da por afinada una cuerda a ±5, así que no se ve.
    // Con una cada bloque eran 13,5, y la cuerda salía «alta» mientras tanto
    // (medido en la ventana). Corrige hasta unas mil partes por millón de
    // deriva, cuatro veces la medida (48 011 frente a 48 000).
    cadaAjuste: 8,
  };
}

/** Las últimas `cuantas` muestras de varios trozos, en uno. */
export function loUltimo(
  trozos: readonly Float32Array<ArrayBuffer>[],
  cuantas: number,
): Float32Array<ArrayBuffer> {
  const total = trozos.reduce((suma, trozo) => suma + trozo.length, 0);
  const todo = new Float32Array(total);
  let desde = 0;
  for (const trozo of trozos) {
    todo.set(trozo, desde);
    desde += trozo.length;
  }
  return todo.slice(Math.max(0, total - cuantas));
}

/** Cómo va la cola del worklet, según su última cuenta. */
export interface EstadoDeLaCola {
  /** Muestras en la cola, de media, durante el último segundo. */
  readonly ocupacion: number;
  readonly descartadas: number;
  readonly repetidas: number;
  readonly huecos: number;
}

/**
 * Cuánto pesa cada latencia nueva en la media. La de `cpal` baila un par de
 * milisegundos de bloque en bloque; lo que se descuenta es su nivel, no el baile.
 */
const PESO_DE_LA_NUEVA = 0.05;

export class NativeAudioInput
  implements
    AudioInput,
    AudioRecorder,
    StreamSource,
    LatenciaConocida,
    ConTonoEnElWorklet,
    ConMedidor
{
  readonly frameSize: number;
  readonly spectrumSize: number;

  readonly #id: string | undefined;
  readonly #puente: PuenteNativo;
  readonly #estado = new EstadoObservable<AudioInputState>('idle');

  #error: AudioInputError | null = null;
  #context: AudioContext | null = null;
  #nodo: AudioWorkletNode | null = null;
  #destino: MediaStreamAudioDestinationNode | null = null;
  #cadena: CadenaDeAnalisis | null = null;
  #tono: TonoEnElWorklet | null = null;
  #soltarVigilancia: (() => void) | null = null;
  readonly #grabadora = new GrabadoraDelFlujo();
  /** Lo que llega antes de que el worklet esté listo. */
  #pendientes: Float32Array<ArrayBuffer>[] = [];
  /** Cada apertura tiene su número: lo que llegue de una anterior se ignora. */
  #apertura = 0;
  #abierta: EntradaAbierta | null = null;
  #latenciaDeCaptura: number | null = null;
  #cola: EstadoDeLaCola | null = null;
  #perdidas = 0;

  constructor(options: AudioInputOptions = {}, puente: PuenteNativo = PUENTE_DE_TAURI) {
    this.frameSize = options.frameSize ?? DEFAULT_FRAME_SIZE;
    this.spectrumSize = options.spectrumSize ?? DEFAULT_SPECTRUM_SIZE;
    this.#id = options.deviceId;
    this.#puente = puente;
  }

  get state(): AudioInputState {
    return this.#estado.valor;
  }

  get error(): AudioInputError | null {
    return this.#error;
  }

  /** La del aparato, que es la del contexto. Hasta arrancar no se sabe. */
  get sampleRate(): number {
    return this.#context?.sampleRate ?? 0;
  }

  /** El flujo que sale del worklet, para prestárselo a quien grabe. */
  get stream(): MediaStream | null {
    return this.#destino?.stream ?? null;
  }

  /**
   * El tono en el worklet, como en la web (adr/0186): cuelga de la misma cadena,
   * después de los pasos bajos, y el pico lo mide sobre lo que sale de la cola.
   */
  get tonoEnElWorklet(): TonoEnElWorklet | null {
    return this.#tono;
  }

  /** El pico de lo que entra, del worklet; sin worklet, nada (adr/0187). */
  escucharElPico(oyente: (pico: number) => void): () => void {
    return escucharElPicoDe(this.#tono, oyente);
  }

  /** El nombre del aparato abierto, o nulo. */
  get nombre(): string | null {
    return this.#abierta?.nombre ?? null;
  }

  /**
   * Lo que tarda el sonido desde el aparato hasta los analizadores: lo que dice
   * `cpal` de la captura más lo que espera, de media, en la cola del worklet. El
   * viaje por el canal no se mide (comparten reloj ni el programa ni la página)
   * y es de un milisegundo o dos. Nulo hasta tener las dos cosas.
   */
  get latenciaDeEntradaMs(): number | null {
    if (this.#latenciaDeCaptura === null || this.#cola === null || this.#abierta === null) {
      return null;
    }
    return this.#latenciaDeCaptura + (this.#cola.ocupacion / this.#abierta.frecuencia) * 1000;
  }

  /** La última cuenta de la cola, para medir la deriva. */
  get estadoDeLaCola(): EstadoDeLaCola | null {
    return this.#cola;
  }

  /** Muestras que el programa tiró porque la página no las recogía a tiempo. */
  get muestrasPerdidas(): number {
    return this.#perdidas;
  }

  async start(): Promise<void> {
    if (this.#estado.valor === 'running' || this.#estado.valor === 'requesting') {
      return;
    }
    if (typeof AudioContext === 'undefined' || typeof AudioWorkletNode === 'undefined') {
      this.#fail({
        state: 'unsupported',
        message: 'Esta ventana no puede procesar audio. Actualiza WebView2 y vuelve a abrirla.',
      });
      return;
    }

    this.#error = null;
    this.#estado.cambiarA('requesting');
    this.#apertura += 1;
    const apertura = this.#apertura;
    this.#pendientes = [];

    const canal = this.#puente.abrirCanal((mensaje) => this.#alLlegar(apertura, mensaje));
    try {
      this.#abierta = await this.#puente.invocar<EntradaAbierta>('abrir_entrada', {
        id: this.#id ?? null,
        canal,
      });
    } catch (fallo) {
      this.#fail(describirFalloNativo(fallo));
      return;
    }

    try {
      const context = new AudioContext({ sampleRate: this.#abierta.frecuencia });
      this.#context = context;
      if (context.state === 'suspended') {
        await context.resume();
      }
      const url = URL.createObjectURL(
        new Blob([CODIGO_DEL_PROCESADOR], { type: 'text/javascript' }),
      );
      try {
        await context.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }

      const nodo = new AudioWorkletNode(context, PROCESADOR, {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        processorOptions: marcasDeLaCola(this.#abierta.frecuencia),
      });
      nodo.port.onmessage = (evento: MessageEvent<EstadoDeLaCola>) => {
        this.#cola = evento.data;
      };
      this.#nodo = nodo;
      // Lo que llegó mientras se preparaba el contexto es viejo: se entrega solo
      // lo último, lo que llena la cola. Entero, la cola empezaría por encima del
      // techo y pasaría los primeros segundos corrigiendo.
      if (this.#pendientes.length > 0) {
        nodo.port.postMessage(
          loUltimo(this.#pendientes, marcasDeLaCola(this.#abierta.frecuencia).objetivo),
        );
        this.#pendientes = [];
      }

      // La misma cadena que la entrada del navegador; y la toma, sin filtrar,
      // como allí: se graba el aparato tal cual.
      this.#cadena = montarCadenaDeAnalisis(context, nodo, {
        frameSize: this.frameSize,
        spectrumSize: this.spectrumSize,
      });
      this.#tono = await montarTonoEnElWorklet(
        context,
        this.#cadena.filtrado,
        nodo,
        this.frameSize,
      );
      this.#destino = context.createMediaStreamDestination();
      nodo.connect(this.#destino);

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
          'No se ha podido preparar el sonido de la entrada. Cierra la ventana y vuelve a abrirla.',
      });
      return;
    }

    this.#estado.cambiarA('running');
  }

  /** Cada paquete del canal: sonido a la cola, o el aviso de que el aparato se fue. */
  #alLlegar(apertura: number, mensaje: unknown): void {
    if (apertura !== this.#apertura) {
      return;
    }
    const paquete = leerPaquete(mensaje);
    if (paquete === null) {
      return;
    }
    this.#perdidas = paquete.perdidas;
    if (paquete.tipo === 'perdida') {
      // La pista termina, como la de `getUserMedia` al desenchufar: es lo que
      // mira `use-listening.ts` (`pistaDe`) para cambiar a otra entrada.
      for (const pista of this.#destino?.stream.getTracks() ?? []) {
        pista.stop();
      }
      return;
    }
    if (Number.isFinite(paquete.latenciaMs)) {
      this.#latenciaDeCaptura =
        this.#latenciaDeCaptura === null
          ? paquete.latenciaMs
          : this.#latenciaDeCaptura +
            (paquete.latenciaMs - this.#latenciaDeCaptura) * PESO_DE_LA_NUEVA;
    }
    if (paquete.muestras.length === 0) {
      return;
    }
    if (this.#nodo === null) {
      this.#pendientes.push(paquete.muestras);
    } else {
      this.#nodo.port.postMessage(paquete.muestras);
    }
  }

  startRecording(): boolean {
    return this.#grabadora.empezar(this.stream);
  }

  stopRecording(): Promise<Recording | null> {
    return this.#grabadora.parar(this.#context);
  }

  async stop(): Promise<void> {
    // Lo que llegue a partir de aquí ya no es de nadie.
    this.#apertura += 1;
    this.#grabadora.cortar();
    this.#soltarVigilancia?.();
    this.#soltarVigilancia = null;
    this.#tono?.soltar();
    this.#tono = null;
    this.#cadena = null;
    this.#pendientes = [];
    this.#cola = null;
    this.#latenciaDeCaptura = null;

    if (this.#nodo !== null) {
      this.#nodo.port.onmessage = null;
      this.#nodo.disconnect();
      this.#nodo = null;
    }
    for (const pista of this.#destino?.stream.getTracks() ?? []) {
      pista.stop();
    }
    this.#destino = null;

    const abierta = this.#abierta;
    this.#abierta = null;
    if (abierta !== null) {
      // Cerrar el aparato no puede fallar hacia arriba: lo peor es que el
      // programa ya lo hubiera cerrado.
      await this.#puente.invocar('cerrar_entrada').catch(() => undefined);
    }

    const context = this.#context;
    this.#context = null;
    if (context !== null && context.state !== 'closed') {
      await context.close();
    }

    if (this.#estado.valor === 'running' || this.#estado.valor === 'requesting') {
      this.#estado.cambiarA('idle');
    }
  }

  /** Despierto de verdad: dormido, el analizador escribe ceros (`web-audio-input.ts`). */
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
 * El fallo del programa, en una frase. **Las del navegador no valen aquí**: aquí
 * no hay permiso del navegador que dar, lo da Windows.
 *
 * Que no esté es `error` y no otra cosa porque es lo que `use-listening.ts` mira
 * para caer al del sistema.
 */
function describirFalloNativo(fallo: unknown): AudioInputError {
  const motivo =
    typeof fallo === 'object' && fallo !== null && 'motivo' in fallo
      ? (fallo as FalloNativo).motivo
      : 'otro';
  switch (motivo) {
    case 'denegada':
      return {
        state: 'denied',
        message:
          'Windows no deja a Caos ordenado usar el micrófono. Actívalo en Configuración, Privacidad, Micrófono, y vuelve a pulsar.',
      };
    case 'no-esta':
      return {
        state: 'error',
        message: 'No encuentro esa entrada de audio. Comprueba que está conectada.',
      };
    case 'ocupada':
      return {
        state: 'error',
        message:
          'Otra aplicación está usando esa entrada en exclusiva. Ciérrala y vuelve a intentarlo.',
      };
    default:
      return {
        state: 'error',
        message: 'No se ha podido abrir la entrada de audio. Vuelve a intentarlo.',
      };
  }
}
