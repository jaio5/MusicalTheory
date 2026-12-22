// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PlanId } from '@core/billing';
import {
  ASIGNATURAS,
  COURSES,
  EMPTY_PROGRESS,
  UNIT_ORDER,
  completarLeccion,
  completeUnit,
  findUnit,
  redondearUnidad,
  missQuestion,
  porAsignatura,
  resumenDe,
  startAt,
  type Progress,
} from '@core/music';

import { LearnPath } from './LearnPath';
import { IconoDeUnidad, NOMBRE_DEL_TIPO, cuantasHechas, tipoDe } from './TipoDeUnidad';

/** Un instante cualquiera: el dominio lo pide por parámetro y aquí da igual cuál. */
const CUANDO = '2026-09-24T10:00:00.000Z';

const HOY = '2026-07-29';

const ELEMENTAL = COURSES.filter((course) => course.grade === 'elemental').flatMap((course) =>
  course.units.map((unit) => unit.id),
);

function pintar(
  progress = EMPTY_PROGRESS,
  plan: PlanId = 'basico',
  day: string | null = HOY,
  active: string | null = null,
) {
  const onPick = vi.fn();
  const onPracticarCurso = vi.fn();
  const pintado = render(
    <LearnPath
      progress={progress}
      plan={plan}
      day={day}
      active={active}
      onPick={onPick}
      onPracticarCurso={onPracticarCurso}
    />,
  );
  return Object.assign(onPick, { onPracticarCurso, container: pintado.container });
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

/** El dibujo de un nodo: lleva la forma de la asignatura y el estado. */
function dibujo(boton: HTMLElement): SVGElement {
  return boton.querySelector('svg[data-forma]')!;
}

/** La primera del Profesional, la que se cobra. */
const PROFESIONAL = COURSES.find((course) => course.grade === 'profesional')!.units[0]!.id;

/** Termina unidades en orden, que es la única forma de que se abran. */
function tras(ids: readonly string[]): Progress {
  return ids.reduce((progress, id) => completeUnit(progress, id, HOY), EMPTY_PROGRESS);
}

/** Los hitos de repaso de los cursos también son nodos y dicen si están cerrados. */
const HITOS = COURSES.length;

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
    expect(bloqueadas).toHaveLength(UNIT_ORDER.length - 1 + HITOS);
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

    const boton = screen.getByRole('button', { name: /superada$/i });
    expect(boton).toHaveAttribute('aria-disabled', 'false');
    expect(dibujo(boton)).toHaveAttribute('data-estado', 'hecha');
  });

  /**
   * Una unidad hecha con preguntas esperando en la cola se marca **agrietada**:
   * sigue estando hecha, pero hay algo que volver a mirar.
   */
  it('una unidad hecha con algo pendiente sale agrietada', () => {
    const agrietada = missQuestion(tras([UNIT_ORDER[0]!]), UNIT_ORDER[0]!, 0, HOY);
    pintar(agrietada);

    const boton = screen.getByRole('button', { name: /para repasar$/i });
    expect(dibujo(boton)).toHaveAttribute('data-estado', 'agrietada');
    expect(screen.getByText('Para repasar')).toHaveClass('text-oxblood-bright');
  });

  // Con su reto ganado (adr/0258): el aro entero en vez de las tres muescas.
  it('una unidad redonda lleva el aro entero, y lo dice', () => {
    pintar(redondearUnidad(tras([UNIT_ORDER[0]!]), UNIT_ORDER[0]!));

    const boton = screen.getByRole('button', { name: /superada, redonda$/i });
    expect(boton.title).toMatch(/con su reto ganado$/);
    expect(dibujo(boton)).toHaveAttribute('data-estado', 'redonda');
    expect(dibujo(boton).querySelector('[data-aro="entero"]')).not.toBeNull();
    expect(dibujo(boton).querySelectorAll('[data-muesca]')).toHaveLength(0);
  });

  // Lo que espera repaso se dice antes que el aro.
  it('redonda y con algo pendiente sale agrietada', () => {
    const redonda = redondearUnidad(tras([UNIT_ORDER[0]!]), UNIT_ORDER[0]!);
    pintar(missQuestion(redonda, UNIT_ORDER[0]!, 0, HOY));

    const boton = screen.getByRole('button', { name: /para repasar$/i });
    expect(dibujo(boton)).toHaveAttribute('data-estado', 'agrietada');
  });

  // La activa que no es la de «aquí» se enciende, para no perderla de vista.
  it('la unidad activa se enciende', () => {
    pintar(startAt(EMPTY_PROGRESS, 'elemental-2', CUANDO), 'basico', HOY, UNIT_ORDER[0]!);

    const boton = screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!) });
    expect(dibujo(boton)).toHaveAttribute('data-estado', 'activa');
  });

  // Sin pastilla de «aquí» ni XP: la siguiente la marca su nodo, más grande, que
  // respira (adr/0149, adr/0165).
  it('la siguiente va en el nodo grande, que respira, sin pastilla ni XP', () => {
    pintar(tras([UNIT_ORDER[0]!]));

    const boton = screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!) });
    expect(boton).toHaveClass('size-22');
    expect(dibujo(boton)).toHaveAttribute('data-estado', 'aqui');
    expect(dibujo(boton)).toHaveClass('latido');
    expect(dibujo(boton).style.filter).toContain('drop-shadow');
    expect(screen.queryByText(/^aquí$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\bXP\b/)).not.toBeInTheDocument();
  });

  /**
   * Y dice de qué va, **solo ella**: es la que se va a pulsar. Solo para quien lo
   * oye: a la vista lo dicen el resumen del curso y la presentación de la unidad.
   */
  it('la de «aquí» dice de qué va, y queda ligado a su nodo', () => {
    const siguiente = UNIT_ORDER[1]!;
    pintar(tras([UNIT_ORDER[0]!]));
    const unidad = findUnit(siguiente)!.unit;

    expect(screen.getByRole('button', { name: nodo(siguiente) })).toHaveAccessibleDescription(
      new RegExp(`${NOMBRE_DEL_TIPO[tipoDe(unidad)]} ${resumenDe(siguiente).slice(0, 30)}`),
    );
    expect(document.getElementById(`${siguiente}-resumen`)).toHaveClass('sr-only');
    expect(screen.queryByText(resumenDe(UNIT_ORDER[0]!))).not.toBeInTheDocument();
  });

  // La asignatura y la destreza se oyen en la descripción; a la vista, la forma.
  it('cada nodo dice de qué asignatura es a quien lo oye', () => {
    pintar();

    const primera = findUnit(UNIT_ORDER[0]!)!.unit;
    expect(screen.getByRole('button', { name: nodo(primera.id) })).toHaveAccessibleDescription(
      new RegExp(`^Lenguaje Musical, teoría · ${NOMBRE_DEL_TIPO[tipoDe(primera)]}`),
    );
    const guitarra = UNIT_ORDER.find((id) => findUnit(id)!.unit.asignatura === 'guitarra')!;
    expect(
      screen.getByRole('button', { name: nodo(guitarra, 'bloqueada') }),
    ).toHaveAccessibleDescription(
      new RegExp(`^Guitarra · ${NOMBRE_DEL_TIPO[tipoDe(findUnit(guitarra)!.unit)]}$`),
    );
  });
});

