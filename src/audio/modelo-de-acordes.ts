/**
 * El modelo de acordes: **una red pequeña que mira el espectro por semitonos de
 * una ventana y las de su alrededor y dice qué acorde suena**, y la secuencia que
 * mejor casa con todas a la vez.
 *
 * Es TypeScript y nada más: tres multiplicaciones de matrices por ventana, que un
 * teléfono hace sin enterarse. Los pesos se entrenan fuera
 * (`scripts/modelo-de-acordes/`) con grabaciones de guitarra de licencia abierta
 * y llegan aquí como números; el audio no sale del dispositivo (`adr/0233`).
 *
 * Lo que dice la red es fundamental y especie, o «nada».
 */
import type { PitchClass } from '@core/music';

import {
  SALTO_DEL_MODELO,
  SEMITONOS_DEL_MODELO,
  VENTANA_DEL_MODELO,
  espectroPorSemitonos,
} from './espectro-por-semitonos';
import { spectrumDb } from './fft';

/**
 * Las especies que nombra, en el orden del diferido (`ESPECIES_DEL_DIFERIDO`):
 * mayor, menor, 7, m7, maj7, quinta, m7b5, disminuido y aumentado.
 */
const ESPECIES: readonly (readonly number[])[] = [
  [0, 4, 7],
  [0, 3, 7],
  [0, 4, 7, 10],
  [0, 3, 7, 10],
  [0, 4, 7, 11],
  [0, 7],
  [0, 3, 6, 10],
  [0, 3, 6],
  [0, 4, 8],
];

/** Doce fundamentales por nueve especies, y «nada». */
export const SALIDAS_DEL_MODELO = 12 * ESPECIES.length + 1;
const NADA = SALIDAS_DEL_MODELO - 1;

/** Una capa: `entradas × salidas` pesos, fila por entrada, y un sesgo por salida. */
export interface CapaDelModelo {
  readonly entradas: number;
  readonly salidas: number;
  readonly pesos: Float32Array;
  readonly sesgos: Float32Array;
}

export interface ModeloDeAcordes {
  /** Cuántas ventanas mira a cada lado de la que juzga. */
  readonly contexto: number;
  readonly capas: readonly CapaDelModelo[];
}

/** Lo que abre un fichero de pesos: «CAOS» y la versión del formato. */
const MARCA = 0x534f4143;
const FORMATO = 1;

/**
 * Empaqueta un modelo para servirlo: **cada peso en un byte**, con la escala de
 * su capa delante, y los sesgos enteros.
 *
 * Un peso en ocho bits pierde menos de lo que la red se equivoca sola —se mide
 * con el fichero empaquetado, no con el de entrenar (`docs/MEDIR.md`)— y deja el
 * fichero en la cuarta parte.
 */
export function empaquetarModelo(modelo: ModeloDeAcordes): ArrayBuffer {
  const bytes = modelo.capas.reduce(
    (suma, capa) => suma + 12 + capa.pesos.length + 4 * capa.sesgos.length,
    12,
  );
  const vista = new DataView(new ArrayBuffer(bytes));
  vista.setUint32(0, MARCA, true);
  vista.setUint16(4, FORMATO, true);
  vista.setUint16(6, modelo.contexto, true);
  vista.setUint32(8, modelo.capas.length, true);
  let en = 12;
  for (const capa of modelo.capas) {
    const mayor = capa.pesos.reduce((tope, peso) => Math.max(tope, Math.abs(peso)), 0);
    // Una capa toda a cero se guarda con escala uno: dividir por cero no es un peso.
    const escala = mayor === 0 ? 1 : mayor / 127;
    vista.setUint32(en, capa.entradas, true);
    vista.setUint32(en + 4, capa.salidas, true);
    vista.setFloat32(en + 8, escala, true);
    en += 12;
    for (const peso of capa.pesos) {
      vista.setInt8(en, Math.round(peso / escala));
      en += 1;
    }
    for (const sesgo of capa.sesgos) {
      vista.setFloat32(en, sesgo, true);
      en += 4;
    }
  }
  return vista.buffer;
}

/**
 * Lee un fichero de pesos. Devuelve nulo si no lo es o está cortado: quien llama
 * se queda con el motor de siempre, que es lo que había.
 */
