// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pitchClassFromName } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useSessionStore } from '@state/session-store';

import type { CancionAnalizada } from './Ideas';
import { acordeOido, OIDO_EN_DO, OIDO_EN_MI } from './oido-de-prueba';
import { LO_QUE_SE_PUEDE_ESPERAR, RevisarLaCancion } from './RevisarLaCancion';

/**
 * Revisar lo leído de un audio antes de pedir (adr/0154): compás a compás, con
 * los dudosos marcados, y solo con la revisión hecha se llama a `onLista`.
 */

function enDo() {
  useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
}

function pintar(oido = OIDO_EN_DO) {
  const onLista = vi.fn<(cancion: CancionAnalizada | null) => void>();
  render(<RevisarLaCancion oido={oido} nombre="Lo grabado" onLista={onLista} />);
  return onLista;
}

function acordes() {
  return within(screen.getByRole('list', { name: /Los acordes de «Lo grabado»/ }))
    .getAllByRole('button')
    .map((boton) => boton.getAttribute('aria-label'));
}

beforeEach(() => {
  localStorage.clear();
  useArrangementStore.getState().actions.replace({ parts: [] });
  useArrangementStore.setState({ past: [] });
  useSessionStore.getState().actions.reset();
  useSessionStore.getState().actions.setTempo(120, 4);
  enDo();
});

