// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pitchClassFromName } from '@core/music';

import { ChordEntry } from './ChordEntry';

/**
 * Escribir una inversión en el buscador (adr/0281): «C/E» es el acorde con su
 * bajo. Lo demás del buscador lo prueba el lienzo entero.
 */
const DO = pitchClassFromName('C');

afterEach(cleanup);

function escribir(texto: string) {
  const onPick = vi.fn();
  render(<ChordEntry tonic={DO} mode="major" onPick={onPick} />);
  fireEvent.change(screen.getByLabelText('Escribe un acorde'), { target: { value: texto } });
  return onPick;
}

describe('escribir un acorde con su bajo', () => {
  it('ofrece la inversión y la pone con su bajo', () => {
    const onPick = escribir('C/E');

    fireEvent.click(screen.getByRole('button', { name: 'C/E' }));

    expect(onPick).toHaveBeenCalledWith('I', undefined, 'tercera');
  });

  it('Intro pone la primera, también con su bajo', () => {
    const onPick = escribir('G7/F');

    fireEvent.keyDown(screen.getByLabelText('Escribe un acorde'), { key: 'Enter' });

    expect(onPick).toHaveBeenCalledWith('V', 'dominant7', 'septima');
  });

  it('con la fundamental detrás de la barra es el acorde de siempre', () => {
    const onPick = escribir('C/C');

    fireEvent.click(screen.getByRole('button', { name: 'C' }));

    expect(onPick).toHaveBeenCalledWith('I', undefined, undefined);
  });

  it('a medio escribir sigue ofreciendo el acorde', () => {
    escribir('C/');
    expect(screen.getByRole('button', { name: 'C' })).toBeInTheDocument();
  });

  it('un bajo que no es del acorde no se ofrece, y se dice por qué', () => {
    const onPick = escribir('C/D');

    expect(screen.queryByRole('button', { name: /^C/ })).toBeNull();
    expect(screen.getByText(/Ese bajo no es una nota del acorde/)).toBeInTheDocument();

    fireEvent.keyDown(screen.getByLabelText('Escribe un acorde'), { key: 'Enter' });
    expect(onPick).not.toHaveBeenCalled();
  });

  it('solo se quedan los acordes que llevan ese bajo', () => {
    escribir('C/Bb');

    // De los que empiezan por C, el Si bemol es la séptima de C7 y no está en C.
    expect(screen.getByRole('button', { name: 'C7/Bb' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'C' })).toBeNull();
  });
});
