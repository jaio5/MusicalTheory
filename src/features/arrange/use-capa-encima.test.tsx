// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCapas } from '@state/capas';
import { deps, EntradaQueGraba } from '@state/entrada-para-tests';
import { useSessionStore } from '@state/session-store';
import { entradaActiva, useListening } from '@state/use-listening';

import { crearCabezal, crearReloj } from './cabezal';
import type { ArrangementPlayback } from './use-arrangement-player';
import { useCapaEncima } from './use-capa-encima';

/**
 * Grabar encima: primero el micro, después la canción, y la capa se guarda
 * cuando la canción deja de sonar, la pare quien la pare.
 */

function reproductor(cambios: Partial<ArrangementPlayback> = {}): ArrangementPlayback {
  return {
    playing: false,
    playingPartId: null,
    cabezal: crearCabezal(),
    reloj: crearReloj(),
    toggle: vi.fn(),
    grabarEncima: vi.fn(() => true),
    arranque: vi.fn(() => ({ empezoEn: 1040, salidaMs: 20, entradaMs: 2400 })),
    enUnFichero: vi.fn(async () => null),
    stop: vi.fn(),
    ...cambios,
  };
}

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.reset();
  useSessionStore.getState().actions.setTempo(100, 4);
  useCapas.getState().acciones.vaciar();
  vi.spyOn(performance, 'now').mockReturnValue(1000);
});

afterEach(async () => {
  vi.restoreAllMocks();
  const { result, unmount } = renderHook(() => useListening({}));
  await act(() => result.current.stop());
  unmount();
});

describe('grabar una capa encima', () => {
  it('abre el micro antes de que suene la cancion, y guarda la capa cuando se calla', async () => {
    const entrada = new EntradaQueGraba();
    const orden: string[] = [];
    vi.spyOn(entrada, 'startRecording').mockImplementation(() => {
      orden.push('micro');
      return true;
    });
    const quieto = reproductor({
      grabarEncima: vi.fn(() => {
        orden.push('cancion');
        return true;
      }),
    });
    const vista = renderHook(
      ({ player }: { player: ArrangementPlayback }) => useCapaEncima(player, deps(entrada)),
      { initialProps: { player: quieto } },
    );

    let empezo = false;
    await act(async () => {
      empezo = await vista.result.current.grabar();
    });
    expect(empezo).toBe(true);
    expect(orden).toEqual(['micro', 'cancion']);
    expect(vista.result.current.fase).toBe('grabando');

    // Suena, y mientras suena no se guarda nada.
    vista.rerender({ player: { ...quieto, playing: true } });
    expect(useCapas.getState().capas).toHaveLength(0);

    // Se calla —el botón de la barra o el último compás—: la capa se guarda.
    await act(async () => {
      vista.rerender({ player: quieto });
    });

    expect(useCapas.getState().capas).toMatchObject([
      // 1040 + 2400 de entrada + 20 de altavoz + 15 de micro − 1000.
      { desfaseMs: 2475, bpm: 100 },
    ]);
    expect(vista.result.current.fase).toBe('quieto');
    expect(entradaActiva()).toBeNull();
  });

  it('se guarda una vez, aunque la cancion vuelva a sonar y a callarse', async () => {
    const entrada = new EntradaQueGraba();
    const quieto = reproductor();
    const vista = renderHook(
      ({ player }: { player: ArrangementPlayback }) => useCapaEncima(player, deps(entrada)),
      { initialProps: { player: { ...quieto, playing: true } } },
    );
    await act(async () => {
      await vista.result.current.grabar();
    });
    await act(async () => {
      vista.rerender({ player: quieto });
    });

    vista.rerender({ player: { ...quieto, playing: true } });
    await act(async () => {
      vista.rerender({ player: quieto });
    });

    expect(useCapas.getState().capas).toHaveLength(1);
  });

  it('si el micro no se abre, la cancion no suena', async () => {
    const entrada = new EntradaQueGraba();
    entrada.alAbrir = 'denied';
    const player = reproductor();
    const vista = renderHook(() => useCapaEncima(player, deps(entrada)));

    let empezo = true;
    await act(async () => {
      empezo = await vista.result.current.grabar();
    });

    expect(empezo).toBe(false);
    expect(player.grabarEncima).not.toHaveBeenCalled();
    expect(vista.result.current.mensaje).not.toBeNull();
  });

  it('si no hay nada que sonar, lo grabado se tira y el micro se cierra', async () => {
    const entrada = new EntradaQueGraba();
    const player = reproductor({ grabarEncima: vi.fn(() => false) });
    const vista = renderHook(() => useCapaEncima(player, deps(entrada)));

    let empezo = true;
    await act(async () => {
      empezo = await vista.result.current.grabar();
    });

    expect(empezo).toBe(false);
    expect(entrada.stopRecording).toHaveBeenCalledTimes(1);
    expect(useCapas.getState().capas).toHaveLength(0);
    expect(entradaActiva()).toBeNull();
  });

  it('sin deps abre el micro de casa: no revienta al montarse', () => {
    const vista = renderHook(() => useCapaEncima(reproductor()));

    expect(vista.result.current.fase).toBe('quieto');
  });
});
