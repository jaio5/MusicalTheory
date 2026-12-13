'use client';

import { lazy, useEffect, type ComponentType, type LazyExoticComponent } from 'react';

import type { OrigenDeLaCancion } from '@features/salidas/Ideas';

/**
 * **Lo que no se ve al entrar llega después** ([adr/0058](../../../../docs/adr/0058-componer-se-descarga-por-partes.md)).
 *
 * Se entra por `Tocando`
 * ([adr/0190](../../../../docs/adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md)),
 * así que la toma va en el paquete de entrada y lo que llega después es lo demás:
 * el lienzo, ideas, el ensayo, el mástil y los paneles de abajo. Ha ido de un lado
 * a otro con la puerta de entrada (adr/0058, adr/0109), y la regla es la misma:
 * **lo que se ve al llegar no espera**; si esperase, quien entra vería tres
 * pantallas seguidas —la vacía, «Abriendo…» y la buena—.
 *
 * Cada uno es aquí una promesa de su módulo —del módulo y no del índice, por lo
 * mismo que las pantallas (adr/0045)— y pedir la misma dos veces no descarga
 * nada: el empaquetador guarda lo que ya trajo.
 */
const CARGAS = {
  lienzo: () => import('@features/arrange/ArrangeCanvas'),
  ensayo: () => import('@features/arrange/Ensayo'),
  mastil: () => import('@features/fretboard/FretboardPanel'),
  ideas: () => import('@features/salidas/Ideas'),
  grabarla: () => import('@features/salidas/GrabarlaAhora'),
  subirla: () => import('@features/salidas/SubirUnAudio'),
  canciones: () => import('@features/songs/SongsPanel'),
  sesiones: () => import('@features/sessions/SessionsPanel'),
} as const;

type Carga = keyof typeof CARGAS;

/** Trae el código de esas piezas sin pintarlas, para que no haya que esperarlo al pulsar. */
export function precargar(...cuales: readonly Carga[]): void {
  for (const cual of cuales) {
    void CARGAS[cual]();
  }
}

/**
 * `React.lazy` sobre una exportación con nombre.
 *
 * Con `lazy` y `Suspense` de React y no con `next/dynamic`, que es lo mismo por
 * dentro: `next/dynamic` solo es el de producción después de que el compilador
 * de Next lo reescriba, y en Vitest se resuelve a la versión del Pages Router
 * —otro cargador—, así que los tests probarían una pieza que no es la que se
 * sirve (adr/0058).
 */
function diferido<K extends string, M extends Record<K, ComponentType>>(
  cargar: () => Promise<M>,
  nombre: K,
): LazyExoticComponent<M[K]> {
  return lazy(() => cargar().then((modulo) => ({ default: modulo[nombre] })));
}

export const ArrangeCanvas = diferido(CARGAS.lienzo, 'ArrangeCanvas');
export const Ensayo = diferido(CARGAS.ensayo, 'Ensayo');
export const FretboardPanel = diferido(CARGAS.mastil, 'FretboardPanel');
export const RotulosDelMastil = diferido(CARGAS.mastil, 'RotulosDelMastil');
export const Ideas = diferido(CARGAS.ideas, 'Ideas');
/**
 * Lo mismo para el panel de un origen de Ideas, que recibe `onLista`: sin
 * propiedades no cabría en `diferido`.
 */
function panelDiferido<K extends string, M extends Record<K, OrigenDeLaCancion['Panel']>>(
  cargar: () => Promise<M>,
  nombre: K,
): LazyExoticComponent<OrigenDeLaCancion['Panel']> {
  return lazy(() => cargar().then((modulo) => ({ default: modulo[nombre] })));
}

/** Los dos orígenes de Ideas que no son lo escrito (adr/0154): llegan al elegirlos. */
export const GrabarlaAhora = panelDiferido(CARGAS.grabarla, 'GrabarlaAhora');
export const SubirUnAudio = panelDiferido(CARGAS.subirla, 'SubirUnAudio');
export const SongsPanel = diferido(CARGAS.canciones, 'SongsPanel');
export const SessionsPanel = diferido(CARGAS.sesiones, 'SessionsPanel');

/**
 * Lo que ocupa el sitio mientras llega el código.
 *
 * Casi nunca se ve: el lienzo y el ensayo se piden en cuanto la pantalla se queda
 * quieta, y los de abajo al pasar por su pastilla. Pero cuando se ve —una red
 * lenta, un atajo de teclado nada más entrar— dice qué viene, en vez de un hueco
 * que parece un fallo.
 */
export function Abriendo({ que }: { readonly que: string }) {
  return (
    <p role="status" className="text-text-muted m-auto p-6 text-center">
      Abriendo {que}…
    </p>
  );
}

/**
 * Pide el lienzo y el ensayo **en cuanto la pantalla se queda quieta**.
 *
 * Son los dos espacios a los que se pasa desde la toma —«Verlo en la partitura»
 * lleva al lienzo—: pedirlos al pulsar
 * dejaría un «Abriendo…» justo cuando se va a tocar. En reposo no compiten con
 * la hidratación, que es lo que la división viene a aligerar.
 */
export function usePrecargarEnReposo(): void {
  useEffect(() => {
    const traer = () => precargar('lienzo', 'ensayo');
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(traer);
      return () => window.cancelIdleCallback(id);
    }
    // Safari no tiene `requestIdleCallback`: un plazo corto hace de reposo.
    const id = window.setTimeout(traer, 200);
    return () => window.clearTimeout(id);
  }, []);
}
