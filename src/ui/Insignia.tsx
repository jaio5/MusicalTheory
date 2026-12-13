import type { CSSProperties } from 'react';

import type { BadgeId } from '@core/music';

import insignias from './_arte/insignias.png';
import { INSIGNIA, MEDALLAS_CON_INSIGNIA } from './arte-pixeles';
import './arte-de-pixel.css';

/**
 * La insignia de una medalla: un botón de esmalte de 16×16, en píxel.
 *
 * El canto de latón con la luz de arriba a la izquierda, el fondo de la sala y un
 * icono que dice de qué es: la escalera del primer paso, la casete de la primera
 * canción, el micro que te oyó, la válvula encendida de la racha. **La que falta
 * es el mismo botón en gris**, no un candado ni un hueco: se ve qué hay que hacer
 * para tenerla, y se ve que aún no está. Aquí no se compite.
 *
 * **Oscura en los dos temas**, como la sala: sobre el hielo es un botón oscuro con
 * su canto, y sobre la noche la separa el canto de latón —o de gris, la que falta—.
 * Con los colores de `tokens.ts` y ninguno más.
 *
 * **Las quince van en una sola imagen** (`_arte/insignias.png`, poco más de un
 * kilobyte): la hoja del día las enseña todas a la vez, y quince peticiones para
 * quince botones serían quince esperas. Cada insignia es su recorte, con
 * `background-position` en píxeles enteros.
 *
 * `escala` es cuántos píxeles de pantalla mide cada uno del dibujo: cuatro de
 * fábrica, 64×64, y siempre entero.
 *
 * Sin `nombre` es adorno, porque casi siempre va al lado del nombre de la
 * medalla. Con `nombre` es una imagen con ese nombre, para cuando va sola.
 */
export function Insignia({
  medalla,
  ganada = true,
  escala = 4,
  nombre,
  className = '',
}: {
  readonly medalla: BadgeId;
  /** La que falta va en gris. */
  readonly ganada?: boolean;
  readonly escala?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Si va sola, lo que dice el lector de pantalla. */
  readonly nombre?: string;
  readonly className?: string;
}) {
  const lado = INSIGNIA.lado * escala;
  const columna = MEDALLAS_CON_INSIGNIA.indexOf(medalla);

  const estilo: CSSProperties = {
    width: lado,
    height: lado,
    backgroundImage: `url(${insignias.src})`,
    backgroundSize: `${MEDALLAS_CON_INSIGNIA.length * lado}px ${2 * lado}px`,
    // `+ 0` porque `-0` escrito en el estilo sale «-0px».
    backgroundPosition: `${-columna * lado + 0}px ${ganada ? 0 : -lado}px`,
  };

  return (
    <span
      {...(nombre === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': nombre })}
      data-insignia={medalla}
      data-ganada={ganada ? '' : undefined}
      className={`pixel-arte ${className}`.trim()}
      style={estilo}
    />
  );
}
