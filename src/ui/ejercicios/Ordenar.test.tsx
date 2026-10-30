// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Ordenar } from './Ordenar';

const FICHAS = [
  { id: 'E', etiqueta: 'Mi' },
  { id: 'C', etiqueta: 'Do' },
  { id: 'D', etiqueta: <svg />, nombre: 'Re' },
];

function Montada({
  inicial = [],
  huecos,
  corregida = null,
  alCambiar = () => {},
}: {
  inicial?: readonly string[];
  huecos?: number;
  corregida?: { buenas: readonly boolean[] } | null;
  alCambiar?: (orden: readonly string[]) => void;
}) {
  const [orden, setOrden] = useState<readonly string[]>(inicial);
  return (
    <Ordenar
      fichas={FICHAS}
      orden={orden}
      huecos={huecos}
      corregida={corregida}
      onCambiar={(nuevo) => {
        alCambiar(nuevo);
        setOrden(nuevo);
      }}
    />
  );
}

const respuesta = () => screen.getByRole('list', { name: 'Tu respuesta' });
const fichas = () => screen.getByRole('list', { name: 'Fichas' });

/** Un `DataTransfer` mínimo: jsdom no trae uno. */
function transferencia() {
  const datos = new Map<string, string>();
  return {
    setData: (tipo: string, valor: string) => datos.set(tipo, valor),
    getData: (tipo: string) => datos.get(tipo) ?? '',
    effectAllowed: '',
  };
}

function soltar(desde: HTMLElement, en: HTMLElement) {
  const dataTransfer = transferencia();
  fireEvent(desde, Object.assign(createEvent.dragStart(desde), { dataTransfer }));
  fireEvent(en, Object.assign(createEvent.dragOver(en), { dataTransfer }));
  fireEvent(en, Object.assign(createEvent.drop(en), { dataTransfer }));
}

describe('ordenar', () => {
  it('tocar abajo la pone arriba, al final, y deja su sitio vacío abajo', () => {
    render(<Montada />);
    fireEvent.click(within(fichas()).getByRole('button', { name: 'Do' }));
    expect(
      within(respuesta())
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Do']);
    // Abajo ya no se puede pulsar, pero el sitio sigue ahí con su tamaño.
    expect(within(fichas()).queryByRole('button', { name: 'Do' })).toBeNull();
    expect(within(fichas()).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('status')).toHaveTextContent('Do, en el 1.º sitio.');
    // Los huecos que faltan se ven punteados y no se leen.
    expect(within(respuesta()).getAllByRole('listitem', { hidden: true })).toHaveLength(3);
  });

  it('tocar arriba la quita', () => {
    render(<Montada inicial={['C', 'D']} />);
    fireEvent.click(within(respuesta()).getByRole('button', { name: 'Re' }));
    expect(within(respuesta()).getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('Re, quitada.');
  });

  it('con las flechas cambia de sitio, y el foco va con ella', () => {
    const cambiar = vi.fn();
    render(<Montada inicial={['C', 'D', 'E']} alCambiar={cambiar} />);
    const re = within(respuesta()).getByRole('button', { name: 'Re' });
    re.focus();
    fireEvent.keyDown(re, { key: 'ArrowRight' });
    expect(cambiar).toHaveBeenLastCalledWith(['C', 'E', 'D']);
    expect(within(respuesta()).getByRole('button', { name: 'Re' })).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Re, en el 3.º sitio.');

    fireEvent.keyDown(within(respuesta()).getByRole('button', { name: 'Re' }), {
      key: 'ArrowLeft',
    });
    expect(cambiar).toHaveBeenLastCalledWith(['C', 'D', 'E']);

    // En los bordes no se sale, y las demás teclas no hacen nada.
    const primera = within(respuesta()).getByRole('button', { name: 'Do' });
    fireEvent.keyDown(primera, { key: 'ArrowLeft' });
    fireEvent.keyDown(primera, { key: 'Enter' });
    expect(cambiar).toHaveBeenCalledTimes(2);
  });

  it('no caben más de los huecos que tiene', () => {
    render(<Montada inicial={['C']} huecos={1} />);
    fireEvent.click(within(fichas()).getByRole('button', { name: 'Mi' }));
    expect(within(respuesta()).getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('No caben más: quita una de arriba.');
  });

  it('con ratón se arrastra: de abajo a un sitio de arriba, y dentro de la fila', () => {
    const cambiar = vi.fn();
    render(<Montada inicial={['C', 'D']} alCambiar={cambiar} />);
    const sitios = within(respuesta()).getAllByRole('listitem');
    soltar(within(fichas()).getByRole('button', { name: 'Mi' }), sitios[0]!);
    expect(cambiar).toHaveBeenLastCalledWith(['E', 'C', 'D']);

    // Dentro de la fila: Re al primer sitio.
    const ahora = within(respuesta()).getAllByRole('listitem');
    soltar(within(respuesta()).getByRole('button', { name: 'Re' }), ahora[0]!);
    expect(cambiar).toHaveBeenLastCalledWith(['D', 'E', 'C']);

    // Soltar sobre la fila, fuera de una ficha, la pone al final.
    soltar(within(respuesta()).getByRole('button', { name: 'Re' }), respuesta());
    expect(cambiar).toHaveBeenLastCalledWith(['E', 'C', 'D']);
  });

  it('lo que llega arrastrado sin ser una ficha se ignora', () => {
    const cambiar = vi.fn();
    render(<Montada alCambiar={cambiar} />);
    const dataTransfer = transferencia();
    dataTransfer.setData('text/x-ficha', 'Z');
    fireEvent(respuesta(), Object.assign(createEvent.drop(respuesta()), { dataTransfer }));
    expect(cambiar).not.toHaveBeenCalled();
  });

  it('corregida: cada sitio con su marca, nada se pulsa ni se arrastra', () => {
    render(<Montada inicial={['C', 'E', 'D']} corregida={{ buenas: [true, false] }} />);
    const puestas = within(respuesta()).getAllByRole('button');
    expect(puestas.map((b) => b.getAttribute('data-estado'))).toEqual(['bien', 'mal', 'mal']);
    expect(puestas[1]).toHaveClass('temblor');
    expect(puestas[0]).not.toHaveClass('temblor');
    for (const boton of puestas) {
      expect(boton).toBeDisabled();
      expect(boton).not.toHaveAttribute('draggable');
    }
  });
});
