// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Account } from '@core/billing';
import { AccountProvider } from '@state/account';

import { parseSalidasRequest } from './contract';
import type { SalidasRequest } from './peticion';
import { leerLaIdeaConIA, useLeerLaIdea } from './use-leer-la-idea';

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
  useSession: () => ({ data: null, status: 'unauthenticated' }),
  SessionProvider: ({ children }: { children: unknown }) => children,
}));

/**
 * La frase de «Empezar de una idea» leída por la IA (adr/0231): por la ruta de
 * Ideas, solo para quien puede pedirlas, y sin tirar nunca.
 */

const MEDIO: Account = {
  email: 'ana@example.com',
  name: null,
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 30,
  aiLeftMonth: 30,
  correo: 'confirmado',
};

const contesta = (cuerpo: unknown, ok = true) =>
  vi.fn(async (_peticion: SalidasRequest) => ({ ok, json: async () => cuerpo }) as Response);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('leerLaIdeaConIA', () => {
  it('manda la frase con un compás de tónica y devuelve la etiqueta leída', async () => {
    const fetchSalidas = contesta({ salidas: [], leidoComo: 'bossa' });
    expect(await leerLaIdeaConIA('algo para una terraza', fetchSalidas)).toBe('bossa');
    expect(fetchSalidas).toHaveBeenCalledWith({
      key: { tonic: 'C', mode: 'major' },
      progression: [{ degree: 'I', beats: 4 }],
      kind: 'continuar',
      directrices: 'algo para una terraza',
    });
  });

  it('lo que manda es una petición que la ruta admite, con el texto por leer', async () => {
    const fetchSalidas = contesta({ leidoComo: 'bossa' });
    await leerLaIdeaConIA('algo para una terraza', fetchSalidas);
    const leida = parseSalidasRequest(fetchSalidas.mock.calls[0]![0]);
    expect(leida).not.toBeNull();
    expect(leida!.directrices).toBe('algo para una terraza');
    // Sin inspiración elegida: es lo que hace que la ruta pregunte al modelo.
    expect(leida!.inspiracion).toBeUndefined();
  });

  it.each([
    ['la IA no supo leerlo', contesta({ leidoComo: 'ninguna' })],
    ['no vino etiqueta', contesta({ salidas: [] })],
    ['vino algo que no es de la lista', contesta({ leidoComo: 'reggaeton' })],
    ['el cuerpo no es un objeto', contesta(null)],
    ['el servidor dijo que no', contesta({ leidoComo: 'bossa' }, false)],
    [
      'no hubo red',
      vi.fn(async () => {
        throw new Error('sin red');
      }),
    ],
  ])('es nulo si %s', async (_caso, fetchSalidas) => {
    expect(await leerLaIdeaConIA('una frase', fetchSalidas)).toBeNull();
  });
});

describe('useLeerLaIdea', () => {
  function usar(account: Account, fetchSalidas = contesta({ leidoComo: 'folk' })) {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AccountProvider account={account} accounts>
        {children}
      </AccountProvider>
    );
    return renderHook(() => useLeerLaIdea(fetchSalidas), { wrapper }).result.current;
  }

  it('con el plan que da las ideas, lee por la ruta', async () => {
    const leer = usar(MEDIO);
    expect(await leer!('algo de campo')).toBe('folk');
  });

  it.each([
    ['sin cuenta', { ...MEDIO, email: null, plan: 'gratis' as const }],
    ['con un plan sin ideas', { ...MEDIO, plan: 'basico' as const }],
    ['con el correo por confirmar', { ...MEDIO, correo: 'por-confirmar' as const }],
    ['sin poder mandar el correo', { ...MEDIO, correo: 'sin-envio' as const }],
  ])('%s no hay a quién preguntar', (_caso, account) => {
    expect(usar(account)).toBeUndefined();
  });

  it('sin red tampoco', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(usar(MEDIO)).toBeUndefined();
  });
});
