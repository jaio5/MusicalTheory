// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EMPTY_PROGRESS, TOTAL_XP, UNIT_ORDER, type Progress } from '@core/music';
import { avisosEncendidos } from '@state/avisos-sonoros';
import { CLAVE_NOTACION } from '@state/notacion';
import { CLAVE_NUMERACION } from '@state/numeracion';
import { CLAVE_RECORRIDO, SIN_EMPEZAR, estadoDelRecorrido } from '@state/recorrido';

import { AjustesDeAprender } from './AjustesDeAprender';
import { HojaDelDia } from './HojaDelDia';

/** Un jueves: la semana va del lunes 26 al domingo 1. */
const HOY = '2026-10-29';

function pintar(
  progress: Progress = EMPTY_PROGRESS,
  {
    day = HOY as string | null,
    onReview = null as (() => void) | null,
    onPractica = null as (() => void) | null,
  } = {},
) {
  const onElegirMeta = vi.fn();
  const onChooseStart = vi.fn();
  render(
    <>
      <HojaDelDia
        progress={progress}
        day={day}
        onReview={onReview}
        onPractica={onPractica}
        onElegirMeta={onElegirMeta}
      />
      {/* Los ajustes van en su hoja, aparte (adr/0203); aquí se pintan juntas. */}
      <AjustesDeAprender progress={progress} plan="basico" onChooseStart={onChooseStart} />
    </>,
  );
  return { onElegirMeta, onChooseStart };
}

const conRacha = (dias: number, record: number, lastDay = HOY): Progress => ({
  ...EMPTY_PROGRESS,
  streak: dias,
  bestStreak: record,
  lastDay,
});

beforeEach(() => {
  localStorage.clear();
});

/**
 * La racha **sin castigar**: la válvula se calienta con los días, el récord no se
 * pierde y al volver tras un hueco se dice «Has vuelto», no un cero.
 */
describe('la racha', () => {
  it('dice los días seguidos y el récord, con la válvula caliente', () => {
    pintar(conRacha(4, 6));

    expect(screen.getByText('4 días seguidos.')).toBeInTheDocument();
    expect(screen.getByText('Tu récord, 6 días.')).toBeInTheDocument();
    expect(document.querySelector('svg[data-calor]')).toHaveAttribute('data-calor', 'naranja');
  });

  it('el primer día va en singular, y el récord nunca por debajo de la racha', () => {
    pintar(conRacha(1, 0));

    expect(screen.getByText('1 día seguido.')).toBeInTheDocument();
    expect(screen.getByText('Tu récord, 1 día.')).toBeInTheDocument();
  });

  it('al volver tras un hueco, «Has vuelto» y el récord sigue', () => {
    pintar(conRacha(5, 6, '2026-10-20'));

    expect(screen.getByText('Has vuelto.')).toBeInTheDocument();
    expect(
      screen.getByText('La racha empieza hoy otra vez; tu récord sigue siendo 6 días.'),
    ).toBeInTheDocument();
    expect(document.querySelector('svg[data-calor]')).toHaveAttribute('data-calor', 'fria');
  });

  it('sin haber practicado, invita a empezar', () => {
    pintar();

    expect(screen.getByText('Empieza hoy.')).toBeInTheDocument();
  });

  it('la semana enciende lo practicado', () => {
    pintar(conRacha(2, 2));

    expect(screen.getByRole('listitem', { name: 'miércoles, practicaste' })).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'jueves, practicaste' })).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'martes, sin practicar' })).toBeInTheDocument();
  });

  it('antes de leer el reloj no dice nada que no sepa', () => {
    pintar(conRacha(4, 6), { day: null });

    expect(screen.getByText('La racha')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Esta semana' })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: '0 de 40 XP de la meta de hoy' })).toBeInTheDocument();
  });
});

