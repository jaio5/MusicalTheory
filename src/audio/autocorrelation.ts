/**
 * Detección de tono por autocorrelación normalizada.
 *
 * Es la única parte del análisis que es matemática pura: entra un bloque de
 * muestras y sale una frecuencia. No toca el navegador, así que se prueba en
 * Node con señales sintéticas. Vive en audio/ y no en core/ porque es
 * procesado de señal, no teoría musical.
 *
 * El método y los parámetros están razonados en docs/AUDIO-PITCH.md.
 *
 * **Todo vive dentro de `crearDetectorDeTono`, y es a propósito**
 * ([adr/0186](../../docs/adr/0186-el-tono-se-calcula-en-el-worklet.md)). El
 * mismo código corre en dos sitios: aquí, en el hilo principal, cuando el
 * navegador no tiene `AudioWorklet`, y dentro del worklet, que no pasa por el
 * empaquetador y recibe este código como texto (`procesador-de-tono.ts`, con
 * `toString()`). Para que el texto funcione solo, la función **no puede nombrar
 * nada de fuera de ella** salvo `Math` y `Float64Array`: ni constantes del
 * módulo, ni otras funciones, ni `import`. Lo vigila
 * `procesador-de-tono.test.ts`, que la evalúa sin nada alrededor.
 */

export interface PitchDetectionOptions {
  /** Frecuencia de muestreo real del contexto de audio. */
  readonly sampleRate: number;
  readonly minFrequency: number;
  readonly maxFrequency: number;
  readonly rmsThreshold: number;
  readonly clarityThreshold: number;
}

export interface PitchDetection {
  readonly frequency: number;
  /** Altura del pico normalizado, de 0 a 1. */
  readonly clarity: number;
  readonly rms: number;
}

/** Donde el detector escribe lo que encuentra, para no crear un objeto por análisis. */
export interface LecturaDeTono {
  frequency: number;
  clarity: number;
  rms: number;
}

export interface DetectorDeTono {
  /**
   * Escribe en `salida` la frecuencia fundamental del bloque y devuelve
   * verdadero, o devuelve falso si no hay señal suficiente, si el pico no es lo
   * bastante claro o si la frecuencia se sale del rango. **No reserva memoria**
   * mientras la ventana no crezca: es lo que permite llamarlo desde `process()`.
   */
  detectar(
    samples: Float32Array,
    options: PitchDetectionOptions,
    salida: LecturaDeTono,
  ): boolean;
  /** Valor eficaz del bloque: cuánta señal está entrando. */
  rms(samples: Float32Array): number;
}

/**
 * Un detector con sus búferes de trabajo, **uno de cada para siempre**.
 *
 * Se reservaban nuevos en cada análisis: veinte veces por segundo, dos
 * `Float64Array` de unos dos mil y cuatro mil huecos —más de cuarenta kilobytes—
 * puestos a cero y tirados enseguida. Eso es basura que el recolector tiene que
 * barrer mientras suena la guitarra, y sus pausas caen en el hilo que pinta.
 *
 * Crecen si llega una ventana más grande y nunca encogen: el tamaño lo fija el
 * motor y no cambia mientras escucha. Lo que se lee de ellos va siempre por una
 * vista del tamaño exacto (`subarray`, que no copia), así que un resto de un
 * análisis anterior no puede colarse en el siguiente: fuera de la vista no hay
 * nada que leer, igual que con un búfer recién hecho. **Las vistas también se
 * guardan** y solo se rehacen si cambia el tamaño: una vista nueva es un objeto
 * nuevo, y en el worklet no se crea ninguno por bloque.
 */