/**
 * **La forma dice la asignatura** y el color el estado: círculo, anillo,
 * hexágono y rombo, sin colores nuevos.
 */
describe('La forma de cada nodo', () => {
  it.each([
    ['lenguaje', 'círculo'],
    ['armonia', 'anillo'],
    ['analisis', 'hexágono'],
    ['guitarra', 'rombo'],
  ] as const)('una de %s es un %s', (asignatura, forma) => {
    pintar(tras(UNIT_ORDER));
    // Con todo abierto: el temario hecho los pliega, así que se abren a mano.
    for (const detalles of document.querySelectorAll('details')) {
      detalles.open = true;
    }

    const id = UNIT_ORDER.find((candidata) => findUnit(candidata)!.unit.asignatura === asignatura)!;
    expect(dibujo(screen.getByRole('button', { name: nodo(id, 'superada') }))).toHaveAttribute(
      'data-forma',
      forma,
    );
  });

  it('Armonía lleva un anillo dentro del círculo', () => {
    const id = UNIT_ORDER.find((candidata) => findUnit(candidata)!.unit.asignatura === 'armonia')!;
    pintar(tras(UNIT_ORDER));

    expect(
      dibujo(screen.getByRole('button', { name: nodo(id, 'superada') })).querySelectorAll('circle'),
    ).toHaveLength(2);
  });

  it('lo cerrado por temario no lleva candado, solo su contorno y su icono', () => {
    pintar();

    const cerrada = screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!, 'bloqueada') });
    expect(dibujo(cerrada)).toHaveAttribute('data-estado', 'cerrada');
    const { container: suelto } = render(
      <IconoDeUnidad kind={tipoDe(findUnit(UNIT_ORDER[1]!)!.unit)} />,
    );
    expect(cerrada.querySelector('span svg')!.innerHTML).toBe(
      suelto.querySelector('svg')!.innerHTML,
    );
  });
});

