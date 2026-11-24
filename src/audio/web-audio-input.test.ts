// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_RECORDING_SECONDS } from './recorder';
import { latenciaQueDiceElNavegador, WebAudioInput } from './web-audio-input';

/**
 * El contexto de audio, fingido lo justo.
 *
 * Estos tests existen por un fallo que solo apareció tocando: el sistema
 * suspende el contexto por su cuenta —al bloquear la pantalla, al cambiar de
 * dispositivo de sonido, al entrar en reposo— y `getFloatTimeDomainData` sigue
 * contestando, pero escribe ceros. La pantalla decía «escuchando» y no oía nada,
 * y había que parar y arrancar.
 */
class ContextoFalso extends EventTarget {
  state: 'running' | 'suspended' | 'closed' = 'running';
  resume = vi.fn(async () => {
    this.state = 'running';
    this.dispatchEvent(new Event('statechange'));
  });
  close = vi.fn(async () => {
    this.state = 'closed';
  });

  createAnalyser() {
    return {
      fftSize: 0,
      smoothingTimeConstant: 0,
      getFloatTimeDomainData: (target: Float32Array) => target.fill(0.5),
      getFloatFrequencyData: (target: Float32Array) => target.fill(-30),
    } as unknown as AnalyserNode;
  }

  /** Lo que se ha conectado a qué, para ver qué canal llega a la cadena. */
  readonly conexiones: { de: string; a: unknown; salida?: number }[] = [];

  createMediaStreamSource() {
    return {
      connect: (destino: unknown) => {
        this.conexiones.push({ de: 'fuente', a: destino });
        return destino;
      },
      disconnect: () => {
        this.conexiones.splice(0);
      },
    } as unknown as MediaStreamAudioSourceNode;
  }

  /** La salida del contexto: lo que se conecta aquí suena por los altavoces. */
  readonly destination = { nombre: 'altavoces' };
  currentTime = 0;
  outputLatency: number | undefined = 0.02;

  /** Las ganancias que se piden, en orden: el puente y la de oírse. */
  readonly ganancias: GananciaFalsa[] = [];

  createGain() {
    const ganancia: GananciaFalsa = {
      nombre: this.ganancias.length === 0 ? 'puente' : 'oirse',
      channelCount: 2,
      channelCountMode: 'max',
      channelInterpretation: 'speakers',
      gain: {
        value: 1,
        objetivos: [],
        cancelScheduledValues: vi.fn(),
        setTargetAtTime(objetivo: number) {
          ganancia.gain.objetivos.push(objetivo);
        },
      },
      conectado: [],
      connect(destino: unknown) {
        ganancia.conectado.push(destino);
        return destino;
      },
      disconnect: vi.fn((destino?: unknown) => {
        ganancia.conectado =
          destino === undefined ? [] : ganancia.conectado.filter((uno) => uno !== destino);
      }),
    };
    this.ganancias.push(ganancia);
    return ganancia as unknown as GainNode;
  }

  createChannelSplitter(canales: number) {
    const separador = {
      nombre: 'separador',
      canales,
      connect: (destino: unknown, salida?: number) => {
        this.conexiones.push({ de: 'separador', a: destino, salida });
        return destino;
      },
      disconnect: vi.fn(),
    };
    return separador as unknown as ChannelSplitterNode;
  }

  baseLatency: number | undefined = 0.01;

  /** Los filtros que se piden, para ver qué se le pone delante al análisis. */
  readonly filtros: { type: string; frequency: { value: number }; conectado: unknown[] }[] = [];

  createBiquadFilter() {
    const filtro = {
      type: '',
      frequency: { value: 0 },
      conectado: [] as unknown[],
      connect(destino: unknown) {
        filtro.conectado.push(destino);
        return destino;
      },
    };
    this.filtros.push(filtro);
    return filtro as unknown as BiquadFilterNode;
  }

  sampleRate = 48_000;

  /** Lo que devuelve el navegador al decodificar lo grabado. */
  decodeAudioData = vi.fn(async () => ({
    sampleRate: 48_000,
    getChannelData: () => new Float32Array(64).fill(0.25),
  }));

