// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { pitchClassFromName } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';

import type { SalidaStepOut } from './contract';
import { DibujoDeLaIdea } from './DibujoDeLaIdea';

/** Una idea en tablatura o partitura, con el rasgueo de su estilo (adr/0153). */

const PASOS: SalidaStepOut[] = [
  { degree: 'I', beats: 4, symbol: 'C', from: 'I', move: null },
  { degree: 'V', beats: 4, symbol: 'G', from: null, move: null },
];

function dibujar(vista: 'tablatura' | 'partitura', estilo: 'pop' | 'blues' = 'pop') {
  return render(
    <DibujoDeLaIdea
      steps={PASOS}
      tonic={pitchClassFromName('C')}
      mode="major"
      pulsosPorCompas={4}
      estilo={estilo}
      vista={vista}
    />,
  );
}

beforeEach(() => {
  useArrangementStore.setState({ arrangement: { parts: [] } });
});

describe('el dibujo de una idea', () => {
  it('en tablatura, con los acordes de la idea y el rasgueo del estilo', () => {
    const { container } = dibujar('tablatura');

    expect(screen.getByText(/^Rasgueo: /)).not.toHaveTextContent('swing');
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container).toHaveTextContent('TAB');
  });

  it('en partitura, y con swing cuando el estilo lo lleva', () => {
    const { container } = dibujar('partitura', 'blues');

    expect(screen.getByText(/^Rasgueo: /)).toHaveTextContent('con swing');
    expect(container).not.toHaveTextContent('TAB');
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('con el capo de la canción, digita desde él y lo dice', () => {
    // C mayor con capo en el 3: debajo queda A mayor, y la C se coge con la
    // forma de A, la G con la de E.
    useArrangementStore.setState({ arrangement: { parts: [], capo: 3 } });
    const { container } = dibujar('tablatura');

    expect(screen.getByText(/^Rasgueo: /)).toHaveTextContent(
      'Capo en el 3: los trastes se cuentan desde él y la forma va entre paréntesis.',
    );
    expect(container.querySelector('[data-acorde="0"] [data-forma]')).toHaveTextContent('(A)');
    expect(container.querySelector('[data-acorde="1"] [data-forma]')).toHaveTextContent('(E)');
  });

  it('en partitura no habla del capo: escribe lo que suena', () => {
    useArrangementStore.setState({ arrangement: { parts: [], capo: 3 } });
    dibujar('partitura');

    expect(screen.getByText(/^Rasgueo: /)).not.toHaveTextContent('Capo');
  });
});
