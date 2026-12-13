import { afterEach, describe, expect, it } from 'vitest';

import { enEscritorio } from './escritorio';

/** La marca la pone Tauri en la página de su ventana; fuera de ella no existe. */
describe('saber si se está en la ventana de escritorio', () => {
  afterEach(() => {
    delete (globalThis as { isTauri?: boolean }).isTauri;
  });

  it('fuera de la ventana, no', () => {
    expect(enEscritorio()).toBe(false);
  });

  it('con la marca de Tauri, sí', () => {
    (globalThis as { isTauri?: boolean }).isTauri = true;
    expect(enEscritorio()).toBe(true);
  });
});
