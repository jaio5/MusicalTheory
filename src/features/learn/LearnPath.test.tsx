// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PlanId } from '@core/billing';
import {
  COURSES,
  EMPTY_PROGRESS,
  UNIT_ORDER,
  completeUnit,
  findUnit,
  missQuestion,
  resumenDe,
  startAt,
  type Progress,
} from '@core/music';

import { LearnPath } from './LearnPath';
import { IconoDeUnidad, NOMBRE_DEL_TIPO, cuantasHechas } from './TipoDeUnidad';

/** Un instante cualquiera: el dominio lo pide por parámetro y aquí da igual cuál. */
const CUANDO = '2026-09-24T10:00:00.000Z';

const HOY = '2026-07-29';

const ELEMENTAL = COURSES.filter((course) => course.grade === 'elemental').flatMap((course) =>
  course.units.map((unit) => unit.id),
);

function pintar(progress = EMPTY_PROGRESS, plan: PlanId = 'basico', day: string | null = HOY) {
  const onPick = vi.fn();
  render(<LearnPath progress={progress} plan={plan} day={day} active={null} onPick={onPick} />);
  return onPick;
}

/**
 * El nombre accesible del nodo de una unidad, sacado de su título.
 *
 * Del temario y no escrito a mano: los títulos se reescriben con el temario, y
 * lo que estas pruebas fijan es qué unidad está abierta, no cómo se llama.
 */
function nodo(id: string, cola = ''): RegExp {
  const titulo = findUnit(id)!.unit.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(cola === '' ? `^${titulo}$` : `^${titulo}.*${cola}$`, 'i');
}

/** La primera del Profesional, la que se cobra. */
const PROFESIONAL = COURSES.find((course) => course.grade === 'profesional')!.units[0]!.id;

/** Termina unidades en orden, que es la única forma de que se abran. */
function tras(ids: readonly string[]): Progress {
  return ids.reduce((progress, id) => completeUnit(progress, id, HOY), EMPTY_PROGRESS);
}

describe('El camino del temario', () => {
  it('enseña los dos grados', () => {
    pintar();

    expect(screen.getByRole('region', { name: 'Grado Elemental' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Grado Profesional' })).toBeInTheDocument();
  });

  it('los diez cursos están en pantalla', () => {
    pintar();

    for (const course of COURSES) {
      expect(screen.getByText(course.title)).toBeInTheDocument();
    }
  });

  it('la primera unidad se puede pulsar y las demás no', () => {
    pintar();

    expect(screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!) })).toHaveAttribute(
      'aria-disabled',
      'false',
    );

    const bloqueadas = screen.getAllByRole('button', { name: /bloqueada$/i });
    expect(bloqueadas).toHaveLength(UNIT_ORDER.length - 1);
    for (const boton of bloqueadas) {
      expect(boton).toHaveAttribute('aria-disabled', 'true');
    }
  });

  it('avisa de que se ha pulsado una unidad y dice cuál', () => {
    const onPick = pintar();

    screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!) }).click();

    expect(onPick).toHaveBeenCalledWith(UNIT_ORDER[0]);
  });

  it('una unidad superada se marca y sigue pulsable, para repasarla', () => {
    pintar(tras([UNIT_ORDER[0]!]));

    expect(screen.getByRole('button', { name: /superada$/i })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
  });

  /**
   * Una unidad hecha con preguntas esperando en la cola se marca **agrietada**:
   * sigue estando hecha, pero hay algo que volver a mirar. Sin la marca, la
   * cola de repaso es una lista que nadie relaciona con el camino.
   */
  it('una unidad hecha con algo pendiente sale agrietada', () => {
    const hecha = tras([UNIT_ORDER[0]!]);
    const agrietada = missQuestion(hecha, UNIT_ORDER[0]!, 0, HOY);

    const { container } = render(
      <LearnPath progress={agrietada} plan="basico" day={HOY} active={null} onPick={vi.fn()} />,
    );

    expect(container.querySelectorAll('.border-oxblood-bright').length).toBeGreaterThan(0);
  });

  // Y la que se está haciendo se enciende, para no perderla de vista al volver.
  it('la unidad activa se enciende', () => {
    const { container } = render(
      <LearnPath
        progress={EMPTY_PROGRESS}
        plan="basico"
        day={HOY}
        active={UNIT_ORDER[0]!}
        onPick={vi.fn()}
      />,
    );

    expect(container.querySelectorAll('.halo-latón').length).toBe(1);
  });

  // Sin pastilla de «aquí» ni XP: la siguiente la marca su nodo, más grande
  // (adr/0149).
  it('la siguiente va en el nodo grande, sin pastilla ni XP', () => {
    pintar(tras([UNIT_ORDER[0]!]));

    expect(screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!) })).toHaveClass('h-16');
    expect(screen.queryByText(/^aquí$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\bXP\b/)).not.toBeInTheDocument();
  });

  /**
   * Y dice de qué va, **solo ella**: es la que se va a pulsar. En todas serían
   * cuarenta párrafos y el camino dejaría de leerse como un camino. Solo para
   * quien lo oye: a la vista, a 16 px, la fila crecía por encima del nodo.
   */
  it('la de «aquí» dice de qué va, y queda ligado a su nodo', () => {
    const siguiente = UNIT_ORDER[1]!;
    pintar(tras([UNIT_ORDER[0]!]));
    const resumen = resumenDe(siguiente);

    expect(screen.getByRole('button', { name: nodo(siguiente) })).toHaveAccessibleDescription(
      `${NOMBRE_DEL_TIPO[findUnit(siguiente)!.unit.kind]} ${resumen}`,
    );
    expect(document.getElementById(`${siguiente}-resumen`)).toHaveClass('sr-only');
    // La primera ya está hecha y no lo repite: de ella solo se dice el tipo.
    expect(screen.queryByText(resumenDe(UNIT_ORDER[0]!))).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!, 'superada') }),
    ).toHaveAccessibleDescription(NOMBRE_DEL_TIPO[findUnit(UNIT_ORDER[0]!)!.unit.kind]);
  });
});

