import { describe, expect, it } from 'vitest';

import { PAID_PLANS, priceLabel } from '@core/billing';

import { condicionesDeContratacion, formularioDeDesistimiento } from './contratacion';
import type { Titular } from './titular';

/**
 * Las condiciones de contratación: que digan lo que hace el código —cancelar al
 * final, borrar devuelve, desistir con prorrateo, mayoría de edad— y que no
 * inventen datos del titular.
 */

const SIN_NADA: Titular = {
  nombre: null,
  nif: null,
  domicilio: null,
  correo: null,
  alojamiento: null,
  telefono: null,
};
const CON_TODO: Titular = {
  nombre: 'Ana Pérez',
  nif: '00000000T',
  domicilio: 'Calle Mayor 1, Madrid',
  correo: 'hola@ejemplo.test',
  alojamiento: 'Un proveedor, Alemania',
  telefono: '600 000 000',
};

function todo(datos: Titular): string {
  return condicionesDeContratacion(datos, 'claude-sonnet-5-5')
    .flatMap((a) => [a.titulo, ...a.parrafos])
    .join('\n');
}

describe('los datos del titular', () => {
  it('sin ellos, dice qué variable falta y no pone teléfono', () => {
    const texto = todo(SIN_NADA);
    expect(texto).toContain('[sin configurar: TITULAR_NOMBRE]');
    expect(texto).toContain('[sin configurar: TITULAR_CORREO]');
    expect(texto).not.toMatch(/teléfono/);
  });

  it('con ellos, los suyos; el teléfono solo si se ha puesto', () => {
    const texto = todo(CON_TODO);
    expect(texto).toContain('Ana Pérez, con NIF 00000000T');
    expect(texto).toContain('teléfono 600 000 000');
    expect(texto).not.toContain('sin configurar');
  });
});

describe('lo que dice, y es lo que hace el código', () => {
  const texto = todo(CON_TODO);

  it('cada plan con sus dos precios y el IVA incluido', () => {
    for (const plan of PAID_PLANS) {
      expect(texto).toContain(
        `Plan ${plan.name}: ${priceLabel(plan.id)} o ${priceLabel(plan.id, 'anual')}, IVA incluido`,
      );
    }
  });

  it('cancelar sigue hasta el final, borrar devuelve, desistir paga lo usado', () => {
    expect(texto).toContain('sigues con el plan hasta el final del periodo que ya pagaste');
    expect(texto).toContain('Borrar tu cuenta termina la suscripción ese día');
    expect(texto).toContain('menos la parte proporcional a los días que has tenido el plan');
    expect(texto).toContain('Contratar con obligación de pago');
    expect(texto).toContain('hay que ser mayor de edad');
  });

  it('cada apartado tiene su ancla, sin repetir', () => {
    const ids = condicionesDeContratacion(CON_TODO, 'x').map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

it('el formulario modelo es el del anexo I, con el titular', () => {
  const formulario = formularioDeDesistimiento(CON_TODO);
  expect(formulario[1]).toBe(
    '– A la atención de Ana Pérez, Calle Mayor 1, Madrid, hola@ejemplo.test:',
  );
  expect(formulario.at(-1)).toBe('(*) Táchese lo que no proceda.');
});
