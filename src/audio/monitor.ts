/**
 * **Oírse al tocar**: lo que entra por la tarjeta, de vuelta por los auriculares
 * ([adr/0189](../../docs/adr/0189-oirse-al-tocar-va-apagado-y-avisa-de-los-auriculares.md)).
 *
 * La cadena de análisis no va a los altavoces a propósito (`cadena-de-analisis.ts`):
 * con el ampli o los altavoces abiertos, el micro se oye a sí mismo y se acopla.
 * Oírse es otra rama, colgada **del puente del canal** —lo que se elige en el
 * mando, antes de los pasos bajos del análisis— para que la guitarra se oiga
 * entera y no recortada a 3 kHz, y con su propio `GainNode` hasta `destination`.
 * La cadena y los motores no se enteran: el puente reparte la misma señal a
 * las dos ramas.
 *
 * **Lo que se graba no lo lleva.** La toma graba el flujo del aparato
 * (`GrabadoraDelFlujo`, `stream-source.ts`), que es la pista de `getUserMedia` y
 * no pasa por el grafo; lo que sale por `destination` no vuelve a entrar en él.
 *
 * En un fichero sin dependencias porque lo mira `state/use-listening.ts`, que va
 * en la barra de todas las pantallas, como `medidor-de-entrada.ts`.
 */

/** Una entrada que deja oírse a uno mismo mientras se toca. */
export interface ConMonitor {
  /**
   * Enciende o apaga oírse, con su volumen de 0 a 1. Apagado, la rama sigue
   * colgada con la ganancia a cero: encender es una rampa y no un enchufe.
   */
  oirse(encendido: boolean, volumen: number): void;
  /**
   * Lo que tarda lo tocado en volver a los oídos según el navegador, en ms, o
   * nulo si no lo dice: la entrada (pista y contexto) más `outputLatency`.
   */
  readonly latenciaDeIdaYVueltaMs: number | null;
}

/** El monitor de `input`, o nulo si no lo tiene. La entrada de escritorio no lo tiene. */
export function monitorDe(input: unknown): ConMonitor | null {
  if (typeof input !== 'object' || input === null || !('oirse' in input)) {
    return null;
  }
  return input as ConMonitor;
}

/**
 * Cuánto tarda la ganancia en llegar a lo pedido, en segundos (la constante de
 * `setTargetAtTime`, que llega al 95 % en tres). Un salto seco de cero a uno es
 * un chasquido en los auriculares; quince milisegundos no se oyen como fundido.
 */
export const RAMPA_DEL_MONITOR_S = 0.015;

/** La ganancia para un volumen pedido: entre 0 y 1, y nunca por encima de lo que entra. */
export function gananciaDelMonitor(encendido: boolean, volumen: number): number {
  if (!encendido || !Number.isFinite(volumen)) {
    return 0;
  }
  return Math.min(1, Math.max(0, volumen));
}

/**
 * Lo que tarda en volver lo tocado, en ms: la latencia de entrada que ya se sabe
 * (`latenciaDeEntradaMs`, pista más `baseLatency`) más la de salida del contexto.
 * Sin una de las dos no se sabe, y nulo: media cifra se leería como la entera.
 */
export function latenciaDeIdaYVuelta(
  entradaMs: number | null,
  outputLatency: number | undefined,
): number | null {
  if (entradaMs === null || outputLatency === undefined) {
    return null;
  }
  if (!Number.isFinite(outputLatency) || outputLatency <= 0) {
    return null;
  }
  return entradaMs + outputLatency * 1000;
}

/** La rama de oírse, ya colgada del puente. */
export interface RamaDelMonitor {
  ajustar(encendido: boolean, volumen: number): void;
  soltar(): void;
}

/**
 * Cuelga de `puente` un `GainNode` propio, a cero, hasta `destination`.
 *
 * **En mono**: con «Mezcla» y una tarjeta de dos entradas, la guitarra en la 1
 * sonaría solo por el oído izquierdo. Un canal explícito la mezcla como la
 * mezcla el analizador, y `destination` la reparte a los dos oídos.
 */
export function montarRamaDelMonitor(context: BaseAudioContext, puente: AudioNode): RamaDelMonitor {
  const ganancia = context.createGain();
  ganancia.channelCount = 1;
  ganancia.channelCountMode = 'explicit';
  ganancia.channelInterpretation = 'speakers';
  ganancia.gain.value = 0;
  puente.connect(ganancia);
  ganancia.connect(context.destination);
  return {
    ajustar: (encendido, volumen) => {
      const objetivo = gananciaDelMonitor(encendido, volumen);
      ganancia.gain.cancelScheduledValues(context.currentTime);
      ganancia.gain.setTargetAtTime(objetivo, context.currentTime, RAMPA_DEL_MONITOR_S);
    },
    soltar: () => {
      ganancia.disconnect();
      puente.disconnect(ganancia);
    },
  };
}
