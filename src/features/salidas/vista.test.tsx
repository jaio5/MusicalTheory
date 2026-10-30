// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useVistaDeLasIdeas } from './vista';

/** Cómo se ven las ideas es preferencia de quien mira, y se recuerda (adr/0153). */

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('la vista de las ideas', () => {
  it('empieza en cifrados, y lo elegido se recuerda', () => {
    const { result, unmount } = renderHook(() => useVistaDeLasIdeas());
    expect(result.current[0]).toBe('acordes');

    act(() => result.current[1]('partitura'));
    expect(result.current[0]).toBe('partitura');
    unmount();

    expect(renderHook(() => useVistaDeLasIdeas()).result.current[0]).toBe('partitura');
  });

  it('lo guardado que no es una vista se lee como cifrados', () => {
    localStorage.setItem('caos-ordenado:ideas-vista', 'pentagrama');
    expect(renderHook(() => useVistaDeLasIdeas()).result.current[0]).toBe('acordes');
  });

  it('sin almacenamiento, cifrados, y elegir sigue valiendo durante la visita', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const { result } = renderHook(() => useVistaDeLasIdeas());
    expect(result.current[0]).toBe('acordes');

    act(() => result.current[1]('tablatura'));
    expect(result.current[0]).toBe('tablatura');
  });
});
