'use client';

import { useMemo } from 'react';

import { can } from '@core/billing';
import { esInspiracion, type InspiracionId } from '@core/music';
import { useAccount } from '@state/account';
import { useEnLinea } from '@state/use-en-linea';

import type { SalidasRequest } from './peticion';

/** Lee una frase como una etiqueta de la lista, o nulo si no hay manera. */
export type LeerLaIdea = (texto: string) => Promise<InspiracionId | null>;

/* v8 ignore start -- en los tests se inyecta: es la llamada de verdad al servidor */
async function pedirlo(peticion: SalidasRequest): Promise<Response> {
  return fetch('/api/salidas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(peticion),
  });
}
/* v8 ignore stop */

/**
 * La frase de «Empezar de una idea» leída por la IA, por la ruta de Ideas.
 *
 * **No hay ruta nueva**: `/api/salidas` ya hace justo esto —leer el texto libre
 * como una etiqueta de la lista cerrada, con sus puertas, su cupo y su techo de
 * gasto (adr/0155)— y lo devuelve en `leidoComo`. Se le manda un compás de tónica,
 * que es lo mínimo que admite, y de la respuesta solo se mira esa etiqueta: las
 * ideas que trae para ese compás no se enseñan.
 *
 * **Nunca tira**: sin red, sin cupo o con cualquier otra respuesta es nulo, y la
 * pantalla dice que no lo ha sabido leer y deja elegir de la lista.
 */
export async function leerLaIdeaConIA(
  texto: string,
  fetchSalidas: (peticion: SalidasRequest) => Promise<Response> = pedirlo,
): Promise<InspiracionId | null> {
  try {
    const respuesta = await fetchSalidas({
      key: { tonic: 'C', mode: 'major' },
      progression: [{ degree: 'I', beats: 4 }],
      kind: 'continuar',
      directrices: texto,
    });
    if (!respuesta.ok) {
      return null;
    }
    const leido = ((await respuesta.json()) as { leidoComo?: unknown } | null)?.leidoComo;
    return esInspiracion(leido) ? leido : null;
  } catch {
    return null;
  }
}

/**
 * La manera de leer la frase con la IA, **solo para quien puede pedir ideas**: con
 * cuenta, con el plan que las da, con el correo confirmado y con red. Para los
 * demás es `undefined`, y la frase la lee solo la lista de la aplicación.
 */
export function useLeerLaIdea(
  fetchSalidas?: (peticion: SalidasRequest) => Promise<Response>,
): LeerLaIdea | undefined {
  const { account, signedIn } = useAccount();
  const enLinea = useEnLinea();
  const puede =
    signedIn &&
    enLinea &&
    can(account.plan, 'salidas') &&
    account.correo !== 'por-confirmar' &&
    account.correo !== 'sin-envio';
  return useMemo(
    () => (puede ? (texto: string) => leerLaIdeaConIA(texto, fetchSalidas) : undefined),
    [puede, fetchSalidas],
  );
}
