/**
 * **El tempo de una grabación, sacado del audio**
 * ([adr/0230](../../docs/adr/0230-el-tempo-de-una-grabacion-sale-del-audio.md)).
 *
 * Un fichero no trae cuenta ni dice a qué tempo se tocó, y lo que se escribe se
 * cuadra contra un tempo: con otro, las figuras salen corridas.
 *
 * Se hace en dos pasos, los de siempre:
 *
 * 1. **Dónde hay ataques**: cien veces por segundo se mira cuánto ha crecido el
 *    espectro respecto al instante anterior (el flujo espectral, sobre el
 *    logaritmo de la magnitud para que un ataque flojo cuente).
 * 2. **Cada cuánto se repiten**: la autocorrelación de esa curva. Para cada tempo
 *    candidato se suma lo que se parece la curva a sí misma un pulso después, y
 *    dos, tres, cuatro y seis —un compás—, y se prefiere lo que cae cerca de 120,
 *    que es por donde se toca casi todo.
 *
 * **Acierta siete de cada diez** con guitarras de verdad, y de lo que falla, dos
 * tercios es la mitad, el doble o un tresillo del tempo (`docs/MEDIR.md`). Por eso
 * quien lo usa lo enseña y deja cambiarlo.
 *
 * Son números: corre en el worker del análisis.
 */

import { fftInPlace } from './fft';

/** Las muestras de cada ventana del flujo espectral. */
const VENTANA = 1024;
/** Cuántas veces por segundo se mide. */
const POR_SEGUNDO = 100;
/** Lo que se comprime la magnitud antes de restar: un ataque flojo también cuenta. */
const COMPRESION = 1000;

/** Entre qué tempos se busca, en pulsos por minuto. */
export const TEMPO_MINIMO = 50;
export const TEMPO_MAXIMO = 220;
/** El tempo que se prefiere a igualdad de parecido, y cuánto, en octavas. */
const TEMPO_PREFERIDO = 120;
const ANCHO_DE_LA_PREFERENCIA = 0.7;
/** Pulsos después a los que se mira, y lo que pesa cada uno. */
const PULSOS: readonly (readonly [number, number])[] = [
  [1, 1],
  [2, 0.6],
  [3, 0.3],
  [4, 0.4],
  [6, 0.2],
];
/** Lo menos que tiene que durar para decir algo: tres segundos. */
const MEDIDAS_MINIMAS = 3 * POR_SEGUNDO;

/** La curva de ataques: cuánto crece el espectro, cien veces por segundo. */
export function curvaDeAtaques(samples: Float32Array, sampleRate: number): Float32Array {
  const salto = Math.round(sampleRate / POR_SEGUNDO);
  const cuantas = samples.length < VENTANA ? 0 : Math.floor((samples.length - VENTANA) / salto) + 1;
  const curva = new Float32Array(cuantas);
  const re = new Float32Array(VENTANA);
  const im = new Float32Array(VENTANA);
  let antes = new Float32Array(VENTANA / 2);
  let ahora = new Float32Array(VENTANA / 2);
  for (let medida = 0; medida < cuantas; medida += 1) {
    const desde = medida * salto;
    for (let k = 0; k < VENTANA; k += 1) {
      re[k] = samples[desde + k]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / VENTANA));
      im[k] = 0;
    }
    fftInPlace(re, im);
    let flujo = 0;
    for (let k = 1; k < VENTANA / 2; k += 1) {
      ahora[k] = Math.log1p(COMPRESION * Math.hypot(re[k]!, im[k]!));
      const crece = ahora[k]! - antes[k]!;
      if (crece > 0) {
        flujo += crece;
      }
    }
    curva[medida] = flujo;
    [antes, ahora] = [ahora, antes];
  }
  return curva;
}

/** El tempo que mejor explica cada cuánto se repiten los ataques de esa curva, o nulo. */
export function tempoDeLaCurva(curva: Float32Array): number | null {
  const n = curva.length;
  if (n < MEDIDAS_MINIMAS) {
    return null;
  }
  let media = 0;
  for (const valor of curva) {
    media += valor / n;
  }
  const centrada = curva.map((valor) => valor - media);

  // La autocorrelación, una vez por retardo y hasta seis pulsos del más lento.
  const hasta = Math.min(n - 50, Math.ceil(((60 * POR_SEGUNDO) / TEMPO_MINIMO) * 6) + 1);
  const parecido = new Float64Array(hasta + 1);
  for (let retardo = 0; retardo <= hasta; retardo += 1) {
    let suma = 0;
    for (let i = 0; i + retardo < n; i += 1) {
      suma += centrada[i]! * centrada[i + retardo]!;
    }
    parecido[retardo] = suma / (n - retardo);
  }
  if (parecido[0]! <= 0) {
    return null;
  }

  let mejor = TEMPO_PREFERIDO;
  let nota = -Infinity;
  for (let tempo = TEMPO_MINIMO; tempo <= TEMPO_MAXIMO; tempo += 0.5) {
    const pulso = (60 * POR_SEGUNDO) / tempo;
    let suma = 0;
    for (const [cuantos, peso] of PULSOS) {
      const retardo = pulso * cuantos;
      const abajo = Math.floor(retardo);
      if (abajo + 1 <= hasta) {
        const resto = retardo - abajo;
        suma +=
          (peso * ((1 - resto) * parecido[abajo]! + resto * parecido[abajo + 1]!)) / parecido[0]!;
      }
    }
    const lejos = Math.log2(tempo / TEMPO_PREFERIDO) / ANCHO_DE_LA_PREFERENCIA;
    const conPreferencia = suma * Math.exp(-0.5 * lejos * lejos);
    if (conPreferencia > nota) {
      nota = conPreferencia;
      mejor = tempo;
    }
  }
  return Math.round(mejor);
}

/** El tempo de una grabación, en pulsos por minuto enteros, o nulo si es muy corta o no suena nada. */
export function tempoDeUnaGrabacion(samples: Float32Array, sampleRate: number): number | null {
  return tempoDeLaCurva(curvaDeAtaques(samples, sampleRate));
}
