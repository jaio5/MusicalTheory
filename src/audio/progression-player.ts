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
  /**
   * Las capas grabadas que sonarán con lo siguiente que se toque (adr/0278). Se
   * dicen antes de `play`, que las coloca contra el mismo reloj que los acordes;
   * una lista vacía las quita. Quien no lo tenga suena sin capas.
   */
  capas?(capas: readonly CapaSonora[]): void;
  /** El volumen de cada capa por su id, de 0 a 1. Se oye al momento, como `mezclar`. */
  mezclarCapas?(niveles: Readonly<Record<string, number>>): void;
  /**
   * Cuándo arrancó lo último que se tocó, o nulo si no ha sonado nada. Lo pide
   * quien graba encima: sin saber cuándo sonó el compás uno no hay manera de
   * colocar después la capa en su sitio.
   */
  arranque?(): ArranqueDelSonido | null;
  /**
   * Lo mismo que sonaría con `play`, hecho de una vez y sin sonar: las muestras
   * de la canción entera, para llevársela en un fichero (adr/0300). La mezcla y
   * las capas se le dicen aquí y no salen de lo que suena: se puede pedir con
   * otra cosa sonando. Nulo si el navegador no sabe hacerlo o no hay nada.
   */
  enUnFichero?(
    steps: readonly ScheduledStep[],
    mezcla?: MezclaDelFichero,
  ): Promise<SonidoHecho | null>;
  stop(): void;
  dispose(): Promise<void>;
}

/**
 * Una capa grabada, lista para sonar: sus muestras en un canal y dónde entra.
 *
 * `entraMs` es el instante, contado desde que arranca lo que se toca, en que
 * sonaría **su primera muestra**. Negativo quiere decir que la grabación empezó
 * antes que la canción —es lo normal: se graba desde antes del compás de
 * entrada— y entonces se salta ese trozo en vez de retrasar nada.
 */
export interface CapaSonora {
  readonly id: string;
  readonly samples: Float32Array<ArrayBuffer>;
  readonly sampleRate: number;
  readonly entraMs: number;
  /** Su volumen, de 0 a 1. */
  readonly nivel: number;
}

/** Con qué volúmenes y qué capas se hace el fichero. */
export interface MezclaDelFichero {
  readonly niveles?: NivelesDeLaMezcla;
  readonly capas?: readonly CapaSonora[];
}

/** Un sonido ya hecho: sus muestras en un canal. */
export interface SonidoHecho {
  readonly muestras: Float32Array<ArrayBuffer>;
  readonly sampleRate: number;
}

/** A qué frecuencia se hace el fichero: la de un disco, que abre cualquier programa. */
const FRECUENCIA_DEL_FICHERO = 44_100;

/** Cuándo arrancó el sonido y cuánto tarda en salir por el altavoz. */
export interface ArranqueDelSonido {
  /** El instante de `performance.now()` en que se programó el segundo cero. */
  readonly empezoEn: number;
  /** Lo que tarda en oírse lo programado, en milisegundos. Cero si el navegador no lo dice. */
  readonly salidaMs: number;
}

/** Cuánto suena cada instrumento, de 0 a 1. */
export type NivelesDeLaMezcla = Readonly<Partial<Record<Instrumento, number>>>;

/** Lo que tarda una pista en subir o bajar al mezclar: sin rampa, chasca. */
const MEZCLA_S = 0.03;

/**
 * Lo que tarda una capa en apagarse cuando acaba lo que suena: lo justo para
 * que la cola de la última nota no se corte en seco.
 */
