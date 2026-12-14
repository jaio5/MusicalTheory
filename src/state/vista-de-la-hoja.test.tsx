// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CLAVE_VISTA_DE_LA_HOJA,
  elegirVistaDeLaHoja,
  useVistaDeLaHoja,
  VISTA_DE_PARTIDA,
} from './vista-de-la-hoja';

/**
 * La vista de la hoja se recuerda en el aparato (adr/0193): quien lee tab no
 * vuelve cada día a una partitura que no lee.
 */
beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('la vista de la hoja', () => {
  it('sin elegir, la tab sola (adr/0202)', () => {
    const { result } = renderHook(() => useVistaDeLaHoja());
    expect(VISTA_DE_PARTIDA).toBe('tab');
    expect(result.current).toBe('tab');
  });

  it('en el servidor se pinta la de partida, aunque haya otra guardada', () => {
    localStorage.setItem(CLAVE_VISTA_DE_LA_HOJA, 'partitura');
    function Vista() {
      return <span>{useVistaDeLaHoja()}</span>;
    }
    expect(renderToString(<Vista />)).toContain(VISTA_DE_PARTIDA);
  });

  it('elegir la guarda y repinta', () => {
    const { result } = renderHook(() => useVistaDeLaHoja());
    act(() => elegirVistaDeLaHoja('partitura'));
    expect(result.current).toBe('partitura');
    expect(localStorage.getItem(CLAVE_VISTA_DE_LA_HOJA)).toBe('partitura');
  });

  it('lo guardado que no es una vista no vale', () => {
    localStorage.setItem(CLAVE_VISTA_DE_LA_HOJA, 'pianola');
    const { result } = renderHook(() => useVistaDeLaHoja());
    expect(result.current).toBe(VISTA_DE_PARTIDA);
  });

  it('sin poder leer ni guardar, la de partida, y elegir vale en la pestaña', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const { result } = renderHook(() => useVistaDeLaHoja());
    expect(result.current).toBe(VISTA_DE_PARTIDA);
    act(() => elegirVistaDeLaHoja('partitura'));
    expect(result.current).toBe('partitura');
    vi.restoreAllMocks();
    // Cuando vuelve a poderse guardar, manda lo guardado.
    act(() => elegirVistaDeLaHoja('bloques'));
    expect(result.current).toBe('bloques');
  });

  it('se entera de lo que se elige en otra pestaña, y no de otras claves', () => {
    const { result, unmount } = renderHook(() => useVistaDeLaHoja());
    act(() => {
      localStorage.setItem(CLAVE_VISTA_DE_LA_HOJA, 'tab');
      window.dispatchEvent(new StorageEvent('storage', { key: 'otra-cosa' }));
    });
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CLAVE_VISTA_DE_LA_HOJA }));
    });
    expect(result.current).toBe('tab');
    unmount();
    // Desmontado, elegir no avisa a nadie y no revienta.
    elegirVistaDeLaHoja('oculto');
  });
});