export function crearDetectorDeTono(): DetectorDeTono {
  /**
   * Proporción respecto al mejor pico por debajo de la cual un candidato deja de
   * considerarse. Se coge el primer pico que la supere, no el más alto: entre dos
   * picos casi iguales, el de menor desplazamiento es el periodo fundamental y el
   * otro es su múltiplo. Sin esto, una nota limpia se detectaría una octava baja.
   */
  const PEAK_TOLERANCE = 0.9;

  let energiaReservada = new Float64Array(0);
  let correlacionReservada = new Float64Array(0);
  let centradaReservada = new Float64Array(0);
  let centrada = centradaReservada;
  let cumulativeEnergy = energiaReservada;
  let correlation = correlacionReservada;

  /** Dónde acaba el tramo positivo que acaba de recorrer `picoDelTramo`. */
  let finDelTramo = 0;
  /** El vértice que deja `interpolatePeak`. */
  let posicionDelPico = 0;
  let valorDelPico = 0;

  function rms(samples: Float32Array): number {
    if (samples.length === 0) {
      return 0;
    }
    let energy = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i]!;
      energy += sample * sample;
    }
    return Math.sqrt(energy / samples.length);
  }

  function detectar(
    samples: Float32Array,
    options: PitchDetectionOptions,
    salida: LecturaDeTono,
  ): boolean {
    const { sampleRate, minFrequency, maxFrequency, rmsThreshold, clarityThreshold } = options;
    const length = samples.length;
    if (length < 2) {
      return false;
    }

    // **Sin la continua.** Un bloque montado sobre un escalón —la continua de una
    // tarjeta barata, el golpe de la mano en la caja, el retumbar de la sala—
    // tiene la correlación positiva en todos los desplazamientos: el lóbulo del
    // cero no se acaba nunca, no aparece ningún pico y la nota se pierde. Medido
    // con una cuerda sintética con un poco de media: a los 200 ms dejaba de
    // reconocerse. Quitar la media no cambia el periodo de nada que suene.
    let suma = 0;
    for (let i = 0; i < length; i += 1) {
      suma += samples[i]!;
    }
    const media = suma / length;
    if (centradaReservada.length < length) {
      centradaReservada = new Float64Array(length);
    }
    if (centrada.length !== length) {
      centrada = centradaReservada.subarray(0, length);
    }
    for (let i = 0; i < length; i += 1) {
      centrada[i] = samples[i]! - media;
    }

    // Energía acumulada: permite sacar la energía de cualquier tramo en tiempo
    // constante, y con ella normalizar cada desplazamiento sin recorrer el bloque
    // otra vez.
    if (energiaReservada.length < length + 1) {
      energiaReservada = new Float64Array(length + 1);
    }
    if (cumulativeEnergy.length !== length + 1) {
      cumulativeEnergy = energiaReservada.subarray(0, length + 1);
    }
    // El búfer se reutiliza, así que el cero de partida hay que ponerlo: ya no
    // viene de fábrica.
    cumulativeEnergy[0] = 0;
    for (let i = 0; i < length; i += 1) {
      const sample = centrada[i]!;
      cumulativeEnergy[i + 1] = cumulativeEnergy[i]! + sample * sample;
    }

    const rmsCentrado = Math.sqrt(cumulativeEnergy[length]! / length);
    if (rmsCentrado < rmsThreshold) {
      return false;
    }

    const minLag = Math.max(1, Math.floor(sampleRate / maxFrequency));
    const maxLag = Math.min(length - 1, Math.ceil(sampleRate / minFrequency));
    if (minLag >= maxLag) {
      // La ventana es demasiado corta para el rango pedido: no cabe ni un
      // periodo completo de la nota más grave.
      return false;
    }

    if (correlacionReservada.length < maxLag + 1) {
      correlacionReservada = new Float64Array(maxLag + 1);
    }
    if (correlation.length !== maxLag + 1) {
      correlation = correlacionReservada.subarray(0, maxLag + 1);
    }
    // Se escriben todos los huecos de la vista antes de leer ninguno, así que no
    // hace falta ponerlos a cero.
    for (let lag = 0; lag <= maxLag; lag += 1) {
      const overlap = length - lag;
      let sum = 0;
      for (let i = 0; i < overlap; i += 1) {
        sum += centrada[i]! * centrada[i + lag]!;
      }
      const energyHead = cumulativeEnergy[overlap]!;
      const energyTail = cumulativeEnergy[length]! - cumulativeEnergy[lag]!;
      const norm = Math.sqrt(energyHead * energyTail);
      correlation[lag] = norm > 0 ? sum / norm : 0;
    }

    const peakLag = choosePeak(minLag, maxLag);
    if (peakLag < 0) {
      return false;
    }

    interpolatePeak(peakLag);
    const frequency = sampleRate / posicionDelPico;
    const clarity = Math.min(1, Math.max(0, valorDelPico));

    if (frequency < minFrequency || frequency > maxFrequency || clarity < clarityThreshold) {
      return false;
    }

    salida.frequency = frequency;
    salida.clarity = clarity;
    salida.rms = rmsCentrado;
    return true;
  }

  /**
   * El punto más alto del tramo positivo que empieza en `lag`, y deja en
   * `finDelTramo` el primer desplazamiento que ya no es positivo.
   */
  function picoDelTramo(lag: number, maxLag: number): number {
    let peak = lag;
    while (lag <= maxLag && correlation[lag]! > 0) {
      if (correlation[lag]! > correlation[peak]!) {
        peak = lag;
      }
      lag += 1;
    }
    finDelTramo = lag;
    return peak;
  }

  /** El primer desplazamiento después del lóbulo que rodea al cero. */
  function trasElLobuloDelCero(maxLag: number): number {
    // El lóbulo que rodea al desplazamiento cero siempre vale 1 y no significa
    // nada: hay que saltárselo antes de empezar a buscar picos.
    let lag = 1;
    while (lag <= maxLag && correlation[lag]! > 0) {
      lag += 1;
    }
    return lag;
  }

  /**
   * Busca los máximos clave —el punto más alto de cada tramo en que la
   * correlación es positiva— y devuelve el primero que llegue a la altura del
   * mejor de todos, o -1 si no hay ninguno.
   *
   * **Dos pasadas y no una lista de picos**, que era lo de antes: la lista era un
   * array nuevo en cada análisis. La primera saca la altura del mejor y la
   * segunda devuelve el primero que llega al umbral; recorren los mismos tramos
   * en el mismo orden, así que eligen el mismo pico.
   */
  function choosePeak(minLag: number, maxLag: number): number {
    let bestValue = 0;
    let picos = 0;
    let lag = trasElLobuloDelCero(maxLag);
    while (lag <= maxLag) {
      if (correlation[lag]! > 0) {
        const peak = picoDelTramo(lag, maxLag);
        lag = finDelTramo;
        if (peak >= minLag) {
          picos += 1;
          bestValue = Math.max(bestValue, correlation[peak]!);
        }
      } else {
        lag += 1;
      }
    }

    if (picos === 0 || bestValue <= 0) {
      return -1;
    }

    const threshold = bestValue * PEAK_TOLERANCE;
    lag = trasElLobuloDelCero(maxLag);
    while (lag <= maxLag) {
      if (correlation[lag]! > 0) {
        const peak = picoDelTramo(lag, maxLag);
        lag = finDelTramo;
        if (peak >= minLag && correlation[peak]! >= threshold) {
          return peak;
        }
      } else {
        lag += 1;
      }
    }
    /* v8 ignore next -- el mejor pico esta entre los picos, asi que siempre hay uno que llega al umbral */
    return -1;
  }

  /**
   * Ajusta una parábola por el pico y sus dos vecinos y deja el vértice, que cae
   * entre muestras, en `posicionDelPico` y `valorDelPico`. Sin esto el error en
   * la zona aguda pasa de treinta cents.
   */
  function interpolatePeak(lag: number): void {
    const previous = correlation[lag - 1];
    const current = correlation[lag]!;
    const next = correlation[lag + 1];

    /* v8 ignore next 5 -- el pico se busca entre el segundo y el penultimo, asi que tiene vecinos */
    if (previous === undefined || next === undefined) {
      posicionDelPico = lag;
      valorDelPico = current;
      return;
    }

    const curvature = previous - 2 * current + next;
    /* v8 ignore next 5 -- un pico con curvatura cero seria una meseta, y una meseta no es un pico */
    if (curvature === 0) {
      posicionDelPico = lag;
      valorDelPico = current;
      return;
    }

    const offset = (0.5 * (previous - next)) / curvature;
    posicionDelPico = lag + offset;
    valorDelPico = current - 0.25 * (previous - next) * offset;
  }

  return { detectar, rms };
}

/** El detector del hilo principal: el motor de respaldo, los tests y el análisis de una grabación. */
const delHiloPrincipal = crearDetectorDeTono();

/** Valor eficaz del bloque: cuánta señal está entrando. */
export function signalRms(samples: Float32Array): number {
  return delHiloPrincipal.rms(samples);
}

/**
 * Devuelve la frecuencia fundamental del bloque, o null si no hay señal
 * suficiente, si el pico no es lo bastante claro o si la frecuencia se sale del
 * rango de la guitarra. Devolver null es una respuesta válida: es preferible no
 * decir nada a enseñar una nota inventada.
 */
export function detectPitch(
  samples: Float32Array,
  options: PitchDetectionOptions,
): PitchDetection | null {
  const salida: LecturaDeTono = { frequency: 0, clarity: 0, rms: 0 };
  return delHiloPrincipal.detectar(samples, options, salida) ? salida : null;
}
