/**
 * Oír una progresión de acordes.
 *
 * Es el hermano mayor de `reference-tone.ts`: osciladores con envolvente en vez
 * de muestras, para no descargar nada y sonar igual en todos los navegadores.
 * Lo que cambia es que aquí suenan varias notas a la vez y encadenadas en el
 * tiempo.
 *
 * **Todo se programa de una vez contra el reloj del audio**, no con
 * temporizadores encadenados. Es la misma razón que hay detrás del metrónomo: el
 * hilo de JavaScript se atasca con cualquier cosa —y aquí hay dos motores de
 * análisis corriendo— así que un acorde programado con `setTimeout` llega tarde
 * y la progresión se arrastra. El reloj del `AudioContext` es independiente y no
 * se entera.
 *
 * Qué notas suenan y cuándo lo decide `core/music/playback.ts`. Aquí solo se
 * convierten en sonido, que es lo que no se puede probar sin oírlo.
 */

import { GOLPES, midiToFrequency, type Instrumento, type ScheduledStep } from '@core/music';

import { cerrarContexto, contextoDespierto, pararOscilador } from './audio-context';

export interface ProgressionPlayer {
  /**
   * Suena la progresión. Si ya sonaba otra, la corta.
   *
   * `onStep` avisa de qué acorde va sonando, para poder encenderlo en pantalla,
   * y recibe nulo al terminar.
   */
  play(steps: readonly ScheduledStep[], onStep?: (index: number | null) => void): Promise<void>;
  /**
   * El volumen de cada instrumento, de 0 a 1; el que no se nombra se queda como
   * estaba. **Se oye al momento**, también sobre lo que ya está programado: es lo
   * que deja apagar el bajo a mitad de canción (adr/0227). Quien no lo tenga
   * suena todo a su volumen.
   */
  mezclar?(niveles: NivelesDeLaMezcla): void;
  stop(): void;
  dispose(): Promise<void>;
}

/** Cuánto suena cada instrumento, de 0 a 1. */
export type NivelesDeLaMezcla = Readonly<Partial<Record<Instrumento, number>>>;

/** Lo que tarda una pista en subir o bajar al mezclar: sin rampa, chasca. */
const MEZCLA_S = 0.03;

/** Cuánto tarda cada nota en llegar a su volumen y en apagarse. */
const ATTACK_S = 0.01;
const RELEASE_S = 0.08;

/**
 * Volumen de cada nota.
 *
 * Repartido entre las notas que suenan a la vez y no fijo: tres notas al mismo
 * volumen que una suenan tres veces más fuerte, y un acorde de cinco satura.
 */
const CHORD_GAIN = 0.22;

/**
 * El volumen del bajo. Más que el de una nota del acorde: suena solo, y un
 * altavoz pequeño pierde los graves antes que nada.
 */
const BASS_GAIN = 0.3;

/**
 * Por dónde corta el filtro del bajo. El diente de sierra sin filtrar suena a
 * sintetizador de los ochenta; cortado aquí, a bajo eléctrico con los tonos
 * cerrados, que es lo que se espera debajo de una canción.
 */
const BASS_CUTOFF_HZ = 700;

/** Lo que dura el ruido de la batería. Lo más largo, el platillo, cabe dentro. */
const NOISE_S = 2;

/**
 * Cómo suena cada golpe de la batería, por su número del general MIDI.
 *
 * Los parches son **cuerpo o ruido**: el bombo y el tom son un seno que cae de
 * tono, que es lo que hace un parche grave al golpearlo; los platos y el charles
 * son ruido filtrado, que es lo que es un metal. La caja tiene de los dos. Con
 * esto suena a caja de ritmos y no a batería grabada, pero se reconoce cada
 * golpe y no descarga ni un byte (adr/0170).
 */
interface Parche {
  /** El seno que cae de tono: desde, hasta, y lo que tarda en caer. */
  readonly cuerpo?: { readonly desde: number; readonly hasta: number; readonly volumen: number };
  /** El ruido, con su filtro. */
  readonly ruido?: {
    readonly filtro: BiquadFilterType;
    readonly hz: number;
    readonly volumen: number;
  };
  /** Lo que tarda en apagarse, en segundos. */
  readonly dura: number;
}

