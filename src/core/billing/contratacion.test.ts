import { describe, expect, it } from 'vitest';

import {
  DIAS_PARA_DESISTIR,
  diasUsados,
  finDelDesistimiento,
  IVA_INCLUIDO,
  loQueSeDevuelve,
  puedeDesistir,
  VERSION_DE_LAS_CONDICIONES,
} from './contratacion';

const DIA = 24 * 60 * 60 * 1000;
const ALTA = new Date('2026-11-17T10:00:00Z');

describe('el plazo para desistir', () => {
  it('son catorce días naturales desde el alta, contados en horas', () => {
    expect(DIAS_PARA_DESISTIR).toBe(14);
    expect(finDelDesistimiento(ALTA)).toEqual(new Date(ALTA.getTime() + 14 * DIA));
  });

  it('vale hasta el último instante y no después', () => {
    expect(puedeDesistir(ALTA, ALTA)).toBe(true);
    expect(puedeDesistir(ALTA, new Date(ALTA.getTime() + 14 * DIA - 1))).toBe(true);
    expect(puedeDesistir(ALTA, new Date(ALTA.getTime() + 14 * DIA))).toBe(false);
  });
});

describe('los días tenidos de un periodo', () => {
  const mes = { inicio: ALTA, fin: new Date(ALTA.getTime() + 30 * DIA) };

  it('un día empezado cuenta, también el primero', () => {
    expect(diasUsados({ ...mes, ahora: new Date(ALTA.getTime() + 60_000) })).toEqual({
      usados: 1,
      total: 30,
    });
    expect(diasUsados({ ...mes, ahora: new Date(ALTA.getTime() + 4.2 * DIA) })).toEqual({
      usados: 5,
      total: 30,
    });
  });

  it('antes de empezar no se ha tenido nada, y acabado se ha tenido todo', () => {
    expect(diasUsados({ ...mes, ahora: new Date(ALTA.getTime() - DIA) }).usados).toBe(0);
    expect(diasUsados({ ...mes, ahora: new Date(ALTA.getTime() + 40 * DIA) }).usados).toBe(30);
  });

  it('redondea el total, que un mes con cambio de hora no mide días exactos', () => {
    const conHora = { inicio: ALTA, fin: new Date(ALTA.getTime() + 31 * DIA - 3_600_000) };
    expect(diasUsados({ ...conHora, ahora: ALTA }).total).toBe(31);
    // Y un periodo de nada cuenta como un día, para no dividir por cero.
    expect(diasUsados({ inicio: ALTA, fin: ALTA, ahora: ALTA }).total).toBe(1);
  });
});

describe('lo que se devuelve', () => {
  it('es lo pagado por los días que faltan, hacia abajo', () => {
    // 99,90 € al año, desistiendo el quinto día: 360 de 365.
    expect(loQueSeDevuelve(9990, { usados: 5, total: 365 })).toBe(9853);
    expect(loQueSeDevuelve(499, { usados: 1, total: 30 })).toBe(482);
  });

  it('nada si no se pagó o si el periodo se ha tenido entero', () => {
    expect(loQueSeDevuelve(0, { usados: 1, total: 30 })).toBe(0);
    expect(loQueSeDevuelve(499, { usados: 30, total: 30 })).toBe(0);
  });
});

it('la versión de las condiciones es una fecha, y el IVA se dice', () => {
  expect(VERSION_DE_LAS_CONDICIONES).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(IVA_INCLUIDO).toBe('IVA incluido');
});
