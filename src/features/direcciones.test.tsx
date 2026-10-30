// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pitchClassFromName } from '@core/music';
import type { Account } from '@core/billing';
import { AccountProvider } from '@state/account';
import { useArrangementStore } from '@state/arrangement-store';
import { useSessionStore } from '@state/session-store';

import { ForgottenForm } from './account/ForgottenForm';
import { SongsPanel } from './songs/SongsPanel';
import { Ideas } from './salidas/Ideas';

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
  useSession: () => ({ data: null, status: 'unauthenticated' }),
  SessionProvider: ({ children }: { children: unknown }) => children,
}));

/**
 * A qué dirección llama de verdad cada panel.
 *
 * Los cuatro reciben su `fetch` por parámetro para poder probarlos sin red, y
 * eso deja **el cableado por defecto sin probar**: la dirección, el método y la
 * cabecera que se usan cuando nadie inyecta nada, que es lo que pasa en la
 * aplicación de verdad. Una errata ahí —`/api/cancione`— no la vería ningún
 * test, y en pantalla saldría un «no hemos podido» sin más pista.
 *
 * Aquí se montan **sin inyectar nada** y se mira lo que sale por `fetch`.
 */

const CON_PLAN: Account = {
  email: 'javier@example.com',
  name: null,
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 30,
  aiLeftMonth: 30,
};

const fetchFalso = vi.fn();

function contesta(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function conCuenta(nodo: React.ReactNode) {
  return render(
    <AccountProvider account={CON_PLAN} accounts>
      {nodo}
    </AccountProvider>,
  );
}

/** Con tonalidad y una parte escrita, que es lo que hace falta para pedir ideas. */
function componiendo() {
  const A = pitchClassFromName('A');
  const { actions } = useSessionStore.getState();
  actions.reset();
  actions.pinKey({ tonic: A, mode: 'minor' });
  useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
  const montaje = useArrangementStore.getState().actions;
  const parte = montaje.addPart('Estrofa');
  for (const grado of ['i', 'VI', 'III', 'VII'] as const) {
    montaje.addBlock(parte, grado, 4, null);
  }
}

/** La dirección y las opciones de la última llamada. */
function ultima(): [string, RequestInit] {
  return fetchFalso.mock.calls.at(-1) as [string, RequestInit];
}

beforeEach(() => {
  fetchFalso.mockReset();
  fetchFalso.mockResolvedValue(contesta({}));
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('las direcciones que se usan de verdad', () => {
  it('las ideas van a /api/salidas', async () => {
    componiendo();
    fetchFalso.mockResolvedValue(contesta({ versions: [] }));
    conCuenta(<Ideas />);

    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));

    await waitFor(() => expect(fetchFalso).toHaveBeenCalled());
    expect(ultima()[0]).toBe('/api/salidas');
  });

  it('las canciones van a /api/canciones, y se leen sin caché', async () => {
    // Con caché, guardar una y volver a la pantalla enseñaría la lista de antes.
    fetchFalso.mockResolvedValue(contesta({ songs: [] }));
    conCuenta(<SongsPanel />);

    await waitFor(() => expect(fetchFalso).toHaveBeenCalled());
    const [url, init] = ultima();
    expect(url).toBe('/api/canciones');
    expect(init.method).toBe('GET');
    expect(init.cache).toBe('no-store');
  });

  it('la contraseña olvidada va a /api/cuenta/olvidada', async () => {
    fetchFalso.mockResolvedValue(contesta({ mandado: true }));
    conCuenta(<ForgottenForm />);

    await userEvent.type(screen.getByLabelText(/correo/i), 'a@b.c');
    await userEvent.click(screen.getByRole('button', { name: /Mandarme el enlace/i }));

    await waitFor(() => expect(fetchFalso).toHaveBeenCalled());
    expect(ultima()[0]).toBe('/api/cuenta/olvidada');
  });
});
