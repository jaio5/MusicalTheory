// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CLAVE_NUMERACION,
  elegirNumeracion,
  numeracionElegida,
  numeracionEnServidor,
  suscribirseALaNumeracion,
  useNumeracion,
} from './numeracion';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('la numeración elegida', () => {
  it('sin elegir, la de partida; en el servidor, también', () => {
    expect(numeracionElegida()).toBe('conservatorio');
    expect(numeracionEnServidor()).toBe('conservatorio');
  });

  it('elegir la guarda y avisa a quien escucha', () => {
    const oyente = vi.fn();
    const dejar = suscribirseALaNumeracion(oyente);
    elegirNumeracion('cientifica');
    expect(localStorage.getItem(CLAVE_NUMERACION)).toBe('cientifica');
    expect(numeracionElegida()).toBe('cientifica');
    expect(oyente).toHaveBeenCalledTimes(1);
    dejar();
    elegirNumeracion('conservatorio');
    expect(oyente).toHaveBeenCalledTimes(1);
  });

  it('lo guardado que no es una numeración no vale', () => {
    localStorage.setItem(CLAVE_NUMERACION, 'americana');
    expect(numeracionElegida()).toBe('conservatorio');
  });

  it('sin poder leer ni guardar, la de partida, y elegir vale en la pestaña', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect(numeracionElegida()).toBe('conservatorio');
    const { result } = renderHook(() => useNumeracion());
    act(() => elegirNumeracion('cientifica'));
    expect(result.current).toBe('cientifica');
    vi.restoreAllMocks();
    // Cuando vuelve a poderse guardar, manda lo guardado.
    act(() => elegirNumeracion('conservatorio'));
    expect(result.current).toBe('conservatorio');
  });

  it('sin localStorage, la de partida', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(numeracionElegida()).toBe('conservatorio');
  });

  it('se entera de lo que se elige en otra pestaña, y no de otras claves', () => {
    const { result } = renderHook(() => useNumeracion());
    expect(result.current).toBe('conservatorio');
    act(() => {
      localStorage.setItem(CLAVE_NUMERACION, 'cientifica');
      window.dispatchEvent(new StorageEvent('storage', { key: 'otra-cosa' }));
    });
    // Otra clave no avisa, pero el valor se lee al repintar por cualquier otra razón.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CLAVE_NUMERACION }));
    });
    expect(result.current).toBe('cientifica');
  });
});
