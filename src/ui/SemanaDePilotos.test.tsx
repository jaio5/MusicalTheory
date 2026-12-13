// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SemanaDePilotos } from './SemanaDePilotos';

describe('la semana con sus pilotos', () => {
  it('dice cada día con su nombre y su estado, y hoy es el día de hoy', () => {
    render(
      <SemanaDePilotos practicados={[true, true, false, true, false, false, false]} hoy={4} />,
    );
    const dias = screen.getAllByRole('listitem');
    expect(dias.map((dia) => dia.getAttribute('aria-label'))).toEqual([
      'lunes, practicaste',
      'martes, practicaste',
      'miércoles, sin practicar',
      'jueves, practicaste',
      'viernes, hoy, sin hacer aún',
      'sábado, por venir',
      'domingo, por venir',
    ]);
    expect(dias[4]).toHaveAttribute('aria-current', 'date');
    expect(dias[0]).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('list', { name: 'Esta semana' })).toBeInTheDocument();
  });

  it('cuatro estados, cuatro formas: no hace falta distinguir el latón', () => {
    const { container } = render(
      <SemanaDePilotos practicados={[true, false, false, false, true, false, false]} hoy={2} />,
    );
    const piloto = (estado: string) =>
      container.querySelector(`[data-piloto="${estado}"] span:last-child`)!;
    expect(piloto('encendido')).toHaveClass('bg-brass-bright', 'size-3.5');
    expect(piloto('hoy')).toHaveClass('border-2', 'size-3.5');
    expect(piloto('apagado')).toHaveClass('bg-border-strong/50');
    expect(piloto('por-venir')).toHaveClass('size-1.5');
    // Hoy hecho cuenta como encendido, no como aro.
    const { container: otro } = render(
      <SemanaDePilotos practicados={[false, false, true, false, false, false, false]} hoy={2} />,
    );
    expect(otro.querySelector('[data-piloto="hoy"]')).toBeNull();
  });
});
