// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import type * as Musica from '@core/music';
import {
  COURSES,
  EMPTY_PROGRESS,
  findUnit,
  leccionesDeLaUnidad,
  lessonNotes,
  pitchClassFromName,
  UNIT_ORDER,
} from '@core/music';
import { AccountProvider } from '@state/account';
import { useSessionStore } from '@state/session-store';

import { UnitScreen } from './UnitScreen';

// La lección llega en diferido (adr/0120), y la primera vez que se pide en este
// fichero paga transformar sus piezas: con la suite entera en paralelo pasa del
// segundo que `findBy` espera de serie. Es carga, no reloj.
const LO_DIFERIDO = { timeout: 5_000 };

/** La primera unidad de un curso del Profesional. */
function primeraDelProfesional(): string {
  return COURSES.find((course) => course.grade === 'profesional')!.units[0]!.id;
}

const empujar = vi.fn();

/**
 * La lección llega aparte (adr/0199), y llega de verdad. Lo que se finge es la
 * caché: cada test empieza sin ninguna llegada, como una pestaña recién abierta,
 * y puede hacer que el viaje falle (`fallar`).
 */
const lecciones = vi.hoisted(() => ({
  fallar: false,
  pedidas: [] as string[],
  llegadas: new Set<string>(),
}));

vi.mock('@core/music', async (original) => {
  const real = await original<typeof Musica>();
  return {
    ...real,
    leccionYaPedida: (id: Parameters<typeof real.leccionYaPedida>[0]) =>
      lecciones.llegadas.has(id) ? real.leccionYaPedida(id) : undefined,
    pedirLaLeccion: async (id: Parameters<typeof real.pedirLaLeccion>[0]) => {
      lecciones.pedidas.push(id);
      if (lecciones.fallar) {
        throw new Error('sin red');
      }
      const construir = await real.pedirLaLeccion(id);
      lecciones.llegadas.add(id);
      return construir;
    },
  };
});

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: empujar }),
  usePathname: () => '/aprender/e1-grados',
}));

/**
 * Una unidad, a pantalla completa.
 *
 * Los tres «aquí no puedes entrar» son lo que se prueba, porque los tres dicen
 * cosas distintas y el que se equivoque manda a alguien a pagar por algo que ya
 * tiene o le deja mirando una pantalla que no explica nada: la unidad que **no
 * existe** —renombrada o retirada—, la que va **con plan** y la que todavía no
 * ha abierto **el temario**. Confundir las dos últimas es lo peor: cobrar por
 * algo que solo hay que desbloquear terminando la anterior.
 *
 * El avance se lee de `localStorage`, así que empieza vacío en cada test.
 */

const PRO: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 20,
  aiLeftMonth: 300,
};

function pintar(unitId: string, account: Account = ANONYMOUS) {
  return render(
    <AccountProvider account={account} accounts>
      <UnitScreen unitId={unitId} />
    </AccountProvider>,
  );
}

/** La primera unidad del temario: la única abierta sin haber hecho nada. */
const PRIMERA = UNIT_ORDER[0]!;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  empujar.mockReset();
  lecciones.fallar = false;
  lecciones.pedidas = [];
  lecciones.llegadas.clear();
});

describe('la lección, que llega aparte', () => {
  it('mientras llega se dice, y no se enseña una unidad a medias', () => {
    pintar(PRIMERA);
    expect(screen.getByRole('status')).toHaveTextContent('Abriendo la unidad');
    expect(lecciones.pedidas).toEqual(['notas']);
  });

  it('si no llega lo dice, y se puede volver a pedir', async () => {
    lecciones.fallar = true;
    pintar(PRIMERA);

    expect(await screen.findByText('No ha llegado la lección')).toBeInTheDocument();

    lecciones.fallar = false;
    await userEvent.click(screen.getByRole('button', { name: 'Volver a intentarlo' }));
    expect(
      await screen.findByRole('list', { name: 'Lecciones de la unidad' }, LO_DIFERIDO),
    ).toBeInTheDocument();
    expect(lecciones.pedidas).toEqual(['notas', 'notas']);
  });

  it('una unidad cerrada no la pide', () => {
    pintar(primeraDelProfesional());
    expect(lecciones.pedidas).toEqual([]);
  });
});

