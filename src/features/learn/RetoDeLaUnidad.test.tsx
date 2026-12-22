// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  earExercises,
  findUnit,
  type EarExercise,
  type Ejercicio,
  type PasoDeEjercicio,
} from '@core/music';

import { RetoDeLaUnidad } from './RetoDeLaUnidad';

const unidadCerrada = vi.fn(async () => true);
vi.mock('@state/avisos-sonoros', () => ({
  useAvisosSonoros: () => ({
    acierto: vi.fn(async () => true),
    leccionHecha: vi.fn(),
    unidadCerrada,
  }),
}));

/**
 * El reto de la unidad: sus preguntas del tirón, y el primer fallo lo acaba
 * (adr/0258). Ganado, la unidad queda redonda; perdido no quita nada y se puede repetir.
 */

function paso(id: string, ejercicio: Ejercicio): PasoDeEjercicio {
  return { clase: 'ejercicio', id, origen: null, ejercicio };
}

const UNA = paso('reto-0|a', {
  tipo: 'elegir',
  enunciado: '¿Qué nota es la tónica de C mayor?',
  opciones: [
    { text: 'C', correct: true },
    { text: 'D', correct: false },
  ],
  porque: 'La tónica da nombre a la tonalidad.',
});

const OTRA = paso('reto-1|b', {
  tipo: 'elegir',
  enunciado: '¿Cuántas notas tiene la escala mayor?',
  opciones: [
    { text: 'Siete', correct: true },
    { text: 'Cinco', correct: false },
  ],
  porque: 'Siete notas, una de cada letra.',
});

const OIDO: EarExercise = earExercises(
  (findUnit('e2-oido-intervalos')!.unit as { ear: Parameters<typeof earExercises>[0] }).ear,
  0,
  'major',
)[0]!;
const DE_OIR = paso('reto-2|c', { tipo: 'escuchar-y-elegir', oido: OIDO });

function pintar(pasos: readonly PasoDeEjercicio[] = [UNA, OTRA], yaRedonda = false) {
  const onGanado = vi.fn();
  const onSeguir = vi.fn();
  const onSalir = vi.fn();
  render(
    <RetoDeLaUnidad
      titulo="Las notas"
      pasos={pasos}
      tonic={0}
      mode="major"
      yaRedonda={yaRedonda}
      onGanado={onGanado}
      onSeguir={onSeguir}
      onSalir={onSalir}
    />,
  );
  return { onGanado, onSeguir, onSalir };
}

const opcion = (nombre: string) =>
  within(screen.getByRole('group', { name: /./ })).getByRole('button', { name: nombre });

async function contestar(nombre: string): Promise<void> {
  await userEvent.click(opcion(nombre));
  await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
}

beforeEach(() => {
  unidadCerrada.mockClear();
});

describe('el reto de la unidad', () => {
  it('dice qué es antes de empezar, y se puede dejar para luego', async () => {
    const { onSalir } = pintar();
    expect(screen.getByRole('heading', { name: 'El reto de la unidad' })).toHaveFocus();
    expect(screen.getByText('Las notas')).toBeInTheDocument();
    expect(screen.getByText(/sin fallar ninguna/)).toBeInTheDocument();
    expect(screen.getByText('Son 2 de teoría.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(onSalir).toHaveBeenCalledTimes(1);
  });

  it('todas seguidas: la unidad queda redonda, suena y se sigue al camino', async () => {
    const { onGanado, onSeguir } = pintar();
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await contestar('C');
    await contestar('Siete');

    expect(await screen.findByRole('heading', { name: 'Unidad redonda' })).toHaveFocus();
    expect(screen.getByText('2 de 2')).toBeInTheDocument();
    expect(onGanado).toHaveBeenCalledTimes(1);
    expect(unidadCerrada).toHaveBeenCalledWith(0);

    await userEvent.click(screen.getByRole('button', { name: 'Seguir' }));
    expect(onSeguir).toHaveBeenCalledTimes(1);
  });

  it('el primer fallo lo acaba sin quitar nada, y se repite desde la primera', async () => {
    const { onGanado, onSalir } = pintar();
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await contestar('C');
    await userEvent.click(opcion('Cinco'));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    // Dice la buena, pero no que vuelva: aquí no hay segunda vuelta.
    expect(screen.getByText('La buena era «Siete».')).toBeInTheDocument();
    expect(screen.queryByText('Vuelve al final de la lección.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByRole('heading', { name: 'Esta vez no' })).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(screen.getByText(/no se pierde nada/)).toBeInTheDocument();
    expect(onGanado).not.toHaveBeenCalled();
    expect(unidadCerrada).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Otra vez' }));
    expect(screen.getByRole('heading', { name: /tónica de C mayor/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo' }));
    expect(screen.getByText(/se empieza de nuevo/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(onSalir).toHaveBeenCalledTimes(1);
  });

  it('lo saltado no es un fallo, pero no la redondea', async () => {
    const { onGanado, onSalir } = pintar([UNA, DE_OIR]);
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await contestar('C');
    await userEvent.click(screen.getByRole('button', { name: 'Ahora sin sonido' }));

    expect(await screen.findByRole('heading', { name: 'Esta vez no' })).toBeInTheDocument();
    expect(screen.getByText(/el aro pide hacerlo entero/)).toBeInTheDocument();
    expect(onGanado).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(onSalir).toHaveBeenCalledTimes(1);
  });

  it('ya redonda, se dice que repetirlo es por gusto', () => {
    pintar([UNA], true);
    expect(screen.getByText(/Ya la tienes redonda/)).toBeInTheDocument();
  });
});