export function leerModelo(fichero: ArrayBuffer): ModeloDeAcordes | null {
  const vista = new DataView(fichero);
  if (
    fichero.byteLength < 12 ||
    vista.getUint32(0, true) !== MARCA ||
    vista.getUint16(4, true) !== FORMATO
  ) {
    return null;
  }
  const contexto = vista.getUint16(6, true);
  const cuantas = vista.getUint32(8, true);
  const capas: CapaDelModelo[] = [];
  let en = 12;
  for (let n = 0; n < cuantas; n += 1) {
    if (en + 12 > fichero.byteLength) {
      return null;
    }
    const entradas = vista.getUint32(en, true);
    const salidas = vista.getUint32(en + 4, true);
    const escala = vista.getFloat32(en + 8, true);
    en += 12;
    if (en + entradas * salidas + 4 * salidas > fichero.byteLength) {
      return null;
    }
    const pesos = new Float32Array(entradas * salidas);
    for (let i = 0; i < pesos.length; i += 1) {
      pesos[i] = vista.getInt8(en + i) * escala;
    }
    en += pesos.length;
    const sesgos = new Float32Array(salidas);
    for (let j = 0; j < salidas; j += 1) {
      sesgos[j] = vista.getFloat32(en + 4 * j, true);
    }
    en += 4 * salidas;
    capas.push({ entradas, salidas, pesos, sesgos });
  }
  // Una red que no acaba en las salidas que se saben leer no es de esta versión.
  if (capas.at(-1)?.salidas !== SALIDAS_DEL_MODELO) {
    return null;
  }
  return { contexto, capas };
}

/** Un tramo de la grabación con el acorde que el modelo le pone. */
export interface TramoDelModelo {
  readonly root: PitchClass;
  readonly notes: readonly PitchClass[];
  /** Milisegundos desde el principio. */
  readonly at: number;
  readonly hasta: number;
  /** La probabilidad media que le dio la red, de 0 a 1. */
  readonly score: number;
  /** Lo que le sacó, de media, a la segunda salida. */
  readonly margin: number;
}

/** El espectro por semitonos de cada ventana de la grabación, una tras otra. */
export function rasgosDeLaGrabacion(samples: Float32Array, sampleRate: number): Float32Array {
  const ventanas =
    samples.length < VENTANA_DEL_MODELO
      ? 0
      : Math.floor((samples.length - VENTANA_DEL_MODELO) / SALTO_DEL_MODELO) + 1;
  const rasgos = new Float32Array(ventanas * SEMITONOS_DEL_MODELO);
  const bloque = new Float32Array(VENTANA_DEL_MODELO);
  const espectro = new Float32Array(VENTANA_DEL_MODELO / 2);
  for (let i = 0; i < ventanas; i += 1) {
    const desde = i * SALTO_DEL_MODELO;
    bloque.set(samples.subarray(desde, desde + VENTANA_DEL_MODELO));
    spectrumDb(bloque, espectro);
    espectroPorSemitonos(
      espectro,
      sampleRate,
      rasgos.subarray(i * SEMITONOS_DEL_MODELO, (i + 1) * SEMITONOS_DEL_MODELO),
    );
  }
  return rasgos;
}

/**
 * Lo que la red dice de cada ventana: el logaritmo de la probabilidad de cada
 * salida, `ventanas × SALIDAS_DEL_MODELO`.
 *
 * La entrada se centra y se escala ventana a ventana —media cero, desviación
 * uno sobre todo lo que mira—, que es lo que quita de en medio el volumen: la
 * misma toma grabada más bajo da los mismos números.
 */
export function loQueDiceLaRed(rasgos: Float32Array, modelo: ModeloDeAcordes): Float32Array {
  const ventanas = rasgos.length / SEMITONOS_DEL_MODELO;
  const ancho = (2 * modelo.contexto + 1) * SEMITONOS_DEL_MODELO;
  const dicho = new Float32Array(ventanas * SALIDAS_DEL_MODELO);
  const entrada = new Float32Array(ancho);
  for (let v = 0; v < ventanas; v += 1) {
    // Fuera de la grabación no hay nada: ceros, como al entrenar.
    entrada.fill(0);
    const primera = Math.max(0, v - modelo.contexto);
    const ultima = Math.min(ventanas - 1, v + modelo.contexto);
    entrada.set(
      rasgos.subarray(primera * SEMITONOS_DEL_MODELO, (ultima + 1) * SEMITONOS_DEL_MODELO),
      (primera - v + modelo.contexto) * SEMITONOS_DEL_MODELO,
    );
    let media = 0;
    for (let i = 0; i < ancho; i += 1) {
      media += entrada[i]!;
    }
    media /= ancho;
    let varianza = 0;
    for (let i = 0; i < ancho; i += 1) {
      varianza += (entrada[i]! - media) ** 2;
    }
    const escala = 1 / (Math.sqrt(varianza / ancho) + 1e-6);
    for (let i = 0; i < ancho; i += 1) {
      entrada[i] = (entrada[i]! - media) * escala;
    }

    let activas = entrada;
    modelo.capas.forEach((capa, n) => {
      const sale = Float32Array.from(capa.sesgos);
      for (let i = 0; i < capa.entradas; i += 1) {
        const x = activas[i]!;
        if (x !== 0) {
          const fila = i * capa.salidas;
          for (let j = 0; j < capa.salidas; j += 1) {
            sale[j]! += x * capa.pesos[fila + j]!;
          }
        }
      }
      if (n < modelo.capas.length - 1) {
        for (let j = 0; j < capa.salidas; j += 1) {
          sale[j] = Math.max(0, sale[j]!);
        }
      }
      activas = sale;
    });

    let mayor = -Infinity;
    for (let j = 0; j < SALIDAS_DEL_MODELO; j += 1) {
      mayor = Math.max(mayor, activas[j]!);
    }
    let suma = 0;
    for (let j = 0; j < SALIDAS_DEL_MODELO; j += 1) {
      suma += Math.exp(activas[j]! - mayor);
    }
    const resta = mayor + Math.log(suma);
    for (let j = 0; j < SALIDAS_DEL_MODELO; j += 1) {
      dicho[v * SALIDAS_DEL_MODELO + j] = activas[j]! - resta;
    }
  }
  return dicho;
}

