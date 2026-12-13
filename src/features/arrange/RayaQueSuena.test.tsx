// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { crearReloj, type PasoDelReloj } from './cabezal';
import { RayaQueSuena } from './RayaQueSuena';

/**
 * La raya que sigue a lo que suena: se mueve con el reloj del navegador y no
 * con React, así que aquí se le dan los fotogramas a mano y se mira el dibujo.
 */
let fotogramas: Map<number, FrameRequestCallback>;
let siguiente: number;

function correrUnFotograma() {
  const ahora = [...fotogramas];
  fotogramas.clear();
  for (const [, fotograma] of ahora) {
    fotograma(0);
  }
}

beforeEach(() => {
  fotogramas = new Map();
  siguiente = 1;
  vi.stubGlobal('requestAnimationFrame', (fotograma: FrameRequestCallback) => {
    const id = siguiente++;
    fotogramas.set(id, fotograma);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => fotogramas.delete(id));
  vi.spyOn(performance, 'now').mockReturnValue(1000);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const PASO: PasoDelReloj = {
  pulso: 1,
  cuando: 1000,
  msPorPulso: 500,
  tramos: [
    { partId: 'estrofa', desde: 0, pulsos: 8 },
    { partId: 'estribillo', desde: 8, pulsos: 8 },
  ],
};

function pintar(partId = 'estrofa') {
  const reloj = crearReloj();
  const colocar = vi.fn((pulso: number) => ({ x: pulso * 10, y1: 5, y2: 50 }));
  const { container, unmount } = render(
    <svg>
      <RayaQueSuena reloj={reloj} partId={partId} colocar={colocar} />
    </svg>,
  );
  const raya = container.querySelector('[data-raya-que-suena]')!;
  return { reloj, colocar, raya, unmount };
}

describe('La raya que suena', () => {
  it('sin nada sonando no se ve, y no se lee en voz alta', () => {
    const { raya } = pintar();
    correrUnFotograma();

    expect(raya).toHaveAttribute('visibility', 'hidden');
    expect(raya).toHaveAttribute('aria-hidden', 'true');
  });

  it('al sonar esta parte aparece en su pulso y avanza con el reloj', () => {
    const { reloj, raya } = pintar();

    act(() => reloj.cambiarA(PASO));
    correrUnFotograma();
    expect(raya).toHaveAttribute('visibility', 'visible');
    expect(raya).toHaveAttribute('x1', '10');
    expect(raya).toHaveAttribute('y1', '5');
    expect(raya).toHaveAttribute('y2', '50');

    vi.mocked(performance.now).mockReturnValue(1250);
    correrUnFotograma();
    expect(raya).toHaveAttribute('x1', '15');
    expect(raya).toHaveAttribute('x2', '15');
  });

  it('cuando pasa a sonar otra parte se esconde y deja de pedir fotogramas', () => {
    const { reloj, raya } = pintar();
    act(() => reloj.cambiarA(PASO));
    correrUnFotograma();

    act(() => reloj.cambiarA({ ...PASO, pulso: 9 }));
    correrUnFotograma();

    expect(raya).toHaveAttribute('visibility', 'hidden');
    expect(fotogramas.size).toBe(0);
  });

  it('dos avisos en el mismo fotograma piden uno solo', () => {
    const { reloj } = pintar();
    correrUnFotograma();

    act(() => {
      reloj.cambiarA(PASO);
      reloj.cambiarA({ ...PASO, pulso: 2 });
    });
    expect(fotogramas.size).toBe(1);
  });

  it('al parar se esconde', () => {
    const { reloj, raya } = pintar();
    act(() => reloj.cambiarA(PASO));
    correrUnFotograma();

    act(() => reloj.cambiarA(null));
    correrUnFotograma();
    expect(raya).toHaveAttribute('visibility', 'hidden');
  });

  it('al irse suelta el reloj y el fotograma pendiente', () => {
    const { reloj, colocar, unmount } = pintar();
    act(() => reloj.cambiarA(PASO));
    unmount();

    expect(fotogramas.size).toBe(0);
    reloj.cambiarA({ ...PASO, pulso: 2 });
    expect(fotogramas.size).toBe(0);
    expect(colocar).not.toHaveBeenCalled();
  });

  it('con el movimiento reducido salta de paso en paso, sin deslizarse', () => {
    vi.stubGlobal('matchMedia', (consulta: string) => ({
      matches: consulta === '(prefers-reduced-motion: reduce)',
    }));
    const { reloj, raya } = pintar();

    act(() => reloj.cambiarA(PASO));
    vi.mocked(performance.now).mockReturnValue(1250);
    correrUnFotograma();

    expect(raya).toHaveAttribute('x1', '10');
    expect(fotogramas.size).toBe(0);
  });

  it('sin preferencia de movimiento, se desliza', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const { reloj } = pintar();

    act(() => reloj.cambiarA(PASO));
    correrUnFotograma();

    expect(fotogramas.size).toBe(1);
  });
});
