// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReferenceTone } from '@audio/reference-tone';
import { midiToFrequency, type Cantar, type PitchReading, type Tocar } from '@core/music';
import { useSessionStore } from '@state/session-store';

import { createExercise, HOLD_MS } from '../exercise';
import { CantarLaNota, centsDeLaNota } from './CantarLaNota';
import { TocarUnTramo } from './TocarUnTramo';

/**
 * Los dos pasos que se contestan con el micro. Las notas se meten en el almacén a
 * mano, como las metería el motor de tono: un micrófono en jsdom no arranca.
 */
class TonoFalso implements ReferenceTone {
  sonadas: number[] = [];
  async play(frecuencia: number): Promise<void> {
    this.sonadas.push(frecuencia);
  }
  stop(): void {}
  async dispose(): Promise<void> {}
}

function sostener(midi: number, desde = 0, cents = 0) {
  const { actions } = useSessionStore.getState();
  const frecuencia = midiToFrequency(midi) * Math.pow(2, cents / 1200);
  act(() => {
    actions.setPitch(frecuencia, 1, desde);
    actions.setPitch(frecuencia, 1, desde + HOLD_MS + 10);
  });
}

beforeEach(() => {
  useSessionStore.getState().actions.reset();
});

/** Un micro que no se abre: el permiso denegado de verdad no se puede pedir en jsdom. */
const sinMicro = {
  createInput: () =>
    ({
      state: 'denied',
      start: vi.fn(async () => {
        throw new Error('denegado');
      }),
      stop: vi.fn(),
      onStateChange: () => () => {},
    }) as never,
};

