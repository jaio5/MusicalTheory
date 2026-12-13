'use client';

import { useEffect, useRef } from 'react';

import { MedidorDeNivel } from '@features/workspace/MedidorDeNivel';
import { useSessionStore } from '@state/session-store';
import { useListening, type ListeningDeps } from '@state/use-listening';
import { Button } from '@ui/Button';
import { IconoMicro } from '@ui/icons';

/**
 * **Probar el sonido antes de tocar** (adr/0191): abrir el micro y ver cuánto
 * entra, sin grabar nada.
 *
 * El nivel ya estaba medido, pero dentro del mando del micro, que hay que saber
 * que existe y abrir; y solo salía «mientras se escucha». Quien empieza pulsaba
 * «Tocar» sin saber si se le oía, y lo descubría al ver la canción vacía.
 *
 * Vive en la pantalla y no en la toma porque junta dos cosas de dos sitios: el
 * micro, que es uno para toda la aplicación (`useListening`, adr/0079), y el
 * medidor, que es del feature del micro. La toma lo recibe como un hueco.
 *
 * Del módulo y no del índice: el índice de `workspace` trae el mando entero.
 */
export function ProbarElSonido({ deps = {} }: { readonly deps?: ListeningDeps }) {
  const escuchando = useSessionStore((estado) => estado.listening === 'listening');
  const { start } = useListening({ chords: true, ...deps });
  /**
   * **El foco, al medidor que sustituye al botón** (docs/ESTILO.md): sin esto se
   * quedaba en el cuerpo de la página. Solo si lo tenía el botón: abrir el micro
   * desde otro sitio no tiene por qué mover el foco aquí.
   */
  const pulsado = useRef(false);
  const medidor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (escuchando && pulsado.current) {
      pulsado.current = false;
      medidor.current?.focus();
    }
  }, [escuchando]);

  if (!escuchando) {
    return (
      <Button
        variant="quiet"
        tamano="compacto"
        onClick={() => {
          pulsado.current = true;
          void start();
        }}
      >
        <IconoMicro />
        Probar el sonido
      </Button>
    );
  }
  return (
    <div
      ref={medidor}
      tabIndex={-1}
      role="group"
      aria-label="El nivel de lo que entra por el micro"
      className="w-full max-w-xs text-left"
    >
      <MedidorDeNivel activo />
    </div>
  );
}
