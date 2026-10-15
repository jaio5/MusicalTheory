import type { Metadata } from 'next';
import Link from 'next/link';

import { ConfirmarCorreoForm } from '@features/account';
import { authAvailable } from '@server/auth';
import { Screen } from '@ui/Screen';

export const metadata: Metadata = {
  title: 'Confirmar tu correo',
  description: 'Confirma tu correo con el enlace que te mandamos para poder usar la IA.',
};

/**
 * Confirmar el correo: a donde lleva el enlace del buzón.
 *
 * Con `?vale=` enseña el botón de confirmar; sin él, dice de dónde sale el enlace
 * y cómo pedir otro. No pide haber entrado: el enlace se abre donde esté el
 * buzón, que muchas veces es otro aparato.
 *
 * No mira si esta copia manda correo, a propósito: si alguien ha llegado con un
 * vale, el correo salió. Lo que sí mira es que haya cuentas.
 */
export default async function Verificar({
  searchParams,
}: {
  searchParams: Promise<{ vale?: string }>;
}) {
  const { vale } = await searchParams;
  const conVale = vale !== undefined && vale !== '';

  return (
    <Screen
      title="Confirmar tu correo"
      lead={
        authAvailable() && conVale
          ? 'Un clic y la IA queda abierta para tu cuenta. El enlace caduca en un día y solo vale una vez.'
          : undefined
      }
      back={{ href: '/cuenta', label: 'Tu cuenta' }}
      ancho="lectura"
    >
      {!authAvailable() ? (
        <p className="text-text-muted max-w-prose">
          Esta copia de la aplicación no tiene cuentas, así que no hay correo que confirmar.
        </p>
      ) : conVale ? (
        <ConfirmarCorreoForm vale={vale} />
      ) : (
        <p className="text-text-muted max-w-prose">
          El enlace para confirmar llega al correo con el que abriste la cuenta. Si no lo
          encuentras, o ha caducado, pide otro desde{' '}
          <Link href="/cuenta" className="enlace">
            tu cuenta
          </Link>
          .
        </p>
      )}
    </Screen>
  );
}
