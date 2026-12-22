// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AudioInput } from '@audio/audio-input';
import { MAX_CAPAS } from '@core/music';

import { useCapas } from './capas';
import { deps, EntradaQueGraba, EntradaSorda } from './entrada-para-tests';
import { useSessionStore } from './session-store';
import { NO_CABEN_MAS, NO_SABE_GRABAR, NO_SE_GRABO, useGrabarCapa } from './use-grabar-capa';
import { entradaActiva, useListening } from './use-listening';

/**
 * Grabar una capa: el micro único, la grabadora de la entrada y la cuenta de
 * dónde cae el compás uno. Nada se queda abierto al acabar o al irse.
 */

const ARRANQUE = { empezoEn: 1040, salidaMs: 20, entradaMs: 2000 };

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.reset();
  useCapas.getState().acciones.vaciar();
  vi.spyOn(performance, 'now').mockReturnValue(1000);
});

afterEach(async () => {
  vi.restoreAllMocks();
  const { result, unmount } = renderHook(() => useListening({}));
  await act(() => result.current.stop());
  unmount();
});

describe('con el micro cerrado', () => {
  it('lo abre, graba, guarda la capa en su sitio y lo cierra', async () => {
    const entrada = new EntradaQueGraba();
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));

    let grabando = false;
    await act(async () => {
      grabando = await result.current.empezar();
    });
    expect(grabando).toBe(true);
    expect(result.current.fase).toBe('grabando');
    expect(entrada.grabando).toBe(true);

    await act(() => result.current.terminar(ARRANQUE, 96));

    expect(result.current.fase).toBe('quieto');
    expect(entradaActiva()).toBeNull();
    // 1040 + 2000 de entrada + 20 de altavoz + 15 de micro − 1000.
    expect(useCapas.getState().capas).toMatchObject([
      { nombre: 'Capa 1', desfaseMs: 2075, bpm: 96, segundos: 2, sampleRate: 48_000 },
    ]);
  });

  it('si no se abre, dice por que y no graba', async () => {
    const entrada = new EntradaQueGraba();
    entrada.alAbrir = 'denied';
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));

    let grabando = true;
    await act(async () => {
      grabando = await result.current.empezar();
    });

    expect(grabando).toBe(false);
    expect(result.current.fase).toBe('quieto');
    expect(result.current.mensaje).not.toBeNull();
  });

  it('sin motivo dicho, uno de reserva', async () => {
    const entrada = new EntradaQueGraba();
    entrada.alAbrir = 'idle';
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));

    await act(async () => {
      await result.current.empezar();
    });

    expect(result.current.mensaje).toMatch(/No se ha podido abrir el micrófono/);
  });

  it('una entrada que no sabe grabar se cierra y lo dice', async () => {
    const entrada = new EntradaSorda();
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));

    await act(async () => {
      await result.current.empezar();
    });

    expect(result.current.mensaje).toBe(NO_SABE_GRABAR);
    expect(entradaActiva()).toBeNull();
  });
});

describe('con el micro de la barra ya abierto', () => {
  async function abrirElDeLaBarra(entrada: AudioInput) {
    const barra = renderHook(() => useListening(deps(entrada)));
    await act(() => barra.result.current.start());
    return barra;
  }

  it('graba de ese y lo deja abierto', async () => {
    const entrada = new EntradaQueGraba();
    await abrirElDeLaBarra(entrada);
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));

    await act(async () => {
      await result.current.empezar();
    });
    await act(() => result.current.terminar(ARRANQUE, 96));

    expect(entradaActiva()).toBe(entrada);
    expect(useCapas.getState().capas).toHaveLength(1);
  });

  it('si no sabe grabar, no lo cierra', async () => {
    const entrada = new EntradaSorda();
    await abrirElDeLaBarra(entrada);
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));

    await act(async () => {
      await result.current.empezar();
    });

    expect(result.current.mensaje).toBe(NO_SABE_GRABAR);
    expect(entradaActiva()).toBe(entrada);
  });

  it('irse a mitad para la grabacion y no cierra el micro de la barra', async () => {
    const entrada = new EntradaQueGraba();
    await abrirElDeLaBarra(entrada);
    const { result, unmount } = renderHook(() => useGrabarCapa(deps(entrada)));
    await act(async () => {
      await result.current.empezar();
    });

    unmount();

    expect(entrada.stopRecording).toHaveBeenCalledTimes(1);
    expect(entradaActiva()).toBe(entrada);
  });
});

describe('lo que no llega a ser una capa', () => {
  it('con las que caben ya grabadas, no empieza y lo dice', async () => {
    for (let i = 0; i < MAX_CAPAS; i += 1) {
      useCapas.getState().acciones.anadir({
        samples: new Float32Array(1),
        sampleRate: 48_000,
        segundos: 1,
        desfaseMs: 0,
        bpm: 96,
      });
    }
    const entrada = new EntradaQueGraba();
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));

    let grabando = true;
    await act(async () => {
      grabando = await result.current.empezar();
    });

    expect(grabando).toBe(false);
    expect(result.current.mensaje).toBe(NO_CABEN_MAS);
    expect(entrada.grabando).toBe(false);
  });

  it('si la cancion no llego a sonar, lo grabado se tira sin decir nada', async () => {
    const entrada = new EntradaQueGraba();
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));
    await act(async () => {
      await result.current.empezar();
    });

    await act(() => result.current.terminar(null, 96));

    expect(useCapas.getState().capas).toHaveLength(0);
    expect(result.current.mensaje).toBeNull();
    expect(entradaActiva()).toBeNull();
  });

  it.each([null, { samples: new Float32Array(0), sampleRate: 48_000 }])(
    'sin sonido que guardar, pide volver a probar',
    async (grabado) => {
      const entrada = new EntradaQueGraba();
      entrada.grabado = grabado;
      const { result } = renderHook(() => useGrabarCapa(deps(entrada)));
      await act(async () => {
        await result.current.empezar();
      });

      await act(() => result.current.terminar(ARRANQUE, 96));

      expect(useCapas.getState().capas).toHaveLength(0);
      expect(result.current.mensaje).toBe(NO_SE_GRABO);
    },
  );

  it('empezar dos veces no abre dos grabaciones, y terminar sin empezar no hace nada', async () => {
    const entrada = new EntradaQueGraba();
    const empieza = vi.spyOn(entrada, 'startRecording');
    const { result } = renderHook(() => useGrabarCapa(deps(entrada)));

    await act(() => result.current.terminar(ARRANQUE, 96));
    expect(entrada.stopRecording).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.empezar();
      await result.current.empezar();
    });
    expect(empieza).toHaveBeenCalledTimes(1);
  });

  it('irse a mitad cierra el micro que abrio', async () => {
    const entrada = new EntradaQueGraba();
    const { result, unmount } = renderHook(() => useGrabarCapa(deps(entrada)));
    await act(async () => {
      await result.current.empezar();
    });

    unmount();
    await act(async () => {});

    expect(entrada.stopRecording).toHaveBeenCalledTimes(1);
    expect(entradaActiva()).toBeNull();
  });

  it('irse quieto no toca nada', () => {
    const entrada = new EntradaQueGraba();
    const { unmount } = renderHook(() => useGrabarCapa(deps(entrada)));

    unmount();

    expect(entrada.stopRecording).not.toHaveBeenCalled();
  });
});
