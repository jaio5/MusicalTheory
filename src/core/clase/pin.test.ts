import { describe, expect, it } from 'vitest';

import { CIFRAS_DEL_PIN, esPin, generarPin, limpiarPin } from './pin';

describe('el PIN', () => {
  it('son seis cifras, y los espacios no cuentan', () => {
    expect(CIFRAS_DEL_PIN).toBe(6);
    expect(esPin(limpiarPin(' 123 456 '))).toBe(true);
    expect(esPin('12345')).toBe(false);
    expect(esPin('1234567')).toBe(false);
    expect(esPin('12345a')).toBe(false);
  });

  it('lo genera el azar que le den, cifra a cifra', () => {
    let i = 0;
    expect(generarPin((tope) => i++ % tope)).toBe('012345');
    expect(generarPin((tope) => tope - 1)).toBe('999999');
  });
});
