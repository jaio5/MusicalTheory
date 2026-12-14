// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EMPTY_ARRANGEMENT, writtenBlock, type Arrangement, type DegreeSymbol } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useClaqueta } from '@state/claqueta';
import { apuntarLogro, olvidarElRecien, retosGuardados } from '@state/retos';

import { RetoDeAhora } from './RetoDeAhora';

/**
 * La píldora del reto de ahora (adr/0195, adr/0202): dice cuál toca y cuántos
 * van, y al pulsarla qué hacer; se supera haciéndolo, lo dice al superarlo y no
 * felicita por lo que ya venía hecho.
 *
 * El detalle vive en un `popover`, que jsdom da por oculto mientras está
 * cerrado: lo de dentro se busca con `hidden: true`.
 */
function cancion(...grados: DegreeSymbol[]): Arrangement {
  return {
    parts: [
      {
        id: 'p',
        name: 'Estrofa',
        bars: 4,
        blocks: grados.map((grado, indice) => writtenBlock(`b${indice}`, grado, 4)),
        notes: [],
      },
    ],
  };
}

/** Como llega del guardado: sin nada que deshacer. */
function cargar(arrangement: Arrangement): void {
  act(() => useArrangementStore.setState({ arrangement, past: [], llegada: arrangement }));
}

/** Como la deja quien toca: con algo que deshacer. */
function editar(arrangement: Arrangement): void {
  act(() => {
    const { arrangement: antes, past } = useArrangementStore.getState();
    useArrangementStore.setState({ arrangement, past: [...past, antes] as never });
  });
}

/** Afinado de antes: el logro y el reto ya apuntados, sin enhorabuena pendiente. */
function yaAfinado(): void {
  localStorage.setItem(
    'caos-ordenado:retos',
    JSON.stringify({ conseguidos: ['afinar'], logros: ['afinado'] }),
  );
}

beforeEach(() => {
  localStorage.clear();
  olvidarElRecien();
  useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [], llegada: null });
  useClaqueta.setState({ enLaToma: false });
});

afterEach(() => {
  olvidarElRecien();
});