describe('lo que se enseña', () => {
  it('los acordes compás a compás, el dudoso marcado y el texto honesto', () => {
    pintar();

    expect(acordes()).toEqual([
      'Compás 1: C',
      'Compás 2: G',
      'Compás 3: Am, no lo oí claro',
      'Compás 4: F',
    ]);
    expect(screen.getByText(new RegExp(LO_QUE_SE_PUEDE_ESPERAR))).toHaveTextContent('queda uno');
    // Se empieza por el dudoso: es a lo que se viene.
    expect(screen.getByRole('button', { name: /Compás 3/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('No lo oí claro. ¿Era esto?')).toBeInTheDocument();
    expect(screen.getByText(/Apunté Am en el compás 3/)).toBeInTheDocument();
  });

  it('sin nada dudoso no se elige ninguno y se dice cómo cambiarlos', async () => {
    pintar({ ...OIDO_EN_DO, acordes: OIDO_EN_DO.acordes.filter((_, i) => i !== 2) });
    expect(screen.getByText(/Toca un acorde para cambiarlo/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Corregir el acorde' })).not.toBeInTheDocument();
  });

  it('con dos o más dudosos dice cuántos quedan', () => {
    pintar({
      ...OIDO_EN_DO,
      acordes: OIDO_EN_DO.acordes.map((acorde) => ({ ...acorde, margin: 0.01 })),
    });
    expect(screen.getByText(/quedan 4\./)).toBeInTheDocument();
  });
});

describe('corregir', () => {
  it('por lo que también pudo ser: deja de ser dudoso y el foco va a usarlos', async () => {
    pintar();
    await userEvent.click(screen.getByRole('button', { name: /^C\s*I$/ }));

    expect(acordes()[2]).toBe('Compás 3: C');
    expect(screen.queryByRole('region', { name: 'Corregir el acorde' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Usar estos acordes' })).toHaveFocus();
  });

  it('«Estaba bien» lo da por bueno', async () => {
    pintar();
    await userEvent.click(screen.getByRole('button', { name: 'Estaba bien' }));
    expect(acordes()[2]).toBe('Compás 3: Am');
  });

  it('uno que se oyó claro también se cambia, por otro de la lista', async () => {
    pintar();
    await userEvent.click(screen.getByRole('button', { name: 'Compás 2: G' }));
    expect(screen.getByText('¿Era otro?')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Otro acorde'), 'ii');
    expect(acordes()[1]).toBe('Compás 2: Dm');
    // Y se vuelve al dudoso que quedaba.
    expect(screen.getByRole('button', { name: /Compás 3/ })).toHaveFocus();
  });

  it('pulsar el elegido lo suelta', async () => {
    pintar();
    await userEvent.click(screen.getByRole('button', { name: /Compás 3/ }));
    expect(screen.queryByRole('region', { name: 'Corregir el acorde' })).not.toBeInTheDocument();
  });

  it('se quita un compás, y sin ninguno no hay nada que usar', async () => {
    pintar();
    await userEvent.click(screen.getByRole('button', { name: 'Quitar este compás' }));
    expect(acordes()).toEqual(['Compás 1: C', 'Compás 2: G', 'Compás 3: F']);

    for (const nombre of ['Compás 1: C', 'Compás 1: G', 'Compás 1: F']) {
      await userEvent.click(screen.getByRole('button', { name: nombre }));
      await userEvent.click(screen.getByRole('button', { name: 'Quitar este compás' }));
    }
    expect(screen.getByText(/No queda ningún acorde que mandar/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usar estos acordes' })).not.toBeInTheDocument();
  });
});

describe('dar la revisión por hecha', () => {
  it('llama a onLista con lo revisado, y se puede volver a cambiar', async () => {
    const onLista = pintar();
    await userEvent.click(screen.getByRole('button', { name: 'Estaba bien' }));
    await userEvent.click(screen.getByRole('button', { name: 'Usar estos acordes' }));

    expect(onLista).toHaveBeenLastCalledWith({
      nombre: 'Lo grabado',
      pasos: [
        expect.objectContaining({ degree: 'I', beats: 4 }),
        expect.objectContaining({ degree: 'V' }),
        expect.objectContaining({ degree: 'vi', confidence: 1 }),
        expect.objectContaining({ degree: 'IV' }),
      ],
    });
    expect(screen.getByText('Acordes revisados.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cambiar los acordes' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Cambiar los acordes' }));
    expect(onLista).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('button', { name: 'Usar estos acordes' })).toHaveFocus();
  });

  it('lo que se deja con «?» viaja como dudoso, y se dice', async () => {
    pintar();
    await userEvent.click(screen.getByRole('button', { name: 'Usar estos acordes' }));
    expect(screen.getByText(/El que dejaste con «\?» viaja como dudoso/)).toBeInTheDocument();
  });

  it('con varios, los cuenta', async () => {
    pintar({
      ...OIDO_EN_DO,
      acordes: OIDO_EN_DO.acordes.map((acorde) => ({ ...acorde, margin: 0.01 })),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Usar estos acordes' }));
    expect(screen.getByText(/Los 4 que dejaste con «\?» viajan/)).toBeInTheDocument();
  });
});

describe('un audio en otra tonalidad', () => {
  it('dice a qué suena y lo vuelve a escribir en ella', async () => {
    pintar(OIDO_EN_MI);
    expect(acordes()).toHaveLength(4);
    expect(
      screen.getByText(/2 acordes no caben en C mayor\. Suena más a E mayor que a C mayor/),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Poner la canción en E mayor' }));
    expect(useSessionStore.getState().pinnedKey).toEqual({
      tonic: pitchClassFromName('E'),
      mode: 'major',
    });
    expect(acordes()).toEqual([
      'Compás 1: E',
      'Compás 3: B',
      'Compás 4: C#m',
      'Compás 5: A',
      'Compás 6: F#m',
      'Compás 7: E',
    ]);
    expect(screen.queryByText(/Suena más a/)).not.toBeInTheDocument();
  });

  // El botón cambia la tonalidad de toda la canción, también lo ya escrito en el
  // lienzo: se dice antes y se puede deshacer justo después.
  it('dice antes que cambia lo ya escrito, y deja deshacerlo', async () => {
    const acciones = useArrangementStore.getState().actions;
    const parte = acciones.addPart('Mía');
    acciones.addBlock(parte, 'I', 4);
    const antes = useArrangementStore.getState().arrangement;
    pintar(OIDO_EN_MI);
    expect(screen.getByText(/cambia también lo que ya llevas escrito/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Poner la canción en E mayor' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'La canción está en E mayor, también lo que ya llevabas escrito.',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer: volver a C mayor' }));
    expect(useSessionStore.getState().pinnedKey).toEqual({
      tonic: pitchClassFromName('C'),
      mode: 'major',
    });
    expect(useArrangementStore.getState().arrangement).toEqual(antes);
    expect(screen.queryByRole('button', { name: /Deshacer/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Suena más a E mayor/)).toBeInTheDocument();
  });

  // Si después se tocó la canción por otro lado, deshacer quitaría eso y no el
  // cambio de tonalidad: el aviso se va sin deshacer nada.
  it('no deshace lo que se hizo después', async () => {
    pintar(OIDO_EN_MI);
    await userEvent.click(screen.getByRole('button', { name: 'Poner la canción en E mayor' }));
    act(() => {
      useArrangementStore.getState().actions.addPart('Otra');
    });

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer: volver a C mayor' }));
    expect(useSessionStore.getState().pinnedKey).toEqual({
      tonic: pitchClassFromName('E'),
      mode: 'major',
    });
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(1);
  });

  it('aunque todo quepa, si suena a otra lo dice', () => {
    // G · D · Em · C: en Do se lee entero —el D es la dominante de la dominante—,
    // pero es Sol mayor.
    pintar({
      acordes: [
        acordeOido(0, ['G', 'B', 'D']),
        acordeOido(4000, ['D', 'F#', 'A']),
        acordeOido(6000, ['E', 'G', 'B']),
        acordeOido(8000, ['C', 'E', 'G']),
        acordeOido(10_000, ['G', 'B', 'D']),
      ],
      acabaEn: 14_000,
    });
    expect(
      screen.getByText(/^Suena más a G mayor que a C mayor\. Ponerla en G mayor/),
    ).toBeInTheDocument();
  });

  it('con dos acordes no se sabe, y no se propone nada', () => {
    pintar({
      acordes: [
        acordeOido(0, ['G', 'B', 'D']),
        acordeOido(4000, ['D', 'F#', 'A']),
        acordeOido(6000, ['G', 'B', 'D']),
      ],
      acabaEn: 10_000,
    });
    expect(screen.queryByText(/Suena más a/)).not.toBeInTheDocument();
  });

  it('la relativa no se propone: son las mismas notas', () => {
    pintar({
      acordes: [
        acordeOido(0, ['A', 'C', 'E']),
        acordeOido(6000, ['E', 'G#', 'B']),
        acordeOido(8000, ['A', 'C', 'E']),
      ],
      acabaEn: 14_000,
    });
    expect(screen.queryByText(/Suena más a/)).not.toBeInTheDocument();
  });

  it('un solo acorde fuera se dice en singular', () => {
    pintar({
      acordes: [OIDO_EN_MI.acordes[2]!, OIDO_EN_MI.acordes[0]!, OIDO_EN_MI.acordes[3]!].map(
        (acorde, i) => ({ ...acorde, at: i * 2000 }),
      ),
      acabaEn: 6000,
    });
    expect(screen.getByText(/Un acorde no cabe en C mayor/)).toBeInTheDocument();
  });
});
