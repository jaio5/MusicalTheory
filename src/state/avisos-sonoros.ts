'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { WebAudioAvisosSonoros, type AvisosSonoros } from '@audio/avisos-sonoros';
import type { PitchClass } from '@core/music';

import { entradaActiva } from './use-listening';

/**
 * Los avisos de la lección y su interruptor
 * ([adr/0159](../../docs/adr/0159-los-avisos-de-la-leccion-son-musica-y-callan-con-el-micro.md)).
 *
 * **Encendidos por defecto**: lo que se guarda es el «no». En `localStorage`, como
 * el tema (`theme.ts`), porque es una preferencia de este navegador —con los
 * auriculares de casa sí, en la biblioteca no— y no de la cuenta.
 *
 * **El aparato es uno para toda la aplicación**, como el micro: un solo
 * `AudioContext` para todos los avisos, y lo crea el primero que suena. Y es aquí
 * donde se le dice cómo saber si el micro escucha, porque `audio/` no puede
 * preguntárselo a `state/`: lo sabe `use-listening.ts`, que es quien lo sujeta
 * (adr/0079).
 */

export const CLAVE_AVISOS = 'caos-ordenado:avisos-sonoros';

/** Lo único que se guarda: que se apagaron. Encendidos es no tener nada. */
const APAGADOS = 'no';

let oyentes = new Set<() => void>();

let aparato: AvisosSonoros | null = null;

/**
 * Lo último que se eligió, para cuando no se puede guardar: el interruptor tiene
 * que moverse igual, aunque al recargar no se acuerde.
 */
let enMemoria = true;

function elAparato(): AvisosSonoros {
  aparato ??= new WebAudioAvisosSonoros({ microAbierto: () => entradaActiva() !== null });
  return aparato;
}

/** Si suenan los avisos en este navegador. Sin poder leer, lo último elegido aquí. */
export function avisosEncendidos(): boolean {
  try {
    return localStorage.getItem(CLAVE_AVISOS) !== APAGADOS;
  } catch {
    return enMemoria;
  }
}

/** Enciende o apaga los avisos, y avisa a quien muestre el interruptor. */
export function encenderAvisos(encendidos: boolean): void {
  enMemoria = encendidos;
  try {
    if (encendidos) {
      localStorage.removeItem(CLAVE_AVISOS);
    } else {
      localStorage.setItem(CLAVE_AVISOS, APAGADOS);
    }
  } catch {
    // Sin permiso para guardar se cambia igual, solo que no se recuerda.
  }
  for (const oyente of oyentes) {
    oyente();
  }
}

export function suscribirseALosAvisos(oyente: () => void): () => void {
  oyentes.add(oyente);
  // Otra pestaña que cambia el interruptor también cuenta: el evento `storage`
  // solo llega a las demás.
  const deOtraPestana = (evento: StorageEvent) => {
    if (evento.key === CLAVE_AVISOS) {
      oyente();
    }
  };
  addEventListener('storage', deOtraPestana);
  return () => {
    oyentes = new Set([...oyentes].filter((otro) => otro !== oyente));
    removeEventListener('storage', deOtraPestana);
  };
}

/** En el servidor no hay preferencia que leer: encendidos, que es el de partida. */
function encendidosEnServidor(): boolean {
  return true;
}

/** Toca un aviso si el interruptor lo deja. Resuelve a si sonó. */
function tocar(
  aviso: 'acierto' | 'leccionHecha' | 'unidadCerrada',
  tonica?: PitchClass,
): Promise<boolean> {
  if (!avisosEncendidos()) {
    return Promise.resolve(false);
  }
  return elAparato()[aviso](tonica);
}

export interface ControlDeLosAvisos {
  /** Lo que dice el interruptor ahora. */
  readonly encendidos: boolean;
  /** Mueve el interruptor. */
  cambiar(encendidos: boolean): void;
  /**
   * Los tres avisos. Callan con el interruptor apagado y con el micro abierto, y
   * resuelven a si sonaron; quien los llama no tiene que esperarlos.
   */
  acierto(tonica?: PitchClass): Promise<boolean>;
  leccionHecha(tonica?: PitchClass): Promise<boolean>;
  unidadCerrada(tonica?: PitchClass): Promise<boolean>;
}

/**
 * El interruptor y los avisos, para las pantallas de la lección.
 *
 * Llamar a un aviso desde el manejador de la pulsación, no desde un efecto: es
 * la pulsación lo que deja al navegador sonar la primera vez.
 */
export function useAvisosSonoros(): ControlDeLosAvisos {
  const encendidos = useSyncExternalStore(
    suscribirseALosAvisos,
    avisosEncendidos,
    encendidosEnServidor,
  );
  const cambiar = useCallback((valor: boolean) => encenderAvisos(valor), []);
  return useMemo(
    () => ({
      encendidos,
      cambiar,
      acierto: (tonica?: PitchClass) => tocar('acierto', tonica),
      leccionHecha: (tonica?: PitchClass) => tocar('leccionHecha', tonica),
      unidadCerrada: (tonica?: PitchClass) => tocar('unidadCerrada', tonica),
    }),
    [encendidos, cambiar],
  );
}

/** Suelta el aparato. Para las pruebas, que necesitan un contexto nuevo en cada una. */
export async function soltarLosAvisos(): Promise<void> {
  const viejo = aparato;
  aparato = null;
  await viejo?.dispose();
}
