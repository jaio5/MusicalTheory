// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import type { KeyboardEvent } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { findNote, pitchClassFromName } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { posicionDeLaNota } from '@state/nota-elegida';

import { useTeclasDelLienzo } from './use-teclas-del-lienzo';

const DO = pitchClassFromName('C');

function conNota(offset: number, capo = 0) {
  const { actions } = useArrangementStore.getState();
  actions.replace({
    parts: [
      {
        id: 'p',
        name: 'Estrofa',
        bars: 4,
        blocks: [],
        notes: [{ id: 'n', offset, start: 0, length: 1 }],
      },
    ],
  });
  actions.setCapo(capo);
  const apuntarFoco = vi.fn();
  const { result } = renderHook(() =>
    useTeclasDelLienzo({
      tonic: DO,
      selectedNoteId: 'n',
      elegirBloque: vi.fn(),
      elegirNota: vi.fn(),
      apuntarFoco,
    }),
  );
  const teclear = (key: string, mas: Partial<KeyboardEvent> = {}) => {
    const preventDefault = vi.fn();
    result.current.teclaEnPunteo({ key, preventDefault, ...mas } as unknown as KeyboardEvent);
    return preventDefault;
  };
  return { teclear, apuntarFoco };
}

const nota = () => findNote(useArrangementStore.getState().arrangement, 'n')?.note;

beforeEach(() => {
  useArrangementStore.getState().actions.replace({ parts: [] });
});

/** Una cifra sobre la nota elegida escribe su traste (adr/0210). */
describe('Teclear el traste de la nota elegida', () => {
  it('una cifra la lleva a ese traste de su cuerda, y la fija ahí', () => {
    // El Do central sale en el 1 de la segunda.
    const { teclear, apuntarFoco } = conNota(0);

    const preventDefault = teclear('3');

    expect(nota()).toMatchObject({ offset: 2, cuerda: 2 });
    expect(preventDefault).toHaveBeenCalled();
    expect(apuntarFoco).toHaveBeenCalledWith({ que: 'nota', id: 'n' });
  });

  it('es un solo paso del deshacer', () => {
    const { teclear } = conNota(0);
    teclear('3');

    useArrangementStore.getState().actions.undo();

    expect(nota()?.offset).toBe(0);
    expect(nota()?.cuerda).toBeUndefined();
  });

  it('dos cifras seguidas son un traste de dos cifras', () => {
    const { teclear } = conNota(0);

    teclear('1');
    teclear('2');

    // El 12 de la segunda: una octava sobre el Si al aire.
    expect(nota()).toMatchObject({ offset: 11, cuerda: 2 });
  });

  it('sin haber tecleado antes, la cifra no se junta con el traste que había', () => {
    const { teclear } = conNota(0);

    teclear('2');

    expect(nota()?.offset).toBe(1);
  });

  it('otra tecla entre medias corta la cuenta', () => {
    const { teclear } = conNota(0);

    teclear('1');
    teclear('x');
    teclear('2');

    expect(nota()?.offset).toBe(1);
  });

  it('si las dos cifras juntas no dan una nota que quepa, vale la última', () => {
    // El 2 de la prima; un 1 detrás sería el 21, que en Do pasa del techo.
    const { teclear } = conNota(6);
    teclear('2');

    teclear('1');

    expect(nota()).toMatchObject({ offset: 5, cuerda: 1 });
  });

  it('con Ctrl, Cmd o Alt la cifra es del navegador', () => {
    const { teclear } = conNota(0);

    expect(teclear('3', { ctrlKey: true })).not.toHaveBeenCalled();
    expect(teclear('3', { metaKey: true })).not.toHaveBeenCalled();
    expect(teclear('3', { altKey: true })).not.toHaveBeenCalled();
    expect(nota()?.offset).toBe(0);
  });

  it('una nota que no cabe en la guitarra no tiene traste que escribir', () => {
    const { teclear } = conNota(-24);

    expect(teclear('3')).not.toHaveBeenCalled();
    expect(nota()?.offset).toBe(-24);
  });
});

/**
 * En una parte que sube desde Si, lo que se lee lleva una octava que lo guardado
 * no lleva (adr/0253): las teclas escriben donde suena.
 */
describe('Las teclas en una parte que sube de tono', () => {
  const SI = pitchClassFromName('B');

  function enUnaParteSubida() {
    const { actions } = useArrangementStore.getState();
    actions.replace({
      parts: [
        {
          id: 'p',
          name: 'Estribillo',
          bars: 4,
          blocks: [],
          sube: 2,
          notes: [{ id: 'n', offset: 0, start: 0, length: 1 }],
        },
      ],
    });
    const { result } = renderHook(() =>
      useTeclasDelLienzo({
        tonic: SI,
        selectedNoteId: 'n',
        elegirBloque: vi.fn(),
        elegirNota: vi.fn(),
        apuntarFoco: vi.fn(),
      }),
    );
    return (key: string) =>
      result.current.teclaEnPunteo({ key, preventDefault: vi.fn() } as unknown as KeyboardEvent);
  }

  const donde = () => posicionDeLaNota(useArrangementStore.getState().arrangement, 'n', SI);

  it('la cifra la lleva a ese traste de la cuerda donde suena', () => {
    const teclear = enUnaParteSubida();
    // El Do sostenido de arriba: en la primera, traste 9.
    expect(donde()).toMatchObject({ cabe: true, cuerda: 1, traste: 9 });

    teclear('5');

    expect(donde()).toMatchObject({ cabe: true, cuerda: 1, traste: 5 });
    // Cuatro trastes menos: lo guardado baja cuatro semitonos, no dieciséis.
    expect(nota()?.offset).toBe(-4);
  });

  it('el más la sube medio tono', () => {
    const teclear = enUnaParteSubida();
    teclear('+');
    expect(nota()?.offset).toBe(1);
  });
});