  /** Lo que hace el sistema cuando le apetece, sin avisar a nadie. */
  dormir() {
    this.state = 'suspended';
    this.dispatchEvent(new Event('statechange'));
  }
}

interface GananciaFalsa {
  nombre: string;
  channelCount: number;
  channelCountMode: string;
  channelInterpretation: string;
  gain: {
    value: number;
    objetivos: number[];
    cancelScheduledValues: ReturnType<typeof vi.fn>;
    setTargetAtTime(objetivo: number): void;
  };
  conectado: unknown[];
  connect(destino: unknown): unknown;
  disconnect: ReturnType<typeof vi.fn>;
}

let contexto: ContextoFalso;

/** Lo que dice la pista del aparato al abrirlo: canales y latencia, si los da. */
let ajustesDeLaPista: { channelCount?: number; latency?: number } = {};

function flujoFalso() {
  const pista = { stop: vi.fn(), getSettings: () => ajustesDeLaPista };
  return { getTracks: () => [pista], getAudioTracks: () => [pista] };
}

beforeEach(() => {
  ajustesDeLaPista = {};
  contexto = new ContextoFalso();
  // `function` y no una flecha: `new AudioContext()` necesita un constructor, y
  // una flecha no lo es.
  vi.stubGlobal('AudioContext', function AudioContextFalso() {
    return contexto;
  });
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: vi.fn(async () => flujoFalso()),
    },
  });
});

async function escuchando(): Promise<WebAudioInput> {
  const input = new WebAudioInput();
  await input.start();
  return input;
}

describe('mientras se escucha', () => {
  it('el análisis se oye por dos pasos bajos, para que el clic no entre', async () => {
    // El clic del metrónomo suena durante la toma y vive por encima de 4,5 kHz:
    // con los dos filtros delante, los dos analizadores no lo ven.
    await escuchando();

    expect(contexto.filtros.map((filtro) => [filtro.type, filtro.frequency.value])).toEqual([
      ['lowpass', 3000],
      ['lowpass', 3000],
    ]);
    // El segundo es el que alimenta a los dos analizadores.
    expect(contexto.filtros[1]!.conectado).toHaveLength(2);
  });

  it('arranca y lee', async () => {
    const input = await escuchando();
    const buffer = new Float32Array(input.frameSize);

    expect(input.state).toBe('running');
    expect(input.readTimeDomain(buffer)).toBe(true);
    expect(buffer[0]).toBe(0.5);
  });

  it('despierta el contexto si el sistema lo duerme', async () => {
    const input = await escuchando();

    contexto.dormir();
    await vi.waitFor(() => expect(contexto.resume).toHaveBeenCalled());

    expect(contexto.state).toBe('running');
    expect(input.state).toBe('running');
  });

  it('dormido, leer devuelve falso en vez de ceros', async () => {
    // Un contexto suspendido **no falla**: escribe ceros y devuelve como si
    // nada. Eso llega al motor como silencio, y silencio es indistinguible de
    // no estar tocando. `false` dice que no hay dato, que no es lo mismo.
    const input = await escuchando();
    const buffer = new Float32Array(input.frameSize);

    contexto.state = 'suspended';

    expect(input.readTimeDomain(buffer)).toBe(false);
    expect(input.readSpectrum(new Float32Array(64))).toBe(false);
  });

  it('si no se puede despertar, se dice en vez de fingir que se oye', async () => {
    const input = await escuchando();
    contexto.resume = vi.fn(async () => {
      throw new Error('no se puede');
    });

    contexto.dormir();

    await vi.waitFor(() => expect(input.state).toBe('error'));
    expect(input.error?.message).toMatch(/dormido/i);
  });

  it('al parar, deja de vigilar', async () => {
    const input = await escuchando();
    await input.stop();

    const antes = contexto.resume.mock.calls.length;
    contexto.dormir();
    await new Promise((listo) => setTimeout(listo, 10));

    // Parado, un contexto dormido es lo correcto: despertarlo sería encender el
    // micro de alguien que lo apagó.
    expect(contexto.resume.mock.calls.length).toBe(antes);
  });

  it('parada y arranque siguen funcionando, que es lo que hacía la gente', async () => {
    const input = await escuchando();
    await input.stop();
    expect(input.state).toBe('idle');

    contexto = new ContextoFalso();
    await input.start();

    expect(input.state).toBe('running');
    expect(input.readTimeDomain(new Float32Array(input.frameSize))).toBe(true);
  });
});