/**
 * Los dos candados no se abren igual: uno estudiando y otro pagando. Con el mismo
 * icono, quien va por el cuarto curso del Elemental cree que le falta estudiar
 * cuando lo que le falta es un plan.
 */
describe('Los dos candados', () => {
  it('en gratis, el Profesional se bloquea por plan y no por temario', () => {
    pintar(tras(ELEMENTAL), 'gratis');

    expect(screen.getByRole('button', { name: nodo(PROFESIONAL, 'plan') })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('con plan, esa misma unidad está abierta', () => {
    pintar(tras(ELEMENTAL), 'basico');

    expect(screen.getByRole('button', { name: nodo(PROFESIONAL) })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
  });

  it('lo hecho con plan sigue viéndose hecho al volver a gratis, pero cerrado', () => {
    const pagando = tras([...ELEMENTAL, PROFESIONAL]);
    pintar(pagando, 'gratis');

    const boton = screen.getByRole('button', { name: nodo(PROFESIONAL, 'plan') });
    expect(boton).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('Las unidades agrietadas', () => {
  it('una unidad hecha con preguntas pendientes se marca para repasar', () => {
    const progress = missQuestion(tras([UNIT_ORDER[0]!]), UNIT_ORDER[0]!, 0, HOY);
    pintar(progress);

    expect(screen.getByRole('button', { name: /para repasar$/i })).toBeInTheDocument();
  });

  it('sin día todavía leído no se marca ninguna: no se sabe qué toca hoy', () => {
    const progress = missQuestion(tras([UNIT_ORDER[0]!]), UNIT_ORDER[0]!, 0, HOY);
    pintar(progress, 'basico', null);

    expect(screen.queryByRole('button', { name: /para repasar$/i })).not.toBeInTheDocument();
  });
});

/**
 * Elegir por dónde empezar abre ese curso sin haber hecho nada antes. Es el cambio
 * que hace que quien ya sabe teoría no tenga once unidades de peaje.
 */
describe('El punto de partida', () => {
  it('abre el curso elegido y deja abierto lo anterior', () => {
    pintar(startAt(EMPTY_PROGRESS, 'profesional-1', CUANDO), 'basico');

    expect(screen.getByRole('button', { name: nodo(PROFESIONAL) })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!) })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
  });

  it('lo que va después del punto de partida sigue cerrado', () => {
    pintar(startAt(EMPTY_PROGRESS, 'profesional-1', CUANDO), 'basico');

    expect(
      screen.getByRole('button', {
        name: nodo(UNIT_ORDER[UNIT_ORDER.indexOf(PROFESIONAL) + 1]!, 'bloqueada'),
      }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('sin elegir nada, solo está abierta la primera', () => {
    pintar(EMPTY_PROGRESS, 'basico');

    expect(screen.getAllByRole('button', { name: /bloqueada$/i })).toHaveLength(
      UNIT_ORDER.length - 1,
    );
  });
});

/**
 * Un nodo cerrado no es un botón muerto: al tocarlo dice qué lo abre. En táctil
 * no hay `title`, así que lo único que había era un círculo que no respondía.
 */
describe('Tocar una unidad cerrada', () => {
  it('por temario, dice que se termine la anterior y no navega', () => {
    const onPick = pintar();

    fireEvent.click(screen.getAllByRole('button', { name: /bloqueada$/i })[0]!);

    expect(screen.getByText('Termina la anterior para abrirla.')).toBeInTheDocument();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('por plan, nombra el plan de verdad y enlaza a los planes', () => {
    pintar(tras(ELEMENTAL), 'gratis');

    fireEvent.click(screen.getByRole('button', { name: nodo(PROFESIONAL, 'plan') }));

    expect(screen.getByText(/Se abre con el plan Básico/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver planes' })).toHaveAttribute('href', '/planes');
    // El nombre viejo, que ya no existe, no sale en ninguna parte.
    expect(document.body.innerHTML).not.toContain('Estudiante');
  });

  it('el aviso queda ligado al nodo, y solo hay uno a la vez', () => {
    pintar();
    const [primera, segunda] = screen.getAllByRole('button', { name: /bloqueada$/i });

    fireEvent.click(primera!);
    expect(primera).toHaveAccessibleDescription(/Termina la anterior para abrirla\.$/);

    fireEvent.click(segunda!);
    expect(screen.getAllByText('Termina la anterior para abrirla.')).toHaveLength(1);
    expect(primera).not.toHaveAccessibleDescription(/Termina la anterior/);
  });
});

describe('El sendero', () => {
  // La leyenda de iconos se fue: cada nodo dice su tipo al lado y lo cerrado
  // dice qué lo abre al tocarlo (adr/0149).
  it('sin leyenda de iconos antes del primer curso', () => {
    pintar();

    expect(screen.queryByText('Se abre terminando la anterior')).not.toBeInTheDocument();
    expect(screen.queryByText('Se abre con un plan')).not.toBeInTheDocument();
  });

  /**
   * Los tramos unen de nodo a nodo: cada fila menos la primera de su curso trae
   * uno, y su diagonal cambia de sentido con el zigzag.
   */
  it('hay un tramo entre cada par de nodos de un curso, en los dos sentidos', () => {
    const { container } = render(
      <LearnPath
        progress={EMPTY_PROGRESS}
        plan="basico"
        day={HOY}
        active={null}
        onPick={vi.fn()}
      />,
    );

    const unidades = COURSES.reduce((total, course) => total + course.units.length, 0);
    const lineas = container.querySelectorAll('line');
    expect(lineas).toHaveLength(unidades - COURSES.length);

    const sentidos = new Set(Array.from(lineas, (linea) => linea.getAttribute('x1')));
    expect(sentidos).toEqual(new Set(['0', '1']));
  });

  it('se enciende por donde has pasado, y queda a puntos por donde no', () => {
    const { container } = render(
      <LearnPath
        progress={tras([UNIT_ORDER[0]!])}
        plan="basico"
        day={HOY}
        active={null}
        onPick={vi.fn()}
      />,
    );

    const lineas = Array.from(container.querySelectorAll('line'));
    expect(lineas.some((linea) => linea.getAttribute('class') === 'stroke-brass')).toBe(true);
    expect(lineas.some((linea) => linea.hasAttribute('stroke-dasharray'))).toBe(true);
  });

  it('un tramo con una unidad hecha se pinta macizo', () => {
    const { container } = render(
      <LearnPath
        progress={tras([UNIT_ORDER[0]!, UNIT_ORDER[1]!])}
        plan="basico"
        day={HOY}
        active={null}
        onPick={vi.fn()}
      />,
    );

    expect(container.querySelector('line.stroke-tube')).not.toBeNull();
  });
});

/**
 * Cada nodo era una parada del tabulador —cuarenta y una, casi todas cerradas—
 * y pasar de largo del camino con el teclado era un viaje. Se tabula una vez por
 * curso y se recorre con las flechas, como la rueda de quintas.
 */
describe('el camino con el teclado', () => {
  it('una parada de tabulador por curso, y en el que toca, la unidad que toca', () => {
    pintar();

    const nodos = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-nodo]'));
    const paradas = nodos.filter((nodo) => nodo.tabIndex === 0);
    expect(paradas).toHaveLength(COURSES.length);

    // De lo que se ve —el curso abierto—, una sola: la primera.
    const aLaVista = paradas.filter((nodo) => nodo.closest('details')!.open);
    expect(aLaVista).toHaveLength(1);
    expect(aLaVista[0]).toHaveAccessibleName(nodo(UNIT_ORDER[0]!));
  });

  it('en un curso sin nada que toque, la parada es su primera unidad', () => {
    pintar();

    const segundo = COURSES[1]!;
    expect(
      screen.getByRole('button', { name: nodo(segundo.units[0]!.id, 'bloqueada') }).tabIndex,
    ).toBe(0);
  });

  it('las flechas van de nodo en nodo, también entre cursos abiertos, e Inicio y Fin a los extremos', () => {
    pintar();
    const primera = screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!) });
    primera.focus();

    fireEvent.keyDown(primera, { key: 'ArrowDown' });
    expect(screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!, 'bloqueada') })).toHaveFocus();

    // Se abren todos, para que las flechas puedan pasar de un curso a otro.
    for (const detalles of document.querySelectorAll('details')) {
      detalles.open = true;
    }
    const nodos = document.querySelectorAll('[data-nodo]');
    const ultima = nodos[nodos.length - 1]!;
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(ultima).toHaveFocus();

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(ultima).toHaveFocus();

    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(primera).toHaveFocus();

    fireEvent.keyDown(primera, { key: 'ArrowUp' });
    expect(primera).toHaveFocus();
  });

  it('el último nodo enfocado se queda con la parada, para volver por donde se iba', () => {
    pintar();
    const primera = screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!) });
    primera.focus();
    fireEvent.keyDown(primera, { key: 'ArrowRight' });

    const segunda = screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!, 'bloqueada') });
    expect(segunda).toHaveFocus();
    expect(segunda.tabIndex).toBe(0);
    expect(primera.tabIndex).toBe(-1);
  });

  it('otra tecla, o el foco fuera de un nodo, no mueve nada', () => {
    pintar();
    const primera = screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!) });
    primera.focus();

    fireEvent.keyDown(primera, { key: 'Enter' });
    expect(primera).toHaveFocus();

    primera.blur();
    fireEvent.keyDown(primera, { key: 'ArrowDown' });
    expect(primera).not.toHaveFocus();
  });
});

