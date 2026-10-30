// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Ficha } from './Ficha';

describe('la ficha', () => {
  it('es un botón de dedo, con el nombre de lo que se ve si es un dibujo', () => {
    const pulsar = vi.fn();
    render(
      <Ficha nombre="Blanca" onClick={pulsar}>
        <svg />
      </Ficha>,
    );
    const ficha = screen.getByRole('button', { name: 'Blanca' });
    expect(ficha).toHaveClass('min-h-tap', 'min-w-tap', 'rounded-md');
    expect(ficha).toHaveAttribute('data-estado', 'normal');
    expect(ficha).not.toHaveAttribute('draggable');
    fireEvent.click(ficha);
    expect(pulsar).toHaveBeenCalledOnce();
  });

  it('marcada lleva su piloto y aria-pressed', () => {
    render(
      <Ficha onClick={() => {}} estado="marcada" pulsada>
        Do
      </Ficha>,
    );
    const ficha = screen.getByRole('button', { name: 'Do' });
    expect(ficha).toHaveClass('piloto');
    expect(ficha).toHaveAttribute('aria-pressed', 'true');
  });

  it('corregida lleva la marca con forma además del color', () => {
    const { container, rerender } = render(
      <Ficha onClick={() => {}} estado="bien" disabled>
        Do
      </Ficha>,
    );
    expect(screen.getByRole('button')).toHaveClass('text-tube-bright');
    expect(container.querySelector('.rounded-full')).not.toBeNull();

    rerender(
      <Ficha onClick={() => {}} estado="mal" disabled>
        Do
      </Ficha>,
    );
    expect(screen.getByRole('button')).toHaveClass('text-oxblood-bright');
    expect(container.querySelector('.rotate-45')).not.toBeNull();
  });

  it('se arrastra si se pide, y pasa sus eventos', () => {
    const empezar = vi.fn();
    const tecla = vi.fn();
    render(
      <Ficha
        onClick={() => {}}
        arrastrable
        onDragStart={empezar}
        onKeyDown={tecla}
        tabIndex={-1}
        descripcion="ayuda"
      >
        Do
      </Ficha>,
    );
    const ficha = screen.getByRole('button');
    expect(ficha).toHaveAttribute('draggable', 'true');
    expect(ficha).toHaveAttribute('tabindex', '-1');
    expect(ficha).toHaveAttribute('aria-describedby', 'ayuda');
    fireEvent.dragStart(ficha);
    fireEvent.keyDown(ficha, { key: 'ArrowLeft' });
    expect(empezar).toHaveBeenCalledOnce();
    expect(tecla).toHaveBeenCalledOnce();
  });
});