/** Un `MediaRecorder` de mentira: el de verdad no existe en jsdom. */
class GrabadoraFalsa {
  static ultima: GrabadoraFalsa | null = null;
  static construible = true;
  state: 'inactive' | 'recording' = 'inactive';
  readonly oyentes = new Map<string, ((e: unknown) => void)[]>();

  constructor(readonly flujo?: unknown) {
    if (!GrabadoraFalsa.construible) {
      throw new Error('no se puede grabar de aquí');
    }
    GrabadoraFalsa.ultima = this;
  }

  addEventListener(tipo: string, oyente: (e: unknown) => void) {
    this.oyentes.set(tipo, [...(this.oyentes.get(tipo) ?? []), oyente]);
  }

  start() {
    this.state = 'recording';
  }

  stop() {
    this.state = 'inactive';
    for (const oyente of this.oyentes.get('stop') ?? []) {
      oyente({});
    }
  }

  /** Un trozo de audio, como los que va soltando la de verdad. */
  soltar(bytes: number) {
    for (const oyente of this.oyentes.get('dataavailable') ?? []) {
      oyente({ data: new Blob([new Uint8Array(bytes)]) });
    }
  }
}

describe('cuando no se puede escuchar', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('un navegador sin micro lo dice, y dice con cual si', async () => {
    vi.stubGlobal('navigator', {});
    const input = new WebAudioInput();

    await input.start();

    expect(input.state).toBe('unsupported');
    expect(input.error?.message).toMatch(/Chrome, Edge o Firefox/);
  });

  it('cada motivo tiene su frase, porque cada uno se arregla distinto', async () => {
    // Un permiso denegado se resuelve en la barra de direcciones; una tarjeta
    // que no está, conectándola; una ocupada, cerrando el otro programa. Un
    // mensaje único obligaría a probarlas todas.
    const casos = [
      ['NotAllowedError', 'denied', /barra de direcciones/],
      ['SecurityError', 'denied', /barra de direcciones/],
      ['NotFoundError', 'error', /ningún micrófono/],
      ['OverconstrainedError', 'error', /ningún micrófono/],
      ['NotReadableError', 'error', /Otra aplicación/],
      ['CualquierOtro', 'error', /recarga la página/],
    ] as const;

    for (const [nombre, estado, frase] of casos) {
      const error = new Error(nombre);
      error.name = nombre;
      vi.stubGlobal('navigator', {
        mediaDevices: { getUserMedia: vi.fn(async () => Promise.reject(error)) },
      });

      const input = new WebAudioInput();
      await input.start();

      expect(input.state, nombre).toBe(estado);
      expect(input.error?.message, nombre).toMatch(frase);
    }
  });

  it('algo que no es un Error tampoco revienta', async () => {
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: vi.fn(async () => Promise.reject('vaya')) },
    });
    const input = new WebAudioInput();

    await input.start();

    expect(input.state).toBe('error');
  });

  it('si el contexto de audio no se puede crear, se dice y se suelta el micro', async () => {
    vi.stubGlobal('AudioContext', function AudioContextRoto() {
      throw new Error('sin dispositivo de salida');
    });
    const input = new WebAudioInput();

    await input.start();

    expect(input.state).toBe('error');
    expect(input.error?.message).toMatch(/entrada de audio/);
  });

  it('arrancar dos veces no pide permiso dos veces', async () => {
    const input = await escuchando();
    const pedidas = (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mock.calls
      .length;

    await input.start();

    expect(
      (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mock.calls.length,
    ).toBe(pedidas);
  });
});

