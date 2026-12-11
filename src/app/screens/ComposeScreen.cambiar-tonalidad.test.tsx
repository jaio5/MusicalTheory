// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pitchClassFromName } from '@core/music';
import { selectReparto, useBancoStore } from '@state/banco';
import { useSessionStore } from '@state/session-store';
import { DEFAULT_BANCO } from '@state/workspace';

import { ComposeScreen } from './ComposeScreen';

/**
 * **«Cambiar», desde la toma que dedujo la tonalidad** (adr/0190).
 *
 * La toma de verdad la prueba su propio test; aquí se sustituye por un botón que
 * llama a lo que la pantalla le pasa, porque lo que se mira es **qué abre la
 * pantalla**: la columna de la rueda en el banco y el panel de «Más» en un
 * teléfono.
 */
vi.mock('@features/arrange/TocarParaEscribir', async () => {
  const { createElement } = await import('react');
  return {
    TocarParaEscribir: ({
      onCambiarTonalidad,
      onIdeas,
    }: {
      onCambiarTonalidad?: () => void;
      onIdeas?: () => void;
    }) =>
      createElement(
        'div',
        null,
        createElement('button', { type: 'button', onClick: onCambiarTonalidad }, 'Cambiar'),
        createElement('button', { type: 'button', onClick: onIdeas }, 'Ideas para seguir'),
      ),
  };
});

vi.mock('@features/arrange/ArrangeCanvas', async () => {
  const { createElement } = await import('react');
  return { ArrangeCanvas: () => createElement('p', null, 'el lienzo') };
});

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => '/componer',
}));

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.reset();
  // Como la deja la toma: fijada por la aplicación.
  useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('G'), mode: 'major' });
  useBancoStore.setState({ espacio: DEFAULT_BANCO.espacio, repartos: DEFAULT_BANCO.repartos });
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
});

describe('Cambiar la tonalidad que sacó la toma', () => {
  it('en el banco despliega la columna de la rueda, y no la vuelve a plegar', async () => {
    render(<ComposeScreen />);
    expect(selectReparto(useBancoStore.getState()).plegadas).toContain('izquierda');

    await userEvent.click(screen.getByRole('button', { name: 'Cambiar' }));
    expect(selectReparto(useBancoStore.getState()).plegadas).not.toContain('izquierda');

    // Pulsado otra vez no es plegar: «Cambiar» enseña, no alterna.
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar' }));
    expect(selectReparto(useBancoStore.getState()).plegadas).not.toContain('izquierda');
  });

  it('en un teléfono abre el panel de la tonalidad', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
    const abrir = vi.fn();
    HTMLElement.prototype.showPopover = abrir;
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Cambiar' }));

    // Por su atributo y no por su papel: es un `popover` cerrado, y escondido se
    // queda sin nombre accesible (lo cuenta `ComposeScreen.test.tsx`).
    const panel = document.querySelector('[role="region"][aria-label="Cambiar la tonalidad"]');
    expect(panel).not.toBeNull();
    expect(abrir.mock.contexts).toContain(panel);
    // Y el reparto del banco no se toca: en un teléfono no hay columnas.
    expect(selectReparto(useBancoStore.getState()).plegadas).toContain('izquierda');
  });
});

// «Ideas para seguir», desde la toma, lleva al espacio de Ideas (adr/0191).
describe('Ideas desde la toma', () => {
  it('pasa al espacio de Ideas', async () => {
    render(<ComposeScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Ideas para seguir' }));
    expect(useBancoStore.getState().espacio).toBe('ideas');
  });
});
