import { describe, expect, it } from 'vitest';

import { gananciaDelMonitor, latenciaDeIdaYVuelta, monitorDe } from './monitor';

describe('oírse al tocar (adr/0189)', () => {
  it('la ganancia: cero apagado, y encendido entre 0 y 1, nunca más de lo que entra', () => {
    expect(gananciaDelMonitor(false, 0.8)).toBe(0);
    expect(gananciaDelMonitor(true, 0.8)).toBe(0.8);
    expect(gananciaDelMonitor(true, 3)).toBe(1);
    expect(gananciaDelMonitor(true, -1)).toBe(0);
    expect(gananciaDelMonitor(true, Number.NaN)).toBe(0);
  });

  it('la ida y vuelta suma la entrada y la salida; sin una de las dos, no se sabe', () => {
    expect(latenciaDeIdaYVuelta(21.6, 0.012)).toBeCloseTo(33.6);
    expect(latenciaDeIdaYVuelta(null, 0.012)).toBeNull();
    expect(latenciaDeIdaYVuelta(21.6, undefined)).toBeNull();
    expect(latenciaDeIdaYVuelta(21.6, 0)).toBeNull();
    expect(latenciaDeIdaYVuelta(21.6, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('solo tiene monitor quien sabe oírse', () => {
    const conMonitor = { oirse: () => {}, latenciaDeIdaYVueltaMs: null };
    expect(monitorDe(conMonitor)).toBe(conMonitor);
    expect(monitorDe({})).toBeNull();
    expect(monitorDe(null)).toBeNull();
    expect(monitorDe('entrada')).toBeNull();
  });
});