/**
 * Una unidad son tres lecciones, y el camino lo enseña con tres muescas
 * alrededor del nodo: sin ellas, quien llevaba dos hechas veía lo mismo que quien
 * no había empezado.
 */
describe('Las lecciones de cada unidad', () => {
  const muescas = (boton: HTMLElement) =>
    Array.from(boton.querySelectorAll('[data-muesca]'), (muesca) =>
      muesca.getAttribute('data-muesca'),
    );

  it('una a medias enciende las suyas en latón y lo dice', () => {
    const progress = completarLeccion(EMPTY_PROGRESS, UNIT_ORDER[0]!, 0, HOY);
    pintar(progress);

    const boton = screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!, '1 de 3 lecciones') });
    expect(muescas(boton)).toEqual(['encendida', 'apagada', 'apagada']);
    expect(boton.querySelector('[data-muesca="encendida"]')).toHaveClass('stroke-brass-bright');
  });

  it('una hecha las tiene las tres, en verde', () => {
    pintar(tras([UNIT_ORDER[0]!]));

    const boton = screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!, 'superada') });
    expect(muescas(boton)).toEqual(['encendida', 'encendida', 'encendida']);
    expect(boton.querySelector('[data-muesca]')).toHaveClass('stroke-tube-bright');
  });

  it('lo cerrado no lleva muescas: no hay nada que contar', () => {
    pintar();

    expect(
      muescas(screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!, 'bloqueada') })),
    ).toEqual([]);
  });
});

/**
 * El botón de seguir vive en el nodo de «aquí»: era un botón ancho encima de
 * todo, y el nodo grande no hacía nada distinto de los demás.
 */
describe('El botón de seguir, en el nodo', () => {
  it('sin empezar, dice «Empezar» y lleva a la unidad', () => {
    const onPick = pintar();

    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }));

    expect(onPick).toHaveBeenCalledWith(UNIT_ORDER[0]);
    expect(screen.getAllByRole('button', { name: /^Empezar|^Seguir/ })).toHaveLength(1);
  });

  it('a medias, dice por qué lección vas', () => {
    pintar(completarLeccion(EMPTY_PROGRESS, UNIT_ORDER[0]!, 0, HOY));

    expect(screen.getByRole('button', { name: 'Seguir · lección 2 de 3' })).toBeInTheDocument();
  });

  it('lo señala el recorrido de la primera visita, junto con su nodo', () => {
    pintar();

    const pieza = document.querySelector('[data-tour="aprender-hoy"]')!;
    expect(
      within(pieza as HTMLElement).getByRole('button', { name: 'Empezar' }),
    ).toBeInTheDocument();
    expect(document.querySelectorAll('[data-tour="aprender-hoy"]')).toHaveLength(1);
  });

  // Si la de «aquí» la cierra el plan, el botón va en la activa, que es la que se
  // puede hacer ahora.
  it('si la de «aquí» la cierra el plan, el botón va en la activa', () => {
    const onPick = pintar(
      startAt(EMPTY_PROGRESS, 'profesional-1', CUANDO),
      'gratis',
      HOY,
      UNIT_ORDER[0]!,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    expect(onPick).toHaveBeenCalledWith(UNIT_ORDER[0]);
  });

  it('con el temario hecho no hay botón de seguir', () => {
    pintar(tras(UNIT_ORDER));

    expect(screen.queryByRole('button', { name: /^Empezar|^Seguir/ })).not.toBeInTheDocument();
  });

  // Una activa ya hecha no es por donde se sigue: se repasa desde su nodo.
  it('una activa ya hecha no lleva botón', () => {
    pintar(tras(UNIT_ORDER), 'basico', HOY, UNIT_ORDER[0]!);

    expect(screen.queryByRole('button', { name: /^Empezar|^Seguir/ })).not.toBeInTheDocument();
  });
});

