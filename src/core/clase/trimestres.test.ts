import { describe, expect, it } from 'vitest';

import {
  anyoEscolarDe,
  caeEn,
  domingoDePascua,
  periodoDeHoy,
  rangoDelPeriodo,
  sonTrimestresValidos,
  trimestreDe,
  trimestresDeSerie,
} from './trimestres';

describe('el año escolar', () => {
  it('Pascua cae donde dice el calendario', () => {
    expect(domingoDePascua(2026)).toBe('2026-04-05');
    expect(domingoDePascua(2027)).toBe('2027-03-28');
    expect(domingoDePascua(2028)).toBe('2028-04-16');
    expect(domingoDePascua(2038)).toBe('2038-04-25');
  });

  it('va de septiembre a agosto', () => {
    expect(anyoEscolarDe('2026-09-01')).toBe(2026);
    expect(anyoEscolarDe('2027-03-03')).toBe(2026);
    expect(anyoEscolarDe('2027-08-31')).toBe(2026);
  });

  it('los de serie: hasta el 22 de diciembre, hasta la víspera de Ramos y hasta el 30 de junio', () => {
    expect(trimestresDeSerie(2026)).toEqual({
      inicio: '2026-09-01',
      finPrimero: '2026-12-22',
      finSegundo: '2027-03-20',
      fin: '2027-06-30',
    });
    expect(sonTrimestresValidos(trimestresDeSerie(2026))).toBe(true);
  });
});

describe('las fechas que escribe el profesor', () => {
  const t = trimestresDeSerie(2026);

  it('valen en orden estricto, con días de verdad y sin pasar de un año y poco', () => {
    expect(sonTrimestresValidos({ ...t, finPrimero: t.inicio })).toBe(false);
    expect(sonTrimestresValidos({ ...t, finSegundo: '2026-12-01' })).toBe(false);
    expect(sonTrimestresValidos({ ...t, fin: '2027-02-30' })).toBe(false);
    expect(sonTrimestresValidos({ ...t, fin: '2028-06-30' })).toBe(false);
  });
});

describe('a qué trimestre cae un día', () => {
  const t = trimestresDeSerie(2026);

  it('con los bordes dentro', () => {
    expect(trimestreDe('2026-08-31', t)).toBeNull();
    expect(trimestreDe('2026-09-01', t)).toBe(1);
    expect(trimestreDe('2026-12-22', t)).toBe(1);
    expect(trimestreDe('2026-12-23', t)).toBe(2);
    expect(trimestreDe('2027-03-20', t)).toBe(2);
    expect(trimestreDe('2027-03-21', t)).toBe(3);
    expect(trimestreDe('2027-06-30', t)).toBe(3);
    expect(trimestreDe('2027-07-01', t)).toBeNull();
  });

  it('de partida se mira el de hoy, o el curso entero en verano', () => {
    expect(periodoDeHoy('2027-01-10', t)).toBe(2);
    expect(periodoDeHoy('2027-07-10', t)).toBe('curso');
  });

  it('cada periodo tiene su primer y su último día', () => {
    expect(rangoDelPeriodo(1, t)).toEqual({ desde: '2026-09-01', hasta: '2026-12-22' });
    expect(rangoDelPeriodo(2, t)).toEqual({ desde: '2026-12-23', hasta: '2027-03-20' });
    expect(rangoDelPeriodo(3, t)).toEqual({ desde: '2027-03-21', hasta: '2027-06-30' });
    expect(rangoDelPeriodo('curso', t)).toEqual({ desde: '2026-09-01', hasta: '2027-06-30' });
    expect(caeEn('2027-01-01', 2, t)).toBe(true);
    expect(caeEn('2027-01-01', 1, t)).toBe(false);
    expect(caeEn('2027-07-01', 'curso', t)).toBe(false);
  });
});