/**
 * La secuencia de salidas que mejor casa con lo que la red dijo de todas las
 * ventanas, **cobrando cada cambio de acorde**: una ventana suelta que disiente
 * de sus vecinas no parte un compás en tres.
 */
export function secuenciaDelModelo(dicho: Float32Array, cambiar: number): Int32Array {
  const ventanas = dicho.length / SALIDAS_DEL_MODELO;
  const camino = new Int32Array(ventanas);
  if (ventanas === 0) {
    return camino;
  }
  const deDonde = new Int32Array(ventanas * SALIDAS_DEL_MODELO);
  let llevo = new Float64Array(SALIDAS_DEL_MODELO);
  for (let v = 0; v < ventanas; v += 1) {
    let mejor = 0;
    for (let j = 1; j < SALIDAS_DEL_MODELO; j += 1) {
      if (llevo[j]! > llevo[mejor]!) {
        mejor = j;
      }
    }
    const saltando = llevo[mejor]! - cambiar;
    const sigue = new Float64Array(SALIDAS_DEL_MODELO);
    for (let j = 0; j < SALIDAS_DEL_MODELO; j += 1) {
      const quedarse = llevo[j]! >= saltando;
      deDonde[v * SALIDAS_DEL_MODELO + j] = quedarse ? j : mejor;
      sigue[j] = (quedarse ? llevo[j]! : saltando) + dicho[v * SALIDAS_DEL_MODELO + j]!;
    }
    llevo = sigue;
  }
  let k = 0;
  for (let j = 1; j < SALIDAS_DEL_MODELO; j += 1) {
    if (llevo[j]! > llevo[k]!) {
      k = j;
    }
  }
  for (let v = ventanas - 1; v >= 0; v -= 1) {
    camino[v] = k;
    k = deDonde[v * SALIDAS_DEL_MODELO + k]!;
  }
  return camino;
}

/** Cuánto cuesta cambiar de acorde, en logaritmos de probabilidad. Medido: `docs/MEDIR.md`. */
export const CAMBIAR_DE_ACORDE = 12;

/** Los acordes de una grabación según el modelo, cada uno con cuándo empieza y acaba. */
export function acordesDelModelo(
  samples: Float32Array,
  sampleRate: number,
  modelo: ModeloDeAcordes,
  cambiar: number = CAMBIAR_DE_ACORDE,
): TramoDelModelo[] {
  const dicho = loQueDiceLaRed(rasgosDeLaGrabacion(samples, sampleRate), modelo);
  const camino = secuenciaDelModelo(dicho, cambiar);
  const msPorVentana = (SALTO_DEL_MODELO / sampleRate) * 1000;
  // Una ventana juzga lo que tiene en el centro.
  const adelanto = ((VENTANA_DEL_MODELO - SALTO_DEL_MODELO) / 2 / sampleRate) * 1000;
  const tramos: TramoDelModelo[] = [];
  let desde = 0;
  for (let v = 1; v <= camino.length; v += 1) {
    if (v < camino.length && camino[v] === camino[desde]) {
      continue;
    }
    const salida = camino[desde]!;
    if (salida !== NADA) {
      let score = 0;
      let margin = 0;
      for (let w = desde; w < v; w += 1) {
        const fila = dicho.subarray(w * SALIDAS_DEL_MODELO, (w + 1) * SALIDAS_DEL_MODELO);
        let otra = 0;
        for (let j = 0; j < SALIDAS_DEL_MODELO; j += 1) {
          if (j !== salida) {
            otra = Math.max(otra, Math.exp(fila[j]!));
          }
        }
        score += Math.exp(fila[salida]!);
        margin += Math.exp(fila[salida]!) - otra;
      }
      const root = Math.floor(salida / ESPECIES.length);
      tramos.push({
        root: root as PitchClass,
        notes: ESPECIES[salida % ESPECIES.length]!.map(
          (paso) => ((root + paso) % 12) as PitchClass,
        ),
        at: desde === 0 ? 0 : desde * msPorVentana + adelanto,
        hasta: v * msPorVentana + adelanto,
        score: score / (v - desde),
        margin: Math.max(0, margin / (v - desde)),
      });
    }
    desde = v;
  }
  return tramos;
}