/**
 * Los dos candados no se abren igual: uno estudiando y otro pagando.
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

    expect(screen.getByRole('button', { name: /para repasar$/i })).toHaveAttribute(
      'title',
      'Superada, pero hay preguntas de esta unidad esperando repaso',
    );
  });

  it('sin día todavía leído no se marca ninguna: no se sabe qué toca hoy', () => {
    const progress = missQuestion(tras([UNIT_ORDER[0]!]), UNIT_ORDER[0]!, 0, HOY);
    pintar(progress, 'basico', null);

    expect(screen.queryByRole('button', { name: /para repasar$/i })).not.toBeInTheDocument();
  });
});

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
});

describe('Tocar una unidad cerrada', () => {
  it('por temario, dice que se termine la anterior y no navega', () => {
    const onPick = pintar();

    fireEvent.click(screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!, 'bloqueada') }));

    expect(screen.getByText('Termina la anterior para abrirla.')).toBeInTheDocument();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('por plan, nombra el plan de verdad y enlaza a los planes', () => {
    pintar(tras(ELEMENTAL), 'gratis');

    fireEvent.click(screen.getByRole('button', { name: nodo(PROFESIONAL, 'plan') }));

    expect(screen.getByText(/Se abre con el plan Básico/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver planes' })).toHaveAttribute('href', '/planes');
    expect(document.body.innerHTML).not.toContain('Estudiante');
  });

  it('el aviso queda ligado al nodo, y solo hay uno a la vez', () => {
    pintar();
    const primera = screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!, 'bloqueada') });
    const segunda = screen.getByRole('button', { name: nodo(UNIT_ORDER[2]!, 'bloqueada') });

    fireEvent.click(primera);
    expect(primera).toHaveAccessibleDescription(/Termina la anterior para abrirla\.$/);

    fireEvent.click(segunda);
    expect(screen.getAllByText('Termina la anterior para abrirla.')).toHaveLength(1);
    expect(primera).not.toHaveAccessibleDescription(/Termina la anterior/);
  });
});

/**
 * Al final de cada curso, el repaso del curso: un hito que no examina y lleva a
 * la práctica con lo hecho de ese curso.
 */
describe('El repaso del curso', () => {
  const primero = COURSES[0]!;
  const hito = (cola = '') =>
    screen.getByRole('button', {
      name: new RegExp(`^Repaso del curso, ${primero.year}º de Elemental${cola}$`),
    });

  it('sin nada hecho está cerrado, y al tocarlo dice qué lo abre', () => {
    const { onPracticarCurso } = pintar();

    fireEvent.click(hito(', bloqueada'));

    expect(onPracticarCurso).not.toHaveBeenCalled();
    expect(hito(', bloqueada')).toHaveAccessibleDescription(
      'Haz una unidad de este curso y aquí la repasas.',
    );
  });

  it('con una unidad hecha se abre y lleva a la práctica del curso', () => {
    const { onPracticarCurso } = pintar(tras([UNIT_ORDER[0]!]));

    fireEvent.click(hito());

    expect(onPracticarCurso).toHaveBeenCalledWith(primero.id);
    expect(dibujo(hito())).toHaveAttribute('data-estado', 'abierta');
    expect(dibujo(hito())).toHaveAttribute('data-forma', 'cuadrado');
  });

  it('con el curso hecho se pinta en verde, y el tramo que llega también', () => {
    pintar(tras(primero.units.map((unit) => unit.id)));
    const detalles = screen.getByText(primero.title).closest('li')!.querySelector('details')!;
    detalles.open = true;

    expect(dibujo(hito())).toHaveAttribute('data-estado', 'hecha');
    expect(hito().closest('li')!.querySelector('line.stroke-tube')).not.toBeNull();
  });

  it('el del Profesional sin plan lleva la llave y dice qué plan lo abre', () => {
    pintar(tras(ELEMENTAL), 'gratis');
    const profesional = COURSES.find((course) => course.grade === 'profesional')!;
    const boton = screen.getByRole('button', {
      name: `Repaso del curso, ${profesional.year}º de Profesional, bloqueada por el plan`,
    });

    fireEvent.click(boton);

    expect(boton).toHaveAccessibleDescription(/Se abre con el plan Básico/);
  });

  // Cuando la última unidad del curso es la de «aquí», el tramo sale de su nodo
  // grande.
  it('el tramo sale del nodo grande si la última es la de «aquí»', () => {
    pintar(tras(primero.units.slice(0, -1).map((unit) => unit.id)));

    const svg = hito().closest('li')!.querySelector<SVGElement>('span[aria-hidden] svg')!;
    // Según el zigzag, el nodo de «aquí» queda a la izquierda del tramo —y lo
    // mueve 44 px— o a la derecha, y entonces lo alarga 12, lo que mide de más.
    expect(svg.getAttribute('style')).toMatch(/--desde-px: 44px|--tramo-px: 12px/);
  });
});

