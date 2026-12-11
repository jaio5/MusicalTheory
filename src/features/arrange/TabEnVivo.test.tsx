// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { EMPTY_ARRANGEMENT, pitchClassFromName, type CapturedChord } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useSessionStore, type PlayedNote } from '@state/session-store';

import { LO_QUE_CABE, TabEnVivo } from './TabEnVivo';

/**
 * La tab que se rellena durante la toma (adr/0193): en rítmica, cada acorde
 * apuntado con su forma; en punteo, cada nota oída desde que empezó la toma.
 */
const C = pitchClassFromName('C');
const E = pitchClassFromName('E');
const G = pitchClassFromName('G');
const A = pitchClassFromName('A');

function acorde(root: number, notes: number[], at: number): CapturedChord {
  return { root: root as CapturedChord['root'], notes: notes as CapturedChord['notes'], at };
}

function nota(midi: number, at: number): PlayedNote {
  return { midi, at, pitchClass: (midi % 12) as PlayedNote['pitchClass'], clarity: 1 };
}

function columnas(container: HTMLElement): string[] {
  return [...container.querySelectorAll('[data-tab-acorde]')].map((columna) =>
    [...columna.querySelectorAll('text')].map((texto) => texto.textContent).join(''),
  );
}

beforeEach(() => {
  useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [] });
});

describe('La tab de la toma', () => {
  it('en rítmica, cada acorde apuntado con su forma, en orden', () => {
    useSessionStore.setState({
      captured: [acorde(C, [C, E, G], 0), acorde(A, [A, C, E], 500)],
    });
    const { container } = render(<TabEnVivo papel="ritmica" />);

    expect(columnas(container)).toEqual(['32010', '02210']);
    expect(container.querySelector('[data-tab-en-vivo]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('la quinta sola también entra, aunque no sea una tríada', () => {
    useSessionStore.setState({ captured: [acorde(C, [C, G], 0)] });
    const { container } = render(<TabEnVivo papel="ritmica" />);

    expect(columnas(container)).toHaveLength(1);
  });

  it('se queda con lo último que cabe', () => {
    useSessionStore.setState({
      captured: Array.from({ length: LO_QUE_CABE + 3 }, (_, i) => acorde(C, [C, E, G], i)),
    });
    const { container } = render(<TabEnVivo papel="ritmica" />);

    expect(columnas(container)).toHaveLength(LO_QUE_CABE);
  });

  it('en punteo, cada nota oída desde que empezó la toma, y no lo de antes', () => {
    useSessionStore.setState({
      captureStartedAt: 1000,
      noteHistory: [nota(40, 500), nota(60, 1000), nota(64, 1200)],
    });
    const { container } = render(<TabEnVivo papel="punteo" />);

    const numeros = container.querySelectorAll('[data-tab-nota]');
    expect(numeros).toHaveLength(2);
    expect(container.querySelector('[data-tab-acorde]')).toBeNull();
    // Los números se miran, no se pulsan.
    expect(container.querySelector('[data-tab-nota] rect')).toBeNull();
  });

  it('en rítmica no salen las notas, ni en punteo los acordes', () => {
    useSessionStore.setState({
      captureStartedAt: 0,
      captured: [acorde(C, [C, E, G], 0)],
      noteHistory: [nota(60, 10)],
    });
    expect(
      render(<TabEnVivo papel="ritmica" />).container.querySelector('[data-tab-nota]'),
    ).toBeNull();
    expect(
      render(<TabEnVivo papel="punteo" />).container.querySelector('[data-tab-acorde]'),
    ).toBeNull();
  });

  it('con capo, lo dice y cuenta desde él', () => {
    useArrangementStore.setState({ arrangement: { ...EMPTY_ARRANGEMENT, capo: 3 }, past: [] });
    useSessionStore.setState({ captured: [acorde(C, [C, E, G], 0)] });
    const { container } = render(<TabEnVivo papel="ritmica" />);

    expect(container.textContent).toContain('Capo 3');
  });

  it('con el capo en el 9, lo que no tiene forma sale con su «?»', () => {
    useArrangementStore.setState({ arrangement: { ...EMPTY_ARRANGEMENT, capo: 9 }, past: [] });
    useSessionStore.setState({
      captured: [acorde(pitchClassFromName('F'), [5, 9, 0], 0)],
    });
    const { container } = render(<TabEnVivo papel="ritmica" />);

    expect(container.querySelector('[data-tab-sin-forma]')).not.toBeNull();
  });
});
