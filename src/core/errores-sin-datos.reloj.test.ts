import { describe, expect, it } from 'vitest';

import { tacharTexto } from './errores-sin-datos';

/**
 * Tachar un texto enorme no tarda (adr/0184, y el recorte del adr/0115).
 *
 * La expresión del correo prueba desde cada posición: sobre cincuenta mil «a» sin
 * arroba tardó 3,9 s medida el 24 de noviembre de 2026, y un mensaje de error lo
 * escribe quien sea. Recortado antes, no se nota. Va en un `.reloj.test.ts`
 * porque mide tiempo (adr/0121), y el tope es holgado a propósito.
 */
describe('tachar lo muy largo', () => {
  it('cuesta lo mismo que tachar lo corto', () => {
    const antes = performance.now();
    tacharTexto('a'.repeat(200_000));
    tacharTexto(`/${'a/'.repeat(100_000)}`);

    expect(performance.now() - antes).toBeLessThan(200);
  });
});