describe('El sendero', () => {
  it('sin leyenda de iconos antes del primer curso', () => {
    pintar();

    expect(screen.queryByText('Se abre terminando la anterior')).not.toBeInTheDocument();
  });

  /**
   * Los tramos unen de nodo a nodo —y del último al repaso del curso—: cada fila
   * menos la primera de su curso trae uno, y su diagonal cambia de sentido con el
   * zigzag.
   */
  it('hay un tramo entre cada par de nodos de un curso, en los dos sentidos', () => {
    const { container } = pintar();

    const lineas = container.querySelectorAll('line');
    expect(lineas).toHaveLength(UNIT_ORDER.length);

    const sentidos = new Set(Array.from(lineas, (linea) => linea.getAttribute('x1')));
    expect(sentidos).toEqual(new Set(['0', '1']));
  });

  it('se enciende por donde has pasado, con su sombra, y queda a puntos por donde no', () => {
    const { container } = pintar(tras([UNIT_ORDER[0]!]));

    const lineas = Array.from(container.querySelectorAll('line'));
    expect(lineas.some((linea) => linea.getAttribute('class') === 'stroke-brass')).toBe(true);
    expect(lineas.some((linea) => linea.getAttribute('class') === 'stroke-text/10')).toBe(true);
    expect(lineas.some((linea) => linea.hasAttribute('stroke-dasharray'))).toBe(true);
  });

  it('un tramo con una unidad hecha se pinta macizo', () => {
    const { container } = pintar(tras([UNIT_ORDER[0]!, UNIT_ORDER[1]!]));

    expect(container.querySelector('line.stroke-tube')).not.toBeNull();
  });
});