describe('guardar el sonido para volver a mirarlo', () => {
  beforeEach(() => {
    GrabadoraFalsa.ultima = null;
    GrabadoraFalsa.construible = true;
    vi.stubGlobal('MediaRecorder', GrabadoraFalsa);
  });

  it('sin escuchar no se puede grabar', () => {
    expect(new WebAudioInput().startRecording()).toBe(false);
  });

  it('sin MediaRecorder tampoco, y se dice con un falso en vez de reventar', async () => {
    const input = await escuchando();
    vi.stubGlobal('MediaRecorder', undefined);

    expect(input.startRecording()).toBe(false);
  });

  it('si el navegador se niega a construirla, tampoco', async () => {
    const input = await escuchando();
    GrabadoraFalsa.construible = false;

    expect(input.startRecording()).toBe(false);
  });

  it('lo grabado vuelve decodificado en un solo canal', async () => {
    // El micro de una guitarra es mono, y si viniera estéreo los dos canales
    // dicen lo mismo para lo que hace falta aquí.
    const input = await escuchando();
    input.startRecording();
    GrabadoraFalsa.ultima!.soltar(128);

    const grabado = await input.stopRecording();

    expect(grabado?.sampleRate).toBe(48_000);
    expect(grabado?.samples).toHaveLength(64);
  });

  it('parar sin haber grabado no devuelve nada', async () => {
    const input = await escuchando();

    expect(await input.stopRecording()).toBeNull();
  });

  it('una grabacion sin un solo trozo tampoco', async () => {
    const input = await escuchando();
    input.startRecording();

    expect(await input.stopRecording()).toBeNull();
  });

  it('los trozos vacios no cuentan', async () => {
    const input = await escuchando();
    input.startRecording();
    for (const oyente of GrabadoraFalsa.ultima!.oyentes.get('dataavailable') ?? []) {
      oyente({ data: new Blob([]) });
    }

    expect(await input.stopRecording()).toBeNull();
  });

  it('si el navegador no sabe decodificar lo suyo, se pierde la mejora y no mas', async () => {
    // Los acordes que el motor oyó en vivo siguen ahí: por eso esto no enseña
    // ningún error.
    const input = await escuchando();
    contexto.decodeAudioData = vi.fn(async () => Promise.reject(new Error('formato raro')));
    input.startRecording();
    GrabadoraFalsa.ultima!.soltar(128);

    expect(await input.stopRecording()).toBeNull();
  });

  it('el tope corta esta grabacion y solo esta', async () => {
    // Estuvo leyendo la grabadora del momento de disparar y no la suya: grabar
    // diez segundos, parar, y volver a grabar dejaba un reloj vivo que a los
    // tres minutos del primero cortaba la segunda por la mitad, sin motivo
    // visible.
    vi.useFakeTimers();
    try {
      const input = await escuchando();
      input.startRecording();
      const primera = GrabadoraFalsa.ultima!;
      await vi.advanceTimersByTimeAsync(10_000);
      await input.stopRecording();

      input.startRecording();
      const segunda = GrabadoraFalsa.ultima!;
      // Justo pasado el tope de la primera, y aún dentro del de la segunda.
      await vi.advanceTimersByTimeAsync(171_000);

      expect(primera.state).toBe('inactive');
      expect(segunda.state).toBe('recording');
    } finally {
      vi.useRealTimers();
    }
  });

  it('grabar dos veces seguidas corta la primera', async () => {
    const input = await escuchando();
    input.startRecording();
    const primera = GrabadoraFalsa.ultima!;

    input.startRecording();

    expect(primera.state).toBe('inactive');
    expect(GrabadoraFalsa.ultima).not.toBe(primera);
  });

  it('parar la escucha corta la grabacion', async () => {
    const input = await escuchando();
    input.startRecording();
    const grabadora = GrabadoraFalsa.ultima!;

    await input.stop();

    expect(grabadora.state).toBe('inactive');
    expect(await input.stopRecording()).toBeNull();
  });
});

