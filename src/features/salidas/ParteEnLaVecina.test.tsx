// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_PARTS, pitchClassFromName, writtenBlock, type Part } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';

import { ParteEnLaVecina } from './ParteEnLaVecina';

const EN_DO = { tonic: pitchClassFromName('C'), mode: 'major' } as const;

function parte(id: string, extra: Partial<Part> = {}): Part {
  return {
    id,
    name: 'Estrofa',
    bars: 1,
    blocks: [writtenBlock(`${id}-b`, 'I', 4)],
    notes: [],
    ...extra,
  };
}

function pintar(partes: readonly Part[]) {
  useArrangementStore.setState({ arrangement: { parts: [...partes] }, past: [] });
  return render(
    <ParteEnLaVecina
      partId="a"
      tonalidad={EN_DO}
      pulsosPorCompas={4}
      suena={null}
      onEscuchar={vi.fn()}
    />,
  );
}

beforeEach(() => {
  useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
});

/** Lo que la tarjeta no ofrece, y por qué (adr/0259). */
describe('Un puente en otra tonalidad', () => {
  it('sin la parte, sin acordes en ella o con la parte ya subida no se ofrece', () => {
    expect(pintar([parte('otra')]).container).toBeEmptyDOMElement();
    expect(pintar([parte('a', { blocks: [] })]).container).toBeEmptyDOMElement();
    expect(pintar([parte('a', { sube: 2 })]).container).toBeEmptyDOMElement();
  });

  it('con la canción llena lo dice en vez de ofrecerlo, y se sigue pudiendo oír', () => {
    pintar(Array.from({ length: MAX_PARTS }, (_, i) => parte(i === 0 ? 'a' : `p${i}`)));

    expect(screen.getByText('No cabe otra parte en la canción.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Poner el puente' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Escuchar' })).toHaveLength(3);
  });

  it('en menor dice las vecinas en menor, su pivote y cuál suena', () => {
    useArrangementStore.setState({
      arrangement: { parts: [parte('a', { blocks: [writtenBlock('b', 'i', 4)] })] },
      past: [],
    });
    render(
      <ParteEnLaVecina
        partId="a"
        tonalidad={{ tonic: pitchClassFromName('A'), mode: 'minor' }}
        pulsosPorCompas={4}
        suena="subdominante"
        onEscuchar={vi.fn()}
      />,
    );
    expect(screen.getByText('A E menor, la de la dominante')).toBeInTheDocument();
    expect(
      screen.getByText('Am es el pivote: el i de A menor y el iv de E menor.'),
    ).toBeInTheDocument();
    const aRe = screen.getByText('A D menor, la de la subdominante').closest('li')!;
    expect(
      within(within(aRe).getByRole('list'))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['F', 'A', 'Dm', 'E']);
    expect(aRe).toHaveTextContent('E trae de vuelta: es la dominante de A menor.');
    // Sonando esa, su botón la para; el de la otra sigue ofreciendo oírla.
    expect(within(aRe).getByRole('button', { name: 'Parar' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Escuchar' })).toHaveLength(2);
    // La relativa llega al otro modo y se escribe con los acordes de La menor.
    const aDo = screen.getByText('A C mayor, la relativa').closest('li')!;
    expect(
      within(within(aDo).getByRole('list'))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['C', 'G', 'C', 'E']);
    expect(aDo).toHaveTextContent('C es el pivote: el III de A menor y el I de C mayor.');
  });

  it('a la relativa el puente se pone sin subida, en la tonalidad de la canción', async () => {
    pintar([parte('a')]);
    const aLaMenor = screen.getByText('A A menor, la relativa').closest('li')!;
    await userEvent.click(within(aLaMenor).getByRole('button', { name: 'Poner el puente' }));

    const puente = useArrangementStore.getState().arrangement.parts[1]!;
    expect(puente).not.toHaveProperty('sube');
    expect(puente.blocks.map((block) => block.degree)).toEqual(['vi', 'V/vi', 'vi', 'V']);
  });
});
