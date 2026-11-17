// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EMPTY_ARRANGEMENT, type Arrangement } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import type * as Descargas from '@state/descargar-la-cancion';
import { useSessionStore } from '@state/session-store';

import { BarraDelLienzo } from './BarraDelLienzo';
import { crearCabezal } from './cabezal';
import { PUNTEOS } from './PartRow';

const descargarLaTab = vi.hoisted(() => vi.fn(() => true));
vi.mock('@state/descargar-la-cancion', async (original) => ({
  ...(await original<typeof Descargas>()),
  descargarLaTab,
}));

const PLAYER = {
  playingPartId: null,
  playing: false,
  cabezal: crearCabezal(),
  toggle: vi.fn(),
  stop: vi.fn(),
};

function pintar() {
  return render(
    <BarraDelLienzo
      player={PLAYER}
      punteo="partitura"
      onPunteo={vi.fn()}
      onlyScale={false}
      onOnlyScale={vi.fn()}
      figura={1}
      onFigura={vi.fn()}
      onAnadirParte={vi.fn()}
      onAviso={vi.fn()}
      onTraido={vi.fn()}
    />,
  );
}

function cancion(conPunteo: boolean, capo?: number): Arrangement {
  return {
    parts: [
      {
        id: 'p',
        name: 'Riff',
        blocks: [
          { id: 'b', degree: 'I', beats: 4, source: 'written', confidence: 1, alternatives: [] },
        ],
        notes: conPunteo ? [{ id: 'n', offset: 4, start: 0, length: 1 }] : [],
        bars: 1,
      },
    ],
    ...(capo === undefined ? {} : { capo }),
  };
}

beforeEach(() => {
  useSessionStore.setState({ pinnedKey: { tonic: 0, mode: 'major' } });
  useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [] });
  descargarLaTab.mockClear();
});

afterEach(() => {
  useSessionStore.setState({ pinnedKey: null });
});

/**
 * La tablatura en la barra del lienzo: bajarla en texto, que solo sale con
 * punteo (adr/0145), y el capo de la canción, que sale siempre.
 */
describe('la tab en la barra del lienzo', () => {
  /**
   * El capo, siempre que haya canción: cuenta también las formas de los
   * acordes, así que quien solo escribe acordes tiene que poder ponerlo.
   */
  it('sin punteo no hay «Tab», pero el capo sí', () => {
    useArrangementStore.setState({ arrangement: cancion(false, 4) });
    pintar();

    expect(screen.getByRole('button', { name: 'MIDI' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tab' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Capo 4' })).toBeInTheDocument();
  });

  it('con punteo, «Tab» la baja y el capo dice que no hay', () => {
    useArrangementStore.setState({ arrangement: cancion(true) });
    pintar();

    fireEvent.click(screen.getByRole('button', { name: 'Tab' }));
    expect(descargarLaTab).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Sin capo' })).toBeInTheDocument();
  });

  it('ofrece las vistas del punteo que trae el lienzo, con tab incluida', () => {
    useArrangementStore.setState({ arrangement: cancion(true) });
    pintar();

    for (const { name } of PUNTEOS) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});