describe('el reto de ahora', () => {
  it('empieza por afinar, con qué hacer, una pista y el camino a afinar', () => {
    render(<RetoDeAhora />);
    const reto = screen.getByRole('region', { name: 'El reto de ahora' });
    expect(reto).toHaveAttribute('data-reto', 'afinar');
    expect(
      within(reto).getByRole('button', { name: 'Reto 1 de 8: Afina la guitarra' }),
    ).toHaveTextContent('Reto 1 de 8');
    expect(within(reto).getByText(/Toca cada cuerda al aire/)).toBeInTheDocument();
    expect(within(reto).getByRole('link', { hidden: true, name: 'Ir a afinar' })).toHaveAttribute(
      'href',
      '/afinar',
    );
  });

  it('a la vista solo va la píldora: el detalle se abre al pulsarla', () => {
    render(<RetoDeAhora />);
    const reto = screen.getByRole('region', { name: 'El reto de ahora' });
    const pildora = within(reto).getByRole('button', { name: 'Reto 1 de 8: Afina la guitarra' });
    const detalle = document.getElementById(pildora.getAttribute('popovertarget')!)!;
    expect(detalle).toHaveAttribute('popover', 'auto');
    expect(detalle).toContainElement(screen.getByText(/Toca cada cuerda al aire/));
    expect(within(reto).getAllByRole('button')).toHaveLength(1);
  });

  it('enseña los ocho, con el de ahora marcado y los conseguidos dichos', () => {
    yaAfinado();
    render(<RetoDeAhora />);
    const lista = screen.getByRole('list', { hidden: true, name: 'Los retos' });
    const lineas = within(lista).getAllByRole('listitem', { hidden: true });
    expect(lineas).toHaveLength(8);
    expect(lineas[0]).toHaveTextContent('Afina la guitarra, conseguido');
    expect(lineas[0]).toHaveClass('text-tube-bright');
    expect(lineas[1]).toHaveAttribute('aria-current', 'step');
    expect(lineas[2]).toHaveClass('text-text-muted');
    expect(
      screen.queryByRole('link', { hidden: true, name: 'Ir a afinar' }),
    ).not.toBeInTheDocument();
  });

  it('al hacer lo que pide lo dice, lo apunta y pasa al siguiente', () => {
    yaAfinado();
    render(<RetoDeAhora />);
    editar(cancion('IV'));
    expect(screen.getByText('Reto conseguido: Tu primer acorde.')).toBeInTheDocument();
    expect(retosGuardados().conseguidos.has('primer-acorde')).toBe(true);
    expect(screen.getByRole('region', { name: 'El reto de ahora' })).toHaveAttribute(
      'data-reto',
      'tres-acordes',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Vale' }));
    expect(screen.queryByText(/Reto conseguido/)).not.toBeInTheDocument();
  });

  it('si se consiguen varios a la vez se dicen todos', () => {
    yaAfinado();
    render(<RetoDeAhora />);
    // Un acorde de I es también acabar en casa.
    editar(cancion('I'));
    expect(
      screen.getByText('Retos conseguidos: Tu primer acorde y Acaba en casa.'),
    ).toBeInTheDocument();
  });

  it('lo que llega con la canción guardada se apunta callado', () => {
    yaAfinado();
    render(<RetoDeAhora />);
    cargar(cancion('I', 'IV', 'V', 'I'));
    expect(screen.queryByText(/Reto conseguido/)).not.toBeInTheDocument();
    expect(retosGuardados().conseguidos.has('tension-y-vuelta')).toBe(true);
    expect(screen.getByRole('region', { name: 'El reto de ahora' })).toHaveAttribute(
      'data-reto',
      'melodia',
    );
  });

  // Abrir de la lista apila en el deshacer igual que un cambio, y felicitaba por
  // todo lo que la canción traía.
  it('abrir una canción de la lista se apunta callado, y usar una idea no', () => {
    yaAfinado();
    render(<RetoDeAhora />);
    act(() => useArrangementStore.getState().actions.replace(cancion('I', 'IV', 'V', 'I'), true));
    expect(screen.queryByText(/Retos? conseguidos?:/)).not.toBeInTheDocument();
    expect(retosGuardados().conseguidos.has('tension-y-vuelta')).toBe(true);

    // Lo que sí se hace aquí, aunque llegue entero (una idea), se dice.
    const conDosPartes = cancion('I', 'IV', 'V', 'I');
    act(() =>
      useArrangementStore.getState().actions.replace({
        parts: [...conDosPartes.parts, { ...conDosPartes.parts[0]!, id: 'q' }],
      }),
    );
    expect(screen.getByText('Reto conseguido: Estrofa y estribillo.')).toBeInTheDocument();
  });

  it('al salir de componer la enhorabuena se olvida', () => {
    yaAfinado();
    const { unmount } = render(<RetoDeAhora />);
    editar(cancion('IV'));
    expect(screen.getByText(/Reto conseguido/)).toBeInTheDocument();
    unmount();
    render(<RetoDeAhora />);
    expect(screen.queryByText(/Reto conseguido/)).not.toBeInTheDocument();
  });

  it('un logro se dice aunque no se haya tocado la canción', () => {
    render(<RetoDeAhora />);
    act(() => apuntarLogro('afinado'));
    expect(screen.getByText('Reto conseguido: Afina la guitarra.')).toBeInTheDocument();
  });

  it('durante una toma se calla', () => {
    yaAfinado();
    render(<RetoDeAhora />);
    act(() => useClaqueta.setState({ enLaToma: true }));
    editar(cancion('IV'));
    expect(screen.queryByText(/Reto conseguido/)).not.toBeInTheDocument();
    act(() => useClaqueta.setState({ enLaToma: false }));
    expect(screen.getByText('Reto conseguido: Tu primer acorde.')).toBeInTheDocument();
  });

  it('con los ocho conseguidos la franja se va', () => {
    localStorage.setItem(
      'caos-ordenado:retos',
      JSON.stringify({
        conseguidos: [
          'afinar',
          'primer-acorde',
          'tres-acordes',
          'acaba-en-casa',
          'tension-y-vuelta',
          'melodia',
          'dos-partes',
          'tocarla-entera',
        ],
        logros: [],
      }),
    );
    const { container } = render(<RetoDeAhora />);
    expect(screen.queryByRole('region', { name: 'El reto de ahora' })).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('class', '');
  });
});
