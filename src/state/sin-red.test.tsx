// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pararSiNoHayRed, useParadoSinRed } from './sin-red';

function volverLaRed() {
  act(() => {
    window.dispatchEvent(new Event('online'));
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  act(() => {
    pararSiNoHayRed();
  });
});

function Chivato() {
  return <p>{useParadoSinRed() ? 'parado' : 'libre'}</p>;
}

describe('parar un cambio de pantalla sin red', () => {
  it('con red no para nada', () => {
    const { result } = renderHook(() => useParadoSinRed());

    expect(pararSiNoHayRed()).toBe(false);
    expect(result.current).toBe(false);
  });

  it('sin red para, y lo sabe quien enseña el aviso', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { result } = renderHook(() => useParadoSinRed());

    act(() => {
      expect(pararSiNoHayRed()).toBe(true);
    });
    expect(result.current).toBe(true);

    // Otro intento sin red no cambia nada: sigue parado.
    act(() => {
      expect(pararSiNoHayRed()).toBe(true);
    });
    expect(result.current).toBe(true);
  });

  it('al volver la red deja de decirlo, y no vuelve a salir si se va otra vez', () => {
    const red = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { result } = renderHook(() => useParadoSinRed());
    act(() => {
      pararSiNoHayRed();
    });

    red.mockReturnValue(true);
    volverLaRed();
    expect(result.current).toBe(false);

    red.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current).toBe(false);
  });

  it('un intento con red también lo quita', () => {
    const red = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { result } = renderHook(() => useParadoSinRed());
    act(() => {
      pararSiNoHayRed();
    });

    red.mockReturnValue(true);
    act(() => {
      expect(pararSiNoHayRed()).toBe(false);
    });
    expect(result.current).toBe(false);
  });

  it('deja de escuchar la red cuando nadie mira, y con dos mirando escucha una vez', () => {
    const poner = vi.spyOn(window, 'addEventListener');
    const quitar = vi.spyOn(window, 'removeEventListener');
    const uno = renderHook(() => useParadoSinRed());
    const otro = renderHook(() => useParadoSinRed());
    expect(poner.mock.calls.filter(([tipo]) => tipo === 'online')).toHaveLength(1);

    uno.unmount();
    expect(quitar.mock.calls.filter(([tipo]) => tipo === 'online')).toHaveLength(0);
    otro.unmount();
    expect(quitar.mock.calls.filter(([tipo]) => tipo === 'online')).toHaveLength(1);
  });

  it('en el servidor no hay nada que decir', () => {
    expect(renderToString(<Chivato />)).toContain('libre');
  });
});
