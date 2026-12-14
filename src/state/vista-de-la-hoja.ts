'use client';

import { useSyncExternalStore } from 'react';

/**
 * **Cómo se ve la canción en Escribir, y que se recuerde** (adr/0193).
 *
 * Tablatura, partitura o las dos: es una preferencia de quien lee, como la
 * numeración, y no de la canción. Se elegía en cada visita: quien lee tab volvía
 * cada día a una partitura que no lee.
 *
 * El mismo trato que `numeracion.ts`: en el servidor se pinta la de partida, se
 * guarda en el aparato y las pestañas se enteran por el evento `storage`.
 */
export const VISTAS_DE_LA_HOJA = [
  'tab',
  'partitura-tab',
  'partitura',
  'bloques',
  'oculto',
] as const;
export type VistaDeLaHoja = (typeof VISTAS_DE_LA_HOJA)[number];

/** La de partida: la tab sola, que es la que lee un guitarrista sin aprender nada antes (adr/0202). */
export const VISTA_DE_PARTIDA: VistaDeLaHoja = 'tab';

export const CLAVE_VISTA_DE_LA_HOJA = 'caos-ordenado:vista-de-la-hoja';

function esVista(valor: unknown): valor is VistaDeLaHoja {
  return (VISTAS_DE_LA_HOJA as readonly unknown[]).includes(valor);
}

let oyentes = new Set<() => void>();
let elegidaSinGuardar: VistaDeLaHoja | null = null;

function guardada(): VistaDeLaHoja {
  try {
    const leida = localStorage.getItem(CLAVE_VISTA_DE_LA_HOJA);
    return esVista(leida) ? leida : VISTA_DE_PARTIDA;
  } catch {
    return VISTA_DE_PARTIDA;
  }
}

function laQueVale(): VistaDeLaHoja {
  return elegidaSinGuardar ?? guardada();
}

function enServidor(): VistaDeLaHoja {
  return VISTA_DE_PARTIDA;
}

function suscribirse(oyente: () => void): () => void {
  oyentes.add(oyente);
  const deOtraPestana = (evento: StorageEvent) => {
    if (evento.key === CLAVE_VISTA_DE_LA_HOJA) {
      oyente();
    }
  };
  window.addEventListener('storage', deOtraPestana);
  return () => {
    oyentes = new Set([...oyentes].filter((otro) => otro !== oyente));
    window.removeEventListener('storage', deOtraPestana);
  };
}

export function elegirVistaDeLaHoja(vista: VistaDeLaHoja): void {
  try {
    localStorage.setItem(CLAVE_VISTA_DE_LA_HOJA, vista);
    elegidaSinGuardar = null;
  } catch {
    // Sin permiso para guardar se cambia igual en esta pestaña, solo que no se recuerda.
    elegidaSinGuardar = vista;
  }
  for (const oyente of oyentes) {
    oyente();
  }
}

/** La vista puesta, y que se repinta al cambiar. */
export function useVistaDeLaHoja(): VistaDeLaHoja {
  return useSyncExternalStore(suscribirse, laQueVale, enServidor);
}
