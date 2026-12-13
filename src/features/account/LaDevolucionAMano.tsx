'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { importeEnEuros } from '@core/billing';
import type { DevolucionAMano } from '@state/account';
import { estiloBoton } from '@ui/Button';

/**
 * Lo que oye quien acaba de borrar su cuenta **con una devolución que no ha podido
 * salir** y que pasa a hacerse a mano (adr/0183).
 *
 * La cuenta está borrada de verdad, y eso va primero: es lo que se ha pedido. Lo
 * segundo es que se le debe dinero y que nadie se ha olvidado, dicho sin alarma —no
 * hay nada que tenga que hacer— y con la cifra **solo si se sabe entera**: una a
 * medias diría que se le debe menos de lo que se le debe.
 *
 * **A quién escribir sale de `TITULAR_CORREO`**, que llega de la página. Sin él no
 * se pinta la línea, como «Avisar de un fallo»: un contacto que no lleva a nadie
 * es peor que ninguno, y sin los datos del titular no se publica (adr/0111).
 *
 * El foco viene aquí al montarse: el formulario que se pulsó ya no está, y quien
 * no ve la pantalla se quedaría en el `<body>` sin oír qué ha pasado.
 */
export function LaDevolucionAMano({
  devolucion,
  correoDelTitular,
}: {
  readonly devolucion: DevolucionAMano;
  readonly correoDelTitular: string | null;
}) {
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    caja.current?.focus();
  }, []);

  const cuanto =
    devolucion.centimos === null
      ? 'Se te debe la parte de lo que pagaste'
      : `Se te deben ${importeEnEuros(devolucion.centimos)}`;

  return (
    // `tabIndex={-1}`: se le lleva el foco por código sin que sea una parada más
    // del tabulador.
    <div ref={caja} tabIndex={-1} className="flex max-w-prose flex-col gap-4">
      <p className="text-text">
        Tu cuenta y lo que colgaba de ella ya no están, y la suscripción no te volverá a cobrar.
      </p>
      <p className="text-text">
        {cuanto}, de los días que no llegaste a usar. La devolución no ha podido salir sola, así que{' '}
        <strong>te la devolveremos a mano</strong>. No tienes que hacer nada para que llegue.
      </p>
      {correoDelTitular !== null && (
        <p className="text-text">
          Si quieres preguntar por ella, escribe a{' '}
          <a href={`mailto:${correoDelTitular}`} className="enlace font-mono">
            {correoDelTitular}
          </a>
          .
        </p>
      )}
      <div>
        <Link href="/" className={estiloBoton()}>
          Ir a la portada
        </Link>
      </div>
    </div>
  );
}
