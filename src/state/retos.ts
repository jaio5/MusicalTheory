'use client';

/**
 * Lo conseguido en los retos de componer y los logros que no se ven en la canción
 * ([adr/0195](../../docs/adr/0195-los-retos-de-componer.md)).
 *
 * Vive en `localStorage`, como la numeración (`numeracion.ts`), por lo mismo:
 * lo apuntan sitios que no se conocen —el afinador, el ensayo, la franja del
 * reto— y es de este aparato. **No sube a la cuenta**: los retos son el primer
 * camino de quien empieza, no avance que se cobre, y el avance de verdad (XP,
 * racha) ya lo lleva `progress`.
 *
 * **Lo conseguido no se pierde**: la franja apunta aquí cada reto que la canción
 * cumple al cumplirlo, y borrar la canción no lo desapunta.
 */

import { useSyncExternalStore } from 'react';

import {
  escribirLosRetos,
  leerLosRetos,
  NADA_GUARDADO,
  type Logro,
  type LoGuardadoDeLosRetos,
  type RetoId,
} from '@core/music';

export const CLAVE_RETOS = 'caos-ordenado:retos';

let oyentes = new Set<() => void>();

/** Lo apuntado cuando no se pudo guardar: dura lo que dure la pestaña. */
let sinGuardar: LoGuardadoDeLosRetos | null = null;

/**
 * El último leído y el texto del que salió. `useSyncExternalStore` pide la misma
 * referencia mientras nada cambie, y leer el JSON otra vez daría un objeto nuevo
 * en cada pintada.
 */
let ultimoCrudo: string | null = null;
let ultimo: LoGuardadoDeLosRetos = NADA_GUARDADO;

function crudoGuardado(): string | null {
  try {
    return localStorage.getItem(CLAVE_RETOS);
  } catch {
    return null;
  }
}

/** Lo guardado en este navegador, o nada si no se puede leer. */
export function retosGuardados(): LoGuardadoDeLosRetos {
  if (sinGuardar !== null) {
    return sinGuardar;
  }
  const crudo = crudoGuardado();
  if (crudo !== ultimoCrudo) {
    ultimoCrudo = crudo;
    ultimo = leerLosRetos(crudo);
  }
  return ultimo;
}

export function retosEnServidor(): LoGuardadoDeLosRetos {
  return NADA_GUARDADO;
}

export function suscribirseALosRetos(oyente: () => void): () => void {
  oyentes.add(oyente);
  const deOtraPestana = (evento: StorageEvent) => {
    if (evento.key === CLAVE_RETOS) {
      oyente();
    }
  };
  window.addEventListener('storage', deOtraPestana);
  return () => {
    oyentes = new Set([...oyentes].filter((otro) => otro !== oyente));
    window.removeEventListener('storage', deOtraPestana);
  };
}

function guardar(nuevo: LoGuardadoDeLosRetos): void {
  try {
    localStorage.setItem(CLAVE_RETOS, escribirLosRetos(nuevo));
    sinGuardar = null;
  } catch {
    // Sin permiso para guardar se apunta igual en esta pestaña, solo que no se recuerda.
    sinGuardar = nuevo;
  }
  for (const oyente of oyentes) {
    oyente();
  }
}

/** Apunta un logro: lo llaman el afinador con todas las cuerdas buenas y el ensayo al llegar al final. */
export function apuntarLogro(logro: Logro): void {
  const antes = retosGuardados();
  if (!antes.logros.has(logro)) {
    guardar({ ...antes, logros: new Set([...antes.logros, logro]) });
  }
}

/**
 * Los retos recién conseguidos que hay que decir, o nulo. Son de la pestaña y no
 * se guardan: la enhorabuena es de cuando pasa, no de la próxima vez que se abre.
 * Pueden ser varios: un primer acorde de I es también acabar en casa.
 */
let recien: readonly RetoId[] | null = null;

/**
 * Apunta los retos conseguidos que falten. Si no falta ninguno, no escribe ni
 * avisa. Con `decirlo`, los nuevos quedan como los recién conseguidos.
 */
export function apuntarConseguidos(ids: readonly RetoId[], decirlo = false): void {
  const antes = retosGuardados();
  const nuevos = ids.filter((id) => !antes.conseguidos.has(id));
  if (nuevos.length > 0) {
    if (decirlo) {
      recien = nuevos;
    }
    guardar({ ...antes, conseguidos: new Set([...antes.conseguidos, ...nuevos]) });
  }
}

/** Quita la enhorabuena: ya se ha leído. */
export function olvidarElRecien(): void {
  if (recien !== null) {
    recien = null;
    for (const oyente of oyentes) {
      oyente();
    }
  }
}

function elRecien(): readonly RetoId[] | null {
  return recien;
}

function nadaRecien(): null {
  return null;
}

/** Los últimos retos conseguidos en esta pestaña, para decirlo. */
export function useRetosRecien(): readonly RetoId[] | null {
  return useSyncExternalStore(suscribirseALosRetos, elRecien, nadaRecien);
}

/** Para las pantallas: lo guardado, y que se repinta al cambiar. */
export function useRetosGuardados(): LoGuardadoDeLosRetos {
  return useSyncExternalStore(suscribirseALosRetos, retosGuardados, retosEnServidor);
}
