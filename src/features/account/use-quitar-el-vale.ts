'use client';

import { useEffect } from 'react';

/**
 * El vale fuera de la barra de direcciones en cuanto se ha leído.
 *
 * Con él dentro, la dirección entera —vale incluido— se quedaba en el historial,
 * en las pestañas sincronizadas de otros aparatos y en cualquier captura de
 * pantalla: mientras dura, eso es una llave. El vale ya lo tiene el componente,
 * así que la barra no lo necesita. `replaceState` y no `router.replace`: no hay que
 * volver a pedir la página, solo cambiar lo que se lee arriba, y Next se entera
 * igual («Native History API», en
 * `node_modules/next/dist/docs/01-app/01-getting-started/04-linking-and-navigating.md`).
 *
 * Lo usan las dos pantallas a las que se llega desde un correo: la contraseña
 * olvidada y confirmar el correo.
 */
export function useQuitarElValeDeLaBarra(conVale: boolean): void {
  useEffect(() => {
    if (!conVale) {
      return;
    }
    const direccion = new URL(window.location.href);
    if (!direccion.searchParams.has('vale')) {
      return;
    }
    direccion.searchParams.delete('vale');
    window.history.replaceState(window.history.state, '', direccion.toString());
  }, [conVale]);
}
