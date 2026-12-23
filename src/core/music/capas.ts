/**
 * Las capas: tomas grabadas encima de la canción, y las cuentas para que cada
 * una suene donde se tocó ([adr/0278](../../../docs/adr/0278-las-capas-se-graban-encima-de-la-cancion.md)).
 *
 * Aquí no hay sonido: solo los números. Grabar encima tiene dos relojes que no
 * se conocen —el del micro y el del reproductor— y lo único que los une es el
 * instante en que arrancó cada uno. Con eso y con lo que tarda el sonido en
 * salir por el altavoz y en volver por el micro se sabe **en qué milisegundo de
 * la grabación cae el compás uno**; lo demás es restar.
 */

import { GOLPES } from './banda';
import type { ScheduledStep } from './playback';

/**
 * Cuántas capas caben. Cuatro: una voz, una segunda guitarra, un arreglo y otra
 * de prueba. No es una regla musical: cada minuto de capa son unos diez megas
 * de muestras en memoria mientras suena, y un teléfono no tiene para más.
 */
export const MAX_CAPAS = 4;

/** Cuánto se puede mover una capa a mano, a cada lado, y de cuánto en cuánto. */
export const AJUSTE_MAX_MS = 300;
export const PASO_DEL_AJUSTE_MS = 10;

/** Los instantes de una grabación hecha encima de la canción, en milisegundos. */
export interface TiemposDeLaCapa {
  /** Cuándo empezó a grabar el micro (`performance.now()`). */
  readonly grabadaDesde: number;
  /** Cuándo se programó el arranque del reproductor (`performance.now()`). */
  readonly empezoEn: number;
  /** Lo que dura el compás de entrada que sonó antes de la canción. */
  readonly entradaMs: number;
  /** Lo que tarda lo programado en oírse por el altavoz. */
  readonly salidaMs: number;
  /** Lo que tarda lo tocado en llegar a la grabación. */
  readonly microMs: number;
}

/**
 * En qué milisegundo de la grabación cae el compás uno de la canción.
 *
 * Quien toca a tiempo toca **cuando oye** el compás uno, que es la entrada más
 * lo que tarda el altavoz; y eso llega a la grabación lo que tarde el micro.
 * Nunca negativo: una grabación que empezara después del compás uno no tiene
 * ese trozo, y se coloca como si empezara en él.
 */
export function desfaseDeLaCapa(tiempos: TiemposDeLaCapa): number {
  return Math.max(
    0,
    tiempos.empezoEn +
      tiempos.entradaMs +
      tiempos.salidaMs +
      tiempos.microMs -
      tiempos.grabadaDesde,
  );
}

/**
 * Cuándo entra la primera muestra de una capa, contado desde que arranca lo que
 * suena. Negativo casi siempre: la grabación empieza antes que la canción.
 *
 * `ajusteMs` es lo que se ha movido a mano: positivo la atrasa. Las latencias
 * que da el navegador son una estimación, y la última palabra la tiene el oído.
 */
export function entradaDeLaCapa(desfaseMs: number, ajusteMs: number, entradaMs: number): number {
  return entradaMs - desfaseMs + ajusteMs;
}

/** El ajuste de una capa, dentro de lo que se deja mover. */
export function acotarElAjuste(ajusteMs: number): number {
  const acotado = Number.isFinite(ajusteMs) ? ajusteMs : 0;
  return Math.max(-AJUSTE_MAX_MS, Math.min(AJUSTE_MAX_MS, Math.round(acotado)));
}

/**
 * Lo que suena, con **un compás de entrada delante**: un clic por pulso, el
 * primero más fuerte, y todo lo demás corrido ese compás.
 *
 * Los clics llevan el índice −1: no son de ningún bloque, y quien enciende la
 * hoja por el índice los deja pasar. Los demás conservan el suyo.
 */
export function conCompasDeEntrada(
  pasos: readonly ScheduledStep[],
  beatsPerBar: number,
  msPorPulso: number,
): ScheduledStep[] {
  const pulsos = Math.max(1, Math.round(beatsPerBar));
  const entradaMs = pulsos * msPorPulso;
  const clics: ScheduledStep[] = Array.from({ length: pulsos }, (_, pulso) => ({
    index: -1,
    startMs: pulso * msPorPulso,
    durationMs: msPorPulso / 4,
    midis: [GOLPES.aro],
    instrumento: 'bateria',
    fuerza: pulso === 0 ? 1 : 0.6,
    claqueta: true,
  }));
  return [...clics, ...pasos.map((paso) => ({ ...paso, startMs: paso.startMs + entradaMs }))];
}

/** Lo que dura ese compás de entrada. */
export function compasDeEntradaMs(beatsPerBar: number, msPorPulso: number): number {
  return Math.max(1, Math.round(beatsPerBar)) * msPorPulso;
}

