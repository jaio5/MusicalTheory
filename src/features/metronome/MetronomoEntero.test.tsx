// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import type { Metronome as MetronomeEngine, MetronomeOptions } from '@audio/metronome';
import { MAX_BPM, MIN_BPM } from '@core/music';
import { useSessionStore } from '@state/session-store';

import { MetronomoEntero } from './MetronomoEntero';

class MetronomoFalso implements MetronomeEngine {
  running = false;
  arranques: MetronomeOptions[] = [];
  tempos: number[] = [];
  paradas = 0;
  soltado = false;

  async start(options: MetronomeOptions): Promise<void> {
    this.arranques.push(options);
    this.running = true;
  }

  setBpm(bpm: number): void {
    this.tempos.push(bpm);
  }

  stop(): void {
    this.paradas += 1;
    this.running = false;
  }

  async dispose(): Promise<void> {
    this.soltado = true;
  }
}

const tempo = () => useSessionStore.getState().bpm;

function montar(ahora?: () => number) {
  const motor = new MetronomoFalso();
  const vista = render(<MetronomoEntero createMetronome={() => motor} ahora={ahora} />);
  return { motor, ...vista };
}

const pulsar = async (nombre: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: nombre }));
  });
};

beforeEach(() => {
  useSessionStore.getState().actions.setTempo(100, 4);
});

/** El metrónomo a toda la pantalla (adr/0211). */
describe('El metrónomo entero', () => {
  it('enseña el tempo en grande y un pulso por cada tiempo del compas', () => {
    const { container } = montar();

    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText('pulsos por minuto')).toBeInTheDocument();
    expect(container.querySelectorAll('[aria-hidden="true"] > span.rounded-full')).toHaveLength(4);
  });

  it('empieza y para con el mismo boton, con el tempo y el compas de la pantalla', async () => {
    const { motor } = montar();

    await pulsar('Empezar');

    expect(motor.arranques[0]).toMatchObject({ bpm: 100, beatsPerBar: 4 });
    expect(screen.getByText('Metrónomo a 100 pulsos por minuto')).toBeInTheDocument();

    await pulsar('Parar');

    expect(motor.paradas).toBe(1);
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeInTheDocument();
    expect(screen.getByText('Metrónomo parado')).toBeInTheDocument();
  });

  it('el pulso que suena se enciende', async () => {
    const { motor, container } = montar();
    await pulsar('Empezar');

    act(() => motor.arranques[0]?.onBeat?.(2));

    const pulsos = [...container.querySelectorAll('[aria-hidden="true"] > span.rounded-full')];
    expect(pulsos[2]).toHaveClass('bg-brass-dim');
    expect(pulsos[0]).not.toHaveClass('bg-brass-dim');
  });

  it('menos y mas cambian el tempo de uno en uno, tambien sonando', async () => {
    const { motor } = montar();
    await pulsar('Empezar');

    await pulsar('Un pulso más por minuto');
    await pulsar('Un pulso menos por minuto');
    await pulsar('Un pulso menos por minuto');

    expect(tempo()).toBe(99);
    expect(motor.tempos).toEqual([101, 100, 99]);
  });

  it('en los extremos el mando se apaga', () => {
    useSessionStore.getState().actions.setTempo(MIN_BPM, 4);
    const { unmount } = montar();
    expect(screen.getByRole('button', { name: 'Un pulso menos por minuto' })).toBeDisabled();
    unmount();

    useSessionStore.getState().actions.setTempo(MAX_BPM, 4);
    montar();
    expect(screen.getByRole('button', { name: 'Un pulso más por minuto' })).toBeDisabled();
  });

  it('el deslizador pone el tempo, sin motor todavia', () => {
    montar();

    fireEvent.change(screen.getByRole('slider', { name: 'Tempo, de lento a rápido' }), {
      target: { value: '140' },
    });

    expect(tempo()).toBe(140);
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '140 pulsos por minuto');
  });

  it('cambiar de compas parado solo lo apunta', async () => {
    const { motor } = montar();
    const compas = screen.getByRole('group', { name: 'Pulsos por compás' });

    await act(async () => {
      fireEvent.click(compas.querySelector('button:nth-of-type(3)')!);
    });

    expect(useSessionStore.getState().beatsPerBar).toBe(3);
    expect(motor.arranques).toHaveLength(0);
  });

  it('y sonando vuelve a arrancar en el uno con el compas nuevo', async () => {
    const { motor } = montar();
    await pulsar('Empezar');
    const compas = screen.getByRole('group', { name: 'Pulsos por compás' });

    await act(async () => {
      fireEvent.click(compas.querySelector('button:nth-of-type(5)')!);
    });

    expect(motor.paradas).toBe(1);
    expect(motor.arranques[1]).toMatchObject({ bpm: 100, beatsPerBar: 6 });
  });

  it('marcar el pulso tres veces pone el tempo que se marco', async () => {
    const instantes = [0, 500, 1000];
    montar(() => instantes.shift()!);

    await pulsar('Marcar el pulso');
    await pulsar('Marcar el pulso');
    expect(tempo()).toBe(100);
    await pulsar('Marcar el pulso');

    // Un toque cada medio segundo son 120 por minuto.
    expect(tempo()).toBe(120);
  });

  it('sin reloj de prueba usa el del navegador', async () => {
    montar();

    await pulsar('Marcar el pulso');

    expect(tempo()).toBe(100);
  });

  it('al salir se calla', async () => {
    const { motor, unmount } = montar();
    await pulsar('Empezar');

    unmount();

    expect(motor.soltado).toBe(true);
  });

  it('y sin haberlo puesto nunca, salir no revienta', () => {
    const { unmount } = render(<MetronomoEntero />);

    expect(() => unmount()).not.toThrow();
  });
});
