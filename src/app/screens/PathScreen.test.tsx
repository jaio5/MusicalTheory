// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import { COURSES, EMPTY_PROGRESS, findUnit, pitchClassFromName, UNIT_ORDER } from '@core/music';
import { enLetraAlEmpezar } from '@features/learn';
import { AccountProvider } from '@state/account';
import { CLAVE_RECORRIDO, SIN_EMPEZAR, estadoDelRecorrido } from '@state/recorrido';
import { useSessionStore } from '@state/session-store';

import { PathScreen } from './PathScreen';

const empujar = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: empujar }),
  usePathname: () => '/aprender',
}));

/**
 * El fallo que tuvo: al pulsar el muñeco en el camino desaparecía en vez de
 * abrirse. Se prueba **dentro de la pantalla entera** y no con el muñeco suelto,
 * porque suelto ya funcionaba: lo que fallaba era la combinación.
 */
describe('El profesor dentro del camino', () => {
  it('al pulsarlo se queda y abre el formulario', async () => {
    // El formulario solo existe con cuenta y con tonalidad: sin ellas el globo
    // ofrece entrar o elegir, y no es lo que se vigila aquí.
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(
      <AccountProvider account={PRO} accounts>
        <PathScreen />
      </AccountProvider>,
    );

    const muñeco = screen.getByRole('button', { name: /preguntarle al profesor/i });
    await userEvent.click(muñeco);

    expect(screen.getByRole('button', { name: /cerrar el profesor/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/pregunta lo que quieras/i)).toBeInTheDocument();
  });

  // A 390 tapaba el final de «El pentagrama y las claves». Por debajo de `lg`
  // no flota sobre el camino: al profesor se llega por la barra (adr/0284).
  it('solo flota desde lg', () => {
    render(
      <AccountProvider account={PRO} accounts>
        <PathScreen />
      </AccountProvider>,
    );

    const muñeco = screen.getByRole('button', { name: /preguntarle al profesor/i });

    expect(muñeco.closest('.max-lg\\:hidden')).not.toBeNull();
  });
});

/**
 * Lo que se lee al abrir el camino.
 *
 * El botón de seguir vive en el nodo de «aquí», y encima del camino solo va la
 * barra del día (adr/0165). Cuando no queda nada abierto por delante hay que
 * decir por qué, que son dos motivos distintos —el temario se acabó, o lo que
 * viene va con plan— y solo uno de ellos se arregla pagando.
 */

const UNIDAD = findUnit(UNIT_ORDER[0]!)!;
const DE_TOCAR = UNIT_ORDER.find((id) => findUnit(id)?.unit.kind === 'play')!;

const PRO: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 20,
  aiLeftMonth: 300,
};

function pintar(account: Account = ANONYMOUS) {
  return render(
    <AccountProvider account={account} accounts>
      <PathScreen />
    </AccountProvider>,
  );
}

/**
 * Lo de la hoja del día. En un teléfono es un `popover` cerrado y en ancho la
 * columna de la izquierda; jsdom no lee las clases de `lg` y la deja escondida
 * como el navegador la deja en un teléfono, así que se busca también lo oculto.
 */
const OCULTO = { hidden: true } as const;

