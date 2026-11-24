/**
 * **Lo que el motor de tono decide en cada análisis**: con qué umbrales mirar,
 * si hay nota y cuándo se ha callado de verdad.
 *
 * Era el cuerpo de `AutocorrelationPitchEngine`, y sale aquí porque ahora corre
 * en dos sitios —el worklet y el respaldo del hilo principal
 * ([adr/0186](../../docs/adr/0186-el-tono-se-calcula-en-el-worklet.md))— y
 * **la detección no puede cambiar** según dónde corra. Con una sola copia, no
 * puede.
 *
 * Como `crearDetectorDeTono`, la función no nombra nada de fuera de ella: el
 * worklet la recibe como texto. El detector entra por parámetro por lo mismo.
 */

import type { DetectorDeTono, LecturaDeTono, PitchDetectionOptions } from './autocorrelation';
import type { PitchEngineOptions } from './pitch-engine';

/** Lo que ha pasado en un análisis. */
export const SUCESO_NADA = 0;
/** Hay nota: está en `nota`. */
export const SUCESO_NOTA = 1;
/** La nota se ha callado de verdad: hay que apagarla. */
export const SUCESO_SILENCIO = 2;

export type Suceso = typeof SUCESO_NADA | typeof SUCESO_NOTA | typeof SUCESO_SILENCIO;

export interface SeguidorDeTono {
  /**
   * Analiza un bloque tomado en el instante `at` (ms). Deja el nivel en
   * `nivel`, y la nota, si la hay, en `nota`; con nota, `hayNota` es verdadero.
   */
  analizar(bloque: Float32Array, sampleRate: number, at: number): Suceso;
  /** No hubo bloque que leer en `at` (el contexto dormido): solo cuenta el silencio. */
  sinDatos(at: number): Suceso;
  /** Vuelve a empezar, como al arrancar: callado y sin nota enganchada. */
  reiniciar(at: number): void;
  /** El nivel del último bloque (`signalRms`), haya nota o no. */
  readonly nivel: { value: number };
  /** La última nota, válida solo si `hayNota.value`. */
  readonly nota: LecturaDeTono;
  readonly hayNota: { value: boolean };
}

export function crearSeguidorDeTono(
  detector: DetectorDeTono,
  options: PitchEngineOptions,
  at: number,
): SeguidorDeTono {
  // Las dos maneras de mirar, hechas una vez: enganchar cuesta más que seguir,
  // así el afinador no arranca con el ruido de fondo, pero tampoco suelta la nota
  // en cuanto empieza a caer.
  const deEnganche: { -readonly [K in keyof PitchDetectionOptions]: number } = {
    sampleRate: 0,
    minFrequency: options.minFrequency,
    maxFrequency: options.maxFrequency,
    rmsThreshold: options.rmsThreshold,
    clarityThreshold: options.clarityThreshold,
  };
  const deSeguimiento: { -readonly [K in keyof PitchDetectionOptions]: number } = {
    sampleRate: 0,
    minFrequency: options.minFrequency,
    maxFrequency: options.maxFrequency,
    rmsThreshold: options.releaseRmsThreshold,
    clarityThreshold: options.releaseClarityThreshold,
  };

  const nivel = { value: 0 };
  const nota: LecturaDeTono = { frequency: 0, clarity: 0, rms: 0 };
  const hayNota = { value: false };

  let lastSignalAt = at;
  let silent = true;
  /**
   * Si hay una nota enganchada. Mientras la haya se sigue con los umbrales de
   * seguimiento, que son más permisivos; cuando se pierde, hay que volver a
   * superar los de enganche.
   */
  let tracking = false;

  /**
   * Solo apaga la nota cuando lleva callada más que el margen configurado: el
   * hueco entre dos púas no debe borrar lo que hay en pantalla.
   */
  function quizaSilencio(ahora: number): 0 | 2 {
    if (silent || ahora - lastSignalAt < options.silenceHoldMs) {
      return 0;
    }
    silent = true;
    // La nota se ha perdido de verdad: la siguiente tendrá que volver a superar
    // el umbral de enganche.
    tracking = false;
    return 2;
  }

  function analizar(bloque: Float32Array, sampleRate: number, ahora: number): Suceso {
    // El nivel se informa siempre, aunque no haya nota: es el dato con el que se
    // ajustan los umbrales.
    nivel.value = detector.rms(bloque);
    const mirar = tracking ? deSeguimiento : deEnganche;
    mirar.sampleRate = sampleRate;
    hayNota.value = detector.detectar(bloque, mirar, nota);
    if (!hayNota.value) {
      return quizaSilencio(ahora);
    }
    lastSignalAt = ahora;
    silent = false;
    tracking = true;
    return 1;
  }

  function sinDatos(ahora: number): Suceso {
    hayNota.value = false;
    return quizaSilencio(ahora);
  }

  function reiniciar(ahora: number): void {
    lastSignalAt = ahora;
    silent = true;
    tracking = false;
    hayNota.value = false;
  }

  return { analizar, sinDatos, reiniciar, nivel, nota, hayNota };
}
