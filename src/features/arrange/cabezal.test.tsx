// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { writtenBlock, type Part } from '@core/music';

import {
  crearCabezal,
  crearReloj,
  pulsoEnLaParte,
  useBloqueQueSuena,
  type Cabezal,
  type PasoDelReloj,
} from './cabezal';

const ESTROFA: Part = {
  id: 'estrofa',
  name: 'Estrofa',
  blocks: [writtenBlock('a', 'I', 4), writtenBlock('b', 'IV', 4)],
  notes: [],
  bars: 2,
};

function Fila({ cabezal }: { readonly cabezal: Cabezal }) {
  return <p>{useBloqueQueSuena(cabezal, ESTROFA) ?? 'nada'}</p>;
}

/**
 * Por dónde va la reproducción, fuera de React: cada fila lee lo suyo y las
 * demás leen nulo, que es lo que evita repintarlas.
 */
describe('El cabezal', () => {
  it('una fila lee el bloque que suena si es suyo, y nulo si no', () => {
    const cabezal = crearCabezal();
    render(<Fila cabezal={cabezal} />);

    expect(screen.getByText('nada')).toBeInTheDocument();
    act(() => cabezal.cambiarA('b'));
    expect(screen.getByText('b')).toBeInTheDocument();
    act(() => cabezal.cambiarA('de-otra-parte'));
    expect(screen.getByText('nada')).toBeInTheDocument();
  });

  // En el servidor no suena nada, aunque el cabezal diga otra cosa.
  it('pintado en el servidor, no suena nada', () => {
    const cabezal = crearCabezal();
    cabezal.cambiarA('a');

    expect(renderToString(<Fila cabezal={cabezal} />)).toContain('nada');
  });
});

/**
 * El reloj de la raya: el pulso de ahora se cuenta desde el último paso, y se
 * dice en la parte que suena, no en la canción entera.
 */
describe('El reloj de la reproducción', () => {
  const PASO: PasoDelReloj = {
    pulso: 2,
    cuando: 1000,
    msPorPulso: 500,
    tramos: [
      { partId: 'estrofa', desde: 0, pulsos: 8 },
      { partId: 'estribillo', desde: 8, pulsos: 4 },
      { partId: 'estrofa', desde: 12, pulsos: 8 },
    ],
  };

  it('empieza sin nada que suene', () => {
    expect(crearReloj().valor).toBeNull();
  });

  it('avanza con el reloj desde el último paso', () => {
    expect(pulsoEnLaParte(PASO, 'estrofa', 1000)).toBe(2);
    expect(pulsoEnLaParte(PASO, 'estrofa', 1750)).toBe(3.5);
  });

  it('un aviso que llega antes de su hora no lo hace retroceder', () => {
    expect(pulsoEnLaParte(PASO, 'estrofa', 900)).toBe(2);
  });

  it('mientras suena otra parte, esta lee nulo', () => {
    expect(pulsoEnLaParte(PASO, 'estribillo', 1000)).toBeNull();
    expect(pulsoEnLaParte({ ...PASO, pulso: 9 }, 'estribillo', 1000)).toBe(1);
    expect(pulsoEnLaParte({ ...PASO, pulso: 9 }, 'estrofa', 1000)).toBeNull();
  });

  it('una parte que vuelve se cuenta desde su vuelta', () => {
    expect(pulsoEnLaParte({ ...PASO, pulso: 13 }, 'estrofa', 1000)).toBe(1);
  });

  it('acabado lo que suena, nadie', () => {
    expect(pulsoEnLaParte({ ...PASO, pulso: 20 }, 'estrofa', 1000)).toBeNull();
  });
});
