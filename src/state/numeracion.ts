'use client';

/**
 * La numeración de las octavas que eligió quien usa este navegador: la de
 * conservatorio (La3 = 440 Hz) o la científica (La4)
 * ([adr/0177](../../docs/adr/0177-la-octava-se-escribe-como-elija-quien-toca.md)).
 *
 * Es la hermana de la notación (`notacion.ts`, adr/0163) y vive igual: en
 * `localStorage`, porque la leen pantallas que no se conocen —el afinador, la
 * lección, la partitura, el micro de la cabecera— y es una preferencia de este
 * aparato, no del avance. Las preferencias de pintura no suben a la cuenta, y esta
 * tampoco. La conversión es del dominio (`conOctava`, `octavasEn`); aquí solo se
 * guarda cuál, y se avisa a quien la pinta cuando cambia, también desde otra
 * pestaña (el evento `storage`).
 *
 * **Sin elegir, la de conservatorio**, y es lo que deja saltarse la pregunta del
 * recorrido. En el servidor se pinta esa, y al hidratar, la elegida.
 */

import { useSyncExternalStore } from 'react';

import { esNumeracion, NUMERACION_DE_PARTIDA, type Numeracion } from '@core/music';

export const CLAVE_NUMERACION = 'caos-ordenado:numeracion';

let oyentes = new Set<() => void>();

/** Lo elegido cuando no se pudo guardar: dura lo que dure la pestaña. */
let elegidaSinGuardar: Numeracion | null = null;

/** La elegida en este navegador, o la de partida si no se eligió o no se puede leer. */
export function numeracionElegida(): Numeracion {
  if (typeof localStorage === 'undefined') {
    return NUMERACION_DE_PARTIDA;
  }
  try {
    const guardada = localStorage.getItem(CLAVE_NUMERACION);
    return esNumeracion(guardada) ? guardada : NUMERACION_DE_PARTIDA;
  } catch {
    return NUMERACION_DE_PARTIDA;
  }
}

/** En el servidor, la de partida. */
export function numeracionEnServidor(): Numeracion {
  return NUMERACION_DE_PARTIDA;
}

/** Avisa cuando cambia: al elegir aquí y al elegir en otra pestaña. */
export function suscribirseALaNumeracion(oyente: () => void): () => void {
  oyentes.add(oyente);
  const deOtraPestana = (evento: StorageEvent) => {
    if (evento.key === CLAVE_NUMERACION) {
      oyente();
    }
  };
  // Sin comprobar `window`: suscribirse solo lo hace `useSyncExternalStore` en el
  // navegador; en el servidor se pinta `numeracionEnServidor` y no se escucha nada.
  window.addEventListener('storage', deOtraPestana);
  return () => {
    oyentes = new Set([...oyentes].filter((otro) => otro !== oyente));
    window.removeEventListener('storage', deOtraPestana);
  };
}

export function elegirNumeracion(numeracion: Numeracion): void {
  try {
    localStorage.setItem(CLAVE_NUMERACION, numeracion);
    elegidaSinGuardar = null;
  } catch {
    // Sin permiso para guardar se cambia igual en esta pestaña, solo que no se recuerda.
    elegidaSinGuardar = numeracion;
  }
  for (const oyente of oyentes) {
    oyente();
  }
}

function laQueVale(): Numeracion {
  return elegidaSinGuardar ?? numeracionElegida();
}

/** La numeración puesta, y que se repinta al cambiar. Para las pantallas. */
export function useNumeracion(): Numeracion {
  return useSyncExternalStore(suscribirseALaNumeracion, laQueVale, numeracionEnServidor);
}
