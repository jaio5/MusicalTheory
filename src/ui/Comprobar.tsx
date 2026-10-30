'use client';

import { useState } from 'react';

import { Button } from './Button';

/**
 * «Comprobar»: el botón de la barra de acción de una lección.
 *
 * **No nace apagado.** Sin nada elegido, un botón gris no dice qué le pasa
 * (`docs/ESTILO.md`): aquí se pulsa siempre. Sin respuesta va en contorno, que
 * dice «aún no» sin decir «no puedes», y al pulsarlo cuenta lo que falta debajo,
 * en una región que ya estaba montada para que el lector lo anuncie. Con algo
 * elegido se enciende de latón, que es la acción de la pantalla.
 *
 * Ocupa el ancho de la columna: es lo único que se pulsa en la barra y se pulsa
 * a ciegas con el pulgar.
 */
export function Comprobar({
  listo,
  onComprobar,
  falta = 'Elige una respuesta primero.',
  etiqueta = 'Comprobar',
}: {
  /** Que hay una respuesta que comprobar. Sin ella el botón avisa en vez de comprobar. */
  readonly listo: boolean;
  readonly onComprobar: () => void;
  /** Lo que se dice al pulsarlo sin respuesta: qué falta, no que está mal. */
  readonly falta?: string;
  readonly etiqueta?: string;
}) {
  const [avisado, setAvisado] = useState(false);

  // Al elegir algo, el aviso ya no tiene razón de estar: se calla sin esperar a
  // que nadie lo borre.
  const aviso = avisado && !listo;

  return (
    <div className="flex w-full flex-col">
      <Button
        variant={listo ? 'primary' : 'quiet'}
        className="w-full"
        aria-keyshortcuts="Enter"
        onClick={() => {
          setAvisado(!listo);
          if (listo) {
            onComprobar();
          }
        }}
      >
        {etiqueta}
      </Button>
      {/* Vacía no ocupa nada pero sigue montada: una región que se esconde con
          `display` y aparece ya llena no la anuncia nadie. */}
      <p role="status" className="text-text-muted mt-2 text-center empty:mt-0">
        {aviso ? falta : ''}
      </p>
    </div>
  );
}
