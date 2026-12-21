// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_PARTS, pitchClassFromName, writtenBlock, type Part } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';

import { OtraVezMasArriba } from './OtraVezMasArriba';

const EN_DO = { tonic: pitchClassFromName('C'), mode: 'major' } as const;

function parte(id: string, extra: Partial<Part> = {}): Part {
  return {
    id,
    name: 'Estribillo',
    bars: 1,
    blocks: [writtenBlock(`${id}-b`, 'I', 4)],
    notes: [],
    ...extra,
  };
}

function pintar(partes: readonly Part[], destacada = false) {
  useArrangementStore.setState({ arrangement: { parts: [...partes] }, past: [] });
  return render(
    <OtraVezMasArriba
      partId="a"
      tonalidad={EN_DO}
      destacada={destacada}
      suena={false}
      onEscuchar={vi.fn()}
    />,
  );
}

beforeEach(() => {
  useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
});

/** Lo que la tarjeta no ofrece, y por qué (adr/0254). */
describe('Otra vez, un tono arriba', () => {
  it('sin la parte, o sin acordes en ella, no hay nada que repetir', () => {
    expect(pintar([parte('otra')]).container).toBeEmptyDOMElement();
    expect(pintar([parte('a', { blocks: [] })]).container).toBeEmptyDOMElement();
  });

  it('con la canción llena lo dice en vez de ofrecerlo', () => {
    pintar(Array.from({ length: MAX_PARTS }, (_, i) => parte(i === 0 ? 'a' : `p${i}`)));

    expect(screen.getByText('No cabe otra parte en la canción.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Repetirla arriba' })).not.toBeInTheDocument();
  });

  it('en menor dice la tonalidad de arriba en menor', () => {
    useArrangementStore.setState({
      arrangement: { parts: [parte('a', { blocks: [writtenBlock('b', 'i', 4)] })] },
      past: [],
    });
    render(
      <OtraVezMasArriba
        partId="a"
        tonalidad={{ tonic: pitchClassFromName('A'), mode: 'minor' }}
        destacada
        suena
        onEscuchar={vi.fn()}
      />,
    );
    expect(screen.getByText(/se repite detrás, en B menor\./)).toBeInTheDocument();
    // Sonando, el botón la para.
    expect(screen.getByRole('button', { name: 'Parar' })).toBeInTheDocument();
  });
});