describe('lo que se puede preguntar sin haber arrancado', () => {
  it('la frecuencia de muestreo la decide el navegador, y hasta arrancar no se sabe', async () => {
    const input = new WebAudioInput();

    expect(input.sampleRate).toBe(0);

    await input.start();

    expect(input.sampleRate).toBe(48_000);
  });

  it('leer sin haber arrancado no devuelve ceros: devuelve falso', async () => {
    // Ceros llegarían al motor como silencio, y silencio es indistinguible de no
    // estar tocando.
    const input = new WebAudioInput();

    expect(input.readTimeDomain(new Float32Array(input.frameSize))).toBe(false);
    expect(input.readSpectrum(new Float32Array(input.spectrumSize))).toBe(false);
  });

  it('el espectro se lee con su propia ventana, mas larga que la del tono', async () => {
    // El tono quiere responder rápido y el acorde quiere ver fino, y no hay una
    // ventana que haga las dos cosas.
    const input = await escuchando();
    const espectro = new Float32Array(input.spectrumSize);

    expect(input.spectrumSize).toBeGreaterThan(input.frameSize);
    expect(input.readSpectrum(espectro)).toBe(true);
    expect(espectro[0]).toBe(-30);
  });

  it('quien deja de escuchar los cambios deja de recibirlos', async () => {
    const estados: string[] = [];
    const input = new WebAudioInput();
    const dejar = input.subscribe((estado) => estados.push(estado));

    await input.start();
    dejar();
    await input.stop();

    expect(estados).toEqual(['requesting', 'running']);
  });

  it('el contexto ya despierto no se reanuda por gusto', async () => {
    // Reanudar uno que ya corre es una llamada de más en cada arranque.
    const input = await escuchando();
    const antes = contexto.resume.mock.calls.length;

    await input.stop();

    expect(contexto.resume.mock.calls.length).toBe(antes);
  });

  it('el contexto dormido al arrancar se despierta', async () => {
    // Chrome puede entregarlo suspendido aunque la llamada venga de un gesto.
    contexto.state = 'suspended';
    const input = new WebAudioInput();

    await input.start();

    expect(contexto.resume).toHaveBeenCalled();
    expect(input.state).toBe('running');
  });
});

describe('lo que faltaba por mirar de la entrada', () => {
  beforeEach(() => {
    GrabadoraFalsa.ultima = null;
    GrabadoraFalsa.construible = true;
    vi.stubGlobal('MediaRecorder', GrabadoraFalsa);
  });

  /**
   * El flujo se presta a quien grabe en vez de abrir un segundo micrófono: dos
   * `getUserMedia` sobre el mismo aparato son dos permisos y dos pilotos
   * encendidos.
   */
  it('mientras escucha presta su flujo, y al parar ya no', async () => {
    const input = await escuchando();

    expect(input.stream).not.toBeNull();

    await input.stop();

    expect(input.stream).toBeNull();
  });

  // Y con un micrófono elegido a mano se le pide ese y no «uno cualquiera».
  it('con un dispositivo elegido, se pide ese', async () => {
    const input = new WebAudioInput({ deviceId: 'el-de-la-mesa' });

    await input.start();

    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({
        audio: expect.objectContaining({ deviceId: { exact: 'el-de-la-mesa' } }),
      }),
    );
  });

  /**
   * Y después de parar, que el sistema despierte el contexto no puede volver a
   * encenderlo: se paró a propósito, y un micrófono que revive solo es lo peor
   * que puede hacer esta aplicación.
   */
  it('parada, no vuelve a despertar el contexto', async () => {
    const input = await escuchando();
    await input.stop();
    contexto.resume.mockClear();

    contexto.dormir();

    expect(contexto.resume).not.toHaveBeenCalled();
  });

  // Parar sin haber arrancado no revienta: no hay pistas que soltar.
  it('parar sin haber arrancado no hace nada', async () => {
    const input = new WebAudioInput();

    await expect(input.stop()).resolves.toBeUndefined();
    expect(input.state).toBe('idle');
  });

  /**
   * Una grabación tiene tope y se corta sola: sin él, dejarse el botón pulsado
   * llena la memoria del navegador hasta que la pestaña se cae.
   */
  it('la grabacion se corta sola al llegar al tope', async () => {
    vi.useFakeTimers();
    const input = await escuchando();
    input.startRecording();

    vi.advanceTimersByTime(MAX_RECORDING_SECONDS * 1000 + 10);

    expect(GrabadoraFalsa.ultima!.state).toBe('inactive');
    // Y pararla después no vuelve a pararla: ya estaba parada.
    await input.stopRecording();
    vi.useRealTimers();
  });
});

