// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import { EMPTY_PROGRESS, findUnit, lessonNotes, UNIT_ORDER, type Exercise } from '@core/music';
import { AccountProvider } from '@state/account';
import { today } from '@state/hoy';

import { ReviewScreen } from './ReviewScreen';

const empujar = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: empujar }),
  usePathname: () => '/aprender/repaso',
}));

vi.mock('@state/avisos-sonoros', () => ({
  useAvisosSonoros: () => ({
    acierto: vi.fn(async () => true),
    leccionHecha: vi.fn(async () => true),
    unidadCerrada: vi.fn(async () => true),
  }),
}));

/**
 * El repaso.
 *
 * Una sesión con principio y final, como una lección: se ve qué vuelve hoy, se
 * empieza, se contesta con la hoja de respuesta y se cuenta lo ganado. **Ya no
 * pide tonalidad** (adr/0109): va en la de partida.
 *
 * Sin plan, lo que se prueba con más cuidado es el candado, y **que diga la
 * verdad**: sin plan lo fallado se apunta y espera, y la práctica del día es gratis.
 */

const CON_PLAN: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 20,
  aiLeftMonth: 300,
};

/** Las preguntas de teoría del temario en Do mayor, con su sitio. */
const DE_TEORIA: ReadonlyArray<{ unitId: string; index: number; pregunta: Exercise }> =
  UNIT_ORDER.flatMap((unitId) => {
    const unit = findUnit(unitId)!.unit;
    return unit.kind === 'theory'
      ? lessonNotes(unit.lesson, 0, 'major').exercises.map((pregunta, index) => ({
          unitId,
          index,
          pregunta,
        }))
      : [];
  });

/** Guarda una cola con las `n` primeras preguntas de teoría, falladas en `dia`. */
function conCola(n: number, dia = today()) {
  localStorage.setItem(
    'caos-ordenado:aprender',
    JSON.stringify({
      ...EMPTY_PROGRESS,
      review: DE_TEORIA.slice(0, n).map(({ unitId, index }) => ({
        unitId,
        index,
        seenOn: dia,
        hits: 0,
      })),
    }),
  );
}

function pintar(account: Account = ANONYMOUS) {
  return render(
    <AccountProvider account={account} accounts>
      <ReviewScreen />
    </AccountProvider>,
  );
}

/** Contesta bien la pregunta que haya en pantalla y sigue. */
async function contestarBien() {
  const enunciado = screen.getByRole('heading', { level: 2 }).textContent!;
  const { pregunta } = DE_TEORIA.find((una) => una.pregunta.prompt === enunciado)!;
  const grupo = screen.getByRole('group', { name: enunciado });
  const buena = pregunta.choices.find((una) => una.correct)!.text;
  await userEvent.click(within(grupo).getByRole('button', { name: buena }));
  await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
}

beforeEach(() => {
  localStorage.clear();
  empujar.mockReset();
});

/**
 * El temario se reescribe y la cola guardada en el navegador no: lo fallado en una
 * pregunta que su lección ya no tiene contaba como pendiente para siempre. Al
 * entrar aquí se suelta, y lo guardado queda limpio.
 */
describe('lo que ya no se puede preguntar', () => {
  const guardada = () =>
    (
      JSON.parse(localStorage.getItem('caos-ordenado:aprender')!) as {
        review: { unitId: string; index: number }[];
      }
    ).review.map((item) => item.index);

  it('se suelta de la cola al entrar, y lo vivo se queda', () => {
    const { unitId } = DE_TEORIA[0]!;
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({
        ...EMPTY_PROGRESS,
        review: [0, 999].map((index) => ({ unitId, index, seenOn: today(), hits: 0 })),
      }),
    );

    pintar(CON_PLAN);

    expect(guardada()).toEqual([0]);
  });

  it('y sin nada muerto no se vuelve a escribir lo guardado', () => {
    conCola(2);
    const escribir = vi.spyOn(Storage.prototype, 'setItem');

    pintar(CON_PLAN);

    expect(escribir).not.toHaveBeenCalledWith('caos-ordenado:aprender', expect.anything());
    escribir.mockRestore();
  });
});

