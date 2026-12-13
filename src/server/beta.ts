/**
 * Si esta copia se presenta como versión de prueba.
 *
 * **Encendido si no se dice otra cosa**: olvidarse la variable no puede presentar
 * como terminado lo que no lo está. Se apaga con `BETA=0` —o `no`, o `false`—,
 * y se lee en cada petición como el resto del entorno: el camino del contenedor
 * construye sin variables y arranca con ellas, así que una `NEXT_PUBLIC_` se
 * quedaría con lo que hubiera al construir.
 */
export function betaEncendida(crudo: string | undefined): boolean {
  return !['0', 'no', 'false'].includes((crudo ?? '').trim().toLowerCase());
}

/** La de ahora, para las pantallas. */
export function enBeta(): boolean {
  return betaEncendida(process.env['BETA']);
}