describe('el canal, la latencia y el worklet (adr/0186, adr/0187)', () => {
  it('con la mezcla se pide lo de siempre y la fuente va entera a la cadena', async () => {
    const input = await escuchando();

    const pedido = (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mock
      .calls[0]![0] as { audio: Record<string, unknown> };
    expect(pedido.audio).not.toHaveProperty('channelCount');
    expect(input.canal).toBe('mezcla');
    expect(contexto.conexiones).toEqual([
      { de: 'fuente', a: expect.objectContaining({ nombre: 'puente' }) },
    ]);
  });

  it('con un canal elegido se piden dos, y solo ese llega a la cadena', async () => {
    ajustesDeLaPista = { channelCount: 2 };
    const input = new WebAudioInput({ canal: 'canal-2' });
    await input.start();

    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({
        audio: expect.objectContaining({ channelCount: { ideal: 2 } }),
      }),
    );
    expect(input.canalesDelAparato).toBe(2);
    expect(input.canal).toBe('canal-2');
    expect(contexto.conexiones).toEqual([
      { de: 'fuente', a: expect.objectContaining({ nombre: 'separador', canales: 2 }) },
      { de: 'separador', a: expect.objectContaining({ nombre: 'puente' }), salida: 1 },
    ]);
  });

  it('el canal se cambia en caliente, sin volver a pedir el aparato', async () => {
    ajustesDeLaPista = { channelCount: 2 };
    const input = new WebAudioInput({ canal: 'canal-2' });
    await input.start();

    input.elegirCanal('canal-1');
    expect(contexto.conexiones.at(-1)).toMatchObject({ de: 'separador', salida: 0 });
    input.elegirCanal('mezcla');

    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
    expect(contexto.conexiones).toEqual([
      { de: 'fuente', a: expect.objectContaining({ nombre: 'puente' }) },
    ]);
  });

  it('elegido antes de abrir, se guarda para cuando se abra', async () => {
    const input = new WebAudioInput();
    input.elegirCanal('canal-1');
    await input.start();

    expect(input.canal).toBe('canal-1');
    expect(contexto.conexiones.at(-1)).toMatchObject({ de: 'separador', salida: 0 });
  });

  it('el segundo canal de un aparato de uno es el primero', async () => {
    ajustesDeLaPista = { channelCount: 1 };
    const input = new WebAudioInput({ canal: 'canal-2' });
    await input.start();

    expect(input.canal).toBe('canal-1');
    expect(contexto.conexiones.at(-1)).toMatchObject({ de: 'separador', salida: 0 });
  });

  it('abierta con la mezcla y en mono, para oír un canal hay que abrirla otra vez', async () => {
    // Con la mezcla no se piden dos canales, y la pista puede llegar en mono
    // aunque la tarjeta tenga dos: reconectar el puente no los separaría.
    ajustesDeLaPista = { channelCount: 1 };
    const input = new WebAudioInput();
    expect(input.hayQueAbrirDeNuevoPara('canal-2')).toBe(false);
    await input.start();

    expect(input.hayQueAbrirDeNuevoPara('canal-2')).toBe(true);
    expect(input.hayQueAbrirDeNuevoPara('canal-1')).toBe(true);
    expect(input.hayQueAbrirDeNuevoPara('mezcla')).toBe(false);

    await input.stop();
    expect(input.hayQueAbrirDeNuevoPara('canal-2')).toBe(false);
  });

  it('si el navegador no dice sus canales, también se abre otra vez', async () => {
    ajustesDeLaPista = {};
    const input = await escuchando();

    expect(input.hayQueAbrirDeNuevoPara('canal-1')).toBe(true);
  });

  it('abierta con la mezcla y en estéreo, el canal se cambia en caliente', async () => {
    ajustesDeLaPista = { channelCount: 2 };
    const input = await escuchando();

    expect(input.hayQueAbrirDeNuevoPara('canal-2')).toBe(false);
  });

  it('pedida con dos canales y llegada con uno, abrirla otra vez daría lo mismo', async () => {
    ajustesDeLaPista = { channelCount: 1 };
    const input = new WebAudioInput({ canal: 'canal-1' });
    await input.start();

    expect(input.hayQueAbrirDeNuevoPara('canal-2')).toBe(false);
  });

  it('lo grabado se vuelve a analizar por el canal que se oía', async () => {
    vi.stubGlobal('MediaRecorder', GrabadoraFalsa);
    const canales = [new Float32Array(8).fill(0.1), new Float32Array(8).fill(0.2)];
    contexto.decodeAudioData = vi.fn(async () => ({
      sampleRate: 48_000,
      numberOfChannels: 2,
      getChannelData: (canal: number) => canales[canal]!,
    })) as unknown as ContextoFalso['decodeAudioData'];
    ajustesDeLaPista = { channelCount: 2 };
    const input = new WebAudioInput({ canal: 'canal-2' });
    await input.start();
    input.startRecording();
    GrabadoraFalsa.ultima!.soltar(16);

    const grabado = await input.stopRecording();

    expect(grabado?.samples[0]).toBeCloseTo(0.2);
  });

  it('la latencia es la que dice el navegador: la de la pista y la del contexto', async () => {
    ajustesDeLaPista = { latency: 0.012 };
    contexto.baseLatency = 0.005;
    const input = await escuchando();

    expect(input.latenciaDeEntradaMs).toBeCloseTo(17);

    await input.stop();
    expect(input.latenciaDeEntradaMs).toBeNull();
  });

  it('se abre con el búfer más corto que aguante el aparato', async () => {
    const opciones: unknown[] = [];
    vi.stubGlobal('AudioContext', function AudioContextFalso(pedido: unknown) {
      opciones.push(pedido);
      return contexto;
    });
    await escuchando();

    expect(opciones).toEqual([{ latencyHint: 'interactive' }]);
  });

  it('con AudioWorklet, el tono va en el worklet; al parar, se suelta', async () => {
    const soltado = vi.fn();
    const nodos: string[] = [];
    vi.stubGlobal(
      'AudioWorkletNode',
      class {
        readonly port = { onmessage: null, postMessage: vi.fn() };
        disconnect = soltado;
        constructor(_contexto: unknown, nombre: string) {
          nodos.push(nombre);
        }
      },
    );
    URL.createObjectURL = vi.fn(() => 'blob:tono');
    URL.revokeObjectURL = vi.fn();
    Object.assign(contexto, { audioWorklet: { addModule: vi.fn(async () => {}) } });
    const filtro = contexto.createBiquadFilter.bind(contexto);
    contexto.createBiquadFilter = () =>
      Object.assign(filtro(), { disconnect: vi.fn() }) as unknown as BiquadFilterNode;
    const input = await escuchando();
    expect(input.tonoEnElWorklet).not.toBeNull();
    expect(nodos).toEqual(['tono-de-caos-ordenado']);
    // El medidor se apunta al mismo worklet.
    expect(typeof input.escucharElPico(() => {})).toBe('function');

    await input.stop();
    expect(input.tonoEnElWorklet).toBeNull();
    expect(soltado).toHaveBeenCalled();
  });

  it('sin AudioWorklet, nulo: el motor analiza en el hilo principal', async () => {
    const input = await escuchando();

    expect(input.tonoEnElWorklet).toBeNull();
    // Y el medidor no tiene nada que decir.
    input.escucharElPico(() => {})();
  });
});