describe('el camino con el teclado', () => {
  it('una parada de tabulador por curso, y en el que toca, la unidad que toca', () => {
    pintar();

    const nodos = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-nodo]'));
    const paradas = nodos.filter((uno) => uno.tabIndex === 0);
    expect(paradas).toHaveLength(COURSES.length);

    const aLaVista = paradas.filter((uno) => uno.closest('details')!.open);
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

  it('las flechas no se meten en un curso plegado: el último es el repaso del curso', () => {
    pintar();
    const primera = screen.getByRole('button', { name: nodo(COURSES[0]!.units[0]!.id) });
    primera.focus();

    fireEvent.keyDown(primera, { key: 'End' });

    expect(document.activeElement).toHaveAccessibleName(/^Repaso del curso, 1º de Elemental/);
  });
});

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
    pintar(EMPTY_PROGRESS, 'basico', HOY, COURSES[2]!.units[0]!.id);

    expect(bloque(COURSES[0]!.id).open).toBe(false);
    expect(bloque(COURSES[2]!.id).open).toBe(true);
  });

  it('sin plan, el curso abierto es el del candado del plan, para que se vea dónde está', () => {
    pintar(tras(ELEMENTAL), 'gratis');

    expect(bloque(findUnit(PROFESIONAL)!.course.id).open).toBe(true);
  });

  it('plegado lleva poco aire, y abierto el de separar su sendero', () => {
    pintar();
    const fila = (course: (typeof COURSES)[number]) =>
      screen.getByText(course.title).closest('li')!;

    expect(fila(COURSES[0]!)).toHaveClass('py-4', '@min-[48rem]:py-8');
    expect(fila(COURSES[1]!)).toHaveClass('py-2');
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

  it('el rótulo de cada curso dice cuántas lleva, y de qué curso es', () => {
    pintar();

    for (const course of COURSES) {
      const rotulo = bloque(course.id).querySelector('summary')!;
      expect(rotulo, course.id).toHaveTextContent(
        `${course.title}: ${cuantasHechas(0, course.units.length)}`,
      );
    }
  });

  // La viñeta y el resumen, solo en el abierto: plegado no se descarga ni se lee.
  it('la viñeta y el resumen se ven solo en el curso abierto, y siguen a quien lo abre', () => {
    const { container } = pintar();
    const [primero, segundo] = COURSES;

    expect(screen.getByText(primero!.summary)).toBeInTheDocument();
    expect(container.querySelector(`[data-vineta="${primero!.id}"]`)).not.toBeNull();
    expect(screen.queryByText(segundo!.summary)).not.toBeInTheDocument();
    expect(container.querySelector(`[data-vineta="${segundo!.id}"]`)).toBeNull();

    const detalles = bloque(segundo!.id);
    detalles.open = true;
    fireEvent(detalles, new Event('toggle'));
    expect(screen.getByText(segundo!.summary)).toBeInTheDocument();
    expect(container.querySelector(`[data-vineta="${segundo!.id}"]`)).not.toBeNull();

    detalles.open = false;
    fireEvent(detalles, new Event('toggle'));
    expect(screen.queryByText(segundo!.summary)).not.toBeInTheDocument();
  });

  it('el grado se nombra con un h2 sin caja', () => {
    pintar();

    const titulo = screen.getByRole('heading', { level: 2, name: 'Grado Elemental' });
    expect(titulo.parentElement).toHaveAttribute('data-cabecera-del-grado');
    expect(titulo.closest('[data-cabecera-del-grado]')!.className).not.toMatch(/border/);
  });
});

/**
 * «Voy por el tema 4 de Lenguaje y el 2 de Guitarra»: la vista por asignatura
 * parte cada curso como lo parte un conservatorio.
 */
describe('La vista por asignatura', () => {
  const primero = COURSES[0]!;
  const grupos = porAsignatura(primero);

  function porAsignaturas(progress = EMPTY_PROGRESS) {
    const onPick = pintar(progress);
    fireEvent.click(screen.getByRole('button', { name: 'Por asignatura' }));
    return onPick;
  }

  it('el camino es lo de partida, y el conmutador dice cuál está puesta', () => {
    pintar();

    expect(screen.getByRole('button', { name: 'Camino' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('region', { name: 'Lenguaje Musical' })).not.toBeInTheDocument();
  });

  it('cada asignatura del curso con su forma, su nombre y por qué tema vas', () => {
    porAsignaturas(tras([UNIT_ORDER[0]!]));

    for (const { asignatura, units } of grupos) {
      const seccion = screen.getAllByRole('region', { name: ASIGNATURAS[asignatura].nombre })[0]!;
      expect(seccion.querySelector('svg[data-forma]')).not.toBeNull();
      const hechas = units.filter((unit) => unit.id === UNIT_ORDER[0]).length;
      expect(
        within(seccion).getByText(`Vas por el tema ${hechas + 1} de ${units.length}`),
      ).toBeInTheDocument();
    }
  });

  it('los temas van numerados, y en Lenguaje con su destreza', () => {
    porAsignaturas();
    const lenguaje = grupos.find((grupo) => grupo.asignatura === 'lenguaje')!;
    const seccion = screen.getAllByRole('region', { name: 'Lenguaje Musical' })[0]!;

    const primerTema = within(seccion).getByRole('button', { name: nodo(lenguaje.units[0]!.id) });
    expect(primerTema).toHaveClass('size-tap');
    expect(within(seccion).getAllByText(/^1\.$/)[0]).toBeInTheDocument();
    expect(within(seccion).getAllByText('Teoría').length).toBeGreaterThan(0);
  });

  it('Lenguaje tiene sus cuatro destrezas, y no dice que falte ninguna', () => {
    porAsignaturas();

    const lenguaje = screen.getAllByRole('region', { name: 'Lenguaje Musical' })[0]!;
    for (const destreza of ['Ritmo', 'Entonación', 'Audición', 'Teoría']) {
      expect(within(lenguaje).getAllByText(destreza).length, destreza).toBeGreaterThan(0);
    }
    expect(screen.queryByText(/Sin temas aún/)).not.toBeInTheDocument();
  });

  it('con todo hecho lo dice, y lo cerrado sigue cerrado', () => {
    porAsignaturas(tras(primero.units.map((unit) => unit.id)));
    for (const detalles of document.querySelectorAll('details')) {
      detalles.open = true;
    }

    const lenguaje = grupos.find((grupo) => grupo.asignatura === 'lenguaje')!;
    expect(
      screen.getByText(`${lenguaje.units.length} de ${lenguaje.units.length}: la tienes hecha`),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /bloqueada$/ }).length).toBeGreaterThan(0);
  });

  it('se entra igual que en el camino, y el de «aquí» lleva su botón', () => {
    const onPick = porAsignaturas();

    fireEvent.click(screen.getByRole('button', { name: nodo(UNIT_ORDER[0]!) }));
    expect(onPick).toHaveBeenCalledWith(UNIT_ORDER[0]);
    expect(screen.getByRole('button', { name: 'Empezar' })).toHaveClass('ml-14');
  });

  it('un tema cerrado explica qué lo abre, alineado con su texto', () => {
    porAsignaturas();

    fireEvent.click(screen.getByRole('button', { name: nodo(UNIT_ORDER[1]!, 'bloqueada') }));
    expect(screen.getByText('Termina la anterior para abrirla.')).toHaveClass('pl-14');
  });

  it('y se vuelve al camino', () => {
    porAsignaturas();
    act(() => screen.getByRole('button', { name: 'Camino' }).click());

    expect(screen.queryByRole('region', { name: 'Lenguaje Musical' })).not.toBeInTheDocument();
  });
});