export const FUNDIDO_DE_LA_CAPA_S = 0.4;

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
  /** Las capas que sonarán con el siguiente `play`, y las que suenan ahora. */
  #capas: readonly CapaSonora[] = [];
  #fuentesDeCapas: AudioScheduledSourceNode[] = [];
  #salidasDeCapas = new Map<string, GainNode>();
  /**
   * El buffer de cada capa, por sus muestras: hacerlo es copiar minutos de
   * sonido, y se escucha muchas veces la misma. Débil, para que quitar una capa
   * suelte también su copia.
   */
  #buffers = new WeakMap<Float32Array, AudioBuffer>();
  #arranque: ArranqueDelSonido | null = null;

  capas(capas: readonly CapaSonora[]): void {
    this.#capas = capas;
  }

  mezclarCapas(niveles: Readonly<Record<string, number>>): void {
    const context = this.#context;
    if (context === null) {
      return;
    }
    for (const [id, salida] of this.#salidasDeCapas) {
      const nivel = niveles[id];
      if (nivel === undefined) {
        continue;
      }
      const ahora = context.currentTime;
      salida.gain.setValueAtTime(salida.gain.value, ahora);
      salida.gain.linearRampToValueAtTime(nivel, ahora + MEZCLA_S);
    }
  }

  arranque(): ArranqueDelSonido | null {
    return this.#arranque;
  }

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
  #salidaDe(context: BaseAudioContext, instrumento: Instrumento): GainNode {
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
    // Hasta que no arranque esto, no hay arranque que valga: el de lo anterior
    // colocaría mal una capa grabada sobre lo que aún no ha sonado.
    this.#arranque = null;

    // Se crea en el primer uso, que siempre viene de una pulsación: creado
    // antes, la política de autoreproducción lo deja suspendido.
    const context = await contextoDespierto(this.#context);
    if (context !== this.#context) {
      // Las salidas eran del contexto anterior, y los buffers de las capas también.
      this.#salidas.clear();
      this.#buffers = new WeakMap();
    }
    this.#context = context;

    const empieza = context.currentTime;
    // `outputLatency` es lo que de verdad tarda en oírse; Safari solo da la base.
    const salida = context.outputLatency || context.baseLatency || 0;
    this.#arranque = { empezoEn: performance.now(), salidaMs: salida * 1000 };

    const acaba = this.#programar(context, steps, empieza);

    // El aviso a la pantalla sí va con temporizador: si llega un fotograma
    // tarde no se nota, y usar el reloj del audio para esto obligaría a un
    // bucle de sondeo corriendo todo el rato.
    if (onStep !== undefined) {
      for (const step of steps) {
        this.#timers.push(setTimeout(() => onStep(step.index), step.startMs));
      }
    }

    this.#timers.push(
      setTimeout(() => {
        this.#oscillators = [];
        onStep?.(null);
      }, acaba),
    );
  }

  /**
   * Programa todo lo que suena contra el reloj de este contexto, y devuelve
   * cuándo acaba, en milisegundos desde que empieza. Lo comparten el que suena y
   * el que hace el fichero: así el fichero es lo que se oye (adr/0300).
   */
  #programar(context: BaseAudioContext, steps: readonly ScheduledStep[], empieza: number): number {
    // El final es el del sonido que acaba más tarde, no el del último que
    // empieza: con la banda, el último en entrar es un golpe de charles, y el
    // acorde de debajo sigue sonando.
    const acaba = Math.max(...steps.map((step) => step.startMs + step.durationMs));

    for (const capa of this.#capas) {
      this.#capa(context, capa, empieza, empieza + acaba / 1000);
    }

    for (const step of steps) {
      const desde = empieza + step.startMs / 1000;
      const dura = step.durationMs / 1000;

      if (step.instrumento === 'bateria') {
        for (const golpe of step.midis) {
          this.#golpe(context, golpe, desde, step.fuerza ?? 1, step.claqueta === true);
        }
      } else if (step.instrumento === 'bajo') {
        for (const midi of step.midis) {
          this.#bajo(context, midi, desde, dura);
        }
      } else {
        this.#acorde(context, step.midis, desde, dura, step.instrumento ?? 'acordes');
      }
    }
    return acaba;
  }

  async enUnFichero(
    steps: readonly ScheduledStep[],
    mezcla: MezclaDelFichero = {},
  ): Promise<SonidoHecho | null> {
    if (typeof OfflineAudioContext === 'undefined' || steps.length === 0) {
      return null;
    }
    const dura = Math.max(...steps.map((step) => step.startMs + step.durationMs)) / 1000;
    const context = new OfflineAudioContext(
      1,
      Math.ceil((dura + FUNDIDO_DE_LA_CAPA_S) * FRECUENCIA_DEL_FICHERO),
      FRECUENCIA_DEL_FICHERO,
    );
    // En un reproductor aparte: las salidas, el ruido y los buffers son de su
    // contexto, y los de este son los de lo que suena.
    const aparte = new WebAudioProgressionPlayer();
    aparte.#niveles = { ...mezcla.niveles };
    aparte.#capas = mezcla.capas ?? [];
    aparte.#programar(context, steps, 0);

    const hecho = await context.startRendering();
    const muestras = new Float32Array(hecho.getChannelData(0));
    // Varios instrumentos y una capa fuerte se pasan del tope: baja entero en
    // vez de recortar los picos, como la mezcla de las capas (adr/0298).
    let pico = 0;
    for (const muestra of muestras) {
      pico = Math.max(pico, Math.abs(muestra));
    }
    if (pico > 1) {
      for (let i = 0; i < muestras.length; i += 1) {
        muestras[i] = muestras[i]! / pico;
      }
    }
    return { muestras, sampleRate: FRECUENCIA_DEL_FICHERO };
  }

  /**
   * Una capa grabada, colocada contra el mismo reloj que los acordes: con dos
   * relojes, la capa y la banda se irían separando a lo largo de la canción.
   */
  #capa(context: BaseAudioContext, capa: CapaSonora, empieza: number, acaba: number): void {
    let buffer = this.#buffers.get(capa.samples);
    if (buffer === undefined) {
      buffer = context.createBuffer(1, capa.samples.length, capa.sampleRate);
      buffer.copyToChannel(capa.samples, 0);
      this.#buffers.set(capa.samples, buffer);
    }

    const fuente = context.createBufferSource();
    fuente.buffer = buffer;
    const salida = context.createGain();
    salida.gain.value = capa.nivel;
    // **Se apaga con lo que suena** (adr/0280): con una parte suelta, la capa
    // seguiría con el resto de la canción. En una ganancia aparte de la del
    // volumen, para que mezclar a mitad no pise el fundido.
    const fundido = context.createGain();
    fundido.gain.setValueAtTime(1, acaba);
    fundido.gain.linearRampToValueAtTime(0, acaba + FUNDIDO_DE_LA_CAPA_S);
    fuente.connect(salida).connect(fundido).connect(context.destination);

    if (capa.entraMs >= 0) {
      fuente.start(empieza + capa.entraMs / 1000);
    } else {
      fuente.start(empieza, -capa.entraMs / 1000);
    }
    // **Después de `start`, nunca antes**: una fuente a la que se le dice cuándo
    // parar sin haberle dicho cuándo empezar lanza un error, y con él la canción
    // se quedaba «sonando» sin sonar en cuanto había una capa (adr/0298).
    fuente.stop(acaba + FUNDIDO_DE_LA_CAPA_S);
    this.#fuentesDeCapas.push(fuente);
    this.#salidasDeCapas.set(capa.id, salida);
  }

  /** Las notas de un acorde o del punteo: un triángulo con su envolvente. */
  #acorde(
    context: BaseAudioContext,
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
  #bajo(context: BaseAudioContext, midi: number, desde: number, dura: number): void {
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
  #golpe(
    context: BaseAudioContext,
    golpe: number,
    desde: number,
    fuerza: number,
    /** El clic de entrada no pasa por la batería: apagada, la entrada se quedaría muda. */
    claqueta = false,
  ): void {
    const parche = PARCHES[golpe];
    if (parche === undefined) {
      return;
    }
    const salida = claqueta ? context.destination : this.#salidaDe(context, 'bateria');
    const hasta = desde + parche.dura;

    if (parche.cuerpo !== undefined) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(parche.cuerpo.desde, desde);
      oscillator.frequency.exponentialRampToValueAtTime(parche.cuerpo.hasta, hasta);

      const gain = context.createGain();
      gain.gain.setValueAtTime(parche.cuerpo.volumen * fuerza, desde);
      gain.gain.exponentialRampToValueAtTime(CASI_CERO, hasta);

      oscillator.connect(gain).connect(salida);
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

      fuente.connect(filtro).connect(gain).connect(salida);
      fuente.start(desde);
      fuente.stop(hasta);
      this.#oscillators.push(fuente);
    }
  }

  /** Ruido blanco, hecho la primera vez que suena un metal. */
  #ruidoDe(context: BaseAudioContext): AudioBuffer {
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

    // Las capas no se sueltan al acabar la canción como los osciladores: su
    // fundido acaba un poco después, y si se corta antes se corta aquí.
    const capas = this.#fuentesDeCapas;
    this.#fuentesDeCapas = [];
    this.#salidasDeCapas.clear();
    for (const fuente of capas) {
      pararOscilador(fuente);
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
