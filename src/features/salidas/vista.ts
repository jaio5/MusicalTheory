'use client';

import { useState } from 'react';

/**
 * Cómo se ven las ideas: en cifrados, en tablatura o en partitura.
 *
 * **Es preferencia de quien mira**, y por eso va en `localStorage` y no con la
 * canción: quien lee tablatura la quiere también mañana. Leída al crear el estado y
 * no en un efecto, porque Ideas no se pinta en el servidor —el espacio se lee del
 * almacenamiento al montar componer, y empieza en Escribir—.
 */
export type VistaDeLasIdeas = 'acordes' | 'tablatura' | 'partitura';

const CLAVE = 'caos-ordenado:ideas-vista';

function esVista(valor: unknown): valor is VistaDeLasIdeas {
  return valor === 'acordes' || valor === 'tablatura' || valor === 'partitura';
}

function leer(): VistaDeLasIdeas {
  try {
    const guardada = window.localStorage.getItem(CLAVE);
    return esVista(guardada) ? guardada : 'acordes';
  } catch {
    // Una ventana privada o el almacenamiento bloqueado: se ven en cifrados.
    return 'acordes';
  }
}

export function useVistaDeLasIdeas(): readonly [VistaDeLasIdeas, (vista: VistaDeLasIdeas) => void] {
  const [vista, setVista] = useState<VistaDeLasIdeas>(leer);
  function cambiar(nueva: VistaDeLasIdeas): void {
    setVista(nueva);
    try {
      window.localStorage.setItem(CLAVE, nueva);
    } catch {
      // Sin almacenamiento se recuerda mientras dure la visita, que ya es algo.
    }
  }
  return [vista, cambiar] as const;
}