/**
 * Con el doble de unidades, el camino entero abierto era bajar por sesenta nodos
 * hechos para llegar a tu sitio. Cada curso es un bloque con su cartel y sus
 * unidades plegadas, y abierto va solo el tuyo.
 */
describe('Los cursos, plegados', () => {
  /** El `<details>` de un curso, buscado por su título. */
  function bloque(courseId: string): HTMLDetailsElement {
    const course = COURSES.find((candidato) => candidato.id === courseId)!;
    return screen.getByText(course.title).closest('li')!.querySelector('details')!;
  }

  it('abierto solo el curso de la unidad que toca', () => {
    pintar();

    for (const course of COURSES) {
      expect(bloque(course.id).open, course.id).toBe(course === COURSES[0]);
    }
  });

  it('al terminar un curso, se abre el siguiente', () => {
    pintar(tras(COURSES[0]!.units.map((unit) => unit.id)));

    expect(bloque(COURSES[0]!.id).open).toBe(false);
    expect(bloque(COURSES[1]!.id).open).toBe(true);
  });

  it('la unidad activa manda sobre la de «aquí»', () => {
    const lejos = COURSES[2]!.units[0]!.id;
    render(
      <LearnPath
        progress={EMPTY_PROGRESS}
        plan="basico"
        day={HOY}
        active={lejos}
        onPick={vi.fn()}
      />,
    );

    expect(bloque(COURSES[0]!.id).open).toBe(false);
    expect(bloque(COURSES[2]!.id).open).toBe(true);
  });

  it('sin plan, el curso abierto es el del candado del plan, para que se vea dónde está', () => {
    pintar(tras(ELEMENTAL), 'gratis');

    expect(bloque(findUnit(PROFESIONAL)!.course.id).open).toBe(true);
  });

  // Con `py-8` siempre, cada curso plegado medía 112 px en ancho para una línea.
  it('plegado lleva poco aire, y abierto el de separar su sendero', () => {
    pintar();
    const fila = (course: (typeof COURSES)[number]) =>
      screen.getByText(course.title).closest('li')!;

    expect(fila(COURSES[0]!)).toHaveClass('py-4', '@min-[48rem]:py-8');
    expect(fila(COURSES[1]!)).toHaveClass('py-2');
    expect(fila(COURSES[1]!).className).not.toMatch(/py-8/);
  });

  it('con el temario hecho van todos plegados', () => {
    pintar(tras(UNIT_ORDER));

    for (const course of COURSES) {
      expect(bloque(course.id).open, course.id).toBe(false);
    }
  });

  it('cada curso dice cuántas lleva hechas', () => {
    pintar(tras([UNIT_ORDER[0]!]));

    const primero = COURSES[0]!;
    expect(screen.getByText(`1 de ${primero.units.length} hechas`)).toBeInTheDocument();
    expect(screen.getAllByText(/^0 de \d+ hechas?$/)).toHaveLength(COURSES.length - 1);
  });

  it('un curso terminado lo dice también en su anillo', () => {
    pintar(tras(COURSES[0]!.units.map((unit) => unit.id)));

    expect(
      screen.getByRole('img', { name: `${COURSES[0]!.year}º curso, terminado` }),
    ).toBeInTheDocument();
    const segundo = screen.getByText(COURSES[1]!.title).closest('li')!;
    expect(
      within(segundo).getByRole('img', { name: `${COURSES[1]!.year}º curso` }),
    ).toBeInTheDocument();
  });

  // Decía también de qué tipo eran, diez veces en la pantalla; queda en «5 de 9»,
  // con el título oculto para que diez controles no se llamen igual.
  it('el rótulo de cada curso dice cuántas lleva, y de qué curso es', () => {
    pintar();

    for (const course of COURSES) {
      const rotulo = bloque(course.id).querySelector('summary')!;
      expect(rotulo, course.id).toHaveTextContent(
        `${course.title}: ${cuantasHechas(0, course.units.length)}`,
      );
      expect(rotulo, course.id).not.toHaveTextContent(/de teoría/);
    }
  });

  // El resumen del curso, solo en el abierto: diez párrafos eran un folleto.
  it('el resumen se ve solo en el curso abierto, y sigue a quien lo abre', () => {
    pintar();
    const [primero, segundo] = COURSES;

    expect(screen.getByText(primero!.summary)).toBeInTheDocument();
    expect(screen.queryByText(segundo!.summary)).not.toBeInTheDocument();

    const detalles = bloque(segundo!.id);
    detalles.open = true;
    fireEvent(detalles, new Event('toggle'));
    expect(screen.getByText(segundo!.summary)).toBeInTheDocument();

    detalles.open = false;
    fireEvent(detalles, new Event('toggle'));
    expect(screen.queryByText(segundo!.summary)).not.toBeInTheDocument();
  });

  // Y el rótulo del grado es un título sin caja: ni borde ni filo de latón.
  it('el grado se nombra con un h2 sin caja', () => {
    pintar();

    const titulo = screen.getByRole('heading', { level: 2, name: 'Grado Elemental' });
    expect(titulo.parentElement).toHaveAttribute('data-cabecera-del-grado');
    expect(titulo.closest('[data-cabecera-del-grado]')!.className).not.toMatch(/border/);
  });

  it('las flechas no se meten en un curso plegado', () => {
    pintar();
    const primero = COURSES[0]!.units;
    const primera = screen.getByRole('button', { name: nodo(primero[0]!.id) });
    primera.focus();

    fireEvent.keyDown(primera, { key: 'End' });

    expect(document.activeElement).toHaveAccessibleName(nodo(primero.at(-1)!.id, 'bloqueada'));
  });
});

