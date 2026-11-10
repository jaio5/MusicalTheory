import { describe, expect, it } from 'vitest';

import { MENSAJES_DE_CLASE } from './api';

describe('los mensajes de error', () => {
  it('cada uno cabe en una línea y acaba en punto', () => {
    for (const mensaje of Object.values(MENSAJES_DE_CLASE)) {
      expect(mensaje.length).toBeLessThan(100);
      expect(mensaje.endsWith('.')).toBe(true);
    }
  });

  it('no dicen si un alias existe', () => {
    expect(MENSAJES_DE_CLASE['pin-incorrecto']).not.toMatch(/alias|no existe/i);
  });
});
