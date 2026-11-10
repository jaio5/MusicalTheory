/**
 * El PIN de un alumno: seis cifras que **genera el servidor** y nunca elige el
 * profesor —si lo eligiera, saldría 123456 para toda la clase—.
 *
 * Aquí solo vive la forma. Cómo se guarda —su huella con HMAC y `AUTH_SECRET`,
 * nunca el PIN— es cosa de `server/`, y el porqué está en
 * [adr/0170](../../../docs/adr/0170-una-clase-tiene-alumnos-sin-correo-y-el-centro-es-el-responsable.md).
 */

/** Cifras del PIN. Con cuatro y treinta intentos al día, un compañero lo saca en unos cinco meses. */
export const CIFRAS_DEL_PIN = 6;

const PIN = new RegExp(`^\\d{${CIFRAS_DEL_PIN}}$`);

/** Lo escrito sin espacios, que es como se compara. */
export function limpiarPin(texto: string): string {
  return texto.replace(/\s/g, '');
}

/** Si un texto, ya limpio, es un PIN: seis cifras y nada más. */
export function esPin(texto: string): boolean {
  return PIN.test(texto);
}

/**
 * Un PIN nuevo, con el azar por parámetro como `generarCodigo`: `azar(tope)`
 * devuelve un entero de `0` a `tope - 1`, y el servidor pasa `crypto.randomInt`.
 */
export function generarPin(azar: (tope: number) => number): string {
  return Array.from({ length: CIFRAS_DEL_PIN }, () => String(azar(10))).join('');
}
