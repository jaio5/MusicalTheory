/**
 * Las medidas del grabado: lo que mide una cabeza, una plica o un corchete.
 *
 * Vivían dentro de `features/arrange/Staff.tsx`, y la partitura de solo lectura
 * de las ideas (`ui/PartituraDeAcordes`) necesita las mismas: **una sola vara de
 * grabado para las dos vistas**, o la misma negra mediría distinto según dónde se
 * mire ([adr/0029](../../docs/adr/0029-la-partitura-se-dibuja-aqui.md),
 * [adr/0119](../../docs/adr/0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md)).
 * Un feature no importa de otro, así que suben a `ui/`, al lado de la clave.
 *
 * Todo sale del espacio del pentagrama y no de píxeles probados a ojo: el porqué
 * de cada una va con ella.
 */

import { ESPACIO_CLAVE } from './clef';

/**
 * El cuerpo de los cifrados **en pantalla**, se escale la hoja o no.
 *
 * Iban a dieciséis en la monoespaciada, que medida en pantalla se leía como de
 * catorce al lado de un pentagrama cinco veces más alto. Ahora van a veintidós
 * en la letra de los títulos —la misma con la que el ensayo y «A dónde ir»
 * escriben los acordes grandes—: la mono es para lo que se alinea en columna, y
 * un cifrado encima de un compás se lee, no se compara dígito a dígito
 * ([adr/0024](../../docs/adr/0024-la-interfaz-se-lee-primero.md)). Se divide
 * por la escala para que una hoja grande no los convierta en carteles.
 */
export const CIFRADO_PX = 22;

/** Medio espacio del pentagrama: lo que sube una nota al pasar de línea a espacio. */
export const PASO = 6;

/**
 * Lo que baja el segundo corchete por la plica.
 *
 * Seis píxeles: lo justo para que se lean dos y no un borrón. Menos y parecen
 * uno grueso, que es exactamente la confusión que hay que evitar —un corchete o
 * dos es la diferencia entre una corchea y una semicorchea—.
 */
export const SEPARACION_CORCHETES = 6;

/**
 * Dónde acaba la clave y puede empezar la armadura.
 *
 * La clave se ensancha a los dos lados de su espiral; este número es el canto
 * derecho más un respiro.
 */
export const CLAVE_HASTA = 44;

/**
 * Cuánto se encoge la clave para caber en el pentagrama.
 *
 * **Sale de una división, no de probar números.** El dibujo se hizo con un
 * espacio de pentagrama que vale `ESPACIO_CLAVE`, y aquí un espacio son dos
 * pasos; la escala es el cociente. Si algún día el pentagrama crece, la clave
 * crece con él y sigue midiendo lo que debe: una clave de sol ocupa algo más que
 * las cinco líneas, porque sobresale con el gancho por arriba y con la cola por
 * abajo.
 */
export const ESCALA_CLAVE = (2 * PASO) / ESPACIO_CLAVE;

/**
 * A qué distancia del borde se planta el centro de la espiral.
 *
 * Es el centro y no el canto izquierdo: la clave se ensancha hacia la izquierda
 * con la panza de la espiral, así que este número tiene que dejarle sitio a eso.
 *
 * Sale de la caja del contorno, no del gusto: la clave llega a 24,4 unidades por
 * la izquierda, que al 0,6 de escala son 14,6 píxeles, y las cinco líneas
 * empiezan en el cuatro. Cada vez que cambie el trazo hay que volver a medirla.
 */
export const MARGEN_CLAVE = 19;

/**
 * La cabeza de la nota, en medidas de pentagrama y no en píxeles sueltos.
 *
 * Una cabeza negra **llena el espacio**: un espacio de alto —que aquí son dos
 * pasos, o sea `ry = PASO`— y algo más de ancho, inclinada unos veinte grados.
 *
 * Estaba en `ry 3.8` sobre un espacio de doce, o sea al 63 %, y de ahí venía
 * media impresión de partitura pobre: las notas flotaban en medio del hueco en
 * vez de ocuparlo, y el pentagrama se leía como cinco rayas con puntitos.
 */
export const CABEZA_RY = PASO;
export const CABEZA_RX = PASO * 1.32;
export const INCLINACION = 20;

/**
 * Medio ancho de la cabeza **ya girada**, que no es `CABEZA_RX`.
 *
 * De aquí salen la plica —que se pega al canto de la cabeza, no a su centro— y
 * el puntillo. Girar una elipse la ensancha menos de lo que parece, y ponerlo a
 * ojo deja la plica despegada o metida dentro de la cabeza.
 */
export const CABEZA_MEDIO_ANCHO = Math.hypot(
  CABEZA_RX * Math.cos((INCLINACION * Math.PI) / 180),
  CABEZA_RY * Math.sin((INCLINACION * Math.PI) / 180),
);

/**
 * Medio largo de una línea adicional.
 *
 * Sobresale de la cabeza por los dos lados: una adicional que muere justo en el
 * canto parece un tachón, y es lo que pasaba desde que la cabeza creció —los
 * ocho píxeles de antes daban para una cabeza de cinco, no para una de siete—.
 */
export const LARGO_ADICIONAL = CABEZA_MEDIO_ANCHO + 4;

/**
 * Lo que mide una plica: tres espacios y medio, que es la medida de toda la vida.
 *
 * Estaba en 26 píxeles, que sobre un espacio de doce son 2,2 espacios: cortas, y
 * todas iguales aunque la nota estuviera lejos del pentagrama.
 */
export const PLICA_LARGO = 3.5 * 2 * PASO;

/**
 * Lo alta que es una cifra respecto de su cuerpo de letra, en la sans de casa.
 *
 * Un `fontSize` no es la altura de lo que se ve: es la caja entera, con el
 * hueco de los rasgos que bajan y el de los acentos. Una cifra ocupa algo menos
 * de tres cuartos, y es esa altura la que tiene que llenar dos espacios.
 */
export const PROPORCION_CIFRA = 0.72;