describe('El tipo de cada unidad', () => {
  /** La primera unidad de un tipo, y el avance que la deja abierta y en «aquí». */
  function abiertaDe(kind: 'theory' | 'ear' | 'play') {
    const id = UNIT_ORDER.find((candidata) => findUnit(candidata)!.unit.kind === kind)!;
    return { id, progress: tras(UNIT_ORDER.slice(0, UNIT_ORDER.indexOf(id))) };
  }

  it.each(['theory', 'ear', 'play'] as const)(
    'una unidad %s lleva su icono y lo dice a quien lo oye',
    (kind) => {
      const { id, progress } = abiertaDe(kind);
      pintar(progress);

      const boton = screen.getByRole('button', { name: nodo(id) });
      const { container: suelto } = render(<IconoDeUnidad kind={kind} />);
      expect(boton.querySelector('span svg')!.innerHTML).toBe(
        suelto.querySelector('svg')!.innerHTML,
      );
      expect(boton).toHaveAccessibleDescription(new RegExp(`· ${NOMBRE_DEL_TIPO[kind]}`));
    },
  );

  it.each(['leer-ritmo', 'cantar', 'dictado', 'leer-notas'] as const)(
    'una práctica de %s lleva el icono de lo que se hace y lo dice',
    (practica) => {
      const id = UNIT_ORDER.find((candidata) => {
        const unit = findUnit(candidata)!.unit;
        return unit.kind === 'practica' && unit.practica === practica;
      })!;
      pintar(tras(UNIT_ORDER.slice(0, UNIT_ORDER.indexOf(id))));

      const boton = screen.getByRole('button', { name: nodo(id) });
      const { container: suelto } = render(<IconoDeUnidad kind={practica} />);
      expect(boton.querySelector('span svg')!.innerHTML).toBe(
        suelto.querySelector('svg')!.innerHTML,
      );
      expect(boton).toHaveAccessibleDescription(
        new RegExp(`^Lenguaje Musical, .* · ${NOMBRE_DEL_TIPO[practica]}`),
      );
    },
  );

  it('las cuatro prácticas se pintan distinto entre sí y de la teoría', () => {
    const dibujos = (
      ['theory', 'ear', 'leer-ritmo', 'cantar', 'dictado', 'leer-notas'] as const
    ).map((tipo) => render(<IconoDeUnidad kind={tipo} />).container.innerHTML);
    expect(new Set(dibujos).size).toBe(dibujos.length);
  });

  it('el icono de oído no es el de teoría', () => {
    const { container: oido } = render(<IconoDeUnidad kind="ear" />);
    const { container: teoria } = render(<IconoDeUnidad kind="theory" />);

    expect(oido.innerHTML).not.toBe(teoria.innerHTML);
  });
});

