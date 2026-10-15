// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DescargarMisDatos } from './DescargarMisDatos';

/**
 * Que el enlace lleve a la ruta que sirve el fichero, y que se descargue en vez
 * de abrirse: un JSON abierto en la pestaña obliga a saber guardarlo a mano.
 */
describe('descargar mis datos', () => {
  it('es un enlace de descarga a la ruta de los datos', () => {
    render(<DescargarMisDatos />);

    const enlace = screen.getByRole('link', { name: 'Descargar mis datos' });
    expect(enlace).toHaveAttribute('href', '/api/cuenta/datos');
    expect(enlace).toHaveAttribute('download');
  });
});
