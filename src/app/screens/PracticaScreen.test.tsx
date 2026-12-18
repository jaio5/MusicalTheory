// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import {
  COURSES,
  EMPTY_PROGRESS,
  findUnit,
  lessonNotes,
  REVIEW_XP,
  UNIT_ORDER,
  type Exercise,
} from '@core/music';
import { AccountProvider } from '@state/account';
import { today } from '@state/hoy';

import { PracticaScreen } from './PracticaScreen';

const empujar = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: empujar }),
  usePathname: () => '/aprender/practica',
}));

vi.mock('@state/avisos-sonoros', () => ({
  useAvisosSonoros: () => ({
    acierto: vi.fn(async () => true),
    leccionHecha: vi.fn(async () => true),
    unidadCerrada: vi.fn(async () => true),
  }),
}));

/**
 * La práctica del día, gratis con lo hecho, y el repaso de un curso
 * (adr/0162): cinco minutos que se construyen solos, hechos como una lección.
 */

const CON_PLAN: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 20,
  aiLeftMonth: 300,
};

const PRIMERO = COURSES.find((curso) => curso.id === 'elemental-1')!;

/** Unidades de teoría del primer curso: la práctica con ellas solo lee y elige. */
const TEORIA_DE_1 = PRIMERO.units.filter((unit) => unit.kind === 'theory').map((unit) => unit.id);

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

function guardar(done: readonly string[], review: readonly object[] = []) {
  localStorage.setItem(
    'caos-ordenado:aprender',
    JSON.stringify({ ...EMPTY_PROGRESS, done, review }),
  );
}

function pintar(account: Account = ANONYMOUS, cursoId: string | null = null, soloOido = false) {
  return render(
    <AccountProvider account={account} accounts>
      <PracticaScreen cursoId={cursoId} soloOido={soloOido} />
    </AccountProvider>,
  );
}

/** Contesta bien todo lo que quede, paso a paso. */
async function contestarTodo() {
  for (let vez = 0; vez < 10; vez += 1) {
    const titulo = screen.queryByRole('heading', { level: 2 });
    const una = DE_TEORIA.find((esta) => esta.pregunta.prompt === titulo?.textContent);
    if (una === undefined) {
      return;
    }
    const grupo = screen.getByRole('group', { name: una.pregunta.prompt });
    const buena = una.pregunta.choices.find((opcion) => opcion.correct)!.text;
    await userEvent.click(within(grupo).getByRole('button', { name: buena }));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  }
}

beforeEach(() => {
  localStorage.clear();
  empujar.mockReset();
});

