// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BADGES, EMPTY_PROGRESS } from '@core/music';

import { Badges } from './Badges';

/**
 * Las medallas, las que se tienen y las que faltan.
 *
 * Se enseñan todas y no solo las conseguidas: una lista de lo que falta es lo
 * que dice por dónde se puede seguir. Lo que separa una de otra es el punto
 * —lleno cuando está, hueco cuando falta— y no solo el color.
 */
describe('la lista de medallas', () => {
  // Abiertas eran quince renglones al lado del botón de seguir: van plegadas en
  // una línea que dice cuántas llevas (adr/0149).
  it('va plegada, y el rótulo dice cuántas llevas', () => {
    const { container } = render(
      <Badges progress={{ ...EMPTY_PROGRESS, badges: [BADGES[0]!.id] }} />,
    );

    const plegable = container.querySelector('details')!;
    expect(plegable).not.toHaveAttribute('open');
    expect(plegable.querySelector('summary')).toHaveTextContent(`Medallas · 1 de ${BADGES.length}`);
  });

  it('estan todas, tenidas y por tener', () => {
    render(<Badges progress={EMPTY_PROGRESS} />);

    for (const badge of BADGES) {
      expect(screen.getByText(badge.name)).toBeInTheDocument();
    }
  });

  it('la que se tiene se distingue de la que falta', () => {
    const primera = BADGES[0]!;
    const { container } = render(<Badges progress={{ ...EMPTY_PROGRESS, badges: [primera.id] }} />);

    const puntos = [...container.querySelectorAll('li [aria-hidden]')];
    // Una llena y el resto huecas: el punto lo dice sin depender del color.
    expect(puntos.filter((p) => p.className.includes('bg-brass-bright'))).toHaveLength(1);
    expect(puntos.filter((p) => p.className.includes('border'))).toHaveLength(BADGES.length - 1);
  });

  // Apiladas van al final de la columna que se desplaza, y el muñeco flota abajo
  // a la derecha: a 390 tapaba el final de los renglones. Lleva el mismo apartado
  // que los resúmenes del camino, y solo por debajo de `lg`.
  it('por debajo de lg deja sitio al muñeco a la derecha', () => {
    const { container } = render(<Badges progress={EMPTY_PROGRESS} />);

    expect(container.querySelector('ul')!.className.split(' ')).toContain('max-lg:pr-[4.5rem]');
  });
});