describe('cuando no se puede entrar', () => {
  it('una unidad que ya no existe se dice, y se manda al camino', () => {
    // Pasa al renombrar o retirar algo del temario con un enlace guardado.
    pintar('una-que-no-existe');

    expect(screen.getByRole('heading', { name: /no existe/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Camino/ })).toHaveAttribute('href', '/aprender');
  });

  it('una del Profesional sin plan enseña el candado y dice que el Elemental es gratis', () => {
    // Por el grado de su curso y no por la letra del id: `p6-armonica` vive en el
    // Elemental, y el id no dice el curso.
    const profesional = primeraDelProfesional();

    pintar(profesional);

    expect(screen.getAllByText(/Grado Profesional/).length).toBeGreaterThan(0);
    expect(screen.getByText(/del Elemental son gratis/)).toBeInTheDocument();
  });

  it('una que el temario aun no ha abierto no ofrece pagar: se abre terminando la anterior', () => {
    // Es la distinción que importa. Enseñar aquí un candado de plan sería cobrar
    // por algo que ya se tiene.
    const segunda = UNIT_ORDER[1]!;

    pintar(segunda, PRO);

    expect(screen.getByText(/Se abre al terminar la anterior/)).toBeInTheDocument();
    expect(screen.queryAllByText(/Grado Profesional/)).toHaveLength(0);
  });

  // Y no se queda en explicarlo: ofrece la que toca, que es la primera.
  it('la cerrada ofrece ir a la que toca y cambiar el punto de partida', () => {
    pintar(UNIT_ORDER[1]!, PRO);

    expect(screen.getByRole('link', { name: 'Ir a la que toca' })).toHaveAttribute(
      'href',
      `/aprender/${PRIMERA}`,
    );
    expect(screen.getByRole('link', { name: 'Cambiar el punto de partida' })).toHaveAttribute(
      'href',
      '/aprender#ajustes',
    );
  });

  it('la que no existe ofrece volver al camino con un boton, no solo con el enlace de arriba', () => {
    pintar('una-que-no-existe');

    expect(screen.getByRole('link', { name: 'Volver al camino' })).toHaveAttribute(
      'href',
      '/aprender',
    );
  });
});

/** El avance con todo lo de antes de una unidad hecho: así queda abierta. */
function abiertaHasta(unitId: string, extra: object = {}): void {
  localStorage.setItem(
    'caos-ordenado:aprender',
    JSON.stringify({
      ...EMPTY_PROGRESS,
      done: UNIT_ORDER.slice(0, UNIT_ORDER.indexOf(unitId)),
      ...extra,
    }),
  );
  useSessionStore.getState().actions.reset();
}