const PARCHES: Readonly<Record<number, Parche>> = {
  [GOLPES.bombo]: { cuerpo: { desde: 150, hasta: 45, volumen: 0.9 }, dura: 0.35 },
  [GOLPES.tom]: { cuerpo: { desde: 160, hasta: 90, volumen: 0.6 }, dura: 0.4 },
  [GOLPES.caja]: {
    cuerpo: { desde: 220, hasta: 160, volumen: 0.3 },
    ruido: { filtro: 'highpass', hz: 1200, volumen: 0.45 },
    dura: 0.18,
  },
  [GOLPES.aro]: { ruido: { filtro: 'bandpass', hz: 3000, volumen: 0.4 }, dura: 0.05 },
  [GOLPES.charles]: { ruido: { filtro: 'highpass', hz: 7000, volumen: 0.22 }, dura: 0.05 },
  [GOLPES.abierto]: { ruido: { filtro: 'highpass', hz: 7000, volumen: 0.22 }, dura: 0.3 },
  [GOLPES.ride]: { ruido: { filtro: 'highpass', hz: 5000, volumen: 0.14 }, dura: 0.6 },
  [GOLPES.platillo]: { ruido: { filtro: 'highpass', hz: 4000, volumen: 0.3 }, dura: 1.5 },
};

/**
 * Lo más bajo a lo que llega una rampa exponencial. Cero no se puede: la cuenta
 * es un logaritmo, y el navegador lanza.
 */
const CASI_CERO = 0.001;

export class WebAudioProgressionPlayer implements ProgressionPlayer {
  #context: AudioContext | null = null;
  #oscillators: AudioScheduledSourceNode[] = [];
  #timers: ReturnType<typeof setTimeout>[] = [];
  /**
   * El ruido de la batería, hecho una vez por contexto: son cien mil muestras.
   * Se suelta con el contexto en `dispose`, que es el único sitio donde cambia.
   */
  #ruido: AudioBuffer | null = null;
  /**
   * Una salida por instrumento, entre sus sonidos y el altavoz: todo lo de un
   * instrumento pasa por la suya, y moverla mueve también lo ya programado. Son
   * del contexto, y se sueltan con él.
   */
  #salidas = new Map<Instrumento, GainNode>();
  #niveles: Partial<Record<Instrumento, number>> = {};

  mezclar(niveles: NivelesDeLaMezcla): void {
    this.#niveles = { ...this.#niveles, ...niveles };
    const context = this.#context;
    if (context === null) {
      return;
    }
    for (const [instrumento, salida] of this.#salidas) {
      const nivel = this.#niveles[instrumento] ?? 1;
      const ahora = context.currentTime;
      salida.gain.setValueAtTime(salida.gain.value, ahora);
      salida.gain.linearRampToValueAtTime(nivel, ahora + MEZCLA_S);
    }
  }

