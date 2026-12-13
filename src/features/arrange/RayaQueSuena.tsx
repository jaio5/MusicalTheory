'use client';

import { useEffect, useRef } from 'react';

import { pulsoEnLaParte, type Reloj } from './cabezal';

/**
 * **La raya que recorre la hoja mientras suena**, como en los editores de
 * tablatura (adr/0193): se ve qué nota va sonando, no solo qué acorde.
 *
 * No pasa por React mientras se mueve. El reloj (`cabezal.ts`) cambia una vez por
 * paso; entre paso y paso la raya cuenta el pulso con el reloj del navegador en
 * cada fotograma y mueve su `<line>` a mano. Repintar la partitura sesenta veces
 * por segundo para mover una línea es justo lo que el cabezal ya evitó una vez
 * (adr/0119).
 *
 * **Con el movimiento reducido no se desliza**: salta de paso en paso, que dice lo
 * mismo sin nada que se mueva solo por la pantalla.
 *
 * Es decoración para el lector de pantalla: lo que suena ya se dice encendiendo
 * el bloque, y una raya que cambia sesenta veces por segundo no se puede leer.
 */
export interface SitioDeLaRaya {
  readonly x: number;
  /** Arriba y abajo del sistema donde cae. */
  readonly y1: number;
  readonly y2: number;
}

export interface RayaQueSuenaProps {
  readonly reloj: Reloj;
  readonly partId: string;
  /** Dónde va un pulso de esta parte, en el dibujo de quien la pinta. */
  readonly colocar: (pulso: number) => SitioDeLaRaya;
}

function sinMovimiento(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function RayaQueSuena({ reloj, partId, colocar }: RayaQueSuenaProps) {
  const raya = useRef<SVGLineElement>(null);
  // El último reparto, sin volver a apuntarse al reloj cada vez que la hoja se
  // repinta: `colocar` es una función nueva en cada pintado.
  const colocarRef = useRef(colocar);
  useEffect(() => {
    colocarRef.current = colocar;
  });

  useEffect(() => {
    const quieta = sinMovimiento();
    let fotograma = 0;

    const pintar = () => {
      fotograma = 0;
      const linea = raya.current!;
      const paso = reloj.valor;
      const pulso =
        paso === null
          ? null
          : pulsoEnLaParte(paso, partId, quieta ? paso.cuando : performance.now());
      if (pulso === null) {
        linea.setAttribute('visibility', 'hidden');
        return;
      }
      const sitio = colocarRef.current(pulso);
      linea.setAttribute('x1', String(sitio.x));
      linea.setAttribute('x2', String(sitio.x));
      linea.setAttribute('y1', String(sitio.y1));
      linea.setAttribute('y2', String(sitio.y2));
      linea.setAttribute('visibility', 'visible');
      if (!quieta) {
        fotograma = requestAnimationFrame(pintar);
      }
    };
    const pedir = () => {
      if (fotograma === 0) {
        fotograma = requestAnimationFrame(pintar);
      }
    };

    const dejar = reloj.suscribir(pedir);
    pedir();
    return () => {
      dejar();
      cancelAnimationFrame(fotograma);
    };
  }, [partId, reloj]);

  return (
    <line
      ref={raya}
      visibility="hidden"
      strokeWidth={2}
      // A medias, para que los números que cruza se sigan leyendo.
      strokeOpacity={0.55}
      strokeLinecap="round"
      className="stroke-brass-bright pointer-events-none"
      aria-hidden="true"
      data-raya-que-suena
    />
  );
}