describe('sin plan', () => {
  it('se dice que va con plan, y que sin el lo fallado se apunta y espera', () => {
    pintar();

    expect(screen.getByRole('heading', { name: /va con plan/ })).toBeInTheDocument();
    expect(screen.getByText(/se apunta en este navegador y te espera aquí/)).toBeInTheDocument();
  });

  // La salida gratis: quien llega al candado buscando repasar tiene dónde
  // hacerlo hoy (adr/0162).
  it('ofrece la práctica del día, que es gratis', () => {
    pintar();

    expect(
      screen.getByRole('heading', { name: /Gratis: la práctica del día/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a la práctica del día' })).toHaveAttribute(
      'href',
      '/aprender/practica',
    );
  });

  it('y debajo se cuenta como funciona, en la misma columna', () => {
    pintar();

    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.getByRole('region', { name: 'Cómo funciona el repaso' })).toBeInTheDocument();
  });

  it('la salida es «Ver los planes», sin letra pequeña debajo', () => {
    pintar();

    expect(screen.getByRole('link', { name: 'Ver los planes' })).toHaveAttribute('href', '/planes');
    expect(screen.getByText(/entra en el plan/)).toBeInTheDocument();
  });

  it('dice cuantas hay esperando, en singular y en plural', () => {
    conCola(1, '1970-01-01');
    pintar();
    expect(screen.getByText('hay 1 pregunta')).toBeInTheDocument();

    cleanup();

    conCola(3, '1970-01-01');
    pintar();
    expect(screen.getByText('hay 3 preguntas')).toBeInTheDocument();
  });

  it('y hay vuelta al camino, que es de donde se llega', () => {
    pintar();

    expect(screen.getByRole('link', { name: /Camino/ })).toHaveAttribute('href', '/aprender');
  });
});

describe('con plan', () => {
  it('no pide tonalidad: va en la de partida, con la barra plegada', () => {
    conCola(1);
    pintar(CON_PLAN);

    expect(screen.getByRole('heading', { name: 'Repaso' })).toBeInTheDocument();
    expect(screen.getByText(/de partida/)).toBeInTheDocument();
    expect(screen.queryByText(/Elige una tonalidad/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeInTheDocument();
  });

  it('vacía, la válvula tranquila y la práctica del día como salida', () => {
    pintar(CON_PLAN);

    expect(screen.getByText('Nada que repasar hoy')).toBeInTheDocument();
    expect(screen.getByText(/volverá aquí/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Práctica del día' })).toHaveAttribute(
      'href',
      '/aprender/practica',
    );
    expect(
      screen.getByRole('complementary', { name: 'Lo que acompaña al repaso' }),
    ).toBeInTheDocument();
  });

  it('cuenta lo que vuelve hoy, y se repasa como una lección hasta su final', async () => {
    conCola(1);
    pintar(CON_PLAN);

    expect(screen.getByText('Hoy vuelve 1 pregunta')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Lo que vuelve hoy' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 1 de 1');
    await contestarBien();

    expect(await screen.findByRole('heading', { name: 'Repaso hecho' })).toBeInTheDocument();
    expect(screen.getByText('+10 XP')).toBeInTheDocument();
    // Sin otra tanda, la salida es volver.
    expect(screen.queryByRole('button', { name: /Otra tanda/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Volver al camino' }));

    expect(empujar).toHaveBeenCalledWith('/aprender');
  });

  it('con más de una tanda, al final se ofrece otra', async () => {
    conCola(10);
    pintar(CON_PLAN);

    expect(screen.getByText('Hoy vuelven 10 preguntas')).toBeInTheDocument();
    expect(screen.getByText(/en tandas de 8/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    for (let vez = 0; vez < 8; vez += 1) {
      await contestarBien();
    }

    await userEvent.click(await screen.findByRole('button', { name: 'Otra tanda · 2 más' }));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 1 de 2');

    // Y dejarla a medias lleva al camino, con lo contestado ya guardado.
    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(empujar).toHaveBeenCalledWith('/aprender');
  });
});
