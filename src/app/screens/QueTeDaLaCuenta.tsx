'use client';

import Link from 'next/link';

import { monthlyAiRequests } from '@core/billing';
import { enUnaFrase, loQueNoTrae } from '@features/account/lo-que-va-con-plan';
import { useAccount } from '@state/account';

/**
 * Lo que va al lado del formulario de la cuenta, en `/registro` y en `/cuenta`
 * sin haber entrado: **¿para qué quiero yo una cuenta?**
 *
 * **Solo si hay cuentas.** Sin ellas no se puede prometer nada de la cuenta, y lo
 * que funciona sin ella ya lo dice `AccessForm` en una frase con su botón: las
 * tres tarjetas de «Lo que funciona sin cuenta» y su párrafo repetían esa frase
 * (adr/0142).
 *
 * Con cuentas, un párrafo sobre el fondo y no tres tarjetas: era una lista que
 * se lee, no piezas que se comparen, y una de ellas prometía a una cuenta gratis
 * el avance guardado, que va con un plan.
 */
export function QueTeDaLaCuenta({ accounts }: { readonly accounts: boolean }) {
  const { account } = useAccount();

  if (!accounts) {
    return null;
  }

  return (
    <section aria-label="Qué te da la cuenta" className="flex max-w-prose flex-col gap-2">
      <h2 className="rotulo">Qué te da</h2>
      {/* El avance no está aquí a propósito: guardarlo en la cuenta va con un
          plan (`sincronizar`), y prometérselo a una cuenta gratis era mentir. Lo
          de un plan sale de la tabla de permisos, con las palabras de las
          tarjetas. */}
      <p className="text-text-muted">
        Sin pagar, {monthlyAiRequests('gratis', account.aiModel)} preguntas al profesor al mes, con
        el correo confirmado. Con un plan se suman {enUnaFrase(loQueNoTrae('gratis'))}.{' '}
        <Link href="/planes" className="enlace">
          Ver los planes
        </Link>
      </p>
    </section>
  );
}
