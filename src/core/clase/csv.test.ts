import { describe, expect, it } from 'vitest';

import { COURSES, UNIT_ORDER } from '../music';

import { aCsv, celdaSegura, csvDeLaClase, nombreDelCsv } from './csv';
import { alumno, tarea } from './clase-para-tests';
import { GRUPOS_DE_PROGRESO, grupoDeLaUnidad } from './progreso';
import { trimestresDeSerie } from './trimestres';

describe('una celda', () => {
  it('neutraliza lo que una hoja leería como fórmula', () => {
    for (const peligro of ['=1+1', '+34', '-2', '@SUM(A1)', '\tx', '\rx']) {
      expect(celdaSegura(peligro).replace(/^"/, '').startsWith("'")).toBe(true);
    }
    expect(celdaSegura('Ana')).toBe('Ana');
  });

  it('va entre comillas si lleva el separador, comillas o saltos', () => {
    expect(celdaSegura('a;b')).toBe('"a;b"');
    expect(celdaSegura('di "hola"')).toBe('"di ""hola"""');
    expect(celdaSegura('a\nb')).toBe('"a\nb"');
  });

  it('los números con coma decimal', () => {
    expect(celdaSegura(7.5)).toBe('7,5');
    expect(celdaSegura(3)).toBe('3');
  });

  it('el fichero lleva BOM, punto y coma y CRLF', () => {
    expect(
      aCsv([
        ['a', 1],
        ['b', 2],
      ]),
    ).toBe('﻿a;1\r\nb;2\r\n');
  });
});

describe('el CSV de una clase', () => {
  const t = trimestresDeSerie(2026);
  const curso = COURSES[0]!;
  const ritmo = curso.units.find((u) => grupoDeLaUnidad(u) === 'ritmo')!;
  const [u1] = UNIT_ORDER as [string];

  const tareas = [
    tarea({ id: 't1', unidades: [u1, 'ya-no-existe'], para: ['id-=Ana'] }),
    tarea({ id: 't2', unidades: [ritmo.id] }),
    tarea({ id: 's', tipo: 'simulacro', hasta: '2026-11-20' }),
  ];
  const notas = { ritmo: 8, entonacion: null, audicion: 6, teoria: 7, media: 7.5 };
  const alumnos = [
    alumno('Bea', {
      avance: { done: [ritmo.id] },
      hitos: [
        { unitId: ritmo.id, leccion: 3, dia: '2026-11-03' },
        { unitId: ritmo.id, leccion: 2, dia: '2027-01-15' },
      ],
    }),
    alumno('=Ana', {
      avance: { done: [ritmo.id] },
      simulacros: [{ tareaId: 's', dia: '2026-11-05', notas }],
    }),
  ];

  const filas = csvDeLaClase({ alumnos, tareas, trimestres: t, curso: curso.id, hoy: '2026-11-10' })
    .replace('﻿', '')
    .trimEnd()
    .split('\r\n')
    .map((linea) => linea.split(';'));

  it('una cabecera con las tareas, las notas, cada grupo por trimestre y lo superado', () => {
    const [cabecera] = filas;
    expect(cabecera![0]).toBe('Alias');
    expect(cabecera![1]).toMatch(/^Hasta el 2026-11-06: .*, ya-no-existe$/);
    expect(cabecera![3]).toBe('Hasta el 2026-11-20: Simulacro de la prueba de acceso');
    expect(cabecera![4]).toBe('Nota del simulacro hasta el 2026-11-20');
    expect(cabecera![5]).toBe('Ritmo: lecciones del 1.º trimestre');
    expect(cabecera).toHaveLength(5 + GRUPOS_DE_PROGRESO.length * 4);
    expect(cabecera!.at(-1)).toBe('Guitarra: unidades superadas');
  });

  it('una fila por alumno, por orden alfabético y sin fórmulas', () => {
    const [, ana, bea] = filas;
    expect(ana!.slice(0, 5)).toEqual(["'=Ana", '', 'Hecha', '2026-11-05', '7,5']);
    expect(bea!.slice(0, 5)).toEqual(['Bea', 'No es suya', '2026-11-03', '', '']);
    // Ritmo: una lección en el 1.º, una en el 2.º, ninguna en el 3.º, y una unidad superada.
    expect(bea!.slice(5, 8)).toEqual(['1', '1', '0']);
    expect(bea![5 + GRUPOS_DE_PROGRESO.length * 3]).toBe('1');
  });

  it('sin curso, los grupos van a cero', () => {
    const sinCurso = csvDeLaClase({
      alumnos: [alumno('Ana')],
      tareas: [],
      trimestres: t,
      curso: null,
      hoy: '2026-11-10',
    });
    expect(sinCurso.split('\r\n')[1]).toBe(
      ['Ana', ...Array(GRUPOS_DE_PROGRESO.length * 4).fill('0')].join(';'),
    );
  });
});

describe('el nombre del fichero', () => {
  it('es legible y no lleva nada que escapar', () => {
    expect(nombreDelCsv('2.º EE · grupo B', '2026-11-03')).toBe(
      'progreso-2-ee-grupo-b-2026-11-03.csv',
    );
    expect(nombreDelCsv('Lenguaje Ñ', '2026-11-03')).toBe('progreso-lenguaje-n-2026-11-03.csv');
    expect(nombreDelCsv('···', '2026-11-03')).toBe('progreso-clase-2026-11-03.csv');
  });
});
