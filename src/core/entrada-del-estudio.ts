/**
 * Si una entrada de audio **parece la del propio ordenador**, por su nombre.
 *
 * La entrada del estudio es la guitarra por cable a una tarjeta de sonido con
 * entrada de instrumento ([adr/0171](../../docs/adr/0171-la-entrada-del-estudio-es-la-guitarra-por-cable.md)).
 * Para sugerirla justo cuando hace falta habría que saber qué aparato suena, y
 * el navegador solo da **el nombre**, que pone el sistema y no sigue ninguna
 * norma. Así que esto solo contesta «sí» cuando el nombre lo dice sin rodeos
 * —«integrado», «MacBook», el códec de la placa—, y en cualquier otro caso
 * calla: una tarjeta, unos auriculares o un nombre que no se conoce no se
 * distinguen, y llamar «micro del ordenador» a la tarjeta de alguien sería
 * peor que no decir nada.
 *
 * Sin nombre —antes del permiso, el navegador los deja en blanco— tampoco se
 * sabe, y también calla.
 */
export function pareceLaDelPropioEquipo(nombre: string | null): boolean {
  if (nombre === null) {
    return false;
  }
  // Sin tildes y en minúscula: «Micrófono integrado» y «MICROFONO INTEGRADO»
  // los escribe igual de mal un sistema u otro.
  const llano = nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return SENALES_DEL_PROPIO_EQUIPO.some((senal) => senal.test(llano));
}

/**
 * Lo que solo lleva en el nombre la entrada que viene con el ordenador.
 *
 * Sacado de los nombres que dan Chromium y Firefox en los tres sistemas:
 * «Built-in Microphone» y «Micrófono del MacBook Pro» en macOS, «Micrófono
 * (Realtek(R) Audio)» y «Matriz de micrófonos (Tecnología Intel® Smart Sound)»
 * en Windows, «Built-in Audio Analog Stereo» e «Internal Microphone» en Linux.
 * El de Realtek es el códec de la placa: un micro enchufado a su clavija sigue
 * siendo la entrada del propio equipo, sin entrada de instrumento.
 */
const SENALES_DEL_PROPIO_EQUIPO: readonly RegExp[] = [
  /\bbuilt-?in\b/,
  /\bintegrad[oa]s?\b/,
  /\bintern(al|o|a)\b/,
  /\bmacbook\b/,
  /\bimac\b/,
  /\brealtek\b/,
  /\bsmart sound\b/,
  /\bmicrophone array\b/,
  /\bmatriz de microfonos\b/,
];
