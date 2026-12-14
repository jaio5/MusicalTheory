// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ListaDeCanciones } from './ListaDeCanciones';

const UNA = {
  id: 'a',
  titulo: 'La primera',
  video: 'aqz-KE-bpKQ',
  inicioMs: 0,
  ritmo: 1,
  updatedAt: 2,
};
const OTRA = { ...UNA, id: 'b', titulo: 'La segunda' };
const alAbrir = vi.fn();
const alBorrar = vi.fn();

beforeEach(() => {
  alAbrir.mockReset();
  alBorrar.mockReset();
  render(<ListaDeCanciones canciones={[UNA, OTRA]} alAbrir={alAbrir} alBorrar={alBorrar} />);
});
afterEach(cleanup);

describe('la lista de canciones para seguir', () => {
  it('pulsar el título la abre', () => {
    fireEvent.click(screen.getByRole('button', { name: 'La segunda' }));

    expect(alAbrir).toHaveBeenCalledWith(OTRA);
  });

  it('borrar pregunta antes, en su misma fila', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Borrar «La primera»' }));

    expect(screen.getByText('¿Borrar «La primera»?')).toBeInTheDocument();
    expect(alBorrar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'La segunda' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Borrarla' }));

    expect(alBorrar).toHaveBeenCalledWith(UNA);
  });

  it('decir que no la deja como estaba', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Borrar «La primera»' }));
    fireEvent.click(screen.getByRole('button', { name: 'No' }));

    expect(alBorrar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'La primera' })).toBeInTheDocument();
  });
});
