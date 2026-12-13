// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LeerPentagrama } from './LeerPentagrama';

describe('leer en el pentagrama', () => {
  it('pinta el pentagrama en su hueco, sin decir la nota, y debajo las opciones', () => {
    const elegir = vi.fn();
    const { container } = render(
      <LeerPentagrama
        pentagrama={{ clave: 'sol', notas: [{ letter: 'G', alter: 0, octave: 4 }] }}
        opciones={[
          { id: 'G', etiqueta: 'Sol' },
          { id: 'E', etiqueta: 'Mi' },
        ]}
        elegida={null}
        onElegir={elegir}
      />,
    );
    const dibujo = screen.getByRole('img');
    expect(container.querySelector('.hueco')).toContainElement(dibujo);
    expect(dibujo.getAttribute('aria-label')).not.toMatch(/Sol/);
    fireEvent.click(screen.getByRole('button', { name: /Sol/ }));
    expect(elegir).toHaveBeenCalledWith('G');
  });

  it('corrige con la buena', () => {
    render(
      <LeerPentagrama
        pentagrama={{ clave: 'fa', notas: [] }}
        opciones={[{ id: 'G', etiqueta: 'Sol' }]}
        elegida="G"
        onElegir={() => {}}
        corregida={{ buena: 'G' }}
      />,
    );
    expect(screen.getByRole('button', { name: /Sol/ })).toHaveClass('salto-pixel');
  });
});
