import { describe, expect, it } from 'vitest';

import {
  aDbfs,
  anchoDelMedidor,
  crearMedidorDeNivel,
  SOSTENER_LA_SATURACION_MS,
  SUELO_DEL_MEDIDOR_DBFS,
} from './nivel-de-entrada';

describe('el nivel de la entrada', () => {
  it('el pico en dBFS: el techo es cero y el silencio es el suelo', () => {
    expect(aDbfs(1)).toBe(0);
    expect(aDbfs(0.5)).toBeCloseTo(-6.02, 2);
    expect(aDbfs(0)).toBe(SUELO_DEL_MEDIDOR_DBFS);
    expect(aDbfs(Number.NaN)).toBe(SUELO_DEL_MEDIDOR_DBFS);
    expect(aDbfs(1e-9)).toBe(SUELO_DEL_MEDIDOR_DBFS);
  });

  it('la barra va lineal en decibelios y no se sale', () => {
    expect(anchoDelMedidor(0)).toBe(0);
    expect(anchoDelMedidor(0.001)).toBeCloseTo(0, 5);
    expect(anchoDelMedidor(Math.SQRT1_2 / 22.36)).toBeCloseTo(0.5, 1);
    expect(anchoDelMedidor(1)).toBe(1);
    expect(anchoDelMedidor(1.4)).toBe(1);
  });

  it('avisa desde −1 dBFS y sostiene el aviso dos segundos', () => {
    const medir = crearMedidorDeNivel();

    expect(medir(0.5, 0).satura).toBe(false);
    expect(medir(0.9, 100).satura).toBe(true);
    expect(medir(0.2, 100 + SOSTENER_LA_SATURACION_MS - 1).satura).toBe(true);
    expect(medir(0.2, 100 + SOSTENER_LA_SATURACION_MS).satura).toBe(false);
    // Un pico de 0,88 es −1,1 dBFS: todavía no.
    expect(medir(0.88, 10_000).satura).toBe(false);
  });
});
