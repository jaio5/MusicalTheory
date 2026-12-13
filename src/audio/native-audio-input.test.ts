// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { latenciaDeEntrada } from './latencia-conocida';
import {
  CODIGO_DEL_PROCESADOR,
  entradasNativas,
  leerPaquete,
  loUltimo,
  marcasDeLaCola,
  NativeAudioInput,
  type PuenteNativo,
} from './native-audio-input';

/**
 * La entrada de escritorio **sin Tauri**: un puente falso que contesta a los
 * comandos como `main.rs` y un canal que se dispara a mano, un contexto de audio
 * fingido lo justo y el procesador del worklet ejecutado de verdad.
 */

/** Un paquete como lo manda `main.rs`: cabecera de 12 bytes y el sonido detrás. */
function paquete(
  muestras: readonly number[],
  { tipo = 0, latenciaMs = 12, perdidas = 0 } = {},
): ArrayBuffer {
  const bytes = new ArrayBuffer(12 + muestras.length * 4);
  const vista = new DataView(bytes);
  vista.setUint32(0, tipo, true);
  vista.setFloat32(4, latenciaMs, true);
  vista.setUint32(8, perdidas, true);
  muestras.forEach((m, i) => vista.setFloat32(12 + i * 4, m, true));
  return bytes;
}

/** El mismo paquete por `postMessage`, como llega con la CSP de la aplicación. */
function comoArrayDeBytes(bytes: ArrayBuffer): number[] {
  return [...new Uint8Array(bytes)];
}

class PuenteFalso implements PuenteNativo {
  readonly ordenes: Array<{ orden: string; argumentos?: Record<string, unknown> }> = [];
  alLlegar: ((mensaje: unknown) => void) | null = null;
  /** Lo que contesta `abrir_entrada`: lo abierto, o el fallo con el que rechaza. */
  abrir: () => Promise<unknown> = async () => ({
    id: 'wasapi:{1}',
    nombre: 'Fifine',
    frecuencia: 44_100,
    canales: 2,
  });
  cerrar: () => Promise<unknown> = async () => null;

  async invocar<T>(orden: string, argumentos?: Record<string, unknown>): Promise<T> {
    this.ordenes.push(argumentos === undefined ? { orden } : { orden, argumentos });
    if (orden === 'abrir_entrada') {
      return (await this.abrir()) as T;
    }
    return (await this.cerrar()) as T;
  }

  abrirCanal(alLlegar: (mensaje: unknown) => void): unknown {
    this.alLlegar = alLlegar;
    return { canal: 'falso' };
  }

  manda(mensaje: unknown): void {
    this.alLlegar?.(mensaje);
  }
}

class PistaFalsa {
  readyState: 'live' | 'ended' = 'live';
  stop = vi.fn(() => {
    this.readyState = 'ended';
  });
}

class NodoDelWorklet {
  static ultimo: NodoDelWorklet | null = null;
  /** El del tono (adr/0186), que cuelga de la cadena después de los filtros. */
  static delTono: NodoDelWorklet | null = null;
  readonly recibido: Float32Array[] = [];
  readonly conectado: unknown[] = [];
  readonly opciones: AudioWorkletNodeOptions;
  readonly port = {
    onmessage: null as ((evento: { data: unknown }) => void) | null,
    postMessage: (datos: Float32Array) => this.recibido.push(datos),
  };
  disconnect = vi.fn();
  constructor(_contexto: unknown, nombre: string, opciones: AudioWorkletNodeOptions) {
    this.opciones = opciones;
    if (nombre === 'tono-de-caos-ordenado') {
      NodoDelWorklet.delTono = this;
      return;
    }
    expect(nombre).toBe('entrada-nativa');
    NodoDelWorklet.ultimo = this;
  }
  connect(destino: unknown) {
    this.conectado.push(destino);
    return destino;
  }
  /** Lo que contaría el procesador desde su hilo. */
  cuenta(datos: unknown) {
    this.port.onmessage?.({ data: datos });
  }
}

class ContextoFalso extends EventTarget {
  static ultimo: ContextoFalso;
  state: 'running' | 'suspended' | 'closed' = 'running';
  readonly sampleRate: number;
  readonly filtros: Array<{ type: string; frequency: { value: number }; disconnect: unknown }> = [];
  readonly pista = new PistaFalsa();
  addModule = vi.fn(async (url: string) => void url);
  readonly audioWorklet = { addModule: (url: string) => this.addModule(url) };
  resume = vi.fn(async () => {
    this.state = 'running';
    this.dispatchEvent(new Event('statechange'));
  });
  close = vi.fn(async () => {
    this.state = 'closed';
  });