/** El día de hoy como lo guarda el avance, para fingir lo hecho hoy. */
function hoy(): string {
  const ahora = new Date();
  return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(
    ahora.getDate(),
  ).padStart(2, '0')}`;
}

describe('lo que se pulsa nueve de cada diez veces', () => {
  beforeEach(() => {
    localStorage.clear();
    empujar.mockReset();
  });

  it('el botón de seguir, en el nodo de «aquí», lleva a la siguiente unidad abierta', async () => {
    pintar();

    const aqui = document.querySelector<HTMLElement>('[data-tour="aprender-hoy"]')!;
    await userEvent.click(within(aqui).getByRole('button', { name: 'Empezar' }));

    expect(empujar).toHaveBeenCalledWith(`/aprender/${UNIT_ORDER[0]!}`);
  });

  it('sin plan, al acabar el Elemental lo siguiente es el Profesional', () => {
    const elemental = UNIT_ORDER.filter((id) => findUnit(id)?.course.grade === 'elemental');
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({ ...EMPTY_PROGRESS, done: elemental }),
    );

    pintar();

    expect(screen.getByText(/No queda nada abierto por delante/)).toBeInTheDocument();
    expect(screen.getByText(/Lo siguiente es el Grado Profesional/)).toBeInTheDocument();
  });

  it('con el temario entero hecho no se ofrece nada que comprar', () => {
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({ ...EMPTY_PROGRESS, done: [...UNIT_ORDER] }),
    );

    pintar(PRO);

    expect(screen.getByText(/Has terminado el temario/)).toBeInTheDocument();
    expect(screen.queryByText(/Lo siguiente es el Grado Profesional/)).not.toBeInTheDocument();
  });

  it('el camino entero esta a la vista, no solo la siguiente', () => {
    pintar();

    expect(screen.getByRole('heading', { name: /Aprender/ })).toBeInTheDocument();
    expect(screen.getAllByRole('button').length).toBeGreaterThan(UNIT_ORDER.length / 2);
  });

  // Encima del camino solo va la cabecera, con el día en una píldora: lo demás
  // está en sus dos hojas, que se abren al pedirlas en todos los anchos (adr/0203).
  it('encima del camino, solo la cabecera con la píldora del día', () => {
    pintar();

    const barra = screen.getByRole('button', { name: /Tu día$/ });
    const camino = screen.getByRole('region', { name: 'Grado Elemental' });
    expect(barra.compareDocumentPosition(camino) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(barra).not.toHaveClass('lg:hidden');
    expect(document.querySelector('[data-tour="aprender-dia"]')).toContainElement(barra);
    // En la misma franja que el título, no en una propia.
    expect(screen.getByRole('heading', { level: 1 }).parentElement).toContainElement(barra);
    // Y la hoja ya no es una columna: es un `popover` también en ancho.
    expect(document.querySelector('section[aria-label="Tu día"]')).not.toHaveClass('lg:static');
  });
});

describe('moverse por el camino', () => {
  beforeEach(() => {
    localStorage.clear();
    empujar.mockReset();
  });

  it('pulsar una unidad abierta lleva a su direccion', async () => {
    pintar();

    await userEvent.click(
      screen.getByRole('button', { name: new RegExp(`^${UNIDAD.unit.title}`, 'i') }),
    );

    expect(empujar).toHaveBeenCalledWith(`/aprender/${UNIT_ORDER[0]!}`);
  });

  it('el repaso de un curso lleva a la práctica de ese curso', async () => {
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({ ...EMPTY_PROGRESS, done: [UNIT_ORDER[0]!] }),
    );
    pintar();

    await userEvent.click(
      screen.getByRole('button', { name: /^Repaso del curso, 1º de Elemental$/ }),
    );

    expect(empujar).toHaveBeenCalledWith(`/aprender/practica?curso=${COURSES[0]!.id}`);
  });

  it('al final del Elemental está el simulacro de acceso, abierto aunque no hayas hecho nada', async () => {
    pintar();

    expect(screen.getByText(/Es una práctica: no te coloca ni cierra nada/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el simulacro' }));

    expect(empujar).toHaveBeenCalledWith('/aprender/simulacro');
  });

  it('con plan y algo pendiente, la hoja del día ofrece repasar', async () => {
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({
        ...EMPTY_PROGRESS,
        review: [{ unitId: DE_TOCAR, index: 0, seenOn: hoy(), hits: 0 }],
      }),
    );

    pintar(PRO);

    expect(screen.getByRole('button', { name: /1 para repasar/ })).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /Tienes una pregunta para repasar/, ...OCULTO }),
    );

    expect(empujar).toHaveBeenCalledWith('/aprender/repaso');
  });

  it('sin plan, lo pendiente no se anuncia ni se ofrece', () => {
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({
        ...EMPTY_PROGRESS,
        review: [{ unitId: DE_TOCAR, index: 0, seenOn: hoy(), hits: 0 }],
      }),
    );

    pintar();

    expect(
      screen.queryByRole('button', { name: /Tienes .* para repasar|\d para repasar/, ...OCULTO }),
    ).not.toBeInTheDocument();
  });

  it('con algo hecho, la práctica del día está a mano', async () => {
    localStorage.setItem(
      'caos-ordenado:aprender',
      JSON.stringify({ ...EMPTY_PROGRESS, done: [UNIT_ORDER[0]!] }),
    );
    pintar();

    await userEvent.click(screen.getByRole('button', { name: 'Práctica del día', ...OCULTO }));

    expect(empujar).toHaveBeenCalledWith('/aprender/practica');
  });

  it('sin nada hecho no hay práctica que ofrecer', () => {
    pintar();

    expect(
      screen.queryByRole('button', { name: 'Práctica del día', ...OCULTO }),
    ).not.toBeInTheDocument();
  });

  it('el punto de partida se puede mover desde aqui', async () => {
    pintar(PRO);

    await userEvent.selectOptions(screen.getByRole('combobox', OCULTO), 'elemental-2');

    expect(JSON.parse(localStorage.getItem('caos-ordenado:aprender')!).startCourse).toBe(
      'elemental-2',
    );
  });

  it('la meta se elige en la hoja y se guarda en el avance', async () => {
    pintar();

    await userEvent.click(screen.getByRole('button', { name: /^Intensa/, ...OCULTO }));

    expect(JSON.parse(localStorage.getItem('caos-ordenado:aprender')!).metaDiaria).toBe(60);
    expect(screen.getByRole('button', { name: /de 60 XP/ })).toBeInTheDocument();
  });
});

describe('lo que se lee y se alcanza con el teclado', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('las medallas van plegadas, una sola vez, y dicen cuántas llevas', () => {
    pintar();

    const resumenes = [...document.querySelectorAll('summary')].filter((resumen) =>
      resumen.textContent?.startsWith('Medallas'),
    );
    expect(resumenes).toHaveLength(1);
    expect(resumenes[0]).toHaveTextContent('Medallas · 0 de 15');
    expect(resumenes[0]!.closest('details')).not.toHaveAttribute('open');
  });

  it('volver a ver el recorrido es un enlace de texto, en los ajustes', () => {
    pintar();

    const recorrido = screen.getByRole('button', { name: 'Ver otra vez el recorrido', ...OCULTO });
    expect(recorrido).toHaveClass('underline', 'min-h-tap');
    expect(recorrido).not.toHaveClass('border');
    expect(document.querySelector('section[aria-label="Ajustes"]')).toContainElement(recorrido);
  });
});

describe('volver a ver el recorrido', () => {
  it('el botón lo vuelve a poner en marcha desde el principio', async () => {
    localStorage.setItem(CLAVE_RECORRIDO, 'visto');
    pintar();

    await userEvent.click(
      screen.getByRole('button', { name: 'Ver otra vez el recorrido', ...OCULTO }),
    );

    expect(estadoDelRecorrido()).toEqual(SIN_EMPEZAR);
  });
});

describe('lo que dice la cabecera', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('cuenta los cursos del temario, no un número escrito', () => {
    pintar();

    expect(
      screen.getByText(`${enLetraAlEmpezar(COURSES.length)} cursos, y empiezas por donde quieras.`),
    ).toBeInTheDocument();
  });
});