  /** La salida de un instrumento, hecha la primera vez que suena. */
  #salidaDe(context: AudioContext, instrumento: Instrumento): GainNode {
    let salida = this.#salidas.get(instrumento);
    if (salida === undefined) {
      salida = context.createGain();
      salida.gain.value = this.#niveles[instrumento] ?? 1;
      salida.connect(context.destination);
      this.#salidas.set(instrumento, salida);
    }
    return salida;
  }

  async play(
    steps: readonly ScheduledStep[],
    onStep?: (index: number | null) => void,
  ): Promise<void> {
    if (typeof AudioContext === 'undefined' || steps.length === 0) {
      return;
    }

    this.stop();

    // Se crea en el primer uso, que siempre viene de una pulsación: creado
    // antes, la política de autoreproducción lo deja suspendido.
    const context = await contextoDespierto(this.#context);
    if (context !== this.#context) {
      // Las salidas eran del contexto anterior.
      this.#salidas.clear();
    }
    this.#context = context;

    const empieza = context.currentTime;

    for (const step of steps) {
      const desde = empieza + step.startMs / 1000;
      const dura = step.durationMs / 1000;

      if (step.instrumento === 'bateria') {
        for (const golpe of step.midis) {
          this.#golpe(context, golpe, desde, step.fuerza ?? 1);
        }
      } else if (step.instrumento === 'bajo') {
        for (const midi of step.midis) {
          this.#bajo(context, midi, desde, dura);
        }
      } else {
        this.#acorde(context, step.midis, desde, dura, step.instrumento ?? 'acordes');
      }

      // El aviso a la pantalla sí va con temporizador: si llega un fotograma
      // tarde no se nota, y usar el reloj del audio para esto obligaría a un
      // bucle de sondeo corriendo todo el rato.
      if (onStep !== undefined) {
        this.#timers.push(setTimeout(() => onStep(step.index), step.startMs));
      }
    }

    // El final es el del sonido que acaba más tarde, no el del último que
    // empieza: con la banda, el último en entrar es un golpe de charles, y el
    // acorde de debajo sigue sonando.
    const acaba = Math.max(...steps.map((step) => step.startMs + step.durationMs));
    this.#timers.push(
      setTimeout(() => {
        this.#oscillators = [];
        onStep?.(null);
      }, acaba),
    );
  }

  /** Las notas de un acorde o del punteo: un triángulo con su envolvente. */
  #acorde(
    context: AudioContext,
    midis: readonly number[],
    desde: number,
    dura: number,
    instrumento: Instrumento,
  ): void {
    // Un poco menos de lo que dura el compás: sin ese hueco, el final de un
    // acorde y el principio del siguiente se solapan y suena a barrido.
    const suena = Math.max(ATTACK_S + RELEASE_S, dura * 0.92);
    const porNota = midis.length === 0 ? 0 : CHORD_GAIN / midis.length;

    for (const midi of midis) {
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(midiToFrequency(midi), desde);

      const gain = context.createGain();
      gain.gain.setValueAtTime(0, desde);
      gain.gain.linearRampToValueAtTime(porNota, desde + ATTACK_S);
      gain.gain.setValueAtTime(porNota, desde + suena - RELEASE_S);
      gain.gain.linearRampToValueAtTime(0, desde + suena);

      oscillator.connect(gain).connect(this.#salidaDe(context, instrumento));
      oscillator.start(desde);
      oscillator.stop(desde + suena);
      this.#oscillators.push(oscillator);
    }
  }

  /** Una nota del bajo: diente de sierra con el filtro cerrado. */
  #bajo(context: AudioContext, midi: number, desde: number, dura: number): void {
    const suena = Math.max(ATTACK_S + RELEASE_S, dura * 0.92);

    const oscillator = context.createOscillator();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(midiToFrequency(midi), desde);

    const filtro = context.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.setValueAtTime(BASS_CUTOFF_HZ, desde);

    const gain = context.createGain();
    gain.gain.setValueAtTime(0, desde);
    gain.gain.linearRampToValueAtTime(BASS_GAIN, desde + ATTACK_S);
    gain.gain.setValueAtTime(BASS_GAIN, desde + suena - RELEASE_S);
    gain.gain.linearRampToValueAtTime(0, desde + suena);

    oscillator.connect(filtro).connect(gain).connect(this.#salidaDe(context, 'bajo'));
    oscillator.start(desde);
    oscillator.stop(desde + suena);
    this.#oscillators.push(oscillator);
  }

  /** Un golpe de batería. Uno que no se conoce no suena: mejor eso que otro. */
  #golpe(context: AudioContext, golpe: number, desde: number, fuerza: number): void {
    const parche = PARCHES[golpe];
    if (parche === undefined) {
      return;
    }
    const hasta = desde + parche.dura;

    if (parche.cuerpo !== undefined) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(parche.cuerpo.desde, desde);
      oscillator.frequency.exponentialRampToValueAtTime(parche.cuerpo.hasta, hasta);

      const gain = context.createGain();
      gain.gain.setValueAtTime(parche.cuerpo.volumen * fuerza, desde);
      gain.gain.exponentialRampToValueAtTime(CASI_CERO, hasta);

      oscillator.connect(gain).connect(this.#salidaDe(context, 'bateria'));
      oscillator.start(desde);
      oscillator.stop(hasta);
      this.#oscillators.push(oscillator);
    }

    if (parche.ruido !== undefined) {
      const fuente = context.createBufferSource();
      fuente.buffer = this.#ruidoDe(context);

      const filtro = context.createBiquadFilter();
      filtro.type = parche.ruido.filtro;
      filtro.frequency.setValueAtTime(parche.ruido.hz, desde);

      const gain = context.createGain();
      gain.gain.setValueAtTime(parche.ruido.volumen * fuerza, desde);
      gain.gain.exponentialRampToValueAtTime(CASI_CERO, hasta);

      fuente.connect(filtro).connect(gain).connect(this.#salidaDe(context, 'bateria'));
      fuente.start(desde);
      fuente.stop(hasta);
      this.#oscillators.push(fuente);
    }
  }

  /** Ruido blanco, hecho la primera vez que suena un metal. */
  #ruidoDe(context: AudioContext): AudioBuffer {
    if (this.#ruido === null) {
      const largo = Math.round(context.sampleRate * NOISE_S);
      const muestras = new Float32Array(largo);
      for (let i = 0; i < largo; i += 1) {
        muestras[i] = Math.random() * 2 - 1;
      }
      const buffer = context.createBuffer(1, largo, context.sampleRate);
      buffer.copyToChannel(muestras, 0);
      this.#ruido = buffer;
    }
    return this.#ruido;
  }

  stop(): void {
    for (const timer of this.#timers) {
      clearTimeout(timer);
    }
    this.#timers = [];

    const sonando = this.#oscillators;
    this.#oscillators = [];
    for (const oscillator of sonando) {
      pararOscilador(oscillator);
    }
  }

  async dispose(): Promise<void> {
    this.stop();
    const context = this.#context;
    this.#context = null;
    this.#ruido = null;
    this.#salidas.clear();
    await cerrarContexto(context);
  }
}
