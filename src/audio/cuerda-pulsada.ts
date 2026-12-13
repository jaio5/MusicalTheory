/**
 * Una cuerda pulsada, con el algoritmo de Karplus-Strong: un golpe de ruido que
 * circula por un retardo del largo del periodo y se va apagando.
 *
 * Vive aparte de `guitarra-sintetica.ts` porque la usan dos sitios que no se
 * parecen en nada más: la guitarra de mentira con la que se miden los motores, y
 * los avisos de la lección (`avisos-sonoros.ts`), que suenan a guitarra y no a
 * pitido. Aquella trae el FFT, los filtros y el clic del metrónomo, y nada de eso
 * tiene que viajar a la pantalla de aprender para tocar dos notas.
 *
 * Sin dependencias del navegador: devuelve muestras, y quien las quiera oír las
 * mete en un `AudioBuffer`.
 */

import { midiToFrequency } from '@core/music';

/** Un generador de números que siempre da los mismos: la semilla manda. */
export function aleatorio(semilla: number): () => number {
  let estado = semilla >>> 0;
  return () => {
    estado = (Math.imul(estado, 1_664_525) + 1_013_904_223) >>> 0;
    return estado / 2_147_483_648 - 1;
  };
}

/**
 * Una cuerda pulsada, con su caída y apagada con la mano al final.
 *
 * El retardo se redondea al entero: a 48 kHz eso desafina menos de diez
 * centésimas en la zona aguda, que es menos de lo que se desafina una guitarra.
 */
export function cuerda(
  midi: number,
  segundos: number,
  amplitud: number,
  semilla: number,
  sampleRate: number,
): Float32Array<ArrayBuffer> {
  const azar = aleatorio(semilla * 1000 + midi);
  const periodo = Math.max(2, Math.round(sampleRate / midiToFrequency(midi) - 0.5));
  let anillo = Float32Array.from({ length: periodo }, () => azar());
  // Una púa blanda: la excitación suavizada dos veces.
  for (let pasada = 0; pasada < 2; pasada += 1) {
    const previa = anillo;
    anillo = previa.map((valor, i) => (valor + previa[(i + periodo - 1) % periodo]!) / 2);
  }
  // **Sin continua.** El ruido de la excitación casi nunca suma cero, y en este
  // algoritmo la media no se apaga nunca: la cuerda quedaría montada sobre un
  // escalón que ninguna cuerda de verdad tiene —un micro no deja pasar la
  // continua—. Se mide aquí porque costó una tarde: con ese escalón la
  // autocorrelación no encontraba periodo y la nota se perdía a los 200 ms.
  const media = anillo.reduce((suma, valor) => suma + valor, 0) / periodo;
  anillo = anillo.map((valor) => valor - media);

  const total = Math.round(segundos * sampleRate);
  const salida = new Float32Array(total);
  const caida = midiToFrequency(midi) > 300 ? 0.996 : 0.998;
  for (let i = 0; i < total; i += 1) {
    const indice = i % periodo;
    const valor = anillo[indice]!;
    anillo[indice] = caida * 0.5 * (valor + anillo[(indice + 1) % periodo]!);
    salida[i] = valor * amplitud;
  }

  // Apagarla con la mano: veinticinco milisegundos, que no suene a chasquido.
  const apagado = Math.min(total, Math.round(0.025 * sampleRate));
  for (let i = 0; i < apagado; i += 1) {
    salida[total - apagado + i]! *= 1 - i / apagado;
  }
  return salida;
}