describe('tocar un tramo', () => {
  const ESCALA = createExercise(0, 'major', 'major').steps;
  const TRAMO: Tocar = {
    tipo: 'tocar',
    enunciado: 'Toca estas 2 notas con la guitarra.',
    que: { escala: 'major' },
    desde: 2,
    hasta: 4,
  };

  it('con el micro abierto empieza solo, nota a nota, y avisa al terminar', () => {
    useSessionStore.setState({ listening: 'listening' });
    const onResuelto = vi.fn();
    render(
      <TocarUnTramo
        ejercicio={TRAMO}
        tonalidad={{ tonic: 0, mode: 'major' }}
        notacion="latina"
        onResuelto={onResuelto}
      />,
    );

    expect(screen.getByText(/Toca Mi/)).toBeInTheDocument();
    sostener(ESCALA[2]!.midi);
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Fa');
    sostener(ESCALA[3]!.midi, 1000);

    expect(onResuelto).toHaveBeenCalledWith(true, []);
    expect(screen.getByText('Tramo completo.')).toBeInTheDocument();
  });

  it('lo que costó se apunta en su posición del ejercicio entero', () => {
    useSessionStore.setState({ listening: 'listening' });
    const onResuelto = vi.fn();
    render(
      <TocarUnTramo
        ejercicio={TRAMO}
        tonalidad={{ tonic: 0, mode: 'major' }}
        notacion="anglosajona"
        onResuelto={onResuelto}
      />,
    );
    const { actions } = useSessionStore.getState();
    // Encontrarla y soltarla dos veces antes de sostenerla es que costó.
    for (const at of [0, 100]) {
      act(() => {
        actions.setPitch(midiToFrequency(ESCALA[2]!.midi), 1, at);
        actions.setPitch(null);
      });
    }
    sostener(ESCALA[2]!.midi, 200);
    sostener(ESCALA[3]!.midi, 1200);

    expect(onResuelto).toHaveBeenCalledWith(true, [2]);
  });

  it('sin el micro abierto pide empezar, y si no se abre lo dice y deja reintentarlo', async () => {
    const onResuelto = vi.fn();
    const tono = new TonoFalso();
    render(
      <TocarUnTramo
        ejercicio={{ ...TRAMO, que: { arpegio: 'tonales' }, desde: 0 }}
        tonalidad={{ tonic: 0, mode: 'major' }}
        notacion="anglosajona"
        onResuelto={onResuelto}
        createTone={() => tono}
        {...sinMicro}
      />,
    );
    expect(screen.getByText('El micrófono te escucha nota a nota.')).toBeInTheDocument();
    // El arpegio dice de qué acorde es cada nota.
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('C');

    await userEvent.click(screen.getByRole('button', { name: 'Oír la nota' }));
    expect(tono.sonadas).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    act(() => useSessionStore.setState({ listening: 'requesting' }));
    expect(screen.getByText('Abriendo el micrófono…')).toBeInTheDocument();
    act(() => useSessionStore.setState({ listening: 'denied' }));
    expect(screen.getByText(/El micrófono está cerrado/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Abrirlo' }));

    // «No me sale» apunta la nota en la que se estaba.
    await userEvent.click(screen.getByRole('button', { name: 'No me sale' }));
    expect(onResuelto).toHaveBeenCalledWith(false, [0]);
  });

  it('la vuelta lleva su flecha, y mientras se sostiene lo dice', () => {
    useSessionStore.setState({ listening: 'listening' });
    render(
      <TocarUnTramo
        ejercicio={{ ...TRAMO, desde: 8, hasta: 10 }}
        tonalidad={{ tonic: 0, mode: 'major' }}
        notacion="anglosajona"
        onResuelto={vi.fn()}
      />,
    );
    expect(screen.getAllByText('↓')).toHaveLength(2);
    act(() => useSessionStore.getState().actions.setPitch(midiToFrequency(ESCALA[8]!.midi), 1, 0));
    expect(screen.getByText(', sostenla')).toBeInTheDocument();
  });

  it('corregido deja de escuchar y no ofrece nada', () => {
    useSessionStore.setState({ listening: 'listening' });
    const onResuelto = vi.fn();
    render(
      <TocarUnTramo
        ejercicio={TRAMO}
        tonalidad={{ tonic: 0, mode: 'major' }}
        notacion="anglosajona"
        onResuelto={onResuelto}
        corregido
      />,
    );
    sostener(ESCALA[2]!.midi);
    expect(screen.queryByRole('button', { name: 'No me sale' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Empezar' })).toBeNull();
    expect(onResuelto).not.toHaveBeenCalled();
  });
});

describe('cantar una nota', () => {
  const CANTAR: Cantar = {
    tipo: 'cantar',
    enunciado: 'Suena una nota. Canta la que está a una tercera mayor de ella.',
    referencia: 60,
    objetivo: 64,
    nombre: 'E',
    toleranciaCents: 50,
    porque: 'Do–Mi: tercera mayor.',
  };

  const lectura = (midi: number, cents: number) => ({ midi, cents }) as PitchReading;

  // Una voz grave canta la nota una octava por debajo, y vale igual.
  it('la desviación se mide sin la octava', () => {
    expect(centsDeLaNota(lectura(64, 10), 64)).toBe(10);
    expect(centsDeLaNota(lectura(52, -20), 64)).toBe(-20);
    expect(centsDeLaNota(lectura(65, 0), 64)).toBe(100);
    expect(centsDeLaNota(lectura(58, 0), 64)).toBe(-600);
  });

  it('se da por cantada sostenida y afinada, y guía mientras tanto', () => {
    useSessionStore.setState({ listening: 'listening' });
    const onResuelto = vi.fn();
    render(<CantarLaNota ejercicio={CANTAR} onResuelto={onResuelto} />);

    expect(screen.getByText('Canta y sostén la nota.')).toBeInTheDocument();
    act(() => useSessionStore.getState().actions.setPitch(midiToFrequency(62), 1, 0));
    expect(screen.getByText('Un poco más arriba.')).toBeInTheDocument();
    act(() => useSessionStore.getState().actions.setPitch(midiToFrequency(66), 1, 10));
    expect(screen.getByText('Un poco más abajo.')).toBeInTheDocument();
    act(() => useSessionStore.getState().actions.setPitch(null));
    expect(screen.getByText('Canta y sostén la nota.')).toBeInTheDocument();

    sostener(52, 100, 20);
    expect(onResuelto).toHaveBeenCalledWith(true, []);
    expect(onResuelto).toHaveBeenCalledTimes(1);
  });

  /**
   * Mientras suena la referencia, lo que entra por el micro es el altavoz: si la
   * nota que hay que cantar es la misma, se daría por cantada sin abrir la boca.
   */
  it('mientras suena la referencia el micro no cuenta', async () => {
    useSessionStore.setState({ listening: 'listening' });
    const onResuelto = vi.fn();
    const tono = new TonoFalso();
    let ahora = 0;
    render(
      <CantarLaNota
        ejercicio={{ ...CANTAR, objetivo: 60 }}
        onResuelto={onResuelto}
        createTone={() => tono}
        ahora={() => ahora}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Oír la referencia' }));
    expect(tono.sonadas[0]).toBeCloseTo(midiToFrequency(60), 1);
    sostener(60);
    expect(onResuelto).not.toHaveBeenCalled();

    ahora = 5000;
    sostener(60, 2000);
    expect(onResuelto).toHaveBeenCalledWith(true, []);
  });

  it('sin micro lo pide, dice cómo va y deja decir que no sale', async () => {
    const onResuelto = vi.fn();
    render(<CantarLaNota ejercicio={CANTAR} onResuelto={onResuelto} {...sinMicro} />);

    expect(screen.getByText('Escucha la referencia y canta la otra.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir el micro y cantar' }));
    act(() => useSessionStore.setState({ listening: 'requesting' }));
    expect(screen.getByText('Abriendo el micrófono…')).toBeInTheDocument();
    act(() => useSessionStore.setState({ listening: 'denied' }));
    expect(screen.getByText('El micrófono está cerrado.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'No me sale' }));
    expect(onResuelto).toHaveBeenCalledWith(false, []);
  });

  it('corregido no escucha ni ofrece «No me sale»', () => {
    useSessionStore.setState({ listening: 'listening' });
    const onResuelto = vi.fn();
    render(<CantarLaNota ejercicio={CANTAR} onResuelto={onResuelto} corregido />);
    sostener(64);
    expect(onResuelto).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'No me sale' })).toBeNull();
  });
});
