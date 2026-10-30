'use client';

import { useEffect } from 'react';

import { useFuncionEstable } from '../use-funcion-estable';

/**
 * Las teclas del 1 al 9 eligen la opción de ese número.
 *
 * Se escucha en la ventana porque en una lección hay un ejercicio por pantalla y
 * el foco suele estar en otro sitio —en «Continuar», en el enunciado—: pedir que
 * esté dentro del grupo sería pedir un tabulador antes de cada respuesta. Se
 * callan con `activos` en falso (ya corregida) y ante cualquier tecla con
 * modificador o escrita en un campo, que no son para esto.
 */
export function useAtajosNumericos(
  cuantas: number,
  activos: boolean,
  alPulsar: (indice: number) => void,
): void {
  const pulsar = useFuncionEstable(alPulsar);

  useEffect(() => {
    if (!activos) {
      return;
    }
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.altKey || evento.ctrlKey || evento.metaKey) {
        return;
      }
      const destino = evento.target;
      if (
        destino instanceof Element &&
        destino.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      const numero = Number(evento.key);
      if (Number.isInteger(numero) && numero >= 1 && numero <= Math.min(9, cuantas)) {
        evento.preventDefault();
        pulsar(numero - 1);
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [activos, cuantas, pulsar]);
}
