import { describe, expect, it } from 'vitest';

import { CANALES_DE_ENTRADA, conCanales, indiceDelCanal } from './audio-input';

describe('los canales de una entrada (adr/0187)', () => {
  it('la mezcla no es un canal; el 1 y el 2 cuentan desde cero', () => {
    expect(CANALES_DE_ENTRADA.map(indiceDelCanal)).toEqual([null, 0, 1]);
  });

  it('se sabe si una entrada deja elegir canal', () => {
    expect(conCanales({ elegirCanal: () => {} })).toBe(true);
    expect(conCanales({})).toBe(false);
    expect(conCanales(null)).toBe(false);
    expect(conCanales('entrada')).toBe(false);
  });
});
