import { afterEach, describe, expect, it, vi } from 'vitest';

import { ASUNTO_DE_UN_FALLO, enlaceParaAvisarDeUnFallo, loQueFalta, titular } from './titular';

/**
 * Los datos de quien publica, del entorno y nunca inventados.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('quién publica esta copia', () => {
  it('sin variables no hay nada, y se sabe qué falta', () => {
    for (const v of ['TITULAR_NOMBRE', 'TITULAR_NIF', 'TITULAR_DOMICILIO', 'TITULAR_CORREO']) {
      vi.stubEnv(v, '');
    }
    vi.stubEnv('TITULAR_ALOJAMIENTO', '   ');
    const datos = titular();

    expect(Object.values(datos).every((v) => v === null)).toBe(true);
    expect(loQueFalta(datos)).toEqual([
      'TITULAR_NOMBRE',
      'TITULAR_NIF',
      'TITULAR_DOMICILIO',
      'TITULAR_CORREO',
      'TITULAR_ALOJAMIENTO',
    ]);
  });

  it('con ellas, lo que dicen, sin espacios de sobra', () => {
    vi.stubEnv('TITULAR_NOMBRE', '  Ana Pérez ');
    vi.stubEnv('TITULAR_NIF', '00000000T');
    vi.stubEnv('TITULAR_DOMICILIO', 'Calle Mayor 1, Madrid');
    vi.stubEnv('TITULAR_CORREO', 'hola@ejemplo.test');
    vi.stubEnv('TITULAR_ALOJAMIENTO', 'Un proveedor, Alemania');

    expect(titular()).toEqual({
      nombre: 'Ana Pérez',
      nif: '00000000T',
      domicilio: 'Calle Mayor 1, Madrid',
      correo: 'hola@ejemplo.test',
      alojamiento: 'Un proveedor, Alemania',
      telefono: null,
    });
    expect(loQueFalta(titular())).toEqual([]);
  });

  // El teléfono no es de los que faltan: es una pregunta abierta para el abogado
  // (pregunta 9 de `docs/LEGAL-PARA-REVISAR.md`), y sin él no se escribe ninguno.
  it('el teléfono se lee si se pone, y sin él no falta nada', () => {
    vi.stubEnv('TITULAR_TELEFONO', ' 600 000 000 ');
    expect(titular().telefono).toBe('600 000 000');
    expect(loQueFalta(titular())).not.toContain('TITULAR_TELEFONO');
  });
});

describe('avisar de un fallo', () => {
  const SIN_NADA = {
    nombre: null,
    nif: null,
    domicilio: null,
    correo: null,
    alojamiento: null,
    telefono: null,
  };

  it('sin correo no hay enlace, en vez de uno que no lleva a nadie', () => {
    expect(enlaceParaAvisarDeUnFallo(SIN_NADA)).toBeNull();
  });

  it('con correo, un mailto a él con el asunto y las preguntas ya puestas', () => {
    const enlace = enlaceParaAvisarDeUnFallo({ ...SIN_NADA, correo: 'hola@ejemplo.test' });
    const url = new URL(enlace!);

    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe('hola@ejemplo.test');
    expect(url.searchParams.get('subject')).toBe(ASUNTO_DE_UN_FALLO);
    expect(url.searchParams.get('body')).toMatch(/^Qué estabas haciendo:/);
    expect(url.searchParams.get('body')).toMatch(/no mandes audio/);
  });
});
