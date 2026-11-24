import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { midiToFrequency } from '@core/music';

import { AutocorrelationPitchEngine } from './autocorrelation-pitch-engine';
import type { AudioInput, AudioInputState } from './audio-input';
import type { PitchFrame, PitchSample } from './pitch-engine';

const SAMPLE_RATE = 48_000;
const FRAME = 2048;

/** Entrada falsa: entrega el tono que le digamos, o silencio. */
class FakeAudioInput implements AudioInput {
  state: AudioInputState = 'running';
  readonly sampleRate = SAMPLE_RATE;
  readonly frameSize = FRAME;
  readonly error = null;

  frequency: number | null = null;
  amplitude = 0.5;
  available = true;

  readonly spectrumSize = 8192;

  readSpectrum(target: Float32Array<ArrayBuffer>): boolean {
    target.fill(-120);
    return this.state === 'running';
  }

  readTimeDomain(target: Float32Array): boolean {
    if (!this.available) {
      return false;
    }
    for (let i = 0; i < target.length; i += 1) {
      target[i] =
        this.frequency === null
          ? 0
          : this.amplitude * Math.sin((2 * Math.PI * this.frequency * i) / this.sampleRate);
    }
    return true;
  }

  async start(): Promise<void> {}
  async stop(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

describe('AutocorrelationPitchEngine', () => {
  let clock = 0;
  let input: FakeAudioInput;
  let engine: AutocorrelationPitchEngine;
  let samples: Array<PitchSample | null>;

  beforeEach(() => {
    vi.useFakeTimers();
    clock = 0;
    input = new FakeAudioInput();
    engine = new AutocorrelationPitchEngine({ now: () => clock });
    samples = [];
    engine.subscribe((sample) => samples.push(sample));
  });

  afterEach(() => {
    engine.stop();
    vi.useRealTimers();
  });

  /** Avanza el reloj falso y el temporizador a la vez. */
  function advance(ms: number): void {
    const step = engine.options.analysisIntervalMs;
    for (let elapsed = 0; elapsed < ms; elapsed += step) {
      clock += step;
      vi.advanceTimersByTime(step);
    }
  }

  it('no arranca si la entrada no está arrancada', async () => {
    input.state = 'idle';
    await expect(engine.start(input)).rejects.toThrow(/no está arrancada/);
  });

  it('emite la nota que está sonando', async () => {
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(200);

    const detected = samples.filter((sample): sample is PitchSample => sample !== null);
    expect(detected.length).toBeGreaterThan(0);
    expect(detected[0]!.frequency).toBeCloseTo(midiToFrequency(45), 0);
    expect(detected[0]!.clarity).toBeGreaterThan(0.9);
  });

  it('sigue el cambio de nota', async () => {
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(150);

    input.frequency = midiToFrequency(52);
    advance(150);

    const detected = samples.filter((sample): sample is PitchSample => sample !== null);
    expect(detected.at(-1)!.frequency).toBeCloseTo(midiToFrequency(52), 0);
  });

  it('sigue una nota que decae por debajo del umbral de enganche', async () => {
    // Es el caso real: una cuerda pulsada pierde nivel desde el primer
    // instante, y con un solo umbral la detección se cortaba mientras la nota
    // todavía se oía de sobra.
    input.frequency = midiToFrequency(45);
    input.amplitude = 0.3;
    await engine.start(input);
    advance(100);
    samples = [];

    // Valor eficaz por debajo del umbral de enganche y por encima del de
    // seguimiento.
    input.amplitude = 0.003;
    advance(1000);

    const detected = samples.filter((sample): sample is PitchSample => sample !== null);
    expect(detected.length).toBeGreaterThan(10);
    expect(samples).not.toContain(null);
  });

  it('no engancha una nota nueva que nace por debajo del umbral de enganche', async () => {
    input.frequency = midiToFrequency(45);
    input.amplitude = 0.003;
    await engine.start(input);
    advance(500);

    expect(samples.filter((sample) => sample !== null)).toHaveLength(0);
  });

  it('vuelve a exigir el umbral de enganche después de un silencio', async () => {
    input.frequency = midiToFrequency(45);
    input.amplitude = 0.3;
    await engine.start(input);
    advance(100);

    input.frequency = null;
    advance(1500);
    samples = [];

    // El mismo nivel con el que seguía antes ya no basta para volver a engancharla.
    input.frequency = midiToFrequency(45);
    input.amplitude = 0.003;
    advance(500);

    expect(samples.filter((sample) => sample !== null)).toHaveLength(0);
  });

  it('aguanta el silencio corto entre dos púas sin apagar la nota', async () => {
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(150);
    samples = [];

    input.frequency = null;
    advance(400); // menos que silenceHoldMs

    expect(samples).not.toContain(null);
  });

  it('avisa con null cuando el silencio se alarga', async () => {
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(150);
    samples = [];

    input.frequency = null;
    advance(1000);

    expect(samples).toContain(null);
  });

  it('avisa una sola vez por silencio, no en cada análisis', async () => {
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(150);
    samples = [];

    input.frequency = null;
    advance(2000);

    expect(samples.filter((sample) => sample === null)).toHaveLength(1);
  });

  it('si la entrada deja de dar datos con una nota sonando, la apaga pasado el margen', async () => {
    // El contexto dormido: no hay bloque, y la nota no puede quedarse en pantalla.
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(150);
    samples = [];

    input.available = false;
    advance(300);
    expect(samples).toHaveLength(0);
    advance(400);

    expect(samples).toEqual([null]);
  });

  it('no emite nada si la entrada todavía no tiene datos', async () => {
    input.available = false;
    await engine.start(input);
    samples = [];
    advance(200);

    expect(samples).toHaveLength(0);
  });

  it('deja de analizar al pararlo', async () => {
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(100);

    engine.stop();
    expect(engine.running).toBe(false);

    samples = [];
    advance(500);
    expect(samples).toHaveLength(0);
  });

  it('deja de avisar a quien se da de baja', async () => {
    const received: Array<PitchSample | null> = [];
    const unsubscribe = engine.subscribe((sample) => received.push(sample));

    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(100);
    expect(received.length).toBeGreaterThan(0);

    unsubscribe();
    const seen = received.length;
    advance(200);
    expect(received).toHaveLength(seen);
  });

  it('el nivel se informa siempre, haya nota o no', () => {
    // Es el dato con el que se ajustan los umbrales: sin él, la barra de señal
    // se quedaría quieta mientras se busca el sitio del micro.
    const niveles: number[] = [];
    engine.subscribeLevel((nivel) => niveles.push(nivel));
    input.frequency = null;

    return engine.start(input).then(() => {
      advance(100);

      expect(niveles.length).toBeGreaterThan(0);
      // Silencio: nivel cero, pero informado.
      expect(niveles.every((n) => n === 0)).toBe(true);
    });
  });

  /**
   * **Cada análisis, haya nota o no.** Es lo que lee la toma para transcribir un
   * punteo entero: los análisis sin nota son donde acaban las notas.
   */
  it('entrega cada analisis, con nota y sin ella', async () => {
    const fotogramas: PitchFrame[] = [];
    const dejar = engine.subscribeFrames((fotograma) => fotogramas.push(fotograma));
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(100);
    input.frequency = null;
    advance(100);
    // Sin dato que leer no hay análisis: no se entrega nada.
    input.available = false;
    const antes = fotogramas.length;
    advance(100);
    expect(fotogramas).toHaveLength(antes);

    expect(fotogramas[0]!.frequency).toBeCloseTo(midiToFrequency(45), 0);
    expect(fotogramas[0]!.rms).toBeGreaterThan(0);
    expect(fotogramas.at(-1)).toMatchObject({ frequency: null, clarity: 0, rms: 0 });

    dejar();
    input.available = true;
    advance(100);
    expect(fotogramas).toHaveLength(antes);
  });

  it('quien deja de escuchar el nivel deja de recibirlo', async () => {
    const niveles: number[] = [];
    const dejar = engine.subscribeLevel((nivel) => niveles.push(nivel));
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(100);
    const cuantos = niveles.length;

    dejar();
    advance(100);

    expect(niveles.length).toBe(cuantos);
  });

  it('quien deja de escuchar las notas, tambien', async () => {
    const propias: Array<PitchSample | null> = [];
    const dejar = engine.subscribe((sample) => propias.push(sample));
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(100);
    const cuantos = propias.length;

    dejar();
    advance(100);

    expect(propias.length).toBe(cuantos);
  });

  it('parado no analiza nada', async () => {
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(100);
    const cuantos = samples.length;

    // Al parar se avisa una vez con nulo —la nota deja de sonar— y después ya
    // no llega nada más.
    engine.stop();
    const alParar = samples.length;
    advance(500);

    expect(alParar).toBeLessThanOrEqual(cuantos + 1);
    expect(samples.length).toBe(alParar);
    expect(engine.running).toBe(false);
  });

  it('arrancarlo dos veces no deja dos bucles analizando', async () => {
    // Pasaba al cambiar de pantalla y volver: dos temporizadores leyendo el
    // mismo buffer, y el doble de trabajo en el hilo que dibuja.
    input.frequency = midiToFrequency(45);
    await engine.start(input);
    advance(100);
    const unBucle = samples.length;

    samples.length = 0;
    await engine.start(input);
    advance(100);

    expect(samples.length).toBeLessThanOrEqual(unBucle + 1);
  });
});

describe('el reloj del motor', () => {
  /**
   * Sin reloj inyectado usa el del navegador, que es lo que hace en la
   * aplicación: los instantes que apunta el motor son los que después miden el
   * tramo grabado.
   */
  it('sin reloj puesto usa el del navegador', async () => {
    vi.useFakeTimers();
    const entrada = new FakeAudioInput();
    entrada.frequency = midiToFrequency(45);
    const motor = new AutocorrelationPitchEngine();
    const oidas: Array<PitchSample | null> = [];
    motor.subscribe((muestra) => oidas.push(muestra));

    await motor.start(entrada);
    for (let vuelta = 0; vuelta < 10; vuelta += 1) {
      vi.advanceTimersByTime(motor.options.analysisIntervalMs);
    }
    motor.stop();
    vi.useRealTimers();

    // Lo que importa es que el instante salga del reloj del navegador y no de
    // uno inventado: avanza con los temporizadores, que es lo que hace el de
    // verdad mientras se toca.
    const detectadas = oidas.filter((muestra): muestra is PitchSample => muestra !== null);
    expect(detectadas.length).toBeGreaterThan(0);
    expect(detectadas[0]!.at).toBeGreaterThan(0);
  });
});
