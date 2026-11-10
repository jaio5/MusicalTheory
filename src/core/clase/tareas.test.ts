import { describe, expect, it } from 'vitest';

import { UNIT_ORDER } from '../music';

import { alumno, tarea } from './clase-para-tests';
import {
  abiertasPorTarea,
  esParaElAlumno,
  esVisible,
  estaAbierta,
  estadoDeLaTarea,
  leerNotasDeSimulacro,
  leerUnidadesDeTarea,
  notasDelSimulacro,
  resumenDeLaTarea,
  sonFechasDeTareaValidas,
} from './tareas';
import { TIPOS_DE_TAREA } from './tipos';
import { MAX_UNIDADES_POR_TAREA } from './topes';

const [u1, u2, u3] = UNIT_ORDER as [string, string, string];

describe('las unidades de una tarea', () => {
  it('son ids del temario sin repetir, y salen en el orden del camino', () => {
    expect(leerUnidadesDeTarea([u3, u1])).toEqual([u1, u3]);
  });

  it('lo demás no vale', () => {
    expect(leerUnidadesDeTarea('u1')).toBeNull();
    expect(leerUnidadesDeTarea([])).toBeNull();
    expect(leerUnidadesDeTarea([u1, u1])).toBeNull();
    expect(leerUnidadesDeTarea([u1, 'no-existe'])).toBeNull();
    expect(leerUnidadesDeTarea([u1, 3])).toBeNull();
    expect(leerUnidadesDeTarea(UNIT_ORDER.slice(0, MAX_UNIDADES_POR_TAREA + 1))).toBeNull();
  });

  it('las fechas: dos días, y el límite no antes del principio', () => {
    expect(sonFechasDeTareaValidas('2026-11-01', '2026-11-01')).toBe(true);
    expect(sonFechasDeTareaValidas('2026-11-02', '2026-11-01')).toBe(false);
    expect(sonFechasDeTareaValidas('2026-11-01', 'mañana')).toBe(false);
    expect(sonFechasDeTareaValidas(1, '2026-11-01')).toBe(false);
  });
});

describe('para quién y cuándo', () => {
  it('sin nadie nombrado es de toda la clase', () => {
    expect(esParaElAlumno(tarea(), 'cualquiera')).toBe(true);
    expect(esParaElAlumno(tarea({ para: ['id-Ana'] }), 'id-Ana')).toBe(true);
    expect(esParaElAlumno(tarea({ para: ['id-Ana'] }), 'id-Bea')).toBe(false);
  });

  it('se ve desde su primer día y sigue abierta hasta el límite, incluido', () => {
    expect(esVisible(tarea(), '2026-10-31')).toBe(false);
    expect(esVisible(tarea(), '2026-11-01')).toBe(true);
    expect(estaAbierta(tarea(), '2026-11-06')).toBe(true);
    expect(estaAbierta(tarea(), '2026-11-07')).toBe(false);
  });
});

describe('el estado de una tarea', () => {
  const deUnidades = tarea({ unidades: [u1, u2] });

  it('pendiente mientras falte una unidad, y vencida pasado el límite', () => {
    const ana = alumno('Ana', { avance: { done: [u1] } });
    expect(estadoDeLaTarea(deUnidades, ana, '2026-11-06')).toEqual({
      estado: 'pendiente',
      vencida: false,
    });
    expect(estadoDeLaTarea(deUnidades, ana, '2026-11-07')).toEqual({
      estado: 'pendiente',
      vencida: true,
    });
  });

  it('hecha el día de la última lección de la última unidad', () => {
    const ana = alumno('Ana', {
      avance: { done: [u1, u2] },
      hitos: [
        { unitId: u1, leccion: 3, dia: '2026-11-04' },
        { unitId: u2, leccion: 2, dia: '2026-11-05' },
        { unitId: u2, leccion: 3, dia: '2026-11-03' },
      ],
    });
    expect(estadoDeLaTarea(deUnidades, ana, '2026-11-10')).toEqual({
      estado: 'hecha',
      el: '2026-11-04',
    });
  });

  it('hecha sin día si alguna se superó antes de que se apuntaran fechas', () => {
    const ana = alumno('Ana', {
      avance: { done: [u1, u2] },
      hitos: [{ unitId: u1, leccion: 3, dia: '2026-11-04' }],
    });
    expect(estadoDeLaTarea(deUnidades, ana, '2026-11-10')).toEqual({ estado: 'hecha', el: null });
  });

  it('un simulacro está hecho cuando hay nota de esa tarea', () => {
    const simulacro = tarea({ id: 's', tipo: 'simulacro' });
    const notas = { ritmo: 8, entonacion: null, audicion: 6, teoria: 7, media: 7 };
    const ana = alumno('Ana', { simulacros: [{ tareaId: 's', dia: '2026-11-02', notas }] });
    const bea = alumno('Bea', { simulacros: [{ tareaId: 'otra', dia: '2026-11-02', notas }] });
    expect(estadoDeLaTarea(simulacro, ana, '2026-11-03')).toEqual({
      estado: 'hecha',
      el: '2026-11-02',
    });
    expect(estadoDeLaTarea(simulacro, bea, '2026-11-03').estado).toBe('pendiente');
  });
});