describe('la unidad abierta', () => {
  // El XP no va arriba: es un número que se lee en el camino, al compararlo con
  // los otros (adr/0142). Y arriba solo la ✕ y la barra de la lección.
  it('se abre en su primera lección, con su título, las tres lecciones y la ✕', async () => {
    pintar(PRIMERA);

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: findUnit(PRIMERA)!.unit.title },
        LO_DIFERIDO,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Lecciones de la unidad' })).toHaveTextContent(
      /Aprende.*Practica.*Úsalo/,
    );
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Aprende');
    expect(screen.getByRole('button', { name: 'Cerrar la lección' })).toBeInTheDocument();
    expect(screen.queryByText(/XP$/)).not.toBeInTheDocument();
  });

  /**
   * **Sin tonalidad no la pide**: la primera unidad, la de las notas, se quedaba
   * detrás de una rueda abierta sola a quien venía a aprender qué es una nota. Va
   * en Do mayor hasta que elijas (adr/0109).
   */
  it('sin tonalidad no la pide: va en Do mayor, de partida', async () => {
    pintar(PRIMERA);

    expect(await screen.findByText(/C mayor, de partida/, {}, LO_DIFERIDO)).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Tonalidades para empezar' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
  });

  it('debajo de la rueda dice lo que cambia al elegir otra', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('G'), mode: 'major' });
    pintar(PRIMERA);
    expect(
      await screen.findByText(/las preguntas hablan de otras notas/, {}, LO_DIFERIDO),
    ).toBeInTheDocument();
  });

  // Con una hecha se entra por la que toca; las hechas se pueden rehacer.
  it('se entra por la que toca, y una hecha se puede rehacer', async () => {
    abiertaHasta(PRIMERA, { lecciones: { [PRIMERA]: 1 } });
    pintar(PRIMERA);

    expect(await screen.findByRole('listitem', { current: 'step' }, LO_DIFERIDO)).toHaveTextContent(
      'Practica',
    );
    // La que aún no toca no es un botón.
    expect(screen.queryByRole('button', { name: /Úsalo/ })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: /Aprende, hecha/ }));
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Aprende');
  });

  // Con la unidad hecha, se entra por la primera y las tres se pueden rehacer.
  it('hecha, se entra por la primera', async () => {
    abiertaHasta(UNIT_ORDER[1]!);
    pintar(PRIMERA);

    expect(await screen.findByRole('listitem', { current: 'step' }, LO_DIFERIDO)).toHaveTextContent(
      'Aprende',
    );
    expect(screen.getByRole('button', { name: /Úsalo, hecha/ })).toBeInTheDocument();
  });

  // Recargar a mitad vuelve al mismo paso de la misma lección (adr/0123).
  it('se retoma por donde iba', async () => {
    abiertaHasta(PRIMERA, { lecciones: { [PRIMERA]: 1 } });
    sessionStorage.setItem(
      `caos-ordenado:leccion:${PRIMERA}`,
      JSON.stringify({ leccion: 0, paso: 2, pendientes: [], fallada: 0 }),
    );
    pintar(PRIMERA);

    const aprende = leccionesDeLaUnidad(findUnit(PRIMERA)!.unit, 0, 'major', lessonNotes)[0];
    expect(await screen.findByRole('listitem', { current: 'step' }, LO_DIFERIDO)).toHaveTextContent(
      'Aprende',
    );
    expect(screen.getByRole('progressbar', { name: 'Avance de la lección' })).toHaveAttribute(
      'aria-valuetext',
      `Paso 3 de ${aprende.pasos.length}`,
    );
  });

  // Lo guardado de una lección que todavía no toca no se aplica.
  it('lo guardado de una lección que no toca no se aplica', async () => {
    sessionStorage.setItem(
      `caos-ordenado:leccion:${PRIMERA}`,
      JSON.stringify({ leccion: 2, paso: 2, pendientes: [], fallada: 0 }),
    );
    pintar(PRIMERA);

    expect(await screen.findByRole('listitem', { current: 'step' }, LO_DIFERIDO)).toHaveTextContent(
      'Aprende',
    );
    expect(screen.getByRole('progressbar', { name: 'Avance de la lección' })).toHaveAttribute(
      'aria-valuetext',
      expect.stringMatching(/^Paso 1 de/),
    );
  });
});

/**
 * **La barra, solo donde la unidad escribe en tonalidad** (adr/0146). En un
 * dictado rítmico decía «C mayor» de algo que no cambia con ella.
 */
describe('dónde sale la barra de tonalidad', () => {
  it('en la teoría del ritmo no sale', async () => {
    abiertaHasta('e1-ritmo');
    pintar('e1-ritmo');

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: findUnit('e1-ritmo')!.unit.title },
        LO_DIFERIDO,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Tonalidad:/)).not.toBeInTheDocument();
  });

  it('en el oído de grados sí, y dice que suena en otra', async () => {
    abiertaHasta('e1-oido');
    pintar('e1-oido');

    expect(await screen.findByText(/suena en otra/, {}, LO_DIFERIDO)).toBeInTheDocument();
  });

  it('en la de tocar, que se toca desde otra tónica', async () => {
    abiertaHasta('e1-escala');
    pintar('e1-escala');

    expect(
      await screen.findByText(/se toca desde otra tónica/, {}, LO_DIFERIDO),
    ).toBeInTheDocument();
  });
});

/**
 * La rueda abierta tapa la lección, y lo tapado no puede recibir el foco: el
 * tabulador caía en botones que no se veían (WCAG 2.4.11).
 */
describe('lo que tapa la rueda', () => {
  it('abierta a mano la tapa y la apaga, y al cerrarla vuelve a responder', async () => {
    pintar(PRIMERA);
    await screen.findByText(/Tonalidad:/, {}, LO_DIFERIDO);
    const detalles = document.querySelector('details')!;
    expect(document.querySelector('[inert]')).toBeNull();

    detalles.open = true;
    detalles.dispatchEvent(new Event('toggle'));
    await waitFor(() => expect(document.querySelector('[inert]')).not.toBeNull());

    detalles.open = false;
    detalles.dispatchEvent(new Event('toggle'));
    await waitFor(() => expect(document.querySelector('[inert]')).toBeNull());
  });
});
