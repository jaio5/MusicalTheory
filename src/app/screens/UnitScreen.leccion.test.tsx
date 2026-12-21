// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import { EMPTY_PROGRESS, UNIT_ORDER } from '@core/music';
import type { ResumenDeLaLeccion } from '@features/learn/Leccion';
import { AccountProvider } from '@state/account';

/**
 * Lo que la pantalla hace con lo que le cuenta la lección: apuntarla, celebrarla
 * con su final, sonar y llevar a la siguiente. En un fichero aparte porque hace
 * falta **sustituir** la lección: la de verdad se recorre paso a paso, y eso ya
 * tiene sus pruebas en `features/learn/Leccion.test.tsx`.
 */
vi.mock('@features/learn/Leccion', () => ({
  Leccion: ({
    leccion,
    onFallo,
    onTerminada,
  }: {
    readonly leccion: { readonly numero: number };
    readonly onFallo: (unitId: string, index: number) => void;
    readonly onTerminada: (resumen: ResumenDeLaLeccion) => void;
  }) => {
    const fin = (completa: boolean) => () =>
      onTerminada({ completa, sinFallos: true, aLaPrimera: 2, ejercicios: 3 });
    return (
      <>
        <p>Lección {leccion.numero}</p>
        <button type="button" onClick={() => onFallo('e1-notas', 1)}>
          Fallar una
        </button>
        <button type="button" onClick={fin(true)}>
          Acabarla
        </button>
        <button type="button" onClick={fin(false)}>
          Acabarla sin guitarra
        </button>
      </>
    );
  },
}));

const leccionHecha = vi.fn(async () => true);
const unidadCerrada = vi.fn(async () => true);
vi.mock('@state/avisos-sonoros', () => ({
  useAvisosSonoros: () => ({ acierto: vi.fn(), leccionHecha, unidadCerrada }),
}));

const empujar = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: empujar }),
  usePathname: () => '/aprender/e1-notas',
}));

const { UnitScreen } = await import('./UnitScreen');

const LO_DIFERIDO = { timeout: 5_000 };
const PRIMERA = UNIT_ORDER[0]!;

const PRO: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 20,
  aiLeftMonth: 300,
};

function avance() {
  return JSON.parse(localStorage.getItem('caos-ordenado:aprender') ?? '{}') as {
    readonly lecciones?: Readonly<Record<string, number>>;
    readonly done?: readonly string[];
    readonly review?: readonly unknown[];
  };
}

function pintar(account: Account = ANONYMOUS) {
  return render(
    <AccountProvider account={account} accounts>
      <UnitScreen unitId={PRIMERA} />
    </AccountProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  empujar.mockReset();
  leccionHecha.mockClear();
  unidadCerrada.mockClear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 500 })),
  );
});

describe('al acabar una lección', () => {
  it('se apunta, suena la resolución y se sigue con la siguiente', async () => {
    pintar();
    await userEvent.click(await screen.findByRole('button', { name: 'Acabarla' }, LO_DIFERIDO));

    expect(
      await screen.findByRole('heading', { name: 'Lección hecha' }, LO_DIFERIDO),
    ).toBeInTheDocument();
    expect(leccionHecha).toHaveBeenCalledWith(0);
    expect(avance().lecciones?.[PRIMERA]).toBe(1);

    await userEvent.click(screen.getByRole('button', { name: 'Seguir con Practica' }));
    expect(await screen.findByText('Lección 1')).toBeInTheDocument();
  });

  it('la tercera cierra la unidad con su cadencia, y lleva a la siguiente', async () => {
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({ ...EMPTY_PROGRESS, lecciones: { [PRIMERA]: 2 } }),
    );
    pintar();
    expect(await screen.findByText('Lección 2', {}, LO_DIFERIDO)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Acabarla' }));

    expect(
      await screen.findByRole('heading', { name: 'Unidad cerrada' }, LO_DIFERIDO),
    ).toBeInTheDocument();
    expect(unidadCerrada).toHaveBeenCalledWith(0);
    expect(avance().done).toContain(PRIMERA);

    await userEvent.click(screen.getByRole('button', { name: 'Siguiente unidad' }));
    expect(empujar).toHaveBeenCalledWith(`/aprender/${UNIT_ORDER[1]}`);
  });

  // Con todo el temario abierto hecho, la siguiente es el camino.
  it('sin siguiente, el camino', async () => {
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({ ...EMPTY_PROGRESS, done: UNIT_ORDER.slice(1), lecciones: { [PRIMERA]: 2 } }),
    );
    pintar();
    await userEvent.click(await screen.findByRole('button', { name: 'Acabarla' }, LO_DIFERIDO));
    await userEvent.click(
      await screen.findByRole('button', { name: 'Siguiente unidad' }, LO_DIFERIDO),
    );
    expect(empujar).toHaveBeenCalledWith('/aprender');
  });

  // Rehacer una ya hecha no suma, pero se dice que está hecha y suena.
  it('repetida no suma, pero se celebra', async () => {
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({ ...EMPTY_PROGRESS, done: [PRIMERA] }),
    );
    pintar();
    await userEvent.click(await screen.findByRole('button', { name: 'Acabarla' }, LO_DIFERIDO));

    expect(await screen.findByText('Ya la tenías', {}, LO_DIFERIDO)).toBeInTheDocument();
    expect(leccionHecha).toHaveBeenCalled();
  });

  // Saltar lo de la guitarra deja la lección pendiente: ni se apunta ni suena.
  it('a medias no se apunta, y se puede repetir', async () => {
    pintar();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Acabarla sin guitarra' }, LO_DIFERIDO),
    );

    expect(
      await screen.findByRole('heading', { name: 'Lección a medias' }, LO_DIFERIDO),
    ).toBeInTheDocument();
    expect(leccionHecha).not.toHaveBeenCalled();
    expect(avance().lecciones?.[PRIMERA]).toBeUndefined();

    await userEvent.click(screen.getByRole('button', { name: 'Repetirla' }));
    expect(await screen.findByText('Lección 0')).toBeInTheDocument();
  });
});

describe('lo que se falla', () => {
  it('con plan va a la cola del repaso', async () => {
    pintar(PRO);
    await userEvent.click(await screen.findByRole('button', { name: 'Fallar una' }, LO_DIFERIDO));
    expect(avance().review).toHaveLength(1);
  });

  // Sin plan también: queda en este navegador y espera en el repaso, que es lo
  // que se cobra. Antes no se apuntaba y quien pagaba después empezaba de cero.
  it('sin plan se apunta igual', async () => {
    pintar();
    await userEvent.click(await screen.findByRole('button', { name: 'Fallar una' }, LO_DIFERIDO));
    expect(avance().review).toHaveLength(1);
  });
});
