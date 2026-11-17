'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useEnvio } from './use-envio';

import { DIAS_PARA_DESISTIR } from '@core/billing';
import {
  cambiarMiSuscripcion,
  leerMiSuscripcion,
  useAccount,
  type MiSuscripcion as Estado,
} from '@state/account';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';

/** Una fecha como se lee: «17 de diciembre de 2026». */
function dia(iso: string): string {
  return new Intl.DateTimeFormat('es-ES', { dateStyle: 'long' }).format(new Date(iso));
}

/**
 * Cancelar la suscripción, deshacerlo y desistir, desde «Cuenta».
 *
 * **Antes no había botón de cancelar**: la API lo admitía y ninguna pantalla lo
 * llamaba. La ley pide poder terminar el contrato «en la misma forma en que se
 * celebró» (TRLGDCU art. 62.3), y aquí se celebra con un botón.
 *
 * - **Cancelar** deja el plan hasta el final de lo pagado (adr/0178), así que no
 *   pide confirmación: se deshace con «Seguir con el plan» mientras no acabe.
 * - **Desistir** —durante los catorce días desde el alta (adr/0179)— termina el
 *   plan ya y devuelve lo pagado menos los días tenidos. Eso no se deshace, y
 *   por eso pide un segundo paso que dice lo que va a pasar.
 *
 * Cómo está se le pregunta al servidor al pintar, que se lo pregunta a la
 * pasarela: el plan que guarda la cuenta no sabe si se renueva.
 *
 * **Lo hecho se dice fuera, con `onDone`**, en un `role="status"` de quien la
 * pinta: desistir baja la cuenta a gratis, la pantalla deja de pintar esto, y un
 * aviso que viviera aquí dentro se iba con ello sin que nadie lo oyera.
 */
export function MiSuscripcion({ onDone }: { readonly onDone: (frase: string) => void }) {
  const router = useRouter();
  const { account, refresh } = useAccount();
  const { error, setError, working, enviar } = useEnvio();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [desistiendo, setDesistiendo] = useState(false);

  const plan = account.plan;
  useEffect(() => {
    let vivo = true;
    void leerMiSuscripcion().then((leido) => {
      if (vivo) {
        setEstado(leido);
      }
    });
    return () => {
      vivo = false;
    };
  }, [plan]);

  async function hacer(accion: 'cancelar' | 'seguir' | 'desistir', frase: string): Promise<void> {
    await enviar(async () => {
      const resultado = await cambiarMiSuscripcion(accion);
      if (!resultado.ok) {
        setError(resultado.message);
        return;
      }
      onDone(frase);
      setDesistiendo(false);
      setEstado(await leerMiSuscripcion());
      await refresh();
      // El plan lo lee el servidor al pintar: desistir lo baja en el acto.
      router.refresh();
    });
  }

  if (estado === null) {
    return null;
  }

  const viva = estado.estado === 'viva' ? estado : null;
  return (
    <div className="flex flex-col gap-3">
      {estado.estado === 'no-se-sabe' && (
        <Aviso mensaje="No hemos podido leer cómo está tu suscripción. Vuelve a mirarlo en un minuto." />
      )}

      {viva?.seCancelaEl != null ? (
        <>
          <p className="text-text max-w-prose">
            Se cancela el {dia(viva.seCancelaEl)}: sigues con el plan hasta entonces y no se vuelve
            a cobrar.
          </p>
          <div>
            <Button
              variant="quiet"
              cargando={working}
              onClick={() => void hacer('seguir', 'Tu plan sigue: se renovará como siempre.')}
            >
              Seguir con el plan
            </Button>
          </div>
        </>
      ) : (
        <>
          {viva?.renuevaEl != null && (
            <p className="text-text-muted max-w-prose">
              Se renueva el {dia(viva.renuevaEl)}. Si cancelas, sigues con el plan hasta esa fecha.
            </p>
          )}
          <div>
            <Button
              variant="quiet"
              cargando={working}
              onClick={() =>
                void hacer(
                  'cancelar',
                  'Cancelada: sigues con el plan hasta el final de lo pagado, y no se vuelve a cobrar.',
                )
              }
            >
              Cancelar la suscripción
            </Button>
          </div>
        </>
      )}

      {viva?.desistirHasta != null &&
        (desistiendo ? (
          <div className="flex flex-col gap-2">
            <p className="text-text max-w-prose">
              Al desistir, <strong>el plan termina ahora</strong> y se te devuelve lo que pagaste
              menos la parte de los días que lo has tenido, por el mismo medio de pago. No tiene
              vuelta atrás.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                cargando={working}
                onClick={() =>
                  void hacer(
                    'desistir',
                    'Has desistido: el plan ha terminado y la devolución está en camino.',
                  )
                }
              >
                Sí, desistir del contrato
              </Button>
              <Button variant="quiet" onClick={() => setDesistiendo(false)}>
                Mejor no
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-text-muted max-w-prose">
              Puedes desistir hasta el {dia(viva.desistirHasta)}: son {DIAS_PARA_DESISTIR} días
              desde el alta, sin dar motivo.
            </p>
            <div>
              <Button variant="quiet" onClick={() => setDesistiendo(true)}>
                Desistir del contrato
              </Button>
            </div>
          </div>
        ))}

      <Aviso mensaje={error} anuncio="urgente" />
    </div>
  );
}
