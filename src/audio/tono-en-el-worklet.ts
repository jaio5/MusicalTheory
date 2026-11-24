/**
 * El lado del hilo principal del tono en el worklet: cargar el procesador,
 * colgarlo de la cadena y repartir lo que manda
 * ([adr/0186](../../docs/adr/0186-el-tono-se-calcula-en-el-worklet.md)).
 *
 * Lo montan las dos entradas, la del navegador y la del escritorio, después de
 * la cadena de análisis (`cadena-de-analisis.ts`): **el worklet oye lo mismo que
 * el analizador del tono**, tras los dos pasos bajos, porque cuelga del mismo
 * nodo. Reproducir los filtros dentro habría sido otro filtro —el de Web Audio
 * no lo escribimos nosotros— y otra cosa que medir.
 *
 * Si el navegador no tiene `AudioWorklet` o el módulo no carga, devuelve nulo y
 * el motor de tono se queda con el análisis de siempre, en el hilo principal.
 */

import { Emisor } from '@core/estado-observable';

import {
  CODIGO_DEL_PROCESADOR_DE_TONO,
  MENSAJE,
  PROCESADOR_DE_TONO,
  type OpcionesDelProcesador,
  type OrdenAlProcesador,
} from './procesador-de-tono';
import { DEFAULT_PITCH_ENGINE_OPTIONS } from './pitch-engine';

export interface TonoEnElWorklet {
  /**
   * Cada análisis del worklet, con la forma de `MENSAJE`. El array es el que
   * llega por el puerto: quien lo lea, que no lo guarde.
   */
  escuchar(oyente: (mensaje: Float64Array) => void): () => void;
  /** Le pasa una orden al procesador: otros umbrales, o volver a empezar. */
  ordenar(orden: OrdenAlProcesador): void;
  /** Lo desconecta. Después ya no manda nada. */
  soltar(): void;
}

/** Una entrada que analiza el tono en su worklet. */
export interface ConTonoEnElWorklet {
  /** Nulo si este navegador no lo puede hacer: el motor analiza en el hilo principal. */
  readonly tonoEnElWorklet: TonoEnElWorklet | null;
}

/** El tono en el worklet de `input`, o nulo si no lo tiene. */
export function tonoEnElWorkletDe(input: unknown): TonoEnElWorklet | null {
  if (typeof input !== 'object' || input === null || !('tonoEnElWorklet' in input)) {
    return null;
  }
  return (input as ConTonoEnElWorklet).tonoEnElWorklet;
}

/**
 * El pico de cada mensaje de `tono`, para el medidor (`medidor-de-entrada.ts`).
 * Sin worklet no hay pico que dar, y no se da nada.
 */
export function escucharElPicoDe(
  tono: TonoEnElWorklet | null,
  oyente: (pico: number) => void,
): () => void {
  if (tono === null) {
    return () => {};
  }
  return tono.escuchar((mensaje) => oyente(mensaje[MENSAJE.pico]!));
}

/**
 * Carga el procesador y lo cuelga de `filtrado` (para el tono) y de `crudo`
 * (para el pico del medidor). Nulo si no se puede.
 */
export async function montarTonoEnElWorklet(
  context: BaseAudioContext,
  filtrado: AudioNode,
  crudo: AudioNode,
  frameSize: number,
): Promise<TonoEnElWorklet | null> {
  if (typeof AudioWorkletNode === 'undefined' || context.audioWorklet === undefined) {
    console.info(
      'audio-worklet: este navegador no tiene AudioWorklet; el tono va en el hilo principal',
    );
    return null;
  }

  let nodo: AudioWorkletNode;
  const url = URL.createObjectURL(
    new Blob([CODIGO_DEL_PROCESADOR_DE_TONO], { type: 'text/javascript' }),
  );
  try {
    await context.audioWorklet.addModule(url);
    const processorOptions: OpcionesDelProcesador = {
      sampleRate: context.sampleRate,
      frameSize,
      opciones: DEFAULT_PITCH_ENGINE_OPTIONS,
    };
    nodo = new AudioWorkletNode(context, PROCESADOR_DE_TONO, {
      numberOfInputs: 2,
      numberOfOutputs: 0,
      // Un canal: lo que llegue en estéreo se mezcla como lo mezcla el analizador
      // (`speakers`, la media de los dos), que es lo que leía el motor de antes.
      channelCount: 1,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
      processorOptions,
    });
  } catch (fallo) {
    console.warn('audio-worklet: no se ha podido cargar el procesador de tono', fallo);
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }

  const mensajes = new Emisor<Float64Array>();
  nodo.port.onmessage = (evento: MessageEvent<Float64Array>) => {
    mensajes.emitir(evento.data);
  };
  filtrado.connect(nodo, 0, 0);
  crudo.connect(nodo, 0, 1);

  return {
    escuchar: (oyente) => mensajes.suscribir(oyente),
    ordenar: (orden) => nodo.port.postMessage(orden),
    soltar: () => {
      nodo.port.onmessage = null;
      nodo.disconnect();
      filtrado.disconnect(nodo);
      crudo.disconnect(nodo);
    },
  };
}
