// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { cuantoQueda, DictadoRitmico, type CeldaDeDictado } from './DictadoRitmico';

const CELDAS: CeldaDeDictado[] = [
  { id: 'negra', nombre: 'negra', golpes: [{ negras: 1, suena: true }] },
  {
    id: 'dosCorcheas',
    nombre: 'dos corcheas',
    golpes: [
      { negras: 0.5, suena: true },
      { negras: 0.5, suena: true },
    ],
  },
  { id: 'blanca', nombre: 'blanca', golpes: [{ negras: 2, suena: true }] },
];

function Montado({
  inicial = [],
  corregida = null,
  onOir,
}: {
  inicial?: readonly string[];
  corregida?: { buenas: readonly boolean[] } | null;
  onOir?: () => void;
}) {
  const [escritas, setEscritas] = useState<readonly string[]>(inicial);
  return (
    <DictadoRitmico
      celdas={CELDAS}
      escritas={escritas}
      onCambiar={setEscritas}
      pulsos={2}
      compases={2}
      onOir={onOir}
      corregida={corregida}
    />
  );
}

const figuras = () => screen.getByRole('list', { name: 'Figuras' });

describe('lo que queda, dicho por un profesor', () => {
  it('en negras y medias, sin decimales', () => {
    expect([0.25, 0.5, 1, 1.5, 2, 3.5].map(cuantoQueda)).toEqual([
      'menos de media negra',
      'media negra',
      'una negra',
      'una negra y media',
      '2 negras',
      '3 negras y media',
    ]);
  });
});

describe('el dictado rítmico', () => {
  it('cada ficha escribe su celda en la línea y dice cuánto queda', () => {
    render(<Montado />);
    expect(screen.getByRole('img')).toHaveAccessibleName('Ritmo sin escribir. Faltan 4 negras.');
    fireEvent.click(within(figuras()).getByRole('button', { name: 'dos corcheas' }));
    expect(screen.getByRole('img')).toHaveAccessibleName('Ritmo: dos corcheas. Faltan 3 negras.');
    expect(screen.getByRole('status')).toHaveTextContent('dos corcheas. Queda 3 negras.');
  });

  it('lo que no cabe no se apaga: dice cuánto queda', () => {
    render(<Montado inicial={['blanca', 'negra']} />);
    const blanca = within(figuras()).getByRole('button', { name: 'blanca' });
    expect(blanca).not.toBeDisabled();
    fireEvent.click(blanca);
    expect(screen.getByRole('status')).toHaveTextContent('No cabe: queda una negra.');
    fireEvent.click(within(figuras()).getByRole('button', { name: 'negra' }));
    expect(screen.getByRole('status')).toHaveTextContent('negra. Compás lleno.');
    fireEvent.click(blanca);
    expect(screen.getByRole('status')).toHaveTextContent('El compás está lleno');
  });

  it('borrar la última sale cuando hay algo que borrar', () => {
    render(<Montado />);
    expect(screen.queryByRole('button', { name: 'Borrar la última' })).toBeNull();
    fireEvent.click(within(figuras()).getByRole('button', { name: 'negra' }));
    fireEvent.click(within(figuras()).getByRole('button', { name: 'blanca' }));
    fireEvent.click(screen.getByRole('button', { name: 'Borrar la última' }));
    expect(screen.getByRole('status')).toHaveTextContent('Borrada: blanca.');
    expect(screen.getByRole('img')).toHaveAccessibleName('Ritmo: negra. Faltan 3 negras.');
  });

  it('se puede oír otra vez si quien lo monta pone el sonido', () => {
    const oir = vi.fn();
    const { unmount } = render(<Montado onOir={oir} />);
    fireEvent.click(screen.getByRole('button', { name: 'Oír otra vez' }));
    expect(oir).toHaveBeenCalledOnce();
    unmount();
    render(<Montado />);
    expect(screen.queryByRole('button', { name: 'Oír otra vez' })).toBeNull();
  });

  it('corregido: cada celda con su marca, sin borrar ni avisos, y las fichas quietas', () => {
    const { container } = render(
      <Montado inicial={['negra', 'blanca']} corregida={{ buenas: [true, false] }} />,
    );
    expect(container.querySelector('[data-celda="0"] [data-marca="bien"]')).not.toBeNull();
    expect(container.querySelector('[data-celda="1"] [data-marca="mal"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Borrar la última' })).toBeNull();
    expect(within(figuras()).getByRole('button', { name: 'negra' })).toBeDisabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
