'use client';

import { useSyncExternalStore } from 'react';

import { elegirTema, suscribirseAlTema, temaElegido, temaEnServidor } from '@state/theme';

import { IconoLuna, IconoSol } from './icons';

/**
 * El conmutador de tema.
 *
 * Dos estados al pulsar y nada más: un ciclo de tres —claro, oscuro, lo que diga
 * el sistema— obliga a pasar por el que no quieres para volver al que sí, y nadie
 * entiende qué hace el tercer clic. **Lo del sistema es lo que hay antes de
 * pulsar** (adr/0147): quien no toca esto nunca ve otra cosa que lo que pidió a
 * su equipo.
 *
 * Enseña **el tema al que va**, no el que hay: con el de luna se entiende sin
 * leer que pulsando se apaga la luz.
 *
 * Dos formas, el mismo mando:
 *
 * - **`icono`**, el botón redondo que queda en la esquina de la barra cuando esta
 *   copia no tiene cuentas: no hay desplegable donde meterlo, y abrir uno para
 *   una sola opción sería un clic de más. El nombre lo dice con palabras, que es
 *   lo que oye quien no ve el icono.
 * - **`fila`**, dentro del desplegable de la cuenta, con el rótulo escrito: ahí
 *   se lee una lista y un icono suelto no se entiende.
 */
export function ThemeToggle({ forma = 'icono' }: { readonly forma?: 'icono' | 'fila' }) {
  const oscuro = useSyncExternalStore(suscribirseAlTema, temaElegido, temaEnServidor) === 'oscuro';
  const cambiar = () => elegirTema(oscuro ? 'claro' : 'oscuro');

  if (forma === 'fila') {
    return (
      <button
        type="button"
        onClick={cambiar}
        className="text-text hover:bg-surface-raised hover:text-brass-bright min-h-tap flex w-full cursor-pointer items-center gap-2 rounded-md px-3 text-left text-sm"
      >
        <span aria-hidden="true" className="text-text-muted flex">
          {oscuro ? <IconoSol /> : <IconoLuna />}
        </span>
        {oscuro ? 'Pasar al tema claro' : 'Pasar al tema oscuro'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={cambiar}
      aria-label={oscuro ? 'Cambiar al tema claro' : 'Cambiar al tema oscuro'}
      title={oscuro ? 'Tema claro' : 'Tema oscuro'}
      className="border-border text-text-muted hover:border-brass-dim hover:text-text size-tap flex shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors"
    >
      {oscuro ? <IconoSol /> : <IconoLuna />}
    </button>
  );
}