/**
 * Las de oído llevaban el libro de la teoría. Cada tipo con su icono en el nodo,
 * y con su nombre al lado para quien no lo distingue.
 */
describe('El tipo de cada unidad', () => {
  /** La primera unidad de un tipo, y el avance que la deja abierta y en «aquí». */
  function abiertaDe(kind: 'theory' | 'ear' | 'play') {
    const id = UNIT_ORDER.find((candidata) => findUnit(candidata)!.unit.kind === kind)!;
    return { id, progress: tras(UNIT_ORDER.slice(0, UNIT_ORDER.indexOf(id))) };
  }

  it.each(['theory', 'ear', 'play'] as const)(
    'una unidad %s lleva su icono y su nombre',
    (kind) => {
      const { id, progress } = abiertaDe(kind);
      pintar(progress);

      const boton = screen.getByRole('button', { name: nodo(id) });
      const { container: suelto } = render(<IconoDeUnidad kind={kind} />);
      expect(boton.querySelector('svg')!.innerHTML).toBe(suelto.querySelector('svg')!.innerHTML);
      expect(boton).toHaveAccessibleDescription(new RegExp(`^${NOMBRE_DEL_TIPO[kind]}`));
    },
  );

  it('el icono de oído no es el de teoría', () => {
    const { container: oido } = render(<IconoDeUnidad kind="ear" />);
    const { container: teoria } = render(<IconoDeUnidad kind="theory" />);

    expect(oido.innerHTML).not.toBe(teoria.innerHTML);
  });
});