  constructor({ sampleRate }: { sampleRate: number }) {
    super();
    this.sampleRate = sampleRate;
    ContextoFalso.ultimo = this;
  }

  createAnalyser() {
    return {
      fftSize: 0,
      smoothingTimeConstant: 0,
      getFloatTimeDomainData: (target: Float32Array) => target.fill(0.5),
      getFloatFrequencyData: (target: Float32Array) => target.fill(-30),
    };
  }

  createBiquadFilter() {
    const filtro = {
      type: '',
      frequency: { value: 0 },
      connect: (destino: unknown) => destino,
      disconnect: vi.fn(),
    };
    this.filtros.push(filtro);
    return filtro;
  }

  createMediaStreamDestination() {
    return { stream: { getTracks: () => [this.pista], getAudioTracks: () => [this.pista] } };
  }

  dormir() {
    this.state = 'suspended';
    this.dispatchEvent(new Event('statechange'));
  }
}

/** Lo que el contexto se tiene que creer antes de que alguien lo cree. */
let alCrearElContexto: (contexto: ContextoFalso) => void = () => {};

beforeEach(() => {
  alCrearElContexto = () => {};
  vi.stubGlobal('AudioContext', function AudioContextFalso(opciones: { sampleRate: number }) {
    const contexto = new ContextoFalso(opciones);
    alCrearElContexto(contexto);
    return contexto;
  });
  vi.stubGlobal('AudioWorkletNode', NodoDelWorklet);
  URL.createObjectURL = vi.fn(() => 'blob:procesador');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function abierta(puente = new PuenteFalso(), deviceId?: string) {
  const entrada = new NativeAudioInput(deviceId === undefined ? {} : { deviceId }, puente);
  await entrada.start();
  return { entrada, puente, contexto: ContextoFalso.ultimo, nodo: NodoDelWorklet.ultimo! };
}

describe('leer un paquete del canal', () => {
  it('como ArrayBuffer, que es como llega sin CSP', () => {
    const leido = leerPaquete(paquete([0.5, -0.25], { latenciaMs: 13, perdidas: 7 }));

    expect(leido).toEqual({
      tipo: 'muestras',
      latenciaMs: 13,
      perdidas: 7,
      muestras: new Float32Array([0.5, -0.25]),
    });
  });

  it('como array de bytes, que es como llega por postMessage: lo mismo', () => {
    const bytes = paquete([0.125, 1]);

    expect(leerPaquete(comoArrayDeBytes(bytes))).toEqual(leerPaquete(bytes));
  });

  it('el aviso de que el aparato se ha ido', () => {
    expect(leerPaquete(paquete([], { tipo: 1 }))?.tipo).toBe('perdida');
  });

  it('lo que no cuadra se ignora en vez de leer basura', () => {
    expect(leerPaquete('hola')).toBeNull();
    expect(leerPaquete(new ArrayBuffer(8))).toBeNull();
    expect(leerPaquete(new ArrayBuffer(14))).toBeNull();
    expect(leerPaquete(paquete([1], { tipo: 2 }))).toBeNull();
  });
});

describe('las entradas del programa, con la forma del navegador', () => {
  it('la del sistema va delante como `default`, con su nombre', async () => {
    const puente = new PuenteFalso();
    puente.invocar = (async () => [
      { id: 'wasapi:{1}', nombre: 'Fifine', por_defecto: true, frecuencia: 48_000, canales: 2 },
      { id: 'wasapi:{2}', nombre: 'Scarlett', por_defecto: false, frecuencia: 44_100, canales: 2 },
    ]) as PuenteNativo['invocar'];

    const lista = await entradasNativas(puente);

    expect(lista.map(({ deviceId, label, kind }) => [deviceId, label, kind])).toEqual([
      ['default', 'Fifine', 'audioinput'],
      ['wasapi:{1}', 'Fifine', 'audioinput'],
      ['wasapi:{2}', 'Scarlett', 'audioinput'],
    ]);
  });

  it('sin una por defecto no se inventa ninguna, y si el programa falla, vacía', async () => {
    const puente = new PuenteFalso();
    puente.invocar = (async () => [
      { id: 'wasapi:{2}', nombre: 'Scarlett', por_defecto: false, frecuencia: null, canales: null },
    ]) as PuenteNativo['invocar'];
    expect((await entradasNativas(puente)).map((d) => d.deviceId)).toEqual(['wasapi:{2}']);

    puente.invocar = (async () => {
      throw new Error('sin programa');
    }) as PuenteNativo['invocar'];
    expect(await entradasNativas(puente)).toEqual([]);
  });
});

describe('abrir la entrada', () => {
  it('pide el aparato al programa y monta la misma cadena que el navegador', async () => {
    const { entrada, puente, contexto, nodo } = await abierta();

    expect(puente.ordenes[0]).toEqual({
      orden: 'abrir_entrada',
      argumentos: { id: null, canal: { canal: 'falso' } },
    });
    expect(entrada.state).toBe('running');
    expect(entrada.nombre).toBe('Fifine');
    // El contexto va a la frecuencia del aparato: no se remuestrea nada aquí.
    expect(entrada.sampleRate).toBe(44_100);
    expect(contexto.filtros.map((f) => [f.type, f.frequency.value])).toEqual([
      ['lowpass', 3000],
      ['lowpass', 3000],
    ]);
    expect(contexto.addModule).toHaveBeenCalledWith('blob:procesador');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:procesador');
    expect(nodo.opciones.processorOptions).toEqual(marcasDeLaCola(44_100));
    expect(nodo.opciones.outputChannelCount).toEqual([1]);
    // El worklet va a los filtros, al pico del tono (adr/0186) y al destino que
    // presta el flujo al grabador.
    expect(nodo.conectado).toHaveLength(3);
    expect(nodo.conectado[1]).toBe(NodoDelWorklet.delTono);
    expect(entrada.tonoEnElWorklet).not.toBeNull();
    expect(entrada.stream).not.toBeNull();

    const bloque = new Float32Array(entrada.frameSize);
    expect(entrada.readTimeDomain(bloque)).toBe(true);
    expect(bloque[0]).toBe(0.5);
    expect(entrada.readSpectrum(new Float32Array(entrada.spectrumSize / 2))).toBe(true);
  });

  it('el tono va en su worklet, como en la web, y se suelta al parar', async () => {
    const { entrada, contexto } = await abierta();
    const delTono = NodoDelWorklet.delTono!;
    const picos: number[] = [];
    entrada.escucharElPico((pico) => picos.push(pico));
    delTono.cuenta(Float64Array.from([0, NaN, 0, 0, 0.01, 0.6, 50]));
    expect(picos).toEqual([0.6]);

    expect(delTono.opciones).toMatchObject({
      numberOfInputs: 2,
      numberOfOutputs: 0,
      processorOptions: { sampleRate: 44_100, frameSize: 2048 },
    });

    await entrada.stop();

    expect(entrada.tonoEnElWorklet).toBeNull();
    expect(delTono.disconnect).toHaveBeenCalled();
    expect(contexto.filtros[1]).toMatchObject({ disconnect: expect.any(Function) });
  });

  it('con un aparato elegido, se pide por su identificador', async () => {
    const { puente } = await abierta(new PuenteFalso(), 'wasapi:{2}');

    expect(puente.ordenes[0]!.argumentos!['id']).toBe('wasapi:{2}');
  });

  it('arrancar dos veces no abre dos veces', async () => {
    const { entrada, puente } = await abierta();

    await entrada.start();

    expect(puente.ordenes.filter((o) => o.orden === 'abrir_entrada')).toHaveLength(1);
  });

  it('el contexto dormido al nacer se despierta', async () => {
    alCrearElContexto = (contexto) => {
      contexto.state = 'suspended';
    };

    const { contexto, entrada } = await abierta();

    expect(contexto.resume).toHaveBeenCalled();
    expect(entrada.state).toBe('running');
  });

  it('sin AudioWorklet, la ventana dice que no puede', async () => {
    vi.stubGlobal('AudioWorkletNode', undefined);
    const puente = new PuenteFalso();
    const entrada = new NativeAudioInput({}, puente);

    await entrada.start();

    expect(entrada.state).toBe('unsupported');
    expect(entrada.error?.message).toMatch(/WebView2/);
    expect(puente.ordenes).toEqual([]);
  });

  it.each([
    [{ motivo: 'denegada', detalle: '' }, 'denied', /Privacidad/],
    [{ motivo: 'no-esta', detalle: '' }, 'error', /conectada/],
    [{ motivo: 'ocupada', detalle: '' }, 'error', /exclusiva/],
    [{ motivo: 'otro', detalle: 'x' }, 'error', /Vuelve a intentarlo/],
    ['no es un objeto', 'error', /Vuelve a intentarlo/],
  ])('cada fallo del programa tiene su frase: %j', async (fallo, estado, frase) => {
    const puente = new PuenteFalso();
    puente.abrir = async () => {
      throw fallo;
    };

    const { entrada } = await abierta(puente);

    expect(entrada.state).toBe(estado);
    expect(entrada.error?.message).toMatch(frase);
  });

  it('si el worklet no carga, se dice y se suelta el aparato', async () => {
    alCrearElContexto = (contexto) => {
      contexto.addModule.mockRejectedValue(new Error('CSP'));
    };

    const { entrada, puente, contexto } = await abierta();

    expect(entrada.state).toBe('error');
    expect(entrada.error?.message).toMatch(/preparar el sonido/);
    expect(puente.ordenes.map((o) => o.orden)).toEqual(['abrir_entrada', 'cerrar_entrada']);
    expect(contexto.close).toHaveBeenCalled();
  });
});

describe('el sonido que llega', () => {
  it('va al worklet, venga como venga', async () => {
    const { puente, nodo } = await abierta();

    puente.manda(paquete([0.1, 0.2]));
    puente.manda(comoArrayDeBytes(paquete([0.3])));
    puente.manda('basura');

    expect(nodo.recibido.map((m) => [...m])).toEqual([
      [Math.fround(0.1), Math.fround(0.2)],
      [Math.fround(0.3)],
    ]);
  });

  it('lo que llega antes de tener el worklet se guarda y se entrega en orden, de una vez', async () => {
    const puente = new PuenteFalso();
    const abrir = puente.abrir;
    puente.abrir = async () => {
      puente.manda(paquete([1]));
      puente.manda(paquete([2, 3]));
      puente.manda(paquete([], { latenciaMs: 12 }));
      // Que se fue antes de tener pista: no hay nada que terminar todavía.
      puente.manda(paquete([], { tipo: 1 }));
      return abrir();
    };

    const { nodo } = await abierta(puente);

    expect(nodo.recibido.map((m) => [...m])).toEqual([[1, 2, 3]]);
  });

  it('de lo que esperaba, solo lo último: lo que llena la cola', () => {
    const trozos = [new Float32Array([1, 2]), new Float32Array([3, 4, 5])];

    expect([...loUltimo(trozos, 3)]).toEqual([3, 4, 5]);
    expect([...loUltimo(trozos, 10)]).toEqual([1, 2, 3, 4, 5]);
  });

  it('la latencia: la de captura más la cola, y nula hasta saber las dos', async () => {
    const { entrada, puente, nodo } = await abierta();
    expect(entrada.latenciaDeEntradaMs).toBeNull();

    puente.manda(paquete([0], { latenciaMs: 10 }));
    expect(entrada.latenciaDeEntradaMs).toBeNull();

    nodo.cuenta({ ocupacion: 2205, descartadas: 1, repetidas: 2, huecos: 0 });
    // 2205 muestras a 44,1 kHz son 50 ms.
    expect(entrada.latenciaDeEntradaMs).toBeCloseTo(60);
    expect(latenciaDeEntrada(entrada)).toBeCloseTo(60);
    expect(entrada.estadoDeLaCola).toEqual({
      ocupacion: 2205,
      descartadas: 1,
      repetidas: 2,
      huecos: 0,
    });

    // Una media que se mueve despacio, y lo que no es un número no cuenta.
    puente.manda(paquete([0], { latenciaMs: 30 }));
    puente.manda(paquete([0], { latenciaMs: Number.NaN, perdidas: 3 }));
    expect(entrada.latenciaDeEntradaMs).toBeCloseTo(61);
    expect(entrada.muestrasPerdidas).toBe(3);
  });

  it('si el aparato se va, la pista acaba, como al desenchufar en el navegador', async () => {
    const { entrada, puente, contexto } = await abierta();

    puente.manda(paquete([], { tipo: 1 }));

    expect(contexto.pista.stop).toHaveBeenCalled();
    expect(entrada.stream?.getAudioTracks()[0]?.readyState).toBe('ended');
  });

  it('lo que llega después de parar no es de nadie', async () => {
    const { entrada, puente, nodo } = await abierta();
    const avisar = puente.alLlegar!;

    await entrada.stop();
    avisar(paquete([1]));

    expect(nodo.recibido).toEqual([]);
  });
});

describe('mientras escucha', () => {
  it('despierta el contexto si el sistema lo duerme, y si no puede lo dice', async () => {
    const { entrada, contexto } = await abierta();

    contexto.dormir();
    await vi.waitFor(() => expect(contexto.resume).toHaveBeenCalled());
    expect(entrada.state).toBe('running');

    contexto.resume.mockRejectedValue(new Error('no'));
    contexto.dormir();
    await vi.waitFor(() => expect(entrada.state).toBe('error'));
    expect(entrada.error?.message).toMatch(/dormido/);
  });

  it('dormido, leer devuelve falso en vez de ceros', async () => {
    const { entrada, contexto } = await abierta();
    contexto.state = 'suspended';

    expect(entrada.readTimeDomain(new Float32Array(8))).toBe(false);
    expect(entrada.readSpectrum(new Float32Array(8))).toBe(false);
  });

  it('graba el flujo del worklet, y sin MediaRecorder dice que no', async () => {
    const { entrada } = await abierta();

    expect(entrada.startRecording()).toBe(false);
    expect(await entrada.stopRecording()).toBeNull();
  });
});

describe('parar', () => {
  it('cierra el aparato, el contexto y la pista, y deja de leer', async () => {
    const { entrada, puente, contexto, nodo } = await abierta();

    await entrada.stop();

    expect(puente.ordenes.at(-1)).toEqual({ orden: 'cerrar_entrada' });
    expect(contexto.close).toHaveBeenCalled();
    expect(contexto.pista.stop).toHaveBeenCalled();
    expect(nodo.disconnect).toHaveBeenCalled();
    expect(nodo.port.onmessage).toBeNull();
    expect(entrada.state).toBe('idle');
    expect(entrada.stream).toBeNull();
    expect(entrada.nombre).toBeNull();
    expect(entrada.latenciaDeEntradaMs).toBeNull();
    expect(entrada.readTimeDomain(new Float32Array(8))).toBe(false);
    expect(entrada.readSpectrum(new Float32Array(8))).toBe(false);
  });

  it('si el programa ya lo había cerrado, no pasa nada', async () => {
    const puente = new PuenteFalso();
    puente.cerrar = async () => {
      throw new Error('ya estaba cerrada');
    };
    const { entrada } = await abierta(puente);

    await entrada.stop();

    expect(entrada.state).toBe('idle');
  });

  it('sin haber abierto nada, no llama al programa; con el contexto ya cerrado, no lo cierra', async () => {
    const puente = new PuenteFalso();
    const entrada = new NativeAudioInput({}, puente);
    expect(entrada.sampleRate).toBe(0);
    await entrada.stop();
    expect(puente.ordenes).toEqual([]);

    const otra = await abierta();
    otra.contexto.state = 'closed';
    await otra.entrada.stop();
    expect(otra.contexto.close).not.toHaveBeenCalled();
  });

  it('quien deja de escuchar los cambios deja de recibirlos', async () => {
    const entrada = new NativeAudioInput({}, new PuenteFalso());
    const estados: string[] = [];
    const soltar = entrada.subscribe((estado) => estados.push(estado));

    await entrada.start();
    soltar();
    await entrada.stop();

    expect(estados).toEqual(['requesting', 'running']);
  });
});

/**
 * El procesador del worklet, **ejecutado**: el texto se evalúa con un
 * `AudioWorkletProcessor` de mentira y se le pasan bloques de 128 como haría el
 * hilo de audio.
 */
describe('la cola del worklet', () => {
  interface Procesador {
    port: { onmessage: (evento: { data: Float32Array }) => void; mensajes: unknown[] };
    process(entradas: unknown, salidas: Float32Array[][]): boolean;
  }

  function procesador(opciones: Partial<ReturnType<typeof marcasDeLaCola>> = {}): Procesador {
    let Clase: (new (o: unknown) => Procesador) | null = null;
    class Base {
      readonly port = {
        onmessage: null as unknown,
        mensajes: [] as unknown[],
        postMessage(datos: unknown) {
          this.mensajes.push(datos);
        },
      };
    }
    new Function('AudioWorkletProcessor', 'registerProcessor', CODIGO_DEL_PROCESADOR)(
      Base,
      (nombre: string, clase: new (o: unknown) => Procesador) => {
        expect(nombre).toBe('entrada-nativa');
        Clase = clase;
      },
    );
    return new Clase!({
      processorOptions: {
        capacidad: 4096,
        objetivo: 256,
        bajo: 128,
        techo: 512,
        cadaCuanto: 1000,
        cadaAjuste: 1,
        ...opciones,
      },
    });
  }

  /** Un bloque de salida de 128, en `canales` canales. */
  function bloque(p: Procesador, canales = 1): Float32Array[] {
    const salida = Array.from({ length: canales }, () => new Float32Array(128));
    expect(p.process([], [salida])).toBe(true);
    return salida;
  }

  const rampa = (desde: number, cuantas: number) =>
    Float32Array.from({ length: cuantas }, (_, i) => desde + i);

  it('calla hasta llenar el objetivo, y luego suena en orden', () => {
    const p = procesador();
    p.port.onmessage({ data: rampa(1, 200) });
    expect([...bloque(p)[0]!].every((m) => m === 0)).toBe(true);

    p.port.onmessage({ data: rampa(201, 200) });
    const sale = bloque(p)[0]!;
    expect(sale[0]).toBe(1);
    expect(sale[127]).toBe(128);
  });

  it('corrige una muestra cada tantos bloques, y no en cada uno', () => {
    const p = procesador({ cadaAjuste: 2 });
    p.port.onmessage({ data: rampa(1, 700) });

    expect(bloque(p)[0]![0]).toBe(1);
    // El segundo bloque ya toca: tira una.
    expect(bloque(p)[0]![0]).toBe(130);
  });

  it('por encima del techo tira una muestra por bloque, no un trozo', () => {
    const p = procesador();
    p.port.onmessage({ data: rampa(1, 600) });

    const sale = bloque(p)[0]!;

    expect(sale[0]).toBe(2);
    expect(p.port.mensajes).toEqual([]);
  });

  it('por debajo de lo bajo repite la última, para no vaciarse', () => {
    const p = procesador({ bajo: 200 });
    p.port.onmessage({ data: rampa(1, 256) });
    bloque(p); // sale de 1 a 128 y quedan 128
    p.port.onmessage({ data: rampa(257, 50) }); // 178: por debajo de lo bajo

    const sale = bloque(p)[0]!;

    expect(sale[0]).toBe(128);
    expect(sale[1]).toBe(129);
  });

  it('vacía, mete silencio y vuelve a esperar al objetivo', () => {
    const p = procesador({ cadaCuanto: 3 });
    p.port.onmessage({ data: rampa(1, 256) });
    bloque(p);
    bloque(p);

    const sale = bloque(p)[0]!;

    expect([...sale].every((m) => m === 0)).toBe(true);
    expect(p.port.mensajes).toEqual([
      { ocupacion: (128 + 0 + 0) / 3, descartadas: 0, repetidas: 0, huecos: 1 },
    ]);
  });

  it('una ráfaga muy por encima del techo se recorta al objetivo de una vez', () => {
    const p = procesador({ cadaCuanto: 1 });
    p.port.onmessage({ data: rampa(1, 2000) });

    const sale = bloque(p)[0]!;

    expect(sale[0]).toBe(2000 - 256 + 1);
    expect(p.port.mensajes[0]).toMatchObject({ descartadas: 2000 - 256 });
  });

  it('con dos canales de salida, los dos dicen lo mismo', () => {
    const p = procesador();
    p.port.onmessage({ data: rampa(1, 300) });

    const [izquierda, derecha] = bloque(p, 2);

    expect([...derecha!]).toEqual([...izquierda!]);
  });
});

describe('las marcas de la cola', () => {
  it('cincuenta milisegundos de objetivo, la mitad y vez y media alrededor', () => {
    expect(marcasDeLaCola(48_000)).toEqual({
      capacidad: 48_000,
      objetivo: 2400,
      bajo: 1200,
      techo: 3600,
      cadaCuanto: 375,
      cadaAjuste: 8,
    });
  });
});

describe('quien no sabe su latencia', () => {
  it('cuenta como cero, y lo que no es un número tampoco cuenta', () => {
    expect(latenciaDeEntrada(null)).toBe(0);
    expect(latenciaDeEntrada({})).toBe(0);
    expect(latenciaDeEntrada({ latenciaDeEntradaMs: null })).toBe(0);
    expect(latenciaDeEntrada({ latenciaDeEntradaMs: -3 })).toBe(0);
    expect(latenciaDeEntrada({ latenciaDeEntradaMs: 25 })).toBe(25);
  });
});
