// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { describe, expect, it } from 'vitest';

import { COURSES } from '@core/music';

import { cuantasDeCadaTipo, cuantasHechas, cuantasUnidades } from './TipoDeUnidad';
import { enLetra, enLetraAlEmpezar } from './en-letra';

describe('Los recuentos de un curso', () => {
  it('cuenta unidades en singular y en plural', () => {
    expect(cuantasUnidades(1)).toBe('1 unidad');
    expect(cuantasUnidades(9)).toBe('9 unidades');
  });

  it('el avance concuerda con cuántas tiene el curso', () => {
    expect(cuantasHechas(0, 1)).toBe('0 de 1 hecha');
    expect(cuantasHechas(5, 9)).toBe('5 de 9 hechas');
  });

  it('nombra solo los tipos que el curso tiene, y suman lo que tiene', () => {
    for (const course of COURSES) {
      const tipos = cuantasDeCadaTipo(course.units);
      const suma = tipos.reduce((total, { texto }) => total + Number.parseInt(texto, 10), 0);

      expect(suma, course.id).toBe(course.units.length);
      expect(
        tipos.every(({ texto }) => !texto.startsWith('0 ')),
        course.id,
      ).toBe(true);
    }
  });
});

describe('Los números en letra', () => {
  it('en masculino, que es lo que se cuenta: cursos y grados', () => {
    expect(enLetra(1)).toBe('un');
    expect(enLetra(10)).toBe('diez');
    expect(enLetra(21)).toBe('veintiún');
  });

  it('de treinta para arriba, en cifra', () => {
    expect(enLetra(30)).toBe('treinta');
    expect(enLetra(34)).toBe('34');
  });

  it('con mayúscula cuando abre la frase', () => {
    expect(enLetraAlEmpezar(10)).toBe('Diez');
  });
});
