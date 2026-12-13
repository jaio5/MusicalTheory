import type { CSSProperties } from 'react';

import { IMAGEN_DE_LA_VINETA, VINETA } from './arte-pixeles';
import './arte-de-pixel.css';

/**
 * La viñeta de un curso: un rincón de la sala de ensayo, en píxel, que dice algo
 * del curso antes de leer su título. El atril con la partitura del primer día, el
 * metrónomo, la pizarra con la escala menor, el ampli con el cartel del acorde;
 * en el Profesional, el piano de pared, el pentagrama a cuatro voces con la clave
 * de fa, el saxo con un siete de neón, la mesa de mezclas, el sinte con la
 * pedalera y siete guitarras colgadas, una por modo.
 *
 * **Es la sala de la portada, en pequeño**: la misma pared de espuma, la bombilla
 * desnuda, la alfombra granate y la luz de arriba a la izquierda, con los colores
 * de `tokens.ts` y ninguno más. Y como la sala, **es de noche en los dos temas**:
 * sobre el hielo es una ventana oscura, que es lo que la escena ya es en la
 * portada (adr/0071).
 *
 * **PNG y no SVG de rectángulos**, por lo mismo que la portada (adr/0069): no
 * cambia con el tema, así que pintar con variables no gana nada, y la trama de la
 * pared serían miles de números. Cada curso es **su propia imagen**, de unos dos
 * kilobytes, porque se pinta un curso cada vez: la hoja con los diez pesaba siete
 * veces más que una. Llega con huella en el nombre y caché larga, y **solo se
 * descarga si se pinta**: es un fondo, no un `<img>` que el navegador pida al
 * leer el HTML.
 *
 * **A un múltiplo entero**: el dibujo mide 160×64 y `escala` dice cuántos píxeles
 * de pantalla mide cada uno —dos de fábrica, 320×128, que cabe en un teléfono de
 * 360 con su margen—. A un múltiplo con decimales unas filas saldrían dobles y
 * otras sencillas.
 *
 * Es adorno: el título del curso va al lado y dice lo mismo. Por eso no se anuncia.
 */
export function Viñeta({
  curso,
  escala = 2,
  className = '',
}: {
  /** El identificador del curso, el de `COURSES`. Uno que no tiene viñeta no pinta nada. */
  readonly curso: string;
  readonly escala?: 1 | 2 | 3 | 4;
  readonly className?: string;
}) {
  const imagen = IMAGEN_DE_LA_VINETA[curso as keyof typeof IMAGEN_DE_LA_VINETA];
  if (imagen === undefined) {
    return null;
  }

  const estilo: CSSProperties = {
    width: VINETA.ancho * escala,
    height: VINETA.alto * escala,
    backgroundImage: `url(${imagen.src})`,
    backgroundSize: '100% 100%',
  };

  return (
    <span
      aria-hidden="true"
      data-vineta={curso}
      className={`pixel-arte ${className}`.trim()}
      style={estilo}
    />
  );
}
