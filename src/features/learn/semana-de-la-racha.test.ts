import { describe, expect, it } from 'vitest';

import { EMPTY_PROGRESS, type Progress } from '@core/music';

import { semanaDeLaRacha } from './semana-de-la-racha';

/** El jueves 29 de octubre de 2026, y su semana: del lunes 26 al domingo 1. */
const JUEVES = '2026-10-29';

const con = (lastDay: string | null, streak: number): Progress => ({
  ...EMPTY_PROGRESS,
  lastDay,
  streak,
});

describe('la semana de la racha', () => {
  it('sabe qué día de la semana es hoy, empezando por el lunes', () => {
    expect(semanaDeLaRacha(EMPTY_PROGRESS, JUEVES).hoy).toBe(3);
    expect(semanaDeLaRacha(EMPTY_PROGRESS, '2026-10-26').hoy).toBe(0);
    expect(semanaDeLaRacha(EMPTY_PROGRESS, '2026-11-01').hoy).toBe(6);
  });

  it('sin haber practicado nunca, nada encendido', () => {
    expect(semanaDeLaRacha(EMPTY_PROGRESS, JUEVES).practicados).toEqual(Array(7).fill(false));
  });

  it('enciende los días seguidos que acaban en el último', () => {
    expect(semanaDeLaRacha(con(JUEVES, 3), JUEVES).practicados).toEqual([
      false,
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
  });

  it('la racha que empezó la semana pasada enciende desde el lunes', () => {
    expect(semanaDeLaRacha(con('2026-10-28', 9), JUEVES).practicados).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  // Rota también cuenta: el lunes estuvo encendido aunque hoy la racha sea cero.
  it('lo practicado antes de un hueco sigue encendido en su día', () => {
    expect(semanaDeLaRacha(con('2026-10-26', 1), JUEVES).practicados[0]).toBe(true);
  });

  it('lo de otra semana no se enciende en esta', () => {
    expect(semanaDeLaRacha(con('2026-10-20', 2), JUEVES).practicados).toEqual(Array(7).fill(false));
  });

  it('un último día por delante de hoy no enciende el futuro', () => {
    expect(semanaDeLaRacha(con('2026-10-31', 3), JUEVES).practicados).toEqual([
      false,
      false,
      false,
      true,
      false,
      false,
      false,
    ]);
  });
});
