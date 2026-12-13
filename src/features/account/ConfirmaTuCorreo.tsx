'use client';

import { mandarOtraVezLaConfirmacion, useAccount } from '@state/account';
import { MandarOtraVez } from '@ui/MandarOtraVez';

/**
 * Lo que falta para la IA: confirmar el correo, o saber que aquí no se puede.
 *
 * Sale donde se aterriza con la cuenta recién hecha —la pantalla de registro ya
 * con la sesión abierta— y arriba de `/cuenta`. **No va dentro de `AccessForm`**,
 * y no es un olvido: al entrar, el formulario se desmonta en las tres pantallas
 * que lo usan, así que lo que dijera después de crear la cuenta no lo vería nadie.
 *
 * La frase no dice «te hemos mandado»: las cuentas de antes de pedirlo no han
 * recibido ninguno, y lo que sí es cierto para todas es por dónde llega.
 *
 * Con `sin-envio` se dice que aquí no hay correo y que por eso la IA no se abre,
 * sin botón: uno que no manda nada sería prometer un enlace que no llega.
 * Confirmado, o sin saberlo —la cuenta anónima—, no dice nada.
 */
export function ConfirmaTuCorreo({ className = '' }: { readonly className?: string }) {
  const { account } = useAccount();

  if (account.correo === 'por-confirmar') {
    return (
      <div className={`superficie max-w-prose p-4 ${className}`}>
        <p className="text-text">
          Tu correo está sin confirmar: el enlace para hacerlo llega a tu buzón y caduca en un día.
          Hasta que lo abras funciona todo menos la IA, que lo pide. Si no tienes ninguno, pide
          otro.
        </p>
        <MandarOtraVez className="mt-3" mandar={mandarOtraVezLaConfirmacion} />
      </div>
    );
  }
  if (account.correo === 'sin-envio') {
    return (
      <p className={`superficie text-text-muted max-w-prose p-4 ${className}`}>
        Esta copia de la aplicación no manda correo, así que tu dirección no se puede confirmar
        desde aquí, y sin confirmarla la IA no se abre. Todo lo demás funciona igual.
      </p>
    );
  }
  return null;
}
