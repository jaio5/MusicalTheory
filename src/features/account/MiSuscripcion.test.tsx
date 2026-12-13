// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Account } from '@core/billing';
import type * as Cuenta from '@state/account';
import { AccountProvider } from '@state/account';

import { MiSuscripcion } from './MiSuscripcion';

const refrescar = vi.fn();
const leerMiSuscripcion = vi.fn();
const cambiarMiSuscripcion = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refrescar, push: () => {} }),
  usePathname: () => '/cuenta',
}));
vi.mock('@state/account', async (original) => ({
  ...(await original<typeof Cuenta>()),
  leerMiSuscripcion: () => leerMiSuscripcion(),
  cambiarMiSuscripcion: (a: string) => cambiarMiSuscripcion(a),
}));

/**
 * Cancelar, deshacerlo y desistir desde «Cuenta» (adr/0178, adr/0179). Lo que
 * se fija: que cancelar no corta —sigue hasta una fecha— y se deshace, y que
 * desistir pide un segundo paso que dice que no tiene vuelta atrás.
 */

const CUENTA: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 3,
  aiLeftMonth: 20,
};

/** Lo que dice al acabar, que pinta quien la contiene (`AccountScreen`). */
const alHacer = vi.fn<(frase: string) => void>();

function pintar() {
  return render(
    <AccountProvider account={CUENTA} accounts>
      <MiSuscripcion onDone={alHacer} />
    </AccountProvider>,
  );
}

const VIVA = {
  estado: 'viva',
  seCancelaEl: null,
  renuevaEl: '2026-12-17T09:00:00.000Z',
  desistirHasta: null,
};

beforeEach(() => {
  refrescar.mockReset();
  alHacer.mockReset();
  leerMiSuscripcion.mockReset();
  leerMiSuscripcion.mockResolvedValue(VIVA);
  cambiarMiSuscripcion.mockReset();
  cambiarMiSuscripcion.mockResolvedValue({ ok: true });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ account: CUENTA })),
  );
});

describe('cancelar', () => {
  it('dice cuándo se renueva, y cancelar deja el plan hasta esa fecha', async () => {
    pintar();

    expect(await screen.findByText(/Se renueva el 17 de diciembre de 2026/)).toBeInTheDocument();
    leerMiSuscripcion.mockResolvedValue({
      ...VIVA,
      renuevaEl: null,
      seCancelaEl: '2026-12-17T09:00:00.000Z',
    });
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar la suscripción' }));

    expect(cambiarMiSuscripcion).toHaveBeenCalledWith('cancelar');
    expect(await screen.findByText(/Se cancela el 17 de diciembre de 2026/)).toBeInTheDocument();
    expect(alHacer).toHaveBeenCalledWith(expect.stringMatching(/sigues con el plan/));
    expect(refrescar).toHaveBeenCalled();
  });

  it('cancelada, se deshace con «Seguir con el plan»', async () => {
    leerMiSuscripcion.mockResolvedValue({ ...VIVA, seCancelaEl: '2026-12-17T09:00:00.000Z' });
    pintar();

    await userEvent.click(await screen.findByRole('button', { name: 'Seguir con el plan' }));

    expect(cambiarMiSuscripcion).toHaveBeenCalledWith('seguir');
  });

  it('si no sale, lo dice', async () => {
    cambiarMiSuscripcion.mockResolvedValue({ ok: false, message: 'No hemos podido hacerlo.' });
    pintar();

    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar la suscripción' }));

    expect(await screen.findByText('No hemos podido hacerlo.')).toBeInTheDocument();
    expect(refrescar).not.toHaveBeenCalled();
  });

  it('sin saber cómo está, se dice, y se puede cancelar igual', async () => {
    leerMiSuscripcion.mockResolvedValue({ estado: 'no-se-sabe' });
    pintar();

    expect(await screen.findByText(/No hemos podido leer/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar la suscripción' })).toBeInTheDocument();
  });
});

describe('desistir', () => {
  beforeEach(() => {
    leerMiSuscripcion.mockResolvedValue({ ...VIVA, desistirHasta: '2026-12-01T09:00:00.000Z' });
  });

  it('dentro del plazo se ofrece, y pide un segundo paso que dice lo que pasa', async () => {
    pintar();

    expect(await screen.findByText(/Puedes desistir hasta el 1 de diciembre/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Desistir del contrato' }));
    expect(screen.getByText(/el plan termina ahora/)).toBeInTheDocument();
    expect(cambiarMiSuscripcion).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Sí, desistir del contrato' }));
    await waitFor(() => expect(cambiarMiSuscripcion).toHaveBeenCalledWith('desistir'));
  });

  it('«Mejor no» vuelve atrás sin hacer nada', async () => {
    pintar();

    await userEvent.click(await screen.findByRole('button', { name: 'Desistir del contrato' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mejor no' }));

    expect(screen.getByRole('button', { name: 'Desistir del contrato' })).toBeInTheDocument();
    expect(cambiarMiSuscripcion).not.toHaveBeenCalled();
  });
});

it('mientras no se sabe, no pinta nada; y si se desmonta antes, no escribe', async () => {
  let contestar: (v: unknown) => void = () => {};
  leerMiSuscripcion.mockReturnValue(new Promise((r) => (contestar = r)));
  const { container, unmount } = pintar();
  expect(container).toBeEmptyDOMElement();
  unmount();
  contestar(VIVA);
  await Promise.resolve();
});
