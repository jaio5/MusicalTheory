import { describe, expect, it } from 'vitest';

import { porqueDelJuez } from './salidas';

/**
 * El porqué de cada idea, con los motivos del juez (adr/0155): lo que escribe el
 * dominio, que es quien las elige.
 */
describe('el porqué del juez', () => {
  it('los dos motivos si caben, el primero si no, y nada sin ellos', () => {
    expect(porqueDelJuez(['Uno.', 'Dos.'])).toBe('Uno. Dos.');
    expect(porqueDelJuez(['a'.repeat(150), 'b'.repeat(100)])).toBe('a'.repeat(150));
    expect(porqueDelJuez([])).toBe('');
  });
});