/**
 * Al entrar, el camino baja solo hasta el nodo de «aquí»: quien va por el sexto
 * curso entraba viendo el primero. jsdom no maqueta, así que la caja, el camino y
 * los nodos se colocan a mano: la caja arriba en 100, de 800 de alto, y cada
 * unidad 300 más abajo que la anterior en el orden del temario.
 */
describe('Al entrar, el camino baja hasta el nodo de «aquí»', () => {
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
      const unidad = this.dataset['unidad'];
      const top =
        this.dataset['testid'] === 'caja'
          ? 100
          : this.classList.contains('@container')
            ? 100 + maqueta.caminoDesde
            : unidad !== undefined
              ? 100 + maqueta.caminoDesde + 300 * UNIT_ORDER.indexOf(unidad)
              : 0;
      return { top, height: 0 } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset['testid'] === 'caja' ? 40000 : 0;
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
        <LearnPath
          progress={progress}
          plan="basico"
          day={day}
          active={null}
          onPick={() => {}}
          onPracticarCurso={() => {}}
        />
      </div>
    );
  }

  /** Empezar por un curso: es lo que deja «aquí» su primera unidad. */
  const desde = (curso: string) => startAt(EMPTY_PROGRESS, curso, CUANDO);
  const puesto = (curso: string) =>
    UNIT_ORDER.indexOf(COURSES.find((c) => c.id === curso)!.units[0]!.id);

  it('baja hasta dejarlo en el tercio de arriba, deslizándose', () => {
    render(enLaCaja(desde('profesional-3')));

    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({
      top: 300 * puesto('profesional-3') - 267,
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

  it('si el nodo y su botón ya se ven, no se mueve', () => {
    render(enLaCaja(tras([UNIT_ORDER[0]!])));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('no baja una caja que no empieza con el camino', () => {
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
    pintar(desde('profesional-3'));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('espera al avance, y baja una sola vez', () => {
    const { rerender } = render(enLaCaja(EMPTY_PROGRESS, null));
    expect(scrollTo).not.toHaveBeenCalled();

    rerender(enLaCaja(desde('profesional-3')));
    expect(scrollTo).toHaveBeenCalledTimes(1);

    rerender(enLaCaja(desde('profesional-5')));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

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

    it('vuelve a apuntar al nodo cuando el camino cambia de tamaño', () => {
      render(enLaCaja(desde('profesional-3')));
      maqueta.caminoDesde = -500;
      avisar();

      expect(scrollTo).toHaveBeenLastCalledWith({
        top: 300 * puesto('profesional-3') - 500 - 267,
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
      vi.advanceTimersByTime(1000);
      expect(desconectar).toHaveBeenCalledTimes(1);
    });
  });

  it('con el temario hecho no hay nodo de «aquí», y no baja', () => {
    render(enLaCaja(tras(UNIT_ORDER)));

    expect(scrollTo).not.toHaveBeenCalled();
  });
});

/**
 * **El primer pintado ya trae el cartel del curso abierto.** Su viñeta y su resumen
 * salían tras montar, cuando el desplegable avisaba de que estaba abierto, y al
 * llegar empujaban el camino: medido en un teléfono de 390 contra la compilación de
 * producción, un salto de 0,25 al cargar `/aprender`.
 */
describe('el primer pintado del camino', () => {
  it('lo que manda el servidor lleva el resumen del curso abierto, y no el de los plegados', () => {
    const html = renderToString(
      <LearnPath
        progress={EMPTY_PROGRESS}
        plan="basico"
        day={null}
        active={null}
        onPick={() => {}}
        onPracticarCurso={() => {}}
      />,
    );
    const resumen = (curso: (typeof COURSES)[number]) => curso.summary.slice(0, 40);

    expect(html).toContain(resumen(COURSES[0]!));
    expect(html).not.toContain(resumen(COURSES[1]!));
  });
});
