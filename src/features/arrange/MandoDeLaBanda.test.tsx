// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useSessionStore } from '@state/session-store';
import { DEFAULT_PREFERENCES } from '@state/workspace';

import { MandoDeLaBanda } from './MandoDeLaBanda';

/**
 * El mando de la banda: encenderla, el estilo y las pistas sueltas.
 *
 * El `popover` no existe en jsdom, así que el panel está siempre en el árbol y
 * se pulsa directamente: lo que se fija es lo que cambia en el estado, no cómo
 * se abre, que eso lo hace el navegador.
 */
beforeEach(() => {
  useSessionStore.setState({ banda: DEFAULT_PREFERENCES.banda, styleId: 'rock' });
});

afterEach(() => {
  useSessionStore.setState({ banda: DEFAULT_PREFERENCES.banda, styleId: 'rock' });
});

describe('el mando de la banda', () => {
  it('apagada de fabrica, lo dice el boton que abre el panel', () => {
    render(<MandoDeLaBanda />);

    expect(screen.getByRole('button', { name: 'Banda, apagada' })).toBeTruthy();
  });

  it('se enciende y el boton dice el estilo', () => {
    render(<MandoDeLaBanda />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Que toque debajo de la canción', hidden: true }),
    );

    expect(useSessionStore.getState().banda.encendida).toBe(true);
    expect(screen.getByRole('button', { name: 'Banda: Rock, encendida' })).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Toca debajo de la canción', hidden: true }),
    );
    expect(useSessionStore.getState().banda.encendida).toBe(false);
  });

  it('el estilo es el de la cancion', () => {
    render(<MandoDeLaBanda />);

    fireEvent.change(screen.getByLabelText('Estilo'), { target: { value: 'reggae' } });

    expect(useSessionStore.getState().styleId).toBe('reggae');
  });

  it('con la banda apagada, las pistas no se tocan', () => {
    render(<MandoDeLaBanda />);

    expect(
      (screen.getByRole('button', { name: 'Bajo', hidden: true }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('cada pista se apaga suelta', () => {
    useSessionStore.setState({ banda: { ...DEFAULT_PREFERENCES.banda, encendida: true } });
    render(<MandoDeLaBanda />);

    fireEvent.click(screen.getByRole('button', { name: 'Acompañamiento', hidden: true }));

    expect(useSessionStore.getState().banda.pistas).toEqual({
      bateria: true,
      bajo: true,
      acompanamiento: false,
    });
    expect(
      screen
        .getByRole('button', { name: 'Acompañamiento', hidden: true })
        .getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('cada pista tiene su volumen, que se guarda sin tocar su interruptor (adr/0244)', () => {
    useSessionStore.setState({ banda: { ...DEFAULT_PREFERENCES.banda, encendida: true } });
    render(<MandoDeLaBanda />);
    const bajo = screen.getByRole('slider', { name: 'Volumen: Bajo', hidden: true });
    expect(bajo).toHaveProperty('value', '100');

    fireEvent.change(bajo, { target: { value: '40' } });

    const { banda } = useSessionStore.getState();
    expect(banda.volumenes).toEqual({ bateria: 1, bajo: 0.4, acompanamiento: 1 });
    expect(banda.pistas.bajo).toBe(true);
    expect(bajo.getAttribute('aria-valuetext')).toBe('40 por ciento');
  });

  it('el volumen de una pista apagada, o con la banda apagada, no se mueve', () => {
    render(<MandoDeLaBanda />);
    const mando = (nombre: string) =>
      screen.getByRole('slider', { name: `Volumen: ${nombre}`, hidden: true }) as HTMLInputElement;
    expect(mando('Batería').disabled).toBe(true);

    act(() =>
      useSessionStore.setState({
        banda: {
          ...DEFAULT_PREFERENCES.banda,
          encendida: true,
          pistas: { bateria: true, bajo: false, acompanamiento: true },
        },
      }),
    );

    expect(mando('Batería').disabled).toBe(false);
    expect(mando('Bajo').disabled).toBe(true);
  });

  it('el boton que abre no hace nada mas que abrir', () => {
    render(<MandoDeLaBanda />);

    fireEvent.click(screen.getByRole('button', { name: 'Banda, apagada' }));

    expect(useSessionStore.getState().banda).toEqual(DEFAULT_PREFERENCES.banda);
  });
});
