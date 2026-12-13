/**
 * **El tono se calcula en el hilo del audio**: el procesador del worklet que
 * junta las muestras, pasa la autocorrelación veinte veces por segundo y manda
 * al hilo principal solo el resultado
 * ([adr/0186](../../docs/adr/0186-el-tono-se-calcula-en-el-worklet.md)).
 *
 * **Se carga como texto de un `blob:`, igual que el de la entrada nativa**
 * (`native-audio-input.ts`): un worklet no pasa por el empaquetador y la CSP
 * admite el `blob:` tal como está. Lo que cambia es de dónde sale el texto: **no
 * se escribe a mano**, se saca con `toString()` de las tres funciones que hacen
 * el trabajo —el detector, el seguidor y `crearAnalisisDelWorklet`—, las mismas
 * que corren en el hilo principal y que prueban los tests. Así no hay una
 * segunda copia del algoritmo que se desincronice a la primera corrección de
 * umbrales, que es lo que descartó el worklet en el adr/0003.
 *
 * El precio es una regla: **esas funciones no nombran nada de fuera de ellas**.
 * Lo vigila `procesador-de-tono.test.ts`, que evalúa el texto sin nada
 * alrededor.
 */

import { crearDetectorDeTono, type DetectorDeTono } from './autocorrelation';
import type { PitchEngineOptions } from './pitch-engine';
import { crearSeguidorDeTono, type SeguidorDeTono } from './seguidor-de-tono';

/** El nombre con el que se registra el procesador. */
export const PROCESADOR_DE_TONO = 'tono-de-caos-ordenado';

/**
 * Qué lleva cada mensaje del worklet, posición a posición. **Un `Float64Array`
 * reservado una vez y no un objeto**: en `process()` no se crea nada, y lo que
 * cuesta copiarlo lo paga `postMessage`, que es inevitable.
 */
export const MENSAJE = {
  /** `SUCESO_*` de `seguidor-de-tono.ts`. */
  suceso: 0,
  /** La nota, o `NaN` sin nota. */
  frecuencia: 1,
  /** Claridad de la nota, o 0 sin nota. */
  claridad: 2,
  /** El nivel de la nota, sin la continua (`detectPitch`). */
  rmsDeLaNota: 3,
  /** El nivel del bloque, con la continua (`signalRms`): el que se informa siempre. */
  nivel: 4,
  /** El pico de la señal cruda desde el mensaje anterior, de 0 a 1 o más. */
  pico: 5,
  /** Reloj del audio al acabar el bloque, en ms. */
  instante: 6,
} as const;

export const LARGO_DEL_MENSAJE = 7;

/** Lo que el worklet recibe al crearse. */
export interface OpcionesDelProcesador {
  readonly sampleRate: number;
  readonly frameSize: number;
  readonly opciones: PitchEngineOptions;
}

/** Lo que el hilo principal le puede pedir. */
export type OrdenAlProcesador =
  | { readonly tipo: 'opciones'; readonly opciones: PitchEngineOptions }
  | { readonly tipo: 'reiniciar' };

export interface AnalisisDelWorklet {
  /**
   * Un bloque de render: `filtrado` es lo que analiza el tono (tras los pasos
   * bajos), `crudo` lo que mide el pico. Devuelve verdadero cuando `mensaje` está
   * listo para mandar.
   */
  empujar(filtrado: Float32Array | undefined, crudo: Float32Array | undefined): boolean;
  /** Lo que se manda. Se reescribe en cada análisis. */
  readonly mensaje: Float64Array;
  ordenar(orden: OrdenAlProcesador): void;
}

/**
 * Lo que hace el worklet, **sin el worklet**: así se prueba en Node con
 * cobertura, y el procesador de verdad (`CODIGO_DEL_PROCESADOR_DE_TONO`) es solo
 * el pegamento.
 *
 * Junta las muestras en un anillo de `frameSize` y, cada `analysisIntervalMs`,
 * copia lo último en orden y lo pasa por el seguidor: **el mismo bloque que da
 * `AnalyserNode.getFloatTimeDomainData`**, que son las últimas `fftSize`
 * muestras. La cadencia se lleva en muestras y no en bloques de 128: a 48 kHz,
 * 50 ms son 2400 muestras, que no es un número de bloques, y lo que sobra pasa
 * al siguiente para que salgan veinte por segundo y no 18,75.
 */
