// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CLAVE_NOTACION,
  elegirNotacion,
  notacionElegida,
  notacionEnServidor,
  suscribirseALaNotacion,
  useNotacion,
} from './notacion';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('la notación elegida', () => {
  it('sin elegir, la de partida; en el servidor, también', () => {
    expect(notacionElegida()).toBe('anglosajona');
    expect(notacionEnServidor()).toBe('anglosajona');
  });

  it('elegir la guarda y avisa a quien escucha', () => {
    const oyente = vi.fn();
    const dejar = suscribirseALaNotacion(oyente);
    elegirNotacion('latina');
    expect(localStorage.getItem(CLAVE_NOTACION)).toBe('latina');
    expect(notacionElegida()).toBe('latina');
    expect(oyente).toHaveBeenCalledTimes(1);
    dejar();
    elegirNotacion('anglosajona');
    expect(oyente).toHaveBeenCalledTimes(1);
  });

  it('lo guardado que no es una notación no vale', () => {
    localStorage.setItem(CLAVE_NOTACION, 'solfeo');
    expect(notacionElegida()).toBe('anglosajona');
  });

  it('sin poder leer ni guardar, la de partida, y elegir vale en la pestaña', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect(notacionElegida()).toBe('anglosajona');
    const { result } = renderHook(() => useNotacion());
    act(() => elegirNotacion('latina'));
    expect(result.current).toBe('latina');
    vi.restoreAllMocks();
    // Cuando vuelve a poderse guardar, manda lo guardado.
    act(() => elegirNotacion('anglosajona'));
    expect(result.current).toBe('anglosajona');
  });

  it('sin localStorage, la de partida', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(notacionElegida()).toBe('anglosajona');
  });

  it('se entera de lo que se elige en otra pestaña, y no de otras claves', () => {
    const { result } = renderHook(() => useNotacion());
    expect(result.current).toBe('anglosajona');
    act(() => {
      localStorage.setItem(CLAVE_NOTACION, 'latina');
      window.dispatchEvent(new StorageEvent('storage', { key: 'otra-cosa' }));
    });
    // Otra clave no avisa, pero el valor se lee al repintar por cualquier otra razón.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CLAVE_NOTACION }));
    });
    expect(result.current).toBe('latina');
  });
});