/**
 * Las muestras de una capa, en enteros de 16 bits para guardarlas (adr/0279).
 *
 * La mitad de sitio que en coma flotante, y es la resolución de un CD: lo que se
 * pierde no se oye. Lo que pase de ±1 se recorta, que es lo que haría el altavoz.
 */
export function aPcm16(muestras: Float32Array): Int16Array<ArrayBuffer> {
  const pcm = new Int16Array(muestras.length);
  for (let i = 0; i < muestras.length; i += 1) {
    const muestra = Math.max(-1, Math.min(1, muestras[i]!));
    pcm[i] = Math.round(muestra * 32767);
  }
  return pcm;
}

/** Y de vuelta, para sonar. */
export function dePcm16(pcm: Int16Array): Float32Array<ArrayBuffer> {
  const muestras = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i += 1) {
    muestras[i] = pcm[i]! / 32767;
  }
  return muestras;
}

/**
 * Las muestras de una capa **desde el compás uno de la canción**, que es como se
 * la lleva uno en un fichero (adr/0283): lo grabado durante el compás de entrada
 * se quita, y si la capa se movió a mano hasta empezar después, se rellena con
 * silencio. Puesta en el segundo cero de otro programa, al mismo tempo, cae
 * donde cae aquí.
 */
export function capaDesdeElCompasUno(
  muestras: Float32Array,
  sampleRate: number,
  desfaseMs: number,
  ajusteMs: number,
): Float32Array<ArrayBuffer> {
  // Lo que hay que saltarse de la grabación; negativo, el silencio de delante.
  const salto = Math.round(((desfaseMs - ajusteMs) / 1000) * sampleRate);
  if (salto >= 0) {
    return muestras.slice(Math.min(salto, muestras.length)) as Float32Array<ArrayBuffer>;
  }
  const corrida = new Float32Array(muestras.length - salto);
  corrida.set(muestras, -salto);
  return corrida;
}

/** Lo que hace falta de una capa para mezclarla: su sonido, dónde cae y a qué volumen. */
export interface CapaParaMezclar {
  readonly samples: Float32Array;
  readonly sampleRate: number;
  readonly desfaseMs: number;
  readonly ajusteMs: number;
  /** De 0 a 1: el volumen de la capa, o cero si está callada. */
  readonly nivel: number;
}

/** Una señal llevada a otra frecuencia de muestreo, interpolando entre vecinas. */
function aOtraFrecuencia(muestras: Float32Array, de: number, a: number): Float32Array {
  if (de === a) {
    return muestras;
  }
  const salida = new Float32Array(Math.round((muestras.length * a) / de));
  for (let i = 0; i < salida.length; i += 1) {
    const sitio = (i * de) / a;
    const antes = Math.floor(sitio);
    const resto = sitio - antes;
    const despues = Math.min(antes + 1, muestras.length - 1);
    salida[i] = muestras[antes]! * (1 - resto) + muestras[despues]! * resto;
  }
  return salida;
}

/**
 * **Las capas que suenan, juntas en una sola señal** desde el compás uno
 * (adr/0298): cada una en su sitio y a su volumen, que aquí sí cuenta —es la
 * mezcla, no la toma—. Nulo si no suena ninguna.
 *
 * Va a la frecuencia de la primera; las grabadas a otra se llevan a esa. Y **si
 * la suma se pasa del tope, baja entera** hasta caber: recortar los picos es
 * distorsión, y bajar todo por igual deja la mezcla como se oía.
 */
export function mezclaDeLasCapas(
  capas: readonly CapaParaMezclar[],
): { muestras: Float32Array<ArrayBuffer>; sampleRate: number } | null {
  const suenan = capas.filter((capa) => capa.nivel > 0);
  const primera = suenan[0];
  if (primera === undefined) {
    return null;
  }
  const sampleRate = primera.sampleRate;
  const pistas = suenan.map((capa) => ({
    nivel: capa.nivel,
    muestras: aOtraFrecuencia(
      capaDesdeElCompasUno(capa.samples, capa.sampleRate, capa.desfaseMs, capa.ajusteMs),
      capa.sampleRate,
      sampleRate,
    ),
  }));
  const muestras = new Float32Array(Math.max(...pistas.map((pista) => pista.muestras.length)));
  for (const pista of pistas) {
    for (let i = 0; i < pista.muestras.length; i += 1) {
      muestras[i]! += pista.muestras[i]! * pista.nivel;
    }
  }
  let pico = 0;
  for (const muestra of muestras) {
    pico = Math.max(pico, Math.abs(muestra));
  }
  if (pico > 1) {
    for (let i = 0; i < muestras.length; i += 1) {
      muestras[i]! /= pico;
    }
  }
  return { muestras, sampleRate };
}
