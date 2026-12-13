'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { confirmarElCorreo, useAccount, type ProfileResult } from '@state/account';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { Formulario } from '@ui/Formulario';

import { useEnvio } from './use-envio';
import { useQuitarElValeDeLaBarra } from './use-quitar-el-vale';

export interface ConfirmarCorreoFormProps {
  /** El vale del enlace del correo. */
  readonly vale: string;
  /** Se inyecta en los tests para no llamar al servidor de verdad. */
  readonly confirmar?: (vale: string) => Promise<ProfileResult>;
}

/**
 * Confirmar el correo con el vale del enlace.
 *
 * **Con un botón, y no al abrir la página.** Gastar el vale al cargar haría que
 * lo gastase cualquiera que pida la dirección sin que nadie la mire —el
 * previsualizador del buzón, un antivirus que revisa los enlaces—, y una petición
 * de leer una página no tiene por qué cambiar nada. Un clic es poco pedir.
 *
 * No hace falta haber entrado: el enlace se abre donde esté el buzón. Si en este
 * navegador sí hay sesión, se vuelve a pedir la cuenta, para que la IA se abra sin
 * recargar.
 */
export function ConfirmarCorreoForm({
  vale,
  confirmar = confirmarElCorreo,
}: ConfirmarCorreoFormProps) {
  const { refresh, signedIn } = useAccount();
  const { error, setError, hecho, setHecho, working, enviar } = useEnvio();

  useQuitarElValeDeLaBarra(true);

  // El foco a la frase cuando el botón se va, como en la contraseña olvidada: lo
  // que se pulsó deja de existir, y sin esto el foco caía al `<body>`.
  const aviso = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hecho) {
      aviso.current?.focus();
    }
  }, [hecho]);

  async function pulsar(): Promise<void> {
    await enviar(async () => {
      const result = await confirmar(vale);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setHecho(true);
      await refresh();
    });
  }

  if (hecho) {
    return (
      <div ref={aviso} tabIndex={-1} className="max-w-prose">
        <p className="text-text" role="status">
          Correo confirmado. La IA ya está abierta para tu cuenta.
        </p>
        <p className="text-text-muted mt-3">
          {signedIn ? (
            <Link href="/profesor" className="enlace">
              Preguntarle al profesor
            </Link>
          ) : (
            <Link href="/cuenta" className="enlace">
              Entrar con tu cuenta
            </Link>
          )}
        </p>
      </div>
    );
  }

  return (
    <Formulario onEnviar={pulsar}>
      <Aviso mensaje={error} anuncio="urgente" />
      <div className="w-fit">
        <Button type="submit" cargando={working}>
          {working ? 'Un momento…' : 'Confirmar mi correo'}
        </Button>
      </div>
    </Formulario>
  );
}
