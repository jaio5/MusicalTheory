// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { describe, expect, it } from 'vitest';

import { pitchClassFromName } from '@core/music';
import { useSessionStore } from '@state/session-store';

import { GrabarlaAhora, SubirUnAudio } from './diferidos';

/**
 * Los dos orígenes de Ideas llegan en su trozo (adr/0154) y, al llegar, son el
 * panel de verdad con su `onLista`.
 */
describe('los orígenes de Ideas, diferidos', () => {
  it('grabar y subir llegan al pintarlos', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(
      <Suspense fallback="Abriendo">
        <GrabarlaAhora onLista={() => {}} />
        <SubirUnAudio onLista={() => {}} />
      </Suspense>,
    );
    expect(await screen.findByRole('button', { name: 'Grabar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Elegir un audio' })).toBeInTheDocument();
  });
});