describe('lo que abren las tareas', () => {
  it('las unidades de las visibles que son suyas, vencidas incluidas, en el orden del camino', () => {
    const tareas = [
      tarea({ unidades: [u3], hasta: '2026-11-02' }),
      tarea({ unidades: [u1, u3] }),
      tarea({ unidades: [u2], desde: '2026-12-01', hasta: '2026-12-05' }),
      tarea({ unidades: [u2], para: ['id-Bea'] }),
    ];
    expect(abiertasPorTarea(tareas, 'id-Ana', '2026-11-04')).toEqual([u1, u3]);
    expect(abiertasPorTarea(tareas, 'id-Bea', '2026-11-04')).toEqual([u1, u2, u3]);
  });
});

describe('«7 de 12»', () => {
  it('cuenta solo a quien va, y dice quién la tiene pendiente por orden alfabético', () => {
    const t = tarea({ unidades: [u1], para: ['id-carla', 'id-Bea', 'id-Ana'] });
    const alumnos = [
      alumno('carla'),
      alumno('Bea', { avance: { done: [u1] } }),
      alumno('Ana'),
      alumno('Dani'),
    ];
    expect(resumenDeLaTarea(t, alumnos, '2026-11-03')).toEqual({
      hechas: 1,
      de: 3,
      pendientes: ['Ana', 'carla'],
    });
  });
});

describe('las notas del simulacro', () => {
  it('se sacan de la nota de core/music por destreza, sin lo fallado', () => {
    expect(
      notasDelSimulacro({
        partes: [
          { destreza: 'ritmo', nota: 8 },
          { destreza: 'teoria', nota: 6.5 },
        ],
        media: 7.3,
      }),
    ).toEqual({ ritmo: 8, entonacion: null, audicion: null, teoria: 6.5, media: 7.3 });
  });

  it('se leen de fuera con un decimal, y lo que no es una nota no entra', () => {
    expect(
      leerNotasDeSimulacro({
        ritmo: 8.26,
        entonacion: null,
        audicion: 0,
        teoria: 10,
        media: 6.1,
        sobra: 'x',
      }),
    ).toEqual({ ritmo: 8.3, entonacion: null, audicion: 0, teoria: 10, media: 6.1 });
    const bien = { ritmo: 1, entonacion: 1, audicion: 1, teoria: 1, media: 1 };
    expect(leerNotasDeSimulacro(null)).toBeNull();
    expect(leerNotasDeSimulacro('7')).toBeNull();
    expect(leerNotasDeSimulacro({ ...bien, ritmo: 11 })).toBeNull();
    expect(leerNotasDeSimulacro({ ...bien, ritmo: -1 })).toBeNull();
    expect(leerNotasDeSimulacro({ ...bien, media: '5' })).toBeNull();
    expect(leerNotasDeSimulacro({ ritmo: 1 })).toBeNull();
  });
});

describe('los tipos de tarea', () => {
  it('son dos: unidades y el simulacro', () => {
    expect(TIPOS_DE_TAREA).toEqual(['unidades', 'simulacro']);
  });
});
