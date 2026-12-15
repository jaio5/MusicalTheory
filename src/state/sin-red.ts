'use client';

import { useSyncExternalStore } from 'react';

/**
 * Si se acaba de parar un cambio de pantalla porque no hay red.
 *
 * Las pantallas se generan en cada petición: ir a otra pide al servidor y, sin
 * él, Next cae a una navegación entera y el navegador enseña su página de
 * error, con lo que hubiera en pantalla perdido. Quien va a cambiar de pantalla
 * pregunta antes aquí (`pararSiNoHayRed`), y el marco enseña el aviso
 * (`useParadoSinRed`).
 *
 * Vive en `state/` y no en el marco porque lo preguntan dos que no se conocen:
 * el marco, que para los enlaces, y las pantallas que navegan por código —el
 * camino, la unidad, el repaso—, que no tienen enlace que parar.
 *
 * `navigator.onLine` solo es seguro cuando dice que no (`use-en-linea.ts`), y es
 * justo el caso que se para: con red y el servidor caído, esto no se entera.
 */
let parado = false;
const oyentes = new Set<() => void>();

function avisar(): void {
  for (const oyente of oyentes) {
    oyente();
  }
}

/** Al volver la red deja de ser verdad, y no vuelve a salir si se va otra vez. */
function alVolverLaRed(): void {
  parado = false;
  avisar();
}

function suscribir(oyente: () => void): () => void {
  if (oyentes.size === 0) {
    window.addEventListener('online', alVolverLaRed);
  }
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) {
      window.removeEventListener('online', alVolverLaRed);
    }
  };
}

/**
 * Se llama justo antes de cambiar de pantalla. Devuelve `true` si no hay red, y
 * entonces quien llama **no navega**: el aviso ya está pedido.
 */
export function pararSiNoHayRed(): boolean {
  const sinRed = !navigator.onLine;
  if (parado !== sinRed) {
    parado = sinRed;
    avisar();
  }
  return sinRed;
}

/** Si hay que decir que no se pudo cambiar de pantalla. En el servidor, no. */
export function useParadoSinRed(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => parado,
    () => false,
  );
}