describe('la meta del día', () => {
  it('dice cuánto falta de la elegida', () => {
    pintar({ ...conRacha(1, 1), xpToday: 15, metaDiaria: 60 });

    expect(screen.getByRole('img', { name: '15 de 60 XP de la meta de hoy' })).toBeInTheDocument();
    expect(screen.getByText(/Te faltan/)).toHaveTextContent('Te faltan 45 XP.');
  });

  it('cerrada, lo dice y deja de pedir', () => {
    pintar({ ...conRacha(1, 1), xpToday: 40 });

    expect(screen.getByText('Meta cerrada. Lo de ahora es propina.')).toBeInTheDocument();
    expect(screen.queryByText(/Te faltan/)).not.toBeInTheDocument();
  });

  it('se elige entre Suave, Normal e Intensa, y dice cuál está puesta', () => {
    const { onElegirMeta } = pintar();

    expect(screen.getByRole('button', { name: 'Normal 40' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Suave 20' }));

    expect(onElegirMeta).toHaveBeenCalledWith(20);
  });

  it('dice cuánto llevas del temario entero', () => {
    pintar({ ...EMPTY_PROGRESS, xp: 95 });

    expect(screen.getByText(/del temario/)).toHaveTextContent(
      `Llevas 95 de ${TOTAL_XP} XP del temario.`,
    );
  });
});

describe('lo que se hace hoy además del camino', () => {
  const pendiente = (n: number): Progress => ({
    ...EMPTY_PROGRESS,
    review: Array.from({ length: n }, (_, index) => ({
      unitId: UNIT_ORDER.find((id) => id.startsWith('e1-escala'))!,
      index,
      seenOn: HOY,
      hits: 0,
    })),
  });

  it('con algo pendiente y plan, ofrece repasar y avisa al pulsarlo', () => {
    const onReview = vi.fn();
    pintar(pendiente(1), { onReview });

    fireEvent.click(screen.getByRole('button', { name: /Tienes una pregunta para repasar/ }));
    expect(onReview).toHaveBeenCalled();
  });

  it('varias, en plural', () => {
    pintar(pendiente(3), { onReview: vi.fn() });

    expect(
      screen.getByRole('button', { name: /Tienes 3 preguntas para repasar/ }),
    ).toBeInTheDocument();
  });

  it('sin plan no se ofrece el repaso', () => {
    pintar(pendiente(3));

    expect(screen.queryByRole('button', { name: /para repasar/ })).not.toBeInTheDocument();
  });

  it('sin día no hay nada pendiente todavía', () => {
    pintar(pendiente(3), { day: null, onReview: vi.fn() });

    expect(screen.queryByRole('button', { name: /para repasar/ })).not.toBeInTheDocument();
  });

  it('la práctica del día, cuando hay con qué', () => {
    const onPractica = vi.fn();
    pintar(EMPTY_PROGRESS, { onPractica });

    fireEvent.click(screen.getByRole('button', { name: 'Práctica del día' }));
    expect(onPractica).toHaveBeenCalled();
    expect(screen.getByText('Cinco minutos con lo que ya sabes.')).toBeInTheDocument();
  });
});

describe('lo que se ajusta una vez', () => {
  it('por dónde empiezas', () => {
    const { onChooseStart } = pintar();

    fireEvent.change(screen.getByRole('combobox', { name: 'Empiezo por' }), {
      target: { value: 'elemental-2' },
    });
    expect(onChooseStart).toHaveBeenCalledWith('elemental-2');
  });

  it('cómo se escriben las notas, para toda la aplicación', () => {
    pintar();
    const grupo = screen.getByRole('group', { name: 'Cómo se escriben las notas' });
    expect(grupo).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Do-Re-Mi' }));

    expect(localStorage.getItem(CLAVE_NOTACION)).toBe('latina');
    expect(screen.getByRole('button', { name: 'Do-Re-Mi' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  /** Se pregunta al empezar y se cambia aquí, al lado de la notación (adr/0177). */
  it('cómo se numeran las octavas: de conservatorio de partida, y se cambia aquí', () => {
    localStorage.removeItem(CLAVE_NUMERACION);
    pintar();
    expect(screen.getByRole('group', { name: 'Cómo se numeran las octavas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^De conservatorio \(A3\)/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: /^Científica \(A4\)/ }));

    expect(localStorage.getItem(CLAVE_NUMERACION)).toBe('cientifica');
    expect(screen.getByRole('button', { name: /^Científica \(A4\)/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    localStorage.removeItem(CLAVE_NUMERACION);
  });

  it('si la lección suena, encendido de partida', () => {
    pintar();
    expect(screen.getByRole('button', { name: 'Con sonido' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sin sonido' }));
    expect(avisosEncendidos()).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Con sonido' }));
    expect(avisosEncendidos()).toBe(true);
  });

  it('las medallas, plegadas', () => {
    pintar();

    expect(screen.getByText(/^Medallas/).closest('details')).not.toHaveAttribute('open');
  });

  it('y el recorrido se vuelve a ver, como enlace de texto', () => {
    localStorage.setItem(CLAVE_RECORRIDO, 'visto');
    pintar();

    const recorrido = screen.getByRole('button', { name: 'Ver otra vez el recorrido' });
    expect(recorrido).toHaveClass('underline', 'min-h-tap');
    fireEvent.click(recorrido);
    expect(estadoDelRecorrido()).toEqual(SIN_EMPEZAR);
  });
});
