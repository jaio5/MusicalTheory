// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { notasDelPunteo, tabDelPunteo } from '@core/instrument';
import { EMPTY_ARRANGEMENT, type Arrangement, type LeadNote } from '@core/music';

import { useArrangementStore } from './arrangement-store';
import { posicionDeLaNota, useCapo, useCuerdas, usePosicionDeLaNotaElegida } from './nota-elegida';
import { useSessionStore } from './session-store';

const NOTAS: LeadNote[] = [
  { id: 'n1', offset: 7, start: 0, length: 1 },
  { id: 'n2', offset: 9, start: 1, length: 1 },
  { id: 'n3', offset: 12, start: 2, length: 1 },
];

function cancion(capo?: number): Arrangement {
  return {
    parts: [{ id: 'p', name: 'Riff', blocks: [], notes: NOTAS, bars: 1 }],
    ...(capo === undefined ? {} : { capo }),
  };
}

describe('dónde va la nota elegida', () => {
  /**
   * Lo que enciende el mástil es lo que escribe la tablatura de la parte entera,
   * no el mejor sitio de la nota sola: con vecinas, la mano se queda donde está.
   */
  it('en la cuerda y el traste de la tablatura de su parte', () => {
    const tab = tabDelPunteo(notasDelPunteo(NOTAS, 0));
    const n2 = tab.notas.find((nota) => nota.id === 'n2')!;

    expect(posicionDeLaNota(cancion(), 'n2', 0)).toEqual({
      cabe: true,
      cuerda: n2.cuerda,
      traste: n2.traste,
      trasteEnElMastil: n2.traste,
    });
  });

  it('con capo, el traste se cuenta desde el capo y el mástil lo pinta desde la cejuela', () => {
    const tab = tabDelPunteo(notasDelPunteo(NOTAS, 0), { capo: 3 });
    const n1 = tab.notas.find((nota) => nota.id === 'n1')!;

    expect(posicionDeLaNota(cancion(3), 'n1', 0)).toEqual({
      cabe: true,
      cuerda: n1.cuerda,
      traste: n1.traste,
      trasteEnElMastil: n1.traste + 3,
    });
  });

  it('lo que no cabe en la guitarra se dice, y lo que no está es nulo', () => {
    const aguda: Arrangement = {
      parts: [
        {
          id: 'p',
          name: 'A',
          blocks: [],
          notes: [{ id: 'x', offset: 60, start: 0, length: 1 }],
          bars: 1,
        },
      ],
    };

    expect(posicionDeLaNota(aguda, 'x', 0)).toEqual({ cabe: false });
    expect(posicionDeLaNota(aguda, 'no-esta', 0)).toBeNull();
  });
});

describe('la nota elegida, desde el almacén', () => {
  beforeEach(() => {
    useArrangementStore.setState({ arrangement: cancion(2), selectedNoteId: null, past: [] });
    useSessionStore.setState({ pinnedKey: { tonic: 0, mode: 'major' } });
  });

  it('sin nada elegido, o sin tonalidad, no hay posición', () => {
    const { result } = renderHook(() => usePosicionDeLaNotaElegida());
    expect(result.current).toBeNull();

    act(() => useArrangementStore.getState().actions.elegirNota('n1'));
    expect(result.current).toMatchObject({ cabe: true });

    act(() => useSessionStore.setState({ pinnedKey: null, keyCandidates: [] }));
    expect(result.current).toBeNull();
  });

  it('las cuerdas son las de la afinación de la canción, y la nota va donde cae en ellas', () => {
    const { result } = renderHook(() => useCuerdas());
    expect(result.current.map((cuerda) => cuerda.midi)).toEqual([40, 45, 50, 55, 59, 64]);

    // Un Mi2 en Do mayor: la sexta al aire en la estándar, su traste 2 en Drop D.
    const grave: Arrangement = {
      parts: [
        {
          id: 'p',
          name: 'Riff',
          blocks: [],
          notes: [{ id: 'mi', offset: -20, start: 0, length: 1 }],
          bars: 1,
        },
      ],
    };
    expect(posicionDeLaNota(grave, 'mi', 0)).toMatchObject({ cuerda: 6, traste: 0 });
    const enDropD: Arrangement = { ...grave, afinacion: 'dropD' };
    expect(posicionDeLaNota(enDropD, 'mi', 0)).toMatchObject({ cuerda: 6, traste: 2 });

    act(() => useArrangementStore.setState({ arrangement: enDropD }));
    expect(result.current.map((cuerda) => cuerda.midi)).toEqual([38, 45, 50, 55, 59, 64]);
  });

  it('el capo es el de la canción, y cero sin él', () => {
    const { result } = renderHook(() => useCapo());
    expect(result.current).toBe(2);

    act(() => useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT }));
    expect(result.current).toBe(0);
  });
});