/**
 * Al entrar, el camino baja solo hasta el curso abierto: quien va por el sexto
 * entraba viendo el primero. jsdom no maqueta, así que la caja, el camino y los
 * cursos se colocan a mano: la caja arriba en 100, cada curso 300 más abajo que
 * el anterior y la cabecera del grado, de 70.
 */
describe('Al entrar, el camino baja hasta el curso abierto', () => {
  const ALTO_DE_LA_CABECERA = 70;

  /** Lo que se puede cambiar de la maqueta de mentira, prueba a prueba. */
  let maqueta: { caminoDesde: number; desplazado: number };
  let scrollTo: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    maqueta = { caminoDesde: 0, desplazado: 0 };
    scrollTo = vi.fn();
    HTMLElement.prototype.scrollTo = scrollTo as unknown as typeof HTMLElement.prototype.scrollTo;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const curso = this.dataset['curso'];
      const top =
        this.dataset['testid'] === 'caja'
          ? 100
          : this.classList.contains('@container')
            ? 100 + maqueta.caminoDesde
            : curso !== undefined
              ? 100 + maqueta.caminoDesde + 300 * COURSES.findIndex((c) => c.id === curso)
              : 0;
      const height = this.hasAttribute('data-cabecera-del-grado') ? ALTO_DE_LA_CABECERA : 0;
      return { top, height } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset['testid'] === 'caja' ? 4000 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset['testid'] === 'caja' ? 800 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'scrollTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset['testid'] === 'caja' ? maqueta.desplazado : 0;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollTo;
  });

  function enLaCaja(progress: Progress, day: string | null = HOY) {
    return (
      <div data-testid="caja" style={{ overflowY: 'auto' }}>
        <LearnPath progress={progress} plan="basico" day={day} active={null} onPick={() => {}} />
      </div>
    );
  }

  /** Empezar por un curso: es lo que deja abierto ese y no el primero. */
  const desde = (curso: string) => startAt(EMPTY_PROGRESS, curso, CUANDO);
  const puesto = (curso: string) => COURSES.findIndex((c) => c.id === curso);

  it('baja hasta dejarlo debajo de la cabecera de su grado, deslizándose', () => {
    render(enLaCaja(desde('profesional-3')));

    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({
      top: 300 * puesto('profesional-3') - ALTO_DE_LA_CABECERA,
      behavior: 'smooth',
    });
  });

  it('con menos movimiento, salta en vez de deslizarse', () => {
    vi.stubGlobal('matchMedia', (consulta: string) => ({
      matches: consulta.includes('reduce'),
    }));
    render(enLaCaja(desde('profesional-3')));

    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }));
  });

  it('no roba el foco', () => {
    const antes = document.activeElement;
    render(enLaCaja(desde('profesional-6')));

    expect(scrollTo).toHaveBeenCalled();
    expect(document.activeElement).toBe(antes);
  });

  it('si el curso ya se ve arriba, no se mueve', () => {
    render(enLaCaja(desde('elemental-2')));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  /**
   * En un teléfono la caja que se desplaza es la pantalla, con la meta y el botón
   * de seguir encima del camino: bajarla los escondería, y con ellos la pieza que
   * señala el recorrido de la primera visita.
   */
  it('no baja una caja que no empieza con el camino: en un teléfono es la pantalla', () => {
    maqueta.caminoDesde = 600;
    render(enLaCaja(desde('profesional-3')));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('si quien entra ya se ha movido, lo deja donde está', () => {
    maqueta.desplazado = 40;
    render(enLaCaja(desde('profesional-3')));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('sin nada que se desplace, no hace nada', () => {
    render(
      <LearnPath
        progress={desde('profesional-3')}
        plan="basico"
        day={HOY}
        active={null}
        onPick={() => {}}
      />,
    );

    expect(scrollTo).not.toHaveBeenCalled();
  });

  /**
   * Espera al avance leído, que llega con el día: antes, el abierto es el primero
   * de todos. Y baja una sola vez: si luego cambia la unidad de «aquí» —al subir
   * el avance a la cuenta—, mover el camino debajo de quien lo mira es la sacudida.
   */
  it('espera al avance, y baja una sola vez', () => {
    const { rerender } = render(enLaCaja(EMPTY_PROGRESS, null));
    expect(scrollTo).not.toHaveBeenCalled();

    rerender(enLaCaja(desde('profesional-3')));
    expect(scrollTo).toHaveBeenCalledTimes(1);

    rerender(enLaCaja(desde('profesional-5')));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  /**
   * Lo que llega del servidor trae abierto el primer curso, y al leer el avance
   * se pliega con su transición: mientras termina, el curso sigue más abajo de
   * donde se queda. Cada cambio de tamaño del camino lo vuelve a apuntar.
   */
  describe('mientras lo de encima termina de plegarse', () => {
    let avisar: () => void;
    let desconectar: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      vi.useFakeTimers();
      desconectar = vi.fn();
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(cb: () => void) {
            avisar = cb;
          }
          observe() {}
          disconnect = desconectar;
        },
      );
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('vuelve a apuntar al curso cuando el camino cambia de tamaño', () => {
      render(enLaCaja(desde('profesional-3')));
      // Se pliega lo de encima: el curso sube 500.
      maqueta.caminoDesde = -500;
      avisar();

      expect(scrollTo).toHaveBeenLastCalledWith({
        top: 300 * puesto('profesional-3') - 500 - ALTO_DE_LA_CABECERA,
        behavior: 'smooth',
      });
      expect(scrollTo).toHaveBeenCalledTimes(2);
    });

    it('deja de hacerlo al segundo', () => {
      render(enLaCaja(desde('profesional-3')));

      vi.advanceTimersByTime(1000);

      expect(desconectar).toHaveBeenCalled();
    });

    it('y en cuanto quien mira mueve el camino, manda él', () => {
      render(enLaCaja(desde('profesional-3')));

      fireEvent.wheel(screen.getByTestId('caja'));

      expect(desconectar).toHaveBeenCalledTimes(1);
      // Y el plazo ya no vuelve a soltar lo que está suelto.
      vi.advanceTimersByTime(1000);
      expect(desconectar).toHaveBeenCalledTimes(1);
    });
  });

  it('con el temario hecho no hay curso abierto, y no baja', () => {
    render(enLaCaja(tras(UNIT_ORDER)));

    expect(scrollTo).not.toHaveBeenCalled();
  });
});