export function crearAnalisisDelWorklet(
  crearDetector: () => DetectorDeTono,
  crearSeguidor: (
    detector: DetectorDeTono,
    options: PitchEngineOptions,
    at: number,
  ) => SeguidorDeTono,
  { sampleRate, frameSize, opciones }: OpcionesDelProcesador,
): AnalisisDelWorklet {
  const detector = crearDetector();
  let seguidor = crearSeguidor(detector, opciones, 0);
  let cada = Math.max(1, Math.round((sampleRate * opciones.analysisIntervalMs) / 1000));

  const anillo = new Float32Array(frameSize);
  const bloque = new Float32Array(frameSize);
  const mensaje = new Float64Array(7);
  /**
   * **Los búferes del detector, reservados aquí y no en el primer análisis.** El
   * detector los crea la primera vez que los necesita, y esa primera vez caería
   * en `process()`. Se le pasa un seno con umbrales a cero para que llegue hasta
   * la correlación y los reserve todos; lo que contesta se tira. Se repite al
   * cambiar de umbrales, porque el rango de frecuencias cambia el tamaño.
   */
  const descarte = { frequency: 0, clarity: 0, rms: 0 };
  function calentar(minFrequency: number, maxFrequency: number): void {
    for (let i = 0; i < frameSize; i += 1) {
      bloque[i] = Math.sin((2 * Math.PI * 220 * i) / sampleRate);
    }
    detector.detectar(
      bloque,
      { sampleRate, minFrequency, maxFrequency, rmsThreshold: 0, clarityThreshold: 0 },
      descarte,
    );
    bloque.fill(0);
  }
  calentar(opciones.minFrequency, opciones.maxFrequency);

  let escrito = 0;
  let desdeElUltimo = 0;
  let pico = 0;
  let muestras = 0;

  /**
   * El reloj del worklet, contado en muestras. Multiplicado antes de dividir para
   * que caiga en el milisegundo exacto: 2400 · k / 48 000 · 1000 no lo da, y el
   * margen del silencio, que compara contra 600, saltaba un análisis tarde.
   */
  function ahoraMs(): number {
    return (muestras * 1000) / sampleRate;
  }

  function empujar(filtrado: Float32Array | undefined, crudo: Float32Array | undefined): boolean {
    // Sin nada conectado el bloque llega sin canales: no hay que contar tiempo
    // que no ha sonado.
    if (filtrado === undefined) {
      return false;
    }
    const n = filtrado.length;
    for (let i = 0; i < n; i += 1) {
      anillo[escrito] = filtrado[i]!;
      escrito = escrito + 1 === frameSize ? 0 : escrito + 1;
    }
    const delPico = crudo ?? filtrado;
    for (let i = 0; i < delPico.length; i += 1) {
      const valor = Math.abs(delPico[i]!);
      if (valor > pico) {
        pico = valor;
      }
    }
    muestras += n;
    desdeElUltimo += n;
    if (desdeElUltimo < cada) {
      return false;
    }
    desdeElUltimo -= cada;

    // Lo último, en orden: desde donde se va a escribir ahora, que es lo más viejo.
    // Copiado a mano y no con `set` sobre `subarray`: una vista es un objeto nuevo.
    let j = 0;
    for (let i = escrito; i < frameSize; i += 1) {
      bloque[j] = anillo[i]!;
      j += 1;
    }
    for (let i = 0; i < escrito; i += 1) {
      bloque[j] = anillo[i]!;
      j += 1;
    }

    const instante = ahoraMs();
    const suceso = seguidor.analizar(bloque, sampleRate, instante);
    const hay = seguidor.hayNota.value;
    mensaje[0] = suceso;
    mensaje[1] = hay ? seguidor.nota.frequency : NaN;
    mensaje[2] = hay ? seguidor.nota.clarity : 0;
    mensaje[3] = hay ? seguidor.nota.rms : 0;
    mensaje[4] = seguidor.nivel.value;
    mensaje[5] = pico;
    mensaje[6] = instante;
    pico = 0;
    return true;
  }

  function ordenar(orden: OrdenAlProcesador): void {
    if (orden.tipo === 'opciones') {
      seguidor = crearSeguidor(detector, orden.opciones, ahoraMs());
      calentar(orden.opciones.minFrequency, orden.opciones.maxFrequency);
      cada = Math.max(1, Math.round((sampleRate * orden.opciones.analysisIntervalMs) / 1000));
      return;
    }
    seguidor.reiniciar(ahoraMs());
  }

  return { empujar, mensaje, ordenar };
}

/**
 * El procesador, como texto. Las tres funciones van dentro tal como las deja el
 * empaquetador; lo de alrededor es pegamento y no decide nada:
 *
 * - **Dos entradas**: la 0, lo filtrado, para el tono; la 1, lo crudo, para el
 *   pico del medidor. Sin salidas: Chromium procesa por su cuenta un worklet sin
 *   salidas, como un analizador, y así no hay que colgarlo de los altavoces.
 * - **En `process()` no se crea nada**: ni objetos, ni arrays, ni vistas. Lo que
 *   se manda es siempre el mismo `Float64Array`, y lo que copia es `postMessage`.
 */
export const CODIGO_DEL_PROCESADOR_DE_TONO = `
const crearDetectorDeTono = ${crearDetectorDeTono.toString()};
const crearSeguidorDeTono = ${crearSeguidorDeTono.toString()};
const crearAnalisisDelWorklet = ${crearAnalisisDelWorklet.toString()};
class ProcesadorDeTono extends AudioWorkletProcessor {
  constructor(opciones) {
    super();
    this.analisis = crearAnalisisDelWorklet(
      crearDetectorDeTono,
      crearSeguidorDeTono,
      opciones.processorOptions,
    );
    this.port.onmessage = (evento) => this.analisis.ordenar(evento.data);
  }

  process(entradas) {
    const filtrado = entradas[0];
    const crudo = entradas[1];
    if (this.analisis.empujar(filtrado && filtrado[0], crudo && crudo[0])) {
      this.port.postMessage(this.analisis.mensaje);
    }
    return true;
  }
}
registerProcessor('${PROCESADOR_DE_TONO}', ProcesadorDeTono);
`;
