'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * Si el paso de la lección que hay en pantalla **se contesta con el micro**
 * —tocar o cantar—: lo que necesita la barra para enseñar el micro en
 * `/aprender/[unidad]` (adr/0147).
 *
 * La barra miraba la unidad: si era de las que se tocan, micro. Con las lecciones
 * de pasos eso ya no vale para nada
 * ([adr/0161](../../docs/adr/0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md)):
 * una unidad de tocar empieza ordenando notas y marcándolas en el mástil, y una de
 * teoría acaba tocando su escala o cantando un intervalo. **El micro sale en el
 * paso que lo usa, y solo ahí.** Saber qué paso hay es cosa de la lección, y la
 * barra va en todas las rutas: preguntándolo ella se llevaría el temario entero
 * a cada una. Así que lo dice el paso al pintarse, y la barra solo lee un número.
 *
 * Un contador y no un sí o un no: al pasar de un paso a otro, el nuevo se monta
 * antes de que el viejo se desmonte, y un booleano lo apagaría el que se va.
 */
let abiertos = 0;
const avisar = new Set<() => void>();

function suscribir(aviso: () => void): () => void {
  avisar.add(aviso);
  return () => {
    avisar.delete(aviso);
  };
}

function cambiar(cuanto: number): void {
  abiertos += cuanto;
  for (const aviso of avisar) {
    aviso();
  }
}

/** El paso lo llama mientras está en pantalla, diciendo si escucha. */
export function usePasoQueEscucha(escucha: boolean): void {
  useEffect(() => {
    if (!escucha) {
      return;
    }
    cambiar(1);
    return () => cambiar(-1);
  }, [escucha]);
}

/** Si hay algún paso que escucha en pantalla. En el servidor, ninguno. */
export function useHayPasoQueEscucha(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => abiertos > 0,
    () => false,
  );
}
