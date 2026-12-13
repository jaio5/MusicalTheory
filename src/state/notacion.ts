'use client';

/**
 * La notación de las notas que eligió quien usa este navegador: Do-Re-Mi o C-D-E
 * ([adr/0163](../../docs/adr/0163-las-notas-se-nombran-como-elija-cada-uno.md)).
 *
 * Vive en `state/` y en `localStorage`, como el tema (`theme.ts`), porque la leen
 * pantallas que no se conocen —aprender, el profesor, el mástil, componer, ideas—
 * y es una preferencia de este aparato, no del avance: no viaja a la cuenta ni a
 * ningún sitio. La conversión es del dominio (`enNotacion`, `nombreDeNota`); aquí
 * solo se guarda cuál, y se avisa a quien la pinta cuando cambia, también desde
 * otra pestaña (el evento `storage`).
 *
 * En el servidor no hay nada guardado que leer: se pinta la de partida, y al
 * hidratar se pinta la elegida. `useSyncExternalStore` lo hace sin desajuste.
 */

import { useSyncExternalStore } from 'react';

import { esNotacion, NOTACION_DE_PARTIDA, type Notacion } from '@core/music';

export const CLAVE_NOTACION = 'caos-ordenado:notacion';

let oyentes = new Set<() => void>();

/** Lo elegido cuando no se pudo guardar: dura lo que dure la pestaña. */
let elegidaSinGuardar: Notacion | null = null;

/** La elegida en este navegador, o la de partida si no se eligió o no se puede leer. */
export function notacionElegida(): Notacion {
  if (typeof localStorage === 'undefined') {
    return NOTACION_DE_PARTIDA;
  }
  try {
    const guardada = localStorage.getItem(CLAVE_NOTACION);
    return esNotacion(guardada) ? guardada : NOTACION_DE_PARTIDA;
  } catch {
    return NOTACION_DE_PARTIDA;
  }
}

/** En el servidor, la de partida. */
export function notacionEnServidor(): Notacion {
  return NOTACION_DE_PARTIDA;
}

/** Avisa cuando cambia: al elegir aquí y al elegir en otra pestaña. */
export function suscribirseALaNotacion(oyente: () => void): () => void {
  oyentes.add(oyente);
  const deOtraPestana = (evento: StorageEvent) => {
    if (evento.key === CLAVE_NOTACION) {
      oyente();
    }
  };
  // Sin comprobar `window`: suscribirse solo lo hace `useSyncExternalStore` en el
  // navegador; en el servidor se pinta `notacionEnServidor` y no se escucha nada.
  window.addEventListener('storage', deOtraPestana);
  return () => {
    oyentes = new Set([...oyentes].filter((otro) => otro !== oyente));
    window.removeEventListener('storage', deOtraPestana);
  };
}

export function elegirNotacion(notacion: Notacion): void {
  try {
    localStorage.setItem(CLAVE_NOTACION, notacion);
    elegidaSinGuardar = null;
  } catch {
    // Sin permiso para guardar se cambia igual en esta pestaña, solo que no se recuerda.
    elegidaSinGuardar = notacion;
  }
  for (const oyente of oyentes) {
    oyente();
  }
}

function laQueVale(): Notacion {
  return elegidaSinGuardar ?? notacionElegida();
}

/** La notación puesta, y que se repinta al cambiar. Para las pantallas. */
export function useNotacion(): Notacion {
  return useSyncExternalStore(suscribirseALaNotacion, laQueVale, notacionEnServidor);
}
