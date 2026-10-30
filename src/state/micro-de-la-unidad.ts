'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * Si hay **una unidad de tocar abierta** en pantalla: lo que necesita la barra para
 * enseñar el micro en `/aprender/[unidad]` (adr/0147).
 *
 * La barra miraba solo la dirección (`seTocaLaUnidad`), y en una unidad de tocar
 * todavía cerrada —«Todavía no está abierta», o la del Grado Profesional sin plan—
 * ofrecía un micro que allí no servía de nada. Saber si está abierta es preguntarle
 * al temario y al avance, y la barra va en todas las rutas: preguntándolo ella se
 * llevaría el temario entero a cada una. Así que lo dice quien ya lo sabe, la
 * unidad, al pintarse abierta, y la barra solo lee un número.
 *
 * Un contador y no un sí o un no: al pasar de una unidad a otra, la nueva se monta
 * antes de que la vieja se desmonte, y un booleano lo apagaría la que se va.
 */
let abiertas = 0;
const avisar = new Set<() => void>();

function suscribir(aviso: () => void): () => void {
  avisar.add(aviso);
  return () => {
    avisar.delete(aviso);
  };
}

function cambiar(cuanto: number): void {
  abiertas += cuanto;
  for (const aviso of avisar) {
    aviso();
  }
}

/** La unidad de tocar lo llama mientras está abierta en pantalla. */
export function useUnidadDeTocarAbierta(): void {
  useEffect(() => {
    cambiar(1);
    return () => cambiar(-1);
  }, []);
}

/** Si hay alguna unidad de tocar abierta. En el servidor, ninguna. */
export function useHayUnidadDeTocarAbierta(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => abiertas > 0,
    () => false,
  );
}
