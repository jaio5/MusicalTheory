/**
 * Una entrada que **dice el pico de lo que le entra**, para el medidor de nivel
 * (adr/0187).
 *
 * Puerto aparte, como `latencia-conocida.ts`: lo mide el worklet del tono, y una
 * entrada sin worklet —un navegador viejo, los dobles de los tests— no lo sabe.
 * En un fichero sin dependencias porque lo mira `state/use-listening.ts`, que va
 * en la barra de todas las pantallas: importar de aquí no arrastra el análisis.
 */
export interface ConMedidor {
  /**
   * Cada pico, de 0 a 1 (o más), unas veinte veces por segundo, sobre el canal
   * que se escucha y sin filtrar. Devuelve con qué dejar de escuchar.
   */
  escucharElPico(oyente: (pico: number) => void): () => void;
}

/** El medidor de `input`, o nulo si no tiene. */
export function medidorDe(input: unknown): ConMedidor | null {
  if (typeof input !== 'object' || input === null || !('escucharElPico' in input)) {
    return null;
  }
  return input as ConMedidor;
}
