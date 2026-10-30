// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { useHayPasoQueEscucha, usePasoQueEscucha } from './micro-de-la-unidad';

function LaBarra() {
  return <p>{useHayPasoQueEscucha() ? 'con micro' : 'sin micro'}</p>;
}

function UnPaso({ escucha }: { readonly escucha: boolean }) {
  usePasoQueEscucha(escucha);
  return null;
}

/**
 * El paso que escucha se lo dice a la barra (adr/0147, adr/0161): la barra no
 * puede preguntárselo al temario sin llevárselo a todas las rutas.
 */
describe('un paso que escucha', () => {
  it('la barra se entera al llegar y al irse, y mientras quede uno sigue', () => {
    const { rerender } = render(<LaBarra />);
    expect(screen.getByText('sin micro')).toBeInTheDocument();

    // Dos a la vez: el que llega se monta antes de que se vaya el otro.
    rerender(
      <>
        <LaBarra />
        <UnPaso key="a" escucha />
        <UnPaso key="b" escucha />
      </>,
    );
    expect(screen.getByText('con micro')).toBeInTheDocument();

    rerender(
      <>
        <LaBarra />
        <UnPaso key="b" escucha />
      </>,
    );
    expect(screen.getByText('con micro')).toBeInTheDocument();

    rerender(<LaBarra />);
    expect(screen.getByText('sin micro')).toBeInTheDocument();
  });

  it('un paso que no escucha no lo enciende', () => {
    render(
      <>
        <LaBarra />
        <UnPaso escucha={false} />
      </>,
    );
    expect(screen.getByText('sin micro')).toBeInTheDocument();
  });

  it('en el servidor no hay ninguno', () => {
    expect(renderToString(<LaBarra />)).toContain('sin micro');
  });
});