describe('oírse al tocar (adr/0189)', () => {
  const oirse = () => contexto.ganancias.find((uno) => uno.nombre === 'oirse')!;
  const puente = () => contexto.ganancias.find((uno) => uno.nombre === 'puente')!;
  /** Lo que el monitor ha dejado en el registro, sin lo del worklet. */
  const delMonitor = () =>
    vi
      .mocked(console.info)
      .mock.calls.map(([linea]) => String(linea))
      .filter((linea) => linea.startsWith('monitor-'));

  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
  });

  it('cuelga del puente, antes de los pasos bajos, en mono y apagado', async () => {
    await escuchando();

    // Del puente salen la cadena (el primer paso bajo) y oírse; oírse va a los
    // altavoces y a nada más.
    expect(puente().conectado).toEqual([contexto.filtros[0], oirse()]);
    expect(oirse().conectado).toEqual([contexto.destination]);
    expect(oirse()).toMatchObject({ channelCount: 1, channelCountMode: 'explicit' });
    expect(oirse().gain.value).toBe(0);
    expect(oirse().gain.objetivos).toEqual([0]);
    // La cadena de análisis es la de siempre: nada de ella llega a los altavoces.
    expect(contexto.filtros[1]!.conectado).toHaveLength(2);
    for (const filtro of contexto.filtros) {
      expect(filtro.conectado).not.toContain(contexto.destination);
      expect(filtro.conectado).not.toContain(oirse());
    }
  });

  it('se enciende con su volumen, con rampa, y lo cuenta una vez en el registro', async () => {
    const input = await escuchando();

    input.oirse(true, 0.5);
    input.oirse(true, 0.8);
    input.oirse(false, 0.8);

    expect(oirse().gain.objetivos).toEqual([0, 0.5, 0.8, 0]);
    expect(oirse().gain.cancelScheduledValues).toHaveBeenCalledTimes(4);
    expect(delMonitor()).toEqual([
      'monitor-oirse: encendido; ida y vuelta 30.0 ms',
      'monitor-oirse: apagado; ida y vuelta 30.0 ms',
    ]);
  });

  it('pedido antes de abrir, suena al abrir', async () => {
    const input = new WebAudioInput();
    input.oirse(true, 0.6);
    await input.start();

    expect(oirse().gain.objetivos).toEqual([0.6]);
  });

  it('cambiar de canal no lo descuelga', async () => {
    ajustesDeLaPista = { channelCount: 2 };
    const input = new WebAudioInput({ canal: 'canal-1' });
    await input.start();

    input.elegirCanal('canal-2');
    input.elegirCanal('mezcla');

    expect(puente().conectado).toContain(oirse());
  });

  it('no entra en lo que se graba: la toma graba la pista del aparato', async () => {
    GrabadoraFalsa.construible = true;
    vi.stubGlobal('MediaRecorder', GrabadoraFalsa);
    const input = await escuchando();
    const flujo = input.stream;

    input.oirse(true, 1);
    expect(input.startRecording()).toBe(true);

    expect(GrabadoraFalsa.ultima!.flujo).toBe(flujo);
    expect(input.stream).toBe(flujo);
  });

  it('al parar se descuelga, y lo pedido se queda para la próxima', async () => {
    const input = await escuchando();
    input.oirse(true, 0.5);
    const rama = oirse();

    await input.stop();
    expect(rama.disconnect).toHaveBeenCalled();
    expect(puente().disconnect).toHaveBeenCalledWith(rama);
    // Parado, encenderlo no toca nada ni lo cuenta.
    vi.mocked(console.info).mockClear();
    input.oirse(false, 0.5);
    expect(delMonitor()).toEqual([]);
  });

  it('la ida y vuelta: la entrada más la salida, y sin una de las dos no se sabe', async () => {
    ajustesDeLaPista = { latency: 0.01 };
    contexto.outputLatency = 0.03;
    const input = await escuchando();

    expect(input.latenciaDeIdaYVueltaMs).toBeCloseTo(50);
    contexto.outputLatency = undefined;
    expect(input.latenciaDeIdaYVueltaMs).toBeNull();
    input.oirse(true, 0.5);
    expect(delMonitor()).toEqual(['monitor-oirse: encendido; ida y vuelta sin saber']);

    await input.stop();
    expect(input.latenciaDeIdaYVueltaMs).toBeNull();
  });
});

describe('la latencia que dice el navegador', () => {
  it('suma lo que dé y en milisegundos; sin nada, nulo', () => {
    expect(latenciaQueDiceElNavegador(0.01, 0.005)).toBeCloseTo(15);
    expect(latenciaQueDiceElNavegador(undefined, 0.005)).toBeCloseTo(5);
    expect(latenciaQueDiceElNavegador(0, Number.NaN)).toBeNull();
    expect(latenciaQueDiceElNavegador(undefined, undefined)).toBeNull();
  });
});
