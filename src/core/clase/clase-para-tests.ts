/**
 * Lo que comparten los tests de `core/clase`: un avance, un alumno y una tarea
 * con valores de partida que cada test cambia en lo que le importa.
 */

import { EMPTY_PROGRESS, type Progress } from '../music';

import type { HitoFechado } from './hitos';
import type { AvanceDeAlumno, SimulacroHecho, Tarea } from './tipos';

export function avance(cambios: Partial<Progress> = {}): Progress {
  return { ...EMPTY_PROGRESS, ...cambios };
}

export function alumno(
  alias: string,
  cambios: {
    readonly avance?: Partial<Progress>;
    readonly hitos?: readonly HitoFechado[];
    readonly simulacros?: readonly SimulacroHecho[];
  } = {},
): AvanceDeAlumno {
  return {
    alumnoId: `id-${alias}`,
    alias,
    avance: avance(cambios.avance),
    hitos: cambios.hitos ?? [],
    simulacros: cambios.simulacros ?? [],
  };
}

export function tarea(cambios: Partial<Tarea> = {}): Tarea {
  return {
    id: 'tarea-1',
    claseId: 'clase-1',
    tipo: 'unidades',
    unidades: [],
    desde: '2026-11-01',
    hasta: '2026-11-06',
    para: [],
    creadaEn: '2026-10-30T10:00:00.000Z',
    ...cambios,
  };
}
