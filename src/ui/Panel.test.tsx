// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Panel } from './Panel';

/**
 * La rueda dejó de ir en un `Panel` (adr/0142) y los dos que quedan —el
 * afinador y la escala de una unidad— van sin franja, así que la franja con su
 * rótulo ya no la pintaba ninguna pantalla en las pruebas.
 */
describe('Panel', () => {
  it('con franja, el título es su rótulo y nombra la región', () => {
    render(
      <Panel id="prueba" title="Tonalidad">
        <p>dentro</p>
      </Panel>,
    );

    const titulo = screen.getByRole('heading', { name: 'Tonalidad' });
    expect(titulo).toHaveClass('rotulo');
    expect(titulo.closest('header')).not.toBeNull();
    expect(screen.getByRole('region', { name: 'Tonalidad' })).toHaveTextContent('dentro');
  });

  it('sin franja, el título se queda solo para quien no ve la pantalla', () => {
    render(
      <Panel id="prueba" title="Afinador" rotuloOculto>
        <p>dentro</p>
      </Panel>,
    );

    expect(screen.getByRole('heading', { name: 'Afinador' })).toHaveClass('sr-only');
  });
});
