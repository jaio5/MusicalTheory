// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { Emparejar } from './Emparejar';

const IZQUIERDA = [
  { id: 'blanca', etiqueta: <svg />, nombre: 'Blanca' },
  { id: 'negra', etiqueta: <svg />, nombre: 'Negra' },
];
const DERECHA = [
  { id: '1', etiqueta: '1 tiempo' },
  { id: '2', etiqueta: '2 tiempos' },
];

function Montada() {
  const [parejas, setParejas] = useState<readonly (readonly [string, string])[]>([]);
  return (
    <Emparejar
      izquierda={IZQUIERDA}
      derecha={DERECHA}
      parejas={parejas}
      onEmparejar={(a, b) => setParejas((antes) => [...antes, [a, b]])}
      onDeshacer={(a) => setParejas((antes) => antes.filter(([x]) => x !== a))}
    />
  );
}

const izq = () => screen.getByRole('list', { name: 'Columna de la izquierda' });
const der = () => screen.getByRole('list', { name: 'Columna de la derecha' });

describe('emparejar', () => {
  it('una de cada columna, en el orden que sea, hace pareja con número', () => {
    render(<Montada />);
    fireEvent.click(within(izq()).getByRole('button', { name: 'Blanca' }));
    expect(within(izq()).getByRole('button', { name: 'Blanca' })).toHaveAttribute(
      'data-estado',
      'marcada',
    );
    fireEvent.click(within(der()).getByRole('button', { name: '2 tiempos' }));
    expect(within(izq()).getByRole('button', { name: 'Blanca, pareja 1' })).toBeInTheDocument();
    expect(within(der()).getByRole('button', { name: '2 tiempos, pareja 1' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Blanca con 2 tiempos: pareja 1.');

    // Empezando por la derecha también.
    fireEvent.click(within(der()).getByRole('button', { name: '1 tiempo' }));
    fireEvent.click(within(izq()).getByRole('button', { name: 'Negra' }));
    expect(within(izq()).getByRole('button', { name: 'Negra, pareja 2' })).toBeInTheDocument();
    expect(document.querySelectorAll('[data-pareja="2"]')).toHaveLength(2);
  });

  it('tocar dos de la misma columna cambia la elegida; tocarla otra vez la suelta', () => {
    render(<Montada />);
    fireEvent.click(within(izq()).getByRole('button', { name: 'Blanca' }));
    fireEvent.click(within(izq()).getByRole('button', { name: 'Negra' }));
    expect(within(izq()).getByRole('button', { name: 'Negra' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(izq()).getByRole('button', { name: 'Blanca' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    fireEvent.click(within(izq()).getByRole('button', { name: 'Negra' }));
    expect(within(izq()).getByRole('button', { name: 'Negra' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('tocar una ficha emparejada deshace su pareja, desde cualquiera de las dos', () => {
    render(<Montada />);
    fireEvent.click(within(izq()).getByRole('button', { name: 'Blanca' }));
    fireEvent.click(within(der()).getByRole('button', { name: '2 tiempos' }));
    fireEvent.click(within(der()).getByRole('button', { name: '2 tiempos, pareja 1' }));
    expect(within(izq()).getByRole('button', { name: 'Blanca' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Deshecha: Blanca con 2 tiempos.');
  });

  it('cada columna es una parada del tabulador y se recorre con las flechas', () => {
    render(<Montada />);
    const blanca = within(izq()).getByRole('button', { name: 'Blanca' });
    expect(blanca).toHaveAttribute('tabindex', '0');
    expect(within(izq()).getByRole('button', { name: 'Negra' })).toHaveAttribute('tabindex', '-1');

    fireEvent.keyDown(blanca, { key: 'ArrowDown' });
    const negra = within(izq()).getByRole('button', { name: 'Negra' });
    expect(negra).toHaveFocus();
    expect(negra).toHaveAttribute('tabindex', '0');

    fireEvent.keyDown(negra, { key: 'ArrowDown' });
    expect(negra).toHaveFocus();
    fireEvent.keyDown(negra, { key: 'ArrowRight' });
    expect(within(der()).getByRole('button', { name: '2 tiempos' })).toHaveFocus();
    fireEvent.keyDown(within(der()).getByRole('button', { name: '2 tiempos' }), { key: 'ArrowUp' });
    expect(within(der()).getByRole('button', { name: '1 tiempo' })).toHaveFocus();
    fireEvent.keyDown(within(der()).getByRole('button', { name: '1 tiempo' }), {
      key: 'ArrowLeft',
    });
    expect(blanca).toHaveFocus();
    fireEvent.keyDown(blanca, { key: 'Tab' });
    expect(blanca).toHaveFocus();
  });
});

describe('emparejar ya corregido', () => {
  it('pinta bien y mal en las dos fichas de cada pareja', () => {
    render(
      <Emparejar
        izquierda={IZQUIERDA}
        derecha={DERECHA}
        parejas={[
          ['blanca', '2'],
          ['negra', '2'],
        ]}
        onEmparejar={() => {}}
        onDeshacer={() => {}}
        corregida={{ buenas: ['blanca'] }}
      />,
    );
    expect(within(izq()).getByRole('button', { name: 'Blanca, pareja 1' })).toHaveAttribute(
      'data-estado',
      'bien',
    );
    expect(within(izq()).getByRole('button', { name: 'Negra, pareja 2' })).toHaveAttribute(
      'data-estado',
      'mal',
    );
    expect(within(der()).getByRole('button', { name: '1 tiempo' })).toHaveAttribute(
      'data-estado',
      'normal',
    );
    expect(within(izq()).getByRole('button', { name: 'Blanca, pareja 1' })).toBeDisabled();
  });
});
