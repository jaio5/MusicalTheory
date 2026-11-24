'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useEnvio } from './use-envio';

import { deleteAccount, signOutHere, useAccount, type DevolucionAMano } from '@state/account';
import { olvidarElLienzoDe } from '@state/dueno-del-lienzo';
import { Button } from '@ui/Button';
import { TextField } from '@ui/TextField';
import { Aviso } from '@ui/Aviso';
import { Formulario } from '@ui/Formulario';

/**
 * Borrar la cuenta.
 *
 * Tres cosas que no son adorno:
 *
 * **Hay que abrirlo.** Cerrado es una línea de texto y un botón que solo despliega;
 * el formulario de verdad está dentro. Un campo de contraseña con un botón rojo al
 * lado, siempre a la vista al final de los ajustes, es un accidente esperando a
 * pasar con la guitarra en las manos.
 *
 * **Hay que escribir la palabra.** La contraseña sola no basta: la contraseña se
 * escribe de memoria y sin leer, y esto no tiene vuelta atrás. Escribir «borrar»
 * obliga a haber leído qué se va a perder.
 *
 * **Se dice qué se va con ella**, y en concreto: el avance, las canciones y el
 * plan. «Se borrarán todos tus datos» no dice nada; una lista de tres cosas sí.
 *
 * **Y si la devolución ha pasado a hacerse a mano** (adr/0183), no se va a la
 * portada: se cierra la sesión aquí y `onBorradaConDeuda` lo cuenta a la pantalla,
 * que es quien lo enseña. Con la navegación completa de siempre, el aviso se
 * perdía con la página, y quien se iba no se enteraba de que se le debe dinero.
 */
export function DeleteAccountForm({
  onBorradaConDeuda,
}: {
  readonly onBorradaConDeuda: (devolucion: DevolucionAMano) => void;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const { error, setError, working, enviar } = useEnvio();
  const { account } = useAccount();

  const puede = password !== '' && confirmacion.trim().toLowerCase() === 'borrar' && !working;

  async function submit(): Promise<void> {
    await enviar(async () => {
      const result = await deleteAccount(password);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      // La canción que esta cuenta componía en este navegador se va con ella: se
      // guarda aquí y no en el servidor, así que borrar la fila no la alcanza, y
      // quedaría a la vista de quien creara otra cuenta con el mismo correo.
      if (account.email !== null) {
        await olvidarElLienzoDe(account.email);
      }
      if (result.devolucionAMano !== null) {
        // Primero el aviso y después la sesión: la cuenta ya está borrada, y si
        // cerrar la sesión fallara, lo que se le debe tiene que haberse dicho.
        onBorradaConDeuda(result.devolucionAMano);
        await signOutHere();
        router.refresh();
        return;
      }
      // La cookie sigue viva y firmada, así que hay que cerrarla a mano. Sin
      // esto, quien acaba de borrarse se queda con una sesión que apunta a una
      // fila que ya no existe. Por `state/account`, que es el único sitio que
      // conoce la librería de sesión y la descarga solo al usarla.
      await signOutHere('/');
    });
  }

  if (!abierto) {
    return (
      <div>
        {/* Sin aviso delante del botón: lo que se va con la cuenta se dice al
            abrirlo, que es cuando se va a decidir, y dicho dos veces la primera
            iba a 12 px y no la leía nadie (adr/0142). */}
        <Button variant="quiet" onClick={() => setAbierto(true)}>
          Quiero borrar mi cuenta
        </Button>
      </div>
    );
  }

  return (
    <Formulario onEnviar={submit}>
      <p className="text-text max-w-prose">
        Se van con la cuenta: <strong>tu avance</strong> —unidades, XP, racha y medallas—,{' '}
        <strong>tus canciones guardadas</strong>, <strong>tu plan</strong> y la canción que
        componías con ella en este navegador. El avance de este navegador se queda. No hay vuelta
        atrás ni copia. Si pagas un plan, termina ese día y se te devuelve la parte de lo pagado de
        los días que no has usado.
      </p>

      <TextField
        label="Tu contraseña"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <TextField
        label="Escribe borrar para confirmar"
        type="text"
        autoComplete="off"
        value={confirmacion}
        onChange={(event) => setConfirmacion(event.target.value)}
      />

      <Aviso mensaje={error} anuncio="urgente" />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!puede} cargando={working}>
          {working ? 'Borrando…' : 'Borrar mi cuenta'}
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            setAbierto(false);
            setPassword('');
            setConfirmacion('');
            setError(null);
          }}
        >
          Mejor no
        </Button>
      </div>
    </Formulario>
  );
}
