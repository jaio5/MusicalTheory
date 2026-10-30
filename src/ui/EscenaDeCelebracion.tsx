import type { CSSProperties } from 'react';

import celebracion from './_arte/celebracion.png';
import { CELEBRACION } from './arte-pixeles';
import { Mascota } from './Mascota';
import './arte-de-pixel.css';

/** Cuánto dura, en milisegundos: la lección es más corta que la unidad. */
export const DURACION_DE_LA_CELEBRACION = { leccion: 600, unidad: 1000 } as const;

/**
 * La celebración: la sala se enciende y el profesor salta encima del ampli.
 *
 * **Un segundo, una vez, y quieta.** La bombilla prende, el piloto del ampli se
 * pone rojo, el vúmetro sube, las notas de neón de la portada se encienden y dos
 * corcheas suben del ampli; mientras, el profesor —celebrando, con el filamento
 * encendido y sus destellos— da un salto, o dos al cerrar una unidad. Después no
 * se mueve nada: algo que late en una esquina distrae con la guitarra puesta, y
 * por eso no hay confeti ni bucle.
 *
 * **Lo quieto es el final**: con movimiento reducido no corre nada y la escena
 * sale ya encendida, con el profesor celebrando en su sitio. La animación es de
 * `arte-de-pixel.css` y solo se pide con movimiento aceptado.
 *
 * **La sala es PNG y el profesor es el SVG de siempre** (`ui/Mascota`). La sala no
 * cambia con el tema y va en fotogramas de una sola hoja (`_arte/celebracion.png`),
 * que se recorre a saltos con `steps()`; el profesor sí cambia de colores con el
 * tema, así que aquí se le ponen los del oscuro, que es lo que es la sala. Todo se
 * mueve a píxeles enteros del dibujo: los fotogramas, y el salto, que sube dos y
 * cinco y baja.
 *
 * `escala` es cuántos píxeles de pantalla mide cada uno del dibujo: tres de
 * fábrica, 336×216, que cabe en un teléfono de 360. Es adorno: el título de al
 * lado («Lección hecha», «Unidad cerrada») es lo que se lee.
 */
export function EscenaDeCelebracion({
  momento,
  escala = 3,
  className = '',
}: {
  /** La lección dura 600 ms y salta una vez; la unidad, un segundo y salta dos. */
  readonly momento: 'leccion' | 'unidad';
  readonly escala?: 1 | 2 | 3 | 4;
  readonly className?: string;
}) {
  const { ancho, alto, fotogramas, mascota } = CELEBRACION;

  const escena = {
    width: ancho * escala,
    height: alto * escala,
    '--pixel': `${escala}px`,
    '--ancho': ancho,
    '--fotogramas': fotogramas,
    '--duracion': `${DURACION_DE_LA_CELEBRACION[momento]}ms`,
  } as CSSProperties;

  const sala: CSSProperties = {
    backgroundImage: `url(${celebracion.src})`,
    backgroundSize: `${ancho * fotogramas * escala}px ${alto * escala}px`,
  };

  const profesor: CSSProperties = {
    left: mascota.x * escala,
    top: mascota.y * escala,
    width: mascota.lado * escala,
    height: mascota.lado * escala,
  };

  return (
    <div
      aria-hidden="true"
      data-momento={momento}
      className={`escena-celebracion ${className}`.trim()}
      style={escena}
    >
      <span className="pixel-arte escena-celebracion-sala" style={sala} />
      <span className="escena-celebracion-mascota" style={profesor}>
        <Mascota gesto="celebrando" decorativa className="size-full" />
      </span>
    </div>
  );
}
