/**
 * Una entrada que **sabe cuánto tarda el sonido en llegarle**.
 *
 * La toma con claqueta no lo descontaba (adr/0072): lo tocado en el compás uno
 * llegaba al análisis unos milisegundos después y se apuntaba así. La entrada de
 * escritorio lo sabe —`cpal` da el instante de captura de cada bloque— (adr/0157),
 * y la del navegador dice lo que da el navegador: la latencia de la pista y la del
 * contexto (adr/0187). Lo que se sabe se descuenta.
 *
 * **Puerto aparte y no un campo de `AudioInput`**, por lo mismo que `recorder.ts`
 * y `stream-source.ts`: no todas lo saben —un navegador que no da nada, los dobles
 * de los tests—, y meterlo en la interfaz grande obligaría a todas a inventarse un
 * número.
 */
export interface LatenciaConocida {
  /** Milisegundos desde que el sonido entra en el aparato hasta el análisis, o nulo. */
  readonly latenciaDeEntradaMs: number | null;
}

/** Lo que tarda en llegar el sonido a `input`, o cero si no se sabe. */
export function latenciaDeEntrada(input: unknown): number {
  if (typeof input !== 'object' || input === null || !('latenciaDeEntradaMs' in input)) {
    return 0;
  }
  const ms = (input as LatenciaConocida).latenciaDeEntradaMs;
  return ms !== null && Number.isFinite(ms) && ms > 0 ? ms : 0;
}
