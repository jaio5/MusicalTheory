// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ponerAudioFalso, quitarAudioFalso, type ContextoDeAudioFalso } from '@audio/para-tests';

import {
  avisosEncendidos,
  CLAVE_AVISOS,
  encenderAvisos,
  soltarLosAvisos,
  suscribirseALosAvisos,
  useAvisosSonoros,
} from './avisos-sonoros';
import { entradaActiva } from './use-listening';

/**
 * El interruptor de los avisos y su silencio con el micro.
 *
 * Lo que manda aquí son dos decisiones del usuario: **encendidos por defecto** y
 * **callados mientras el micro escucha**. El micro se pregunta a la fuente única
 * (`use-listening.ts`), así que es eso lo que se finge.
 */

vi.mock('./use-listening', () => ({ entradaActiva: vi.fn(() => null) }));

let contexto: ContextoDeAudioFalso;

beforeEach(() => {
  localStorage.clear();
  contexto = ponerAudioFalso();
  vi.mocked(entradaActiva).mockReturnValue(null);
});

afterEach(async () => {
  await soltarLosAvisos();
  quitarAudioFalso();
  vi.restoreAllMocks();
});

describe('el interruptor', () => {
  it('sin haber elegido nada, encendidos', () => {
    expect(avisosEncendidos()).toBe(true);
  });

  it('apagarlos se guarda, y encenderlos borra lo guardado', () => {
    encenderAvisos(false);
    expect(localStorage.getItem(CLAVE_AVISOS)).toBe('no');
    expect(avisosEncendidos()).toBe(false);

    encenderAvisos(true);
    expect(localStorage.getItem(CLAVE_AVISOS)).toBeNull();
    expect(avisosEncendidos()).toBe(true);
  });

  it('sin poder guardar se mueve igual, aunque no se recuerde', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    encenderAvisos(false);

    expect(avisosEncendidos()).toBe(false);
  });

  it('avisa a quien escucha, y deja de avisar al soltarlo', () => {
    const oyente = vi.fn();
    const soltar = suscribirseALosAvisos(oyente);

    encenderAvisos(false);
    expect(oyente).toHaveBeenCalledTimes(1);

    soltar();
    encenderAvisos(true);
    expect(oyente).toHaveBeenCalledTimes(1);
  });

  it('lo cambiado en otra pestaña también llega; otras claves no', () => {
    const oyente = vi.fn();
    const soltar = suscribirseALosAvisos(oyente);

    dispatchEvent(new StorageEvent('storage', { key: 'caos-ordenado:tema' }));
    expect(oyente).not.toHaveBeenCalled();

    dispatchEvent(new StorageEvent('storage', { key: CLAVE_AVISOS }));
    expect(oyente).toHaveBeenCalledTimes(1);

    soltar();
    dispatchEvent(new StorageEvent('storage', { key: CLAVE_AVISOS }));
    expect(oyente).toHaveBeenCalledTimes(1);
  });
});

describe('useAvisosSonoros', () => {
  it('suena: acierto, lección hecha y unidad cerrada', async () => {
    const { result } = renderHook(() => useAvisosSonoros());

    expect(await result.current.acierto()).toBe(true);
    expect(await result.current.leccionHecha(7)).toBe(true);
    expect(await result.current.unidadCerrada()).toBe(true);
    // 2 + 6 + 13 cuerdas, todas en el mismo contexto.
    expect(contexto.fuentes).toHaveLength(21);
    expect(contexto.salidas).toHaveLength(1);
  });

  it('con el micro abierto no suena', async () => {
    vi.mocked(entradaActiva).mockReturnValue({} as ReturnType<typeof entradaActiva>);
    const { result } = renderHook(() => useAvisosSonoros());

    expect(await result.current.acierto()).toBe(false);
    expect(contexto.fuentes).toHaveLength(0);
  });

  it('con el interruptor apagado no suena', async () => {
    const { result } = renderHook(() => useAvisosSonoros());

    act(() => result.current.cambiar(false));

    expect(result.current.encendidos).toBe(false);
    expect(await result.current.acierto()).toBe(false);
    expect(await result.current.leccionHecha()).toBe(false);
    expect(await result.current.unidadCerrada()).toBe(false);
    expect(contexto.fuentes).toHaveLength(0);
  });

  it('el interruptor se ve encendido de partida y sigue al cambiarlo', () => {
    const { result } = renderHook(() => useAvisosSonoros());
    expect(result.current.encendidos).toBe(true);

    act(() => result.current.cambiar(false));
    expect(result.current.encendidos).toBe(false);

    act(() => result.current.cambiar(true));
    expect(result.current.encendidos).toBe(true);
  });

  it('en el servidor se pinta encendido, que es el de partida', () => {
    encenderAvisos(false);
    function Interruptor() {
      return <span>{useAvisosSonoros().encendidos ? 'sí' : 'no'}</span>;
    }

    expect(renderToString(<Interruptor />)).toContain('sí');
  });
});
