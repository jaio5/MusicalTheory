/**
 * Los pesos del modelo de acordes: **un fichero que baja del propio sitio la
 * primera vez que se lee una grabación** y se guarda para las siguientes.
 *
 * Baja el modelo; el audio no sube (`adr/0233`). Pesa unos 670 KB —520 ya
 * comprimido— y por eso no viaja con la pantalla: quien solo afina o aprende no
 * lo paga.
 */

/** Dónde se sirve: `public/modelo-de-acordes.bin`, que escribe `scripts/modelo-de-acordes/`. */
export const RUTA_DE_LOS_PESOS = '/modelo-de-acordes.bin';

let pedidos: Promise<ArrayBuffer | null> | null = null;

/**
 * Los pesos, o nulo si no se pueden traer. Nunca rechaza: sin ellos se lee con
 * las plantillas, que es lo que había.
 *
 * Lo que falla no se guarda: sin red ahora no es sin red dentro de un minuto.
 */
export function pesosDelModelo(pedir: typeof fetch = fetch): Promise<ArrayBuffer | null> {
  if (pedidos === null) {
    const estos = Promise.resolve()
      .then(() => pedir(RUTA_DE_LOS_PESOS))
      .then((respuesta) => (respuesta.ok ? respuesta.arrayBuffer() : null))
      .catch(() => null)
      .then((pesos) => {
        if (pesos === null) {
          pedidos = null;
        }
        return pesos;
      });
    pedidos = estos;
  }
  return pedidos;
}

/** Para los tests: que cada uno empiece sin nada bajado. */
export function olvidarLosPesos(): void {
  pedidos = null;
}
