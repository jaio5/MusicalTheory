// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  EMPTY_PROGRESS,
  findUnit,
  lessonNotes,
  missQuestion,
  REPASO_DIARIO,
  UNIT_ORDER,
  type Exercise,
  type Progress,
} from '@core/music';

import { POR_TANDA, ReviewSession, tandaDelRepaso } from './ReviewSession';

vi.mock('@state/avisos-sonoros', () => ({
  useAvisosSonoros: () => ({ acierto: vi.fn(), leccionHecha: vi.fn(), unidadCerrada: vi.fn() }),
}));

const HOY = '2026-07-29';

/** Todas las preguntas de teoría del temario en Do mayor, con su sitio. */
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

/** Las `n` primeras preguntas de teoría del temario, falladas hoy. */
function conFallos(n: number): Progress {
  return DE_TEORIA.slice(0, n).reduce(
    (progress, { unitId, index }) => missQuestion(progress, unitId, index, HOY),
    EMPTY_PROGRESS,
  );
}

function pintar(progress: Progress) {
  const onHit = vi.fn();
  const onMiss = vi.fn();
  const onDone = vi.fn();
  const onLeave = vi.fn();
  render(
    <ReviewSession
      progress={progress}
      day={HOY}
      tonic={0}
      mode="major"
      onHit={onHit}
      onMiss={onMiss}
      onDone={onDone}
      onLeave={onLeave}
    />,
  );
  return { onHit, onMiss, onDone, onLeave };
}

/** Contesta la pregunta que haya en pantalla, bien o mal. */
async function contestar(bien: boolean) {
  const enunciado = screen.getByRole('heading', { level: 2 }).textContent;
  const { pregunta } = DE_TEORIA.find((una) => una.pregunta.prompt === enunciado)!;
  const elegida = pregunta.choices.find((una) => una.correct === bien)!;
  const grupo = screen.getByRole('group', { name: enunciado! });
  await userEvent.click(within(grupo).getByRole('button', { name: elegida.text }));
  await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
}

describe('la tanda del repaso', () => {
  it('lo que toca hoy, sin pasar del tope del día, en tandas de ocho', () => {
    const tanda = tandaDelRepaso(conFallos(REPASO_DIARIO + 5), HOY, 0, 'major');

    expect(tanda.pasos).toHaveLength(POR_TANDA);
    expect(tanda.quedan).toBe(REPASO_DIARIO - POR_TANDA);
    expect(tandaDelRepaso(EMPTY_PROGRESS, HOY, 0, 'major')).toEqual({ pasos: [], quedan: 0 });
  });
});

describe('el repaso, como una lección', () => {
  it('acertar apunta el acierto, y todo bien y sin más tandas deja la cola al día', async () => {
    const { onHit, onDone } = pintar(conFallos(1));

    await contestar(true);

    expect(onHit).toHaveBeenCalledWith(DE_TEORIA[0]!.unitId, 0);
    expect(onDone).toHaveBeenCalledWith(
      { total: 1, aLaPrimera: 1, fallados: 0, saltados: 0, idsFallados: [], idsSaltados: [] },
      true,
    );
  });

  it('fallar la reinicia y vuelve al final; ya no está al día', async () => {
    const { onMiss, onHit, onDone } = pintar(conFallos(1));

    await contestar(false);
    expect(onMiss).toHaveBeenCalledWith(DE_TEORIA[0]!.unitId, 0);
    await contestar(true);

    expect(onHit).toHaveBeenCalledWith(DE_TEORIA[0]!.unitId, 0);
    expect(onDone).toHaveBeenCalledWith(
      {
        total: 1,
        aLaPrimera: 0,
        fallados: 1,
        saltados: 0,
        idsFallados: [`elegir:${DE_TEORIA[0]!.unitId}-0`],
        idsSaltados: [],
      },
      false,
    );
  });

  it('con otra tanda detrás tampoco está al día', async () => {
    const { onDone } = pintar(conFallos(POR_TANDA + 1));

    for (let vez = 0; vez < POR_TANDA; vez += 1) {
      await contestar(true);
    }
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ total: POR_TANDA }), false);
  });
});

describe('lo práctico en el repaso (adr/0282)', () => {
  it('una práctica fallada vuelve en la tanda como un ejercicio de su unidad', () => {
    const progress = missQuestion(EMPTY_PROGRESS, 'e1-leer-ritmo', 0, HOY);

    const { pasos, quedan } = tandaDelRepaso(progress, HOY, 0, 'major');

    expect(quedan).toBe(0);
    expect(pasos).toHaveLength(1);
    expect(pasos[0]!.ejercicio.tipo).toBe('leer-ritmo');
    expect(pasos[0]!.origen).toEqual({ unitId: 'e1-leer-ritmo', index: 0 });
  });

  it('y se pinta como en su unidad, con su ritmo para pulsar', () => {
    pintar(missQuestion(EMPTY_PROGRESS, 'e1-leer-ritmo', 0, HOY));

    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });
});
