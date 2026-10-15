import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Las cuentas de `pnpm usuarios:prueba` nacen con el correo confirmado.
 *
 * Sin eso la IA contesta «confirma el correo» antes de mirar el plan, y las
 * cuatro cuentas —una por plan— dejan de servir para lo que existen: ver el
 * candado de cada plan desde dentro. A una dirección `.local` no llega el enlace
 * con que confirmarlo a mano.
 *
 * El script es de terminal y borra cuentas, así que no se ejecuta aquí: se lee
 * su `insert`, como `rate-limit-db.test.ts` lee su sentencia.
 */
const CODIGO = readFileSync(
  fileURLToPath(new URL('../../scripts/usuarios-de-prueba.ts', import.meta.url)),
  'utf8',
);

describe('las cuentas de prueba', () => {
  it('se insertan con `correo_verificado_en` puesto, columna a columna', () => {
    const insert = /insert into users \(([^)]*)\)\s*values \(([^`]*)\)\s*`/.exec(CODIGO);
    expect(insert, 'no se encuentra el insert de las cuentas').not.toBeNull();

    // Los valores llevan `${...}`, con paréntesis dentro de `now()`: se cuentan
    // por comas fuera de las llaves.
    const columnas = insert![1]!.split(',').map((c) => c.trim());
    const valores = insert![2]!.split(/,(?![^{]*\})/).map((v) => v.trim());

    expect(columnas).toHaveLength(valores.length);
    const valor = valores[columnas.indexOf('correo_verificado_en')];
    expect(valor, 'falta correo_verificado_en').toBeDefined();
    expect(valor).not.toMatch(/^null$/i);
  });
});
