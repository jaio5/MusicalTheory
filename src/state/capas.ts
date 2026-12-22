'use client';

import { create } from 'zustand';

import type { CapaSonora } from '@audio/progression-player';
import { acotarElAjuste, entradaDeLaCapa, MAX_CAPAS } from '@core/music';

/**
 * Las capas de la canción que hay delante: tomas grabadas encima, cada una con
 * su volumen ([adr/0278](../../docs/adr/0278-las-capas-se-graban-encima-de-la-cancion.md)).
 *
 * **Viven en esta pestaña y en ningún otro sitio.** Son muestras en memoria: no
 * se guardan en el navegador, no viajan a la cuenta con la canción y no salen
 * del equipo (regla 4 de CLAUDE.md). Al recargar se pierden, y la pantalla lo
 * dice antes de grabar.
 *
 * Un almacén y no el estado de un componente porque las leen dos que no se
 * ven: el mando que las graba y las mezcla, y el reproductor que las hace sonar.
 */
export interface Capa {
  readonly id: string;
  readonly nombre: string;
  /** El sonido, en un canal. No sale de aquí. */
  readonly samples: Float32Array<ArrayBuffer>;
  readonly sampleRate: number;
  readonly segundos: number;
  /** En qué milisegundo de la grabación cae el compás uno (`desfaseDeLaCapa`). */
  readonly desfaseMs: number;
  /** Lo que se ha movido a mano: positivo la atrasa. */
  readonly ajusteMs: number;
  /** De 0 a 1. */
  readonly volumen: number;
  readonly suena: boolean;
  /**
   * El tempo al que se grabó. Una grabación no se estira: con la canción a otro
   * tempo se iría separando compás a compás, así que entonces no suena.
   */
  readonly bpm: number;
}

/** Lo que trae una capa recién grabada; lo demás lo pone el almacén. */
export type CapaGrabada = Pick<Capa, 'samples' | 'sampleRate' | 'segundos' | 'desfaseMs' | 'bpm'>;

export interface EstadoDeLasCapas {
  readonly capas: readonly Capa[];
  readonly acciones: {
    /** La añade si cabe, y dice si cupo. */
    anadir(grabada: CapaGrabada): boolean;
    quitar(id: string): void;
    ponerVolumen(id: string, volumen: number): void;
    alternar(id: string): void;
    ajustar(id: string, ajusteMs: number): void;
    vaciar(): void;
  };
}

/** El primer número que no lleva ninguna: quitar la 1 no deja dos «Capa 2». */
function numeroLibre(capas: readonly Capa[]): number {
  let numero = 1;
  while (capas.some((capa) => capa.nombre === `Capa ${numero}`)) {
    numero += 1;
  }
  return numero;
}

let siguiente = 0;

export const useCapas = create<EstadoDeLasCapas>()((set, get) => {
  const cambiar = (id: string, cambio: (capa: Capa) => Capa) =>
    set({ capas: get().capas.map((capa) => (capa.id === id ? cambio(capa) : capa)) });

  return {
    capas: [],
    acciones: {
      anadir: (grabada) => {
        const { capas } = get();
        if (capas.length >= MAX_CAPAS) {
          return false;
        }
        siguiente += 1;
        set({
          capas: [
            ...capas,
            {
              ...grabada,
              id: `capa-${siguiente}`,
              nombre: `Capa ${numeroLibre(capas)}`,
              ajusteMs: 0,
              volumen: 1,
              suena: true,
            },
          ],
        });
        return true;
      },
      quitar: (id) => set({ capas: get().capas.filter((capa) => capa.id !== id) }),
      ponerVolumen: (id, volumen) =>
        cambiar(id, (capa) => ({
          ...capa,
          volumen: Number.isFinite(volumen) ? Math.max(0, Math.min(1, volumen)) : capa.volumen,
        })),
      alternar: (id) => cambiar(id, (capa) => ({ ...capa, suena: !capa.suena })),
      ajustar: (id, ajusteMs) =>
        cambiar(id, (capa) => ({ ...capa, ajusteMs: acotarElAjuste(ajusteMs) })),
      vaciar: () => set({ capas: [] }),
    },
  };
});

/** Si una capa va al tempo de la canción: si no, no suena. */
export function vaAlTempo(capa: Capa, bpm: number): boolean {
  return Math.round(capa.bpm) === Math.round(bpm);
}

/**
 * Las capas que se programan al escuchar, cada una en su sitio.
 *
 * **También las calladas, a volumen cero**: así encenderla a mitad de canción se
 * oye al momento, que es lo mismo que hace la banda con sus pistas (adr/0227).
 * Las de otro tempo se quedan fuera.
 */
export function capasQueSuenan(
  capas: readonly Capa[],
  bpm: number,
  entradaMs: number,
): CapaSonora[] {
  return capas
    .filter((capa) => vaAlTempo(capa, bpm))
    .map((capa) => ({
      id: capa.id,
      samples: capa.samples,
      sampleRate: capa.sampleRate,
      entraMs: entradaDeLaCapa(capa.desfaseMs, capa.ajusteMs, entradaMs),
      nivel: capa.suena ? capa.volumen : 0,
    }));
}

/** El volumen de cada capa por su id, para moverlo mientras suena. */
export function nivelesDeLasCapas(capas: readonly Capa[]): Record<string, number> {
  return Object.fromEntries(capas.map((capa) => [capa.id, capa.suena ? capa.volumen : 0]));
}
