// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { useHayUnidadDeTocarAbierta, useUnidadDeTocarAbierta } from './micro-de-la-unidad';

function LaBarra() {
  return <p>{useHayUnidadDeTocarAbierta() ? 'con micro' : 'sin micro'}</p>;
}

function UnaUnidad() {
  useUnidadDeTocarAbierta();
  return null;
}

/**
 * La unidad de tocar abierta se lo dice a la barra (adr/0147): la barra no puede
 * preguntárselo al temario sin llevárselo a todas las rutas.
 */
describe('una unidad de tocar abierta', () => {
  it('la barra se entera al abrirse y al irse, y mientras quede una sigue', () => {
    const { rerender } = render(<LaBarra />);
    expect(screen.getByText('sin micro')).toBeInTheDocument();

    // Dos a la vez: la que llega se monta antes de que se vaya la otra.
    rerender(
      <>
        <LaBarra />
        <UnaUnidad key="a" />
        <UnaUnidad key="b" />
      </>,
    );
    expect(screen.getByText('con micro')).toBeInTheDocument();

    rerender(
      <>
        <LaBarra />
        <UnaUnidad key="b" />
      </>,
    );
    expect(screen.getByText('con micro')).toBeInTheDocument();

    rerender(<LaBarra />);
    expect(screen.getByText('sin micro')).toBeInTheDocument();
  });

  it('en el servidor no hay ninguna', () => {
    expect(renderToString(<LaBarra />)).toContain('sin micro');
  });
});
