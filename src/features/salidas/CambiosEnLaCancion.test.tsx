// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { MAX_PARTS, pitchClassFromName, writtenBlock, type Part } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { selectActiveKey, useSessionStore } from '@state/session-store';

import { CambiosEnLaCancion } from './CambiosEnLaCancion';
import type { Cambio } from './pregunta-por-la-cancion';

/**
 * Las correcciones a toda la canción (adr/0209): la frase la escribe la
 * aplicación con la canción de ahora, y nada cambia hasta pulsar «Hacerlo».
 */

const ESTROFA: Part = {
  id: 'estrofa',
  name: 'Estrofa',
  bars: 4,
  blocks: [
    writtenBlock('b0', 'I', 4),
    writtenBlock('b1', 'IV', 4),
    writtenBlock('b2', 'V', 4),
    { id: 'b3', degree: 'vi', beats: 4, source: 'heard', confidence: 0.02, alternatives: ['IV'] },
  ],
  notes: [],
};
const CORO: Part = {
  id: 'coro',
  name: 'Coro',
  bars: 1,
  blocks: [writtenBlock('c0', 'IV', 4)],
  notes: [],
};

function estado() {
  return useArrangementStore.getState();
}
function fila(texto: RegExp | string): HTMLElement {
  return screen.getByText(texto).closest('li')!;
}

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.reset();
  useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
  useArrangementStore.setState({ arrangement: { parts: [ESTROFA, CORO] }, past: [] });
});

