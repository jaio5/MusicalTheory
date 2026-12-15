'use client';

import { useRouter } from 'next/navigation';

import { pararSiNoHayRed } from '@state/sin-red';

/**
 * Ir a otra pantalla por código, **sin salirse de la aplicación si no hay red**.
 *
 * `router.push` sin red acaba en la página de error del navegador, igual que un
 * enlace (`state/sin-red.ts`). Los enlaces los para el marco; lo que navega
 * desde un botón —elegir una unidad, «Seguir», volver del repaso— no tiene
 * enlace que parar, así que pregunta aquí antes de ir.
 */
export function useIrA(): (href: string) => void {
  const router = useRouter();
  return (href) => {
    if (!pararSiNoHayRed()) {
      router.push(href);
    }
  };
}
