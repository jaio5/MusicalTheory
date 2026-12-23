import { beforeEach, describe, expect, it } from 'vitest';

import { arranquesDeUnaIdea, blockChord, EMPTY_ARRANGEMENT, MAX_PARTS } from '@core/music';

import { useArrangementStore } from './arrangement-store';
import { empezarConUnArranque } from './empezar-con-un-arranque';
import { useSessionStore } from './session-store';

beforeEach(() => {
  useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [] });
  useSessionStore.getState().actions.reset();
});

describe('empezarConUnArranque', () => {
  it('escribe la parte, pone la tonalidad y pone el tempo', () => {
    const [andaluza] = arranquesDeUnaIdea('flamenco');
    const partId = empezarConUnArranque(andaluza!);

    const { arrangement } = useArrangementStore.getState();
    expect(arrangement.parts).toHaveLength(1);
    const parte = arrangement.parts[0]!;
    expect(parte.id).toBe(partId);
    expect(parte.bars).toBe(4);
    expect(parte.blocks.map((block) => block.source)).toEqual(Array(4).fill('written'));
    expect(parte.blocks.map((block) => blockChord(9, 'minor', block).symbol)).toEqual([
      'Am',
      'G',
      'F',
      'E',
    ]);

    const sesion = useSessionStore.getState();
    expect(sesion.pinnedKey).toEqual({ tonic: 9, mode: 'minor' });
    expect(sesion.bpm).toBe(100);
    expect(sesion.beatsPerBar).toBe(4);
  });

  it('un blues ocupa sus doce compases, con sus séptimas', () => {
    const [doce] = arranquesDeUnaIdea('blues');
    empezarConUnArranque(doce!);
    const parte = useArrangementStore.getState().arrangement.parts[0]!;
    expect(parte.bars).toBe(12);
    expect(parte.blocks.every((block) => block.especie === 'dominant7')).toBe(true);
  });

  it('un vals se escribe a tres: ocho compases de tres pulsos y el compás puesto (adr/0295)', () => {
    const vals = arranquesDeUnaIdea('folk')[2]!;
    empezarConUnArranque(vals);
    const parte = useArrangementStore.getState().arrangement.parts[0]!;
    expect(parte.bars).toBe(8);
    expect(parte.blocks.every((block) => block.beats === 3)).toBe(true);
    expect(useSessionStore.getState().beatsPerBar).toBe(3);
  });

  it('lo que ya había se queda como estaba, delante', () => {
    const antes = useArrangementStore.getState().actions.addPart('Mía');
    empezarConUnArranque(arranquesDeUnaIdea('folk')[0]!);
    const { parts } = useArrangementStore.getState().arrangement;
    expect(parts.map((parte) => parte.id)[0]).toBe(antes);
    expect(parts[0]!.blocks).toEqual([]);
    expect(parts[1]!.blocks).toHaveLength(4);
  });

  it('se quita de una vez con deshacer', () => {
    empezarConUnArranque(arranquesDeUnaIdea('rock')[0]!);
    useArrangementStore.getState().actions.undo();
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
  });

  it('con la canción llena de partes no escribe ni cambia la tonalidad', () => {
    const { actions } = useArrangementStore.getState();
    for (let i = 0; i < MAX_PARTS; i += 1) {
      actions.addPart();
    }
    expect(empezarConUnArranque(arranquesDeUnaIdea('rock')[0]!)).toBeNull();
    expect(useSessionStore.getState().pinnedKey).toBeNull();
  });
});