describe('lo que dice cada cambio', () => {
  it('con la canción de ahora: trastes, tonalidades, cuántos acordes y qué se oyó', () => {
    const cambios: Cambio[] = [
      { tipo: 'cejilla', traste: 2 },
      { tipo: 'transportar', semitonos: 2 },
      { tipo: 'sustituir', de: 'IV', a: 'IV', especie: 'major7' },
    ];
    render(<CambiosEnLaCancion cambios={cambios} />);

    expect(screen.getByText('Poner la cejilla en el traste 2.')).toBeInTheDocument();
    expect(
      screen.getByText('Subir toda la canción 2 semitonos: de C mayor a D mayor.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Cambiar F por Fmaj7 en toda la canción: 2 acordes.'),
    ).toBeInTheDocument();
  });

  it('en singular, hacia abajo, en una parte y lo dudoso', () => {
    render(
      <CambiosEnLaCancion
        cambios={[
          { tipo: 'transportar', semitonos: -1 },
          { tipo: 'sustituir', de: 'IV', a: 'ii', parte: 'coro' },
          { tipo: 'corregir', acorde: 'b3', grado: 'IV' },
        ]}
      />,
    );

    expect(
      screen.getByText('Bajar toda la canción 1 semitono: de C mayor a B mayor.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Cambiar F por Dm en «Coro»: 1 acorde.')).toBeInTheDocument();
    expect(screen.getByText('Escribir F donde se oyó Am con duda.')).toBeInTheDocument();
  });

  it('lo que ya no se puede hacer no lleva botón', () => {
    useArrangementStore.setState({
      arrangement: { parts: [{ ...ESTROFA, blocks: [writtenBlock('b3', 'vi', 4)] }] },
      past: [],
    });
    render(
      <CambiosEnLaCancion
        cambios={[
          { tipo: 'cejilla', traste: 0 },
          { tipo: 'sustituir', de: 'IV', a: 'ii', parte: 'coro' },
          { tipo: 'corregir', acorde: 'b3', grado: 'IV' },
          { tipo: 'corregir', acorde: 'no-esta', grado: 'IV' },
        ]}
      />,
    );

    expect(screen.getByText('Quitar la cejilla.')).toBeInTheDocument();
    // La parte se borró: no hay nombre que decir ni acordes que tocar.
    expect(screen.getByText('Cambiar F por Dm en «»: 0 acordes.')).toBeInTheDocument();
    // El acorde ya está escrito: no es dudoso.
    expect(screen.getByText('Escribir F donde se oyó Am con duda.')).toBeInTheDocument();
    expect(screen.getByText('Corregir un acorde que ya no está.')).toBeInTheDocument();
    expect(screen.getAllByText('Ya está así.')).toHaveLength(4);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

/** La forma (adr/0216): el orden de las partes y sus vueltas. */
describe('la forma', () => {
  it('ordenar dice el orden con los nombres, lo hace y se deshace', async () => {
    render(<CambiosEnLaCancion cambios={[{ tipo: 'ordenar', orden: ['coro', 'estrofa'] }]} />);

    expect(screen.getByText('Poner las partes en este orden: Coro, Estrofa.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hacerlo' }));
    expect(estado().arrangement.parts.map((parte) => parte.id)).toEqual(['coro', 'estrofa']);

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(estado().arrangement.parts.map((parte) => parte.id)).toEqual(['estrofa', 'coro']);
  });

  it('un orden que repite partes dice que las copia, lo hace y se deshace (adr/0268)', async () => {
    render(
      <CambiosEnLaCancion
        cambios={[
          { tipo: 'ordenar', orden: ['estrofa', 'coro', 'estrofa', 'coro'] },
          { tipo: 'ordenar', orden: ['estrofa', 'coro', 'estrofa'] },
        ]}
      />,
    );

    expect(
      screen.getByText(
        'Poner las partes en este orden: Estrofa, Coro, Estrofa, Coro. Las que vuelven se copian como partes nuevas.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Poner las partes en este orden: Estrofa, Coro, Estrofa. La que vuelve se copia como una parte más.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Hacerlo' })[0]!);
    expect(estado().arrangement.parts.map((parte) => parte.name)).toEqual([
      'Estrofa',
      'Coro',
      'Estrofa',
      'Coro',
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(estado().arrangement.parts.map((parte) => parte.id)).toEqual(['estrofa', 'coro']);
  });

  it('las vueltas se dicen en veces, y una sola con sus palabras', async () => {
    useArrangementStore.setState({
      arrangement: { parts: [ESTROFA, { ...CORO, repeats: 2 }] },
      past: [],
    });
    render(
      <CambiosEnLaCancion
        cambios={[
          { tipo: 'vueltas', parte: 'estrofa', veces: 2 },
          { tipo: 'vueltas', parte: 'coro', veces: 1 },
        ]}
      />,
    );

    expect(screen.getByText('Tocar «Coro» una sola vez.')).toBeInTheDocument();
    await userEvent.click(
      within(fila('Tocar «Estrofa» 2 veces seguidas.')).getByRole('button', { name: 'Hacerlo' }),
    );
    expect(estado().arrangement.parts[0]!.repeats).toBe(2);
  });

  /** Lo que faltaba de la forma (adr/0241). */
  it('el papel se dice con el nombre de la parte y el del papel, y se hace', async () => {
    render(<CambiosEnLaCancion cambios={[{ tipo: 'papel', parte: 'coro', papel: 'pre' }]} />);

    expect(screen.getByText('Que «Coro» haga de pre-estribillo.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hacerlo' }));
    expect(estado().arrangement.parts[1]!.role).toBe('pre');
  });

  it('repetir pone una copia detrás de la parte dicha, y se deshace', async () => {
    render(<CambiosEnLaCancion cambios={[{ tipo: 'repetir', parte: 'estrofa', tras: 'coro' }]} />);

    await userEvent.click(
      within(fila('Repetir «Estrofa» detrás de «Coro», como una parte más.')).getByRole('button', {
        name: 'Hacerlo',
      }),
    );
    expect(estado().arrangement.parts.map((parte) => parte.name)).toEqual([
      'Estrofa',
      'Coro',
      'Estrofa',
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(estado().arrangement.parts).toHaveLength(2);
  });

  /** Quitar una parte (adr/0270): dice lo que se lleva, se hace al pulsar y se deshace. */
  it('quitar dice lo que se lleva, la quita y, hecho, sigue diciendo cuál era', async () => {
    const conNotas = {
      ...CORO,
      id: 'solo',
      name: 'Solo',
      notes: [
        { id: 'n1', offset: 0, start: 0, length: 1 },
        { id: 'n2', offset: 2, start: 1, length: 1 },
      ],
    };
    const cambios: Cambio[] = [
      { tipo: 'quitar', parte: 'estrofa' },
      { tipo: 'quitar', parte: 'solo' },
    ];
    useArrangementStore.setState({ arrangement: { parts: [ESTROFA, CORO, conNotas] }, past: [] });
    render(<CambiosEnLaCancion cambios={cambios} />);

    expect(screen.getByText('Quitar «Solo» con su acorde y sus 2 notas.')).toBeInTheDocument();
    await userEvent.click(
      within(fila('Quitar «Estrofa» con sus 4 acordes.')).getByRole('button', { name: 'Hacerlo' }),
    );
    expect(estado().arrangement.parts.map((parte) => parte.id)).toEqual(['coro', 'solo']);
    expect(fila('Quitar «Estrofa» con sus 4 acordes.')).toHaveTextContent('Hecho.');

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(estado().arrangement.parts.map((parte) => parte.id)).toEqual([
      'estrofa',
      'coro',
      'solo',
    ]);
  });

  it('quitar la única parte, una vacía o una que ya no está', () => {
    const vacia = { ...CORO, blocks: [], notes: [{ id: 'n', offset: 0, start: 0, length: 1 }] };
    useArrangementStore.setState({ arrangement: { parts: [vacia] }, past: [] });
    const { unmount } = render(
      <CambiosEnLaCancion
        cambios={[
          { tipo: 'quitar', parte: 'coro' },
          { tipo: 'quitar', parte: 'no-esta' },
        ]}
      />,
    );
    expect(fila('Quitar «Coro» con sus 0 acordes y su nota.')).toHaveTextContent(
      'Es la única parte.',
    );
    expect(fila('Quitar una parte que ya no está.')).toHaveTextContent('Ya no está.');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    unmount();

    useArrangementStore.setState({
      arrangement: { parts: [ESTROFA, { ...CORO, blocks: [] }] },
      past: [],
    });
    render(<CambiosEnLaCancion cambios={[{ tipo: 'quitar', parte: 'coro' }]} />);
    expect(
      within(fila('Quitar «Coro», que está vacía.')).getByRole('button', { name: 'Hacerlo' }),
    ).toBeInTheDocument();
  });

  it('el papel que ya tiene, una parte que ya no está o un lienzo lleno no llevan botón', () => {
    const doce = Array.from({ length: MAX_PARTS - 2 }, (_, i) => ({ ...CORO, id: `de-mas-${i}` }));
    useArrangementStore.setState({
      arrangement: { parts: [ESTROFA, { ...CORO, role: 'estribillo' }, ...doce] },
      past: [],
    });
    render(
      <CambiosEnLaCancion
        cambios={[
          { tipo: 'papel', parte: 'coro', papel: 'estribillo' },
          { tipo: 'papel', parte: 'no-esta', papel: 'puente' },
          { tipo: 'repetir', parte: 'estrofa', tras: 'coro' },
          { tipo: 'repetir', parte: 'no-esta', tras: 'coro' },
          { tipo: 'repetir', parte: 'estrofa', tras: 'no-esta' },
        ]}
      />,
    );

    expect(fila('Que «Coro» haga de estribillo.')).toHaveTextContent('Ya está así.');
    expect(screen.getByText('Cambiar el papel de una parte que ya no está.')).toBeInTheDocument();
    expect(fila('Repetir «Estrofa» detrás de «Estribillo: Coro».')).toHaveTextContent(
      'No cabe otra parte.',
    );
    expect(screen.getAllByText('Repetir una parte que ya no está.')).toHaveLength(2);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('lo que ya está así, o ya no es de esta canción, no lleva botón', () => {
    render(
      <CambiosEnLaCancion
        cambios={[
          { tipo: 'ordenar', orden: ['estrofa', 'coro'] },
          { tipo: 'ordenar', orden: ['coro', 'no-esta'] },
          { tipo: 'ordenar', orden: ['coro'] },
          { tipo: 'vueltas', parte: 'coro', veces: 1 },
          { tipo: 'vueltas', parte: 'no-esta', veces: 2 },
        ]}
      />,
    );

    expect(screen.getByText('Poner las partes en este orden: Estrofa, Coro.')).toBeInTheDocument();
    expect(
      screen.getAllByText('Ordenar unas partes que ya no son las de tu canción.'),
    ).toHaveLength(2);
    expect(
      screen.getByText('Cambiar las vueltas de una parte que ya no está.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('hacerlos', () => {
  it('la cejilla se pone en un paso, y «Deshacer» la quita', async () => {
    render(<CambiosEnLaCancion cambios={[{ tipo: 'cejilla', traste: 2 }]} />);

    await userEvent.click(screen.getByRole('button', { name: 'Hacerlo' }));
    expect(estado().arrangement.capo).toBe(2);
    expect(estado().past).toHaveLength(1);
    expect(screen.getByText('Hecho.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(estado().arrangement.capo).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Hacerlo' })).toBeInTheDocument();
  });

  it('transportar cambia la tonalidad de la canción, y se deshace', async () => {
    render(<CambiosEnLaCancion cambios={[{ tipo: 'transportar', semitonos: 2 }]} />);

    await userEvent.click(screen.getByRole('button', { name: 'Hacerlo' }));
    expect(selectActiveKey(useSessionStore.getState())!.tonic).toBe(pitchClassFromName('D'));

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(selectActiveKey(useSessionStore.getState())!.tonic).toBe(pitchClassFromName('C'));
  });

  it('sustituir y corregir escriben en la canción; solo el último se deshace desde aquí', async () => {
    render(
      <CambiosEnLaCancion
        cambios={[
          { tipo: 'sustituir', de: 'IV', a: 'IV', especie: 'major7' },
          { tipo: 'corregir', acorde: 'b3', grado: 'IV' },
        ]}
      />,
    );

    await userEvent.click(
      within(fila(/Cambiar F por Fmaj7/)).getByRole('button', { name: 'Hacerlo' }),
    );
    await userEvent.click(within(fila(/donde se oyó Am/)).getByRole('button', { name: 'Hacerlo' }));

    const bloques = estado().arrangement.parts[0]!.blocks;
    expect(bloques[1]!.especie).toBe('major7');
    expect(bloques[3]).toMatchObject({ degree: 'IV', source: 'written' });
    expect(estado().past).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Deshacer' })).toHaveLength(1);
  });

  it('si la canción se tocó por otro lado después, ya no ofrece deshacer', async () => {
    render(<CambiosEnLaCancion cambios={[{ tipo: 'cejilla', traste: 2 }]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Hacerlo' }));

    const { arrangement, actions } = estado();
    actions.replace({ ...arrangement, parts: [ESTROFA] });

    expect(await screen.findByText('Hecho.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deshacer' })).not.toBeInTheDocument();
  });
});
