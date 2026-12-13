'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { empezarLeccion, type EnLaLeccion, type Paso } from '@core/music';

/**
 * Por dónde iba uno dentro de una unidad: la lección, el paso y lo que vuelve.
 *
 * Recargar a mitad de una lección la montaba de cero, y quien iba por el sexto
 * paso de ocho tenía que volver a contestar cinco que ya sabía. Ahora se retoma
 * donde se dejó ([adr/0123](../../../docs/adr/0123-la-unidad-se-retoma-por-donde-iba.md)).
 *
 * **Solo números.** Ni el texto de la pregunta ni lo contestado: los pasos se
 * generan en la tonalidad en la que se esté, así que se guardan **posiciones** en
 * la lista de pasos, igual que la cola de repaso guarda la de cada pregunta.
 * Cambiar de tonalidad y recargar sigue en el mismo paso, escrito con los acordes
 * de la nueva.
 *
 * - `leccion`: cuál de las tres (0 Aprende, 1 Practica, 2 Úsalo).
 * - `paso`: cuántos pasos de la lista se han pasado ya en la primera vuelta. Lo
 *   que no se ha intentado es siempre el final de la lista, así que basta un número.
 * - `pendientes`: las posiciones de lo fallado que aún tiene que volver.
 * - `fallada`: si se ha fallado algo: la lección ya no sale sin fallos.
 *
 * **En `sessionStorage` y no en el avance**: no es algo ganado ni tiene que
 * viajar a la cuenta, es por dónde iba uno hace un rato en esta pestaña. Se
 * olvida al terminar la lección, y con la pestaña. La clave no es la de la
 * unidad por momentos de antes: aquel número de «momento» no era una lección, y
 * leído como tal saltaba a la tercera.
 */
export interface SitioEnLaLeccion {
  readonly leccion: number;
  readonly paso: number;
  readonly pendientes: readonly number[];
  readonly fallada: boolean;
}

/** El id de lo fallado antes de recargar, que ya no está en la cola. */
const FALLADA_ANTES = 'fallada-antes-de-recargar';

const CLAVE = (unitId: string) => `caos-ordenado:leccion:${unitId}`;

/** Un entero en un rango, o nulo: lo guardado puede venir de otra versión. */
function entero(valor: unknown, maximo: number): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= maximo
    ? valor
    : null;
}

/** Lee lo guardado. Algo que no se entiende vale lo mismo que nada. */
export function leerSitio(crudo: string | null): SitioEnLaLeccion | null {
  if (crudo === null) {
    return null;
  }
  try {
    const leido: unknown = JSON.parse(crudo);
    if (typeof leido !== 'object' || leido === null) {
      return null;
    }
    const { leccion, paso, pendientes, fallada } = leido as Record<string, unknown>;
    const laLeccion = entero(leccion, 2);
    if (laLeccion === null) {
      return null;
    }
    return {
      leccion: laLeccion,
      // Un tope holgado y no el de la lección: el que manda lo pone quien la monta.
      paso: entero(paso, 99) ?? 0,
      pendientes: Array.isArray(pendientes)
        ? pendientes.flatMap((sitio) => {
            const bueno = entero(sitio, 99);
            return bueno === null ? [] : [bueno];
          })
        : [],
      fallada: fallada === 1,
    };
  } catch {
    return null;
  }
}

function crudoDe(unitId: string): string | null {
  try {
    return sessionStorage.getItem(CLAVE(unitId));
  } catch {
    // Sin almacenamiento —navegación privada estricta— se empieza por el principio.
    return null;
  }
}

/** Apunta por dónde se va. */
export function apuntarSitio(unitId: string, sitio: SitioEnLaLeccion): void {
  try {
    sessionStorage.setItem(
      CLAVE(unitId),
      JSON.stringify({ ...sitio, fallada: sitio.fallada ? 1 : 0 }),
    );
  } catch {
    // Igual que al leer: no recordarlo solo quita el retomar de la próxima vez.
  }
}

/** Terminada la lección, la próxima vez se empieza de nuevo. */
export function olvidarSitio(unitId: string): void {
  try {
    sessionStorage.removeItem(CLAVE(unitId));
  } catch {
    // Nada que olvidar si no se pudo guardar.
  }
}

/** Nadie más escribe esto mientras la lección está montada: no hay a quién avisar. */
const sinAvisos = () => () => {};

/**
 * Lo guardado de una unidad, leído **después de hidratar**.
 *
 * Con `useSyncExternalStore`, que en el servidor contesta «nada»: leerlo en el
 * render daría un HTML distinto del de la primera pintura. Quien lo usa lo
 * aplica una vez, al llegar, y a partir de ahí manda su propio estado.
 */
export function useSitioGuardado(unitId: string): SitioEnLaLeccion | null {
  const crudo = useSyncExternalStore(
    sinAvisos,
    () => crudoDe(unitId),
    () => null,
  );
  return useMemo(() => leerSitio(crudo), [crudo]);
}

/** Por dónde se va en una lección, para guardarlo. */
export function sitioDe(
  leccion: number,
  pasos: readonly Paso[],
  estado: EnLaLeccion,
): SitioEnLaLeccion {
  const posicion = (paso: Paso) => pasos.findIndex((otro) => otro.id === paso.id);
  const sinIntentar = estado.cola.filter((paso) => estado.vueltas[paso.id] === undefined).length;
  return {
    leccion,
    paso: pasos.length - sinIntentar,
    pendientes: estado.cola.filter((paso) => estado.vueltas[paso.id] !== undefined).map(posicion),
    fallada: estado.fallados.length > 0,
  };
}

/**
 * La lección retomada desde lo guardado: lo que quedaba sin intentar y, detrás,
 * lo fallado que tenía que volver. Lo que no cuadra con la lista de hoy —otra
 * tonalidad con menos pasos— se descarta en vez de romper.
 */
export function retomar(pasos: readonly Paso[], sitio: SitioEnLaLeccion): EnLaLeccion {
  const inicio = empezarLeccion({ pasos });
  const desde = Math.min(sitio.paso, pasos.length);
  const vuelven = sitio.pendientes.flatMap((posicion) => {
    const paso = pasos[posicion];
    return paso === undefined || posicion >= desde ? [] : [paso];
  });
  return {
    ...inicio,
    cola: [...pasos.slice(desde), ...vuelven],
    hechos: desde - vuelven.length,
    vueltas: Object.fromEntries(vuelven.map((paso) => [paso.id, 1])),
    // Lo fallado que ya se acertó antes de recargar no vuelve, pero la lección
    // tampoco sale ya sin fallos: lo recuerda una marca que no es de ningún paso.
    fallados:
      sitio.fallada && vuelven.length === 0 ? [FALLADA_ANTES] : vuelven.map((paso) => paso.id),
    // Lo pasado antes de recargar cuenta como a la primera salvo lo que vuelve: si
    // algo se falló y ya se acertó al volver, eso no se sabe y se da por bueno.
    aLaPrimera: pasos
      .slice(0, desde)
      .filter((paso) => paso.clase === 'ejercicio' && !vuelven.includes(paso)).length,
  };
}
