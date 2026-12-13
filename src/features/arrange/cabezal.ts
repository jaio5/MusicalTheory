'use client';

import { useCallback, useSyncExternalStore } from 'react';

import { EstadoObservable } from '@core/estado-observable';
import type { Part } from '@core/music';

/**
 * Por qué bloque va la reproducción, **fuera del estado de React**.
 *
 * Era un `useState` del reproductor, y el reproductor vive en el lienzo: cada
 * acorde que sonaba repintaba el lienzo entero —la barra, la columna de
 * propuestas y el reparto de todas las filas— para encender un solo bloque. Con
 * el cabezal aparte, el lienzo no se entera de que la canción avanza: **solo la
 * fila donde está el bloque que suena** se suscribe y se repinta, y las demás
 * siguen leyendo nulo
 * ([adr/0119](../../../docs/adr/0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md)).
 *
 * Es un `EstadoObservable`, que ya compara antes de avisar: dos pasos seguidos
 * del mismo bloque —una nota del punteo encima— no despiertan a nadie.
 */
export type Cabezal = Pick<EstadoObservable<string | null>, 'valor' | 'suscribir'>;

/** El cabezal con su mando: solo el reproductor lo mueve. */
export function crearCabezal(): EstadoObservable<string | null> {
  return new EstadoObservable<string | null>(null);
}

/** En el servidor no suena nada. */
const NADA_SUENA = () => null;

/**
 * El bloque de esta parte que suena ahora, o nulo si el que suena es de otra.
 *
 * Devuelve un identificador o nulo, que se comparan por valor: mientras la
 * reproducción recorre otra parte, esta fila lee nulo una y otra vez y React no
 * la repinta.
 */
export function useBloqueQueSuena(cabezal: Cabezal, part: Part): string | null {
  // Atada y estable: `suscribir` es un método, y una función nueva en cada
  // pintado haría que React se diera de baja y de alta cada vez.
  const suscribir = useCallback((aviso: () => void) => cabezal.suscribir(aviso), [cabezal]);
  return useSyncExternalStore(
    suscribir,
    () => {
      const id = cabezal.valor;
      return id !== null && part.blocks.some((block) => block.id === id) ? id : null;
    },
    NADA_SUENA,
  );
}

/**
 * **Por qué pulso va la reproducción**, para la raya que recorre la hoja como en
 * los editores de tablatura (adr/0193).
 *
 * El cabezal dice qué bloque suena y basta para encender una caja; una raya que
 * avanza nota a nota necesita el pulso, y el pulso cambia sesenta veces por
 * segundo. Ponerlo en un estado que avise cada fotograma volvería a despertar a
 * React en cada uno. Por eso esto **solo cambia en cada paso** que suena —el
 * reproductor avisa de cada uno— y guarda con qué reloj se cuenta: la raya calcula
 * el pulso de ahora a partir del último paso, en su propio fotograma, y mueve el
 * dibujo sin pasar por React.
 *
 * Se vuelve a anclar en cada paso: el aviso del reproductor va con temporizador
 * y no con el reloj del audio, así que una raya que contara sola desde el
 * principio se iría quedando atrás si el hilo va cargado.
 */
export interface PasoDelReloj {
  /** El pulso del paso que acaba de sonar, desde que empezó lo que suena. */
  readonly pulso: number;
  /** Cuándo sonó, con el reloj de `performance.now()`. */
  readonly cuando: number;
  readonly msPorPulso: number;
  /** Dónde empieza cada parte en lo que suena: una parte que va dos veces sale dos veces. */
  readonly tramos: readonly TramoDelReloj[];
}

export interface TramoDelReloj {
  readonly partId: string;
  readonly desde: number;
  readonly pulsos: number;
}

export type Reloj = Pick<EstadoObservable<PasoDelReloj | null>, 'valor' | 'suscribir'>;

export function crearReloj(): EstadoObservable<PasoDelReloj | null> {
  return new EstadoObservable<PasoDelReloj | null>(null);
}

/**
 * El pulso de esta parte por el que va la reproducción a la hora `ahora`, o nulo
 * si lo que suena ahora es otra parte.
 */
export function pulsoEnLaParte(paso: PasoDelReloj, partId: string, ahora: number): number | null {
  const pulso = paso.pulso + Math.max(0, ahora - paso.cuando) / paso.msPorPulso;
  const tramo = paso.tramos.find(
    (uno) => uno.partId === partId && pulso >= uno.desde && pulso < uno.desde + uno.pulsos,
  );
  return tramo === undefined ? null : pulso - tramo.desde;
}
