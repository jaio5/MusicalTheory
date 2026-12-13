// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NADA_GUARDADO } from '@core/music';

import {
  apuntarConseguidos,
  apuntarLogro,
  CLAVE_RETOS,
  olvidarElRecien,
  retosEnServidor,
  retosGuardados,
  suscribirseALosRetos,
  useRetosGuardados,
  useRetosRecien,
} from './retos';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('lo conseguido en los retos', () => {
  it('sin nada guardado no hay nada; en el servidor, tampoco', () => {
    expect(retosGuardados()).toBe(NADA_GUARDADO);
    expect(retosEnServidor()).toBe(NADA_GUARDADO);
  });

  it('apuntar un logro lo guarda una vez y avisa una vez', () => {
    const oyente = vi.fn();
    const dejar = suscribirseALosRetos(oyente);
    apuntarLogro('afinado');
    apuntarLogro('afinado');
    expect(JSON.parse(localStorage.getItem(CLAVE_RETOS)!)).toEqual({
      conseguidos: [],
      logros: ['afinado'],
    });
    expect(oyente).toHaveBeenCalledTimes(1);
    dejar();
    apuntarLogro('ensayado');
    expect(oyente).toHaveBeenCalledTimes(1);
  });

  it('apuntar conseguidos añade solo los que faltan', () => {
    const oyente = vi.fn();
    const dejar = suscribirseALosRetos(oyente);
    apuntarConseguidos(['afinar', 'primer-acorde']);
    apuntarConseguidos(['primer-acorde']);
    apuntarConseguidos(['afinar', 'melodia']);
    expect([...retosGuardados().conseguidos].sort()).toEqual([
      'afinar',
      'melodia',
      'primer-acorde',
    ]);
    expect(oyente).toHaveBeenCalledTimes(2);
    dejar();
  });

  it('mientras nada cambia devuelve el mismo objeto', () => {
    apuntarLogro('ensayado');
    expect(retosGuardados()).toBe(retosGuardados());
  });

  it('se entera de lo apuntado en otra pestaña, y no de otras claves', () => {
    const { result } = renderHook(() => useRetosGuardados());
    expect(result.current.logros.size).toBe(0);
    act(() => {
      localStorage.setItem(CLAVE_RETOS, '{"conseguidos":[],"logros":["afinado"]}');
      window.dispatchEvent(new StorageEvent('storage', { key: 'otra-cosa' }));
    });
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CLAVE_RETOS }));
    });
    expect([...result.current.logros]).toEqual(['afinado']);
  });

  it('sin poder leer ni guardar, lo apuntado vale en la pestaña', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const { result } = renderHook(() => useRetosGuardados());
    expect(result.current).toBe(NADA_GUARDADO);
    act(() => apuntarLogro('afinado'));
    expect([...result.current.logros]).toEqual(['afinado']);
    vi.restoreAllMocks();
    // Cuando vuelve a poderse guardar, se guarda lo de la pestaña con lo nuevo.
    act(() => apuntarConseguidos(['afinar']));
    expect(JSON.parse(localStorage.getItem(CLAVE_RETOS)!)).toEqual({
      conseguidos: ['afinar'],
      logros: ['afinado'],
    });
  });
});

describe('lo recién conseguido', () => {
  it('se dice solo si se pide, y se olvida al leerlo', () => {
    const { result } = renderHook(() => useRetosRecien());
    act(() => apuntarConseguidos(['afinar']));
    expect(result.current).toBeNull();
    act(() => apuntarConseguidos(['primer-acorde', 'acaba-en-casa'], true));
    expect(result.current).toEqual(['primer-acorde', 'acaba-en-casa']);
    const oyente = vi.fn();
    const dejar = suscribirseALosRetos(oyente);
    act(() => olvidarElRecien());
    act(() => olvidarElRecien());
    expect(result.current).toBeNull();
    expect(oyente).toHaveBeenCalledTimes(1);
    dejar();
  });

  it('en el servidor no hay nada que decir', () => {
    function Recien() {
      return createElement('p', null, useRetosRecien()?.join() ?? 'nada');
    }
    expect(renderToString(createElement(Recien))).toContain('nada');
  });
});
