import { describe, expect, it } from 'vitest';

import {
  ALFABETO_DEL_CODIGO,
  esCodigoNormalizado,
  formatearAlEscribir,
  formatearCodigo,
  generarCodigo,
  normalizarCodigo,
} from './codigo';

describe('el código de una clase', () => {
  it('tiene 32 símbolos y ninguno de los que se confunden', () => {
    expect(ALFABETO_DEL_CODIGO).toHaveLength(32);
    expect(new Set(ALFABETO_DEL_CODIGO).size).toBe(32);
    for (const confusa of 'ILOU') {
      expect(ALFABETO_DEL_CODIGO).not.toContain(confusa);
    }
  });

  it('se lee como se dicta: minúsculas, guion, espacios, la O es cero y la I y la L son uno', () => {
    expect(normalizarCodigo('k7qm-4xrt')).toBe('K7QM4XRT');
    expect(normalizarCodigo(' K7QM 4XRT ')).toBe('K7QM4XRT');
    expect(normalizarCodigo('OIL0-1234')).toBe('01101234');
  });

  it('lo que no puede ser un código se queda en nulo, sin adivinar', () => {
    expect(normalizarCodigo('K7QM-4XRU')).toBeNull();
    expect(normalizarCodigo('K7QM-4XR')).toBeNull();
    expect(normalizarCodigo('K7QM-4XRTT')).toBeNull();
    expect(normalizarCodigo('')).toBeNull();
    expect(esCodigoNormalizado('K7QM4XRT')).toBe(true);
    expect(esCodigoNormalizado('K7QM-4XRT')).toBe(false);
  });

  it('se enseña en dos mitades, y se formatea mientras se escribe', () => {
    expect(formatearCodigo('K7QM4XRT')).toBe('K7QM-4XRT');
    expect(formatearAlEscribir('k7q')).toBe('K7Q');
    expect(formatearAlEscribir('k7qm')).toBe('K7QM');
    expect(formatearAlEscribir('k7qm4')).toBe('K7QM-4');
    expect(formatearAlEscribir('k7#qm-4xrtzzz')).toBe('K7QM-4XRT');
    expect(formatearAlEscribir('uuu')).toBe('');
  });

  it('se genera con el azar que le den, y siempre sale uno válido', () => {
    expect(generarCodigo(() => 0)).toBe('00000000');
    expect(generarCodigo((tope) => tope - 1)).toBe('ZZZZZZZZ');
    let i = 0;
    const codigo = generarCodigo((tope) => i++ % tope);
    expect(codigo).toBe('01234567');
    expect(esCodigoNormalizado(codigo)).toBe(true);
  });
});