describe('la práctica del día', () => {
  it('sin nada hecho, un vacío honesto con la salida al camino', () => {
    pintar();

    expect(screen.getByRole('heading', { name: 'Práctica del día' })).toBeInTheDocument();
    expect(screen.getByText('Todavía no hay con qué practicar')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al camino' })).toHaveAttribute('href', '/aprender');
  });

  it('gratis con lo hecho: dice qué lleva, se hace y cuenta como un repaso', async () => {
    guardar(TEORIA_DE_1);
    pintar();

    expect(screen.getByText(/pasos: /)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Da ${REVIEW_XP} XP`))).toBeInTheDocument();
    expect(screen.queryByText(/de tu repaso/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await contestarTodo();

    expect(await screen.findByRole('heading', { name: 'Práctica hecha' })).toBeInTheDocument();
    expect(screen.getByText(`+${REVIEW_XP} XP`)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Volver al camino' }));
    expect(empujar).toHaveBeenCalledWith('/aprender');
  });

  it('se puede dejar a medias', async () => {
    guardar(TEORIA_DE_1);
    pintar();

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(empujar).toHaveBeenCalledWith('/aprender');
  });

  it('con plan, la cola va delante y su fallo y su acierto se apuntan', async () => {
    const { unitId, index } = DE_TEORIA[0]!;
    guardar([], [{ unitId, index, seenOn: today(), hits: 0 }]);
    pintar(CON_PLAN);

    expect(screen.getByText(/Delante, 1 pregunta de tu repaso/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    // Fallada primero: se apunta el fallo, vuelve al final y se acierta.
    const { pregunta } = DE_TEORIA[0]!;
    const mala = pregunta.choices.find((opcion) => !opcion.correct)!.text;
    await userEvent.click(
      within(screen.getByRole('group', { name: pregunta.prompt })).getByRole('button', {
        name: mala,
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await contestarTodo();

    await screen.findByRole('heading', { name: 'Práctica hecha' });
    const guardado = JSON.parse(localStorage.getItem('caos-ordenado:aprender')!);
    expect(guardado.review[0]).toMatchObject({ unitId, index, hits: 1 });
  });

  it('dice cuántas de la cola van delante, en plural', () => {
    guardar(
      [],
      DE_TEORIA.slice(0, 2).map(({ unitId, index }) => ({
        unitId,
        index,
        seenOn: today(),
        hits: 0,
      })),
    );
    pintar(CON_PLAN);

    expect(screen.getByText(/Delante, 2 preguntas de tu repaso/)).toBeInTheDocument();
  });

  it('sin plan, la cola guardada no entra', () => {
    const { unitId, index } = DE_TEORIA[0]!;
    guardar([], [{ unitId, index, seenOn: today(), hits: 0 }]);
    pintar();

    expect(screen.getByText('Todavía no hay con qué practicar')).toBeInTheDocument();
  });
});

/** Solo escuchar (adr/0217): con las unidades de oído hechas, y cuenta igual. */
describe('la práctica de oído', () => {
  const DE_OIDO = UNIT_ORDER.filter((id) => findUnit(id)!.unit.kind === 'ear');

  it('desde la del día se llega con «Solo oído»', () => {
    guardar(TEORIA_DE_1);
    pintar();

    expect(screen.getByRole('link', { name: 'Solo oído' })).toHaveAttribute(
      'href',
      '/aprender/practica?solo=oido',
    );
  });

  it('sin oído hecho lo dice, aunque haya teoría', () => {
    guardar(TEORIA_DE_1);
    pintar(ANONYMOUS, null, true);

    expect(screen.getByRole('heading', { name: 'Práctica de oído' })).toBeInTheDocument();
    expect(screen.getByText('Todavía no hay oído con qué practicar')).toBeInTheDocument();
    expect(screen.getByText(/unidades de oído que termines/)).toBeInTheDocument();
  });

  it('solo lleva oído, sin la cola ni el curso, y «Otra distinta» saca otra', async () => {
    const [unitId, index] = [TEORIA_DE_1[0]!, 0];
    guardar(
      [...TEORIA_DE_1, ...DE_OIDO],
      [{ unitId, index, due: '2000-01-01', interval: 1, streak: 0 }],
    );
    pintar(CON_PLAN, PRIMERO.id, true);

    const resumen = () => screen.getByText(/pasos: /).textContent;
    expect(resumen()).toBe('8 pasos: 8 de oído.');
    expect(screen.queryByText(/de tu repaso/)).toBeNull();
    expect(screen.getByText(/Solo de oído: elegir o escribir lo que suena\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'La práctica del día' })).toHaveAttribute(
      'href',
      '/aprender/practica',
    );
    expect(screen.queryByRole('link', { name: 'Solo oído' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Otra distinta' }));
    expect(resumen()).toBe('8 pasos: 8 de oído.');

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    expect(screen.getByRole('button', { name: 'Escuchar' })).toBeInTheDocument();
  });
  it('con oído de dos familias deja elegir, y lo elegido cambia la práctica', async () => {
    guardar([...TEORIA_DE_1, 'e1-oido-ritmo', 'e2-repaso']);
    pintar(ANONYMOUS, null, true);

    const grupo = screen.getByRole('group', { name: 'Qué practicar' });
    expect(
      within(grupo)
        .getAllByRole('button')
        .map((boton) => boton.textContent),
    ).toEqual(['Todo', 'Ritmo', 'Acordes']);
    expect(within(grupo).getByRole('button', { name: 'Todo' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const todo = screen.getByText(/pasos: /).textContent;

    await userEvent.click(within(grupo).getByRole('button', { name: 'Ritmo' }));
    expect(within(grupo).getByRole('button', { name: 'Ritmo' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(/pasos: /).textContent).not.toBe(todo);

    await userEvent.click(within(grupo).getByRole('button', { name: 'Todo' }));
    expect(screen.getByText(/pasos: /).textContent).toBe(todo);
  });

  it('con oído de una sola familia no hay qué elegir', () => {
    guardar([...TEORIA_DE_1, 'e1-oido-ritmo']);
    pintar(ANONYMOUS, null, true);

    expect(screen.queryByRole('group', { name: 'Qué practicar' })).toBeNull();
  });
});

describe('el repaso del curso', () => {
  it('solo con lo de ese curso, sin la cola, y sin examinar a nadie', () => {
    const { unitId, index } = DE_TEORIA[0]!;
    guardar(TEORIA_DE_1, [{ unitId, index, seenOn: today(), hits: 0 }]);
    pintar(CON_PLAN, PRIMERO.id);

    expect(screen.getByRole('heading', { name: 'Repaso del curso' })).toBeInTheDocument();
    expect(screen.getByText(`1º de Elemental · ${PRIMERO.title}`)).toBeInTheDocument();
    expect(screen.getByText(/No examina ni coloca/)).toBeInTheDocument();
    expect(screen.queryByText(/de tu repaso/)).toBeNull();
  });

  it('sin nada hecho del curso se dice cuál', () => {
    pintar(ANONYMOUS, 'elemental-2');

    expect(screen.getByText('Nada hecho de 2º de Elemental todavía')).toBeInTheDocument();
  });

  it('del Profesional lo dice también', () => {
    const profesional = COURSES.find((curso) => curso.grade === 'profesional')!;
    pintar(ANONYMOUS, profesional.id);

    expect(
      screen.getByText(`Nada hecho de ${profesional.year}º de Profesional todavía`),
    ).toBeInTheDocument();
  });

  it('con un curso que no existe, la práctica del día de siempre', () => {
    pintar(ANONYMOUS, 'no-existe');

    expect(screen.getByRole('heading', { name: 'Práctica del día' })).toBeInTheDocument();
  });

  it('acabado, su final lo dice', async () => {
    guardar(TEORIA_DE_1);
    pintar(ANONYMOUS, PRIMERO.id);

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await contestarTodo();
    expect(
      await screen.findByRole('heading', { name: 'Repaso del curso hecho' }),
    ).toBeInTheDocument();
  });
});
