'use client';

import { create } from 'zustand';

import { enEscritorio } from '@audio/escritorio';
import { pareceLaDelPropioEquipo } from '@core/entrada-del-estudio';

import { loadPreferences, savePreferences, VOLUMEN_DE_OIRME_DE_FABRICA } from './workspace';

/**
 * **Oírse al tocar**: el interruptor «Oírme» del mando del micro y su volumen
 * ([adr/0189](../../docs/adr/0189-oirse-al-tocar-va-apagado-y-avisa-de-los-auriculares.md)).
 *
 * Aquí vive lo pedido; llevarlo a la entrada que suena es de `use-listening.ts`,
 * que es quien la sujeta, como el canal (`microfono.ts`).
 *
 * - **Apagado de fábrica y al recargar.** Solo se guarda el volumen: un acople que
 *   se enciende solo al abrir la página, con los altavoces puestos, es un pitido a
 *   todo volumen antes de haber tocado nada.
 * - **Con la entrada del propio ordenador no se enciende sin confirmarlo**, y si
 *   la entrada pasa a serlo con él encendido —se desenchufa la tarjeta y se cae
 *   al micro del portátil— se apaga solo. Se sabe por el nombre, con lo mismo que
 *   usa la entrada del estudio (`core/entrada-del-estudio.ts`): solo cuando lo dice
 *   sin rodeos. Un nombre que no se reconoce no se supone, y para eso está el
 *   aviso de los auriculares, que sale siempre al encenderlo.
 */

export interface EstadoDeOirme {
  /** Lo pedido: si se quiere oír. No se guarda. */
  readonly encendido: boolean;
  /** De 0 a 1. Se guarda con las preferencias. */
  readonly volumen: number;
  /**
   * Se ha pulsado con la entrada del propio ordenador y espera a que se diga que
   * hay auriculares. Hasta entonces no suena.
   */
  readonly porConfirmar: boolean;
  /**
   * El nombre de la entrada del propio ordenador con la que se confirmó. Si se
   * cambia a otra y se vuelve a una así, hay que confirmarlo otra vez.
   */
  readonly confirmadoPara: string | null;
  /**
   * Si esta ventana puede oírse. **En el escritorio no**: el sonido llega del
   * programa con una cola de 50 ms, y oírse tan tarde estorba más que no oírse
   * (adr/0189).
   */
  readonly disponible: boolean;
  readonly cargado: boolean;
  /** La última frase para la región viva: que se ha apagado solo, y por qué. */
  readonly anuncio: string;
  readonly acciones: {
    /** Trae el volumen guardado. El interruptor, nunca. */
    cargar(): void;
    encender(confirmadoPara: string | null): void;
    pedirConfirmacion(): void;
    apagar(): void;
    /** Apagado porque la entrada es ahora la del propio ordenador. */
    apagarSolo(): void;
    ponerVolumen(volumen: number): void;
  };
}

/** Lo que se dice cuando se apaga solo. */
export const SE_APAGO_SOLO =
  'Oírme se ha apagado: ahora suena por el micro del propio ordenador, y con altavoces se acoplaría.';

export const useOirme = create<EstadoDeOirme>()((set, get) => ({
  encendido: false,
  volumen: VOLUMEN_DE_OIRME_DE_FABRICA,
  porConfirmar: false,
  confirmadoPara: null,
  disponible: true,
  cargado: false,
  anuncio: '',
  acciones: {
    cargar: () => {
      set({
        volumen: loadPreferences().volumenDeOirme,
        disponible: !enEscritorio(),
        cargado: true,
      });
    },
    encender: (confirmadoPara) => {
      set({ encendido: true, porConfirmar: false, confirmadoPara, anuncio: '' });
    },
    pedirConfirmacion: () => {
      set({ porConfirmar: true });
    },
    apagar: () => {
      set({ encendido: false, porConfirmar: false, confirmadoPara: null });
    },
    apagarSolo: () => {
      if (get().encendido) {
        set({ encendido: false, confirmadoPara: null, anuncio: SE_APAGO_SOLO });
      }
    },
    ponerVolumen: (volumen) => {
      const acotado = Math.min(1, Math.max(0, volumen));
      set({ volumen: acotado });
      savePreferences({ ...loadPreferences(), volumenDeOirme: acotado });
    },
  },
}));

/**
 * **Si se puede oír por la entrada que se llama `nombre`** sin haberlo
 * confirmado: no si parece la del propio ordenador, salvo que se confirmara con
 * esa misma.
 */
export function sePuedeOirPor(nombre: string | null, confirmadoPara: string | null): boolean {
  return !pareceLaDelPropioEquipo(nombre) || (nombre !== null && nombre === confirmadoPara);
}
