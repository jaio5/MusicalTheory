// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { describe, expect, it } from 'vitest';

import { cuantasHechas } from './TipoDeUnidad';
import { enLetra, enLetraAlEmpezar } from './en-letra';

describe('Los recuentos de un curso', () => {
  it('el avance concuerda con cuántas tiene el curso', () => {
    expect(cuantasHechas(0, 1)).toBe('0 de 1 hecha');
    expect(cuantasHechas(5, 9)).toBe('5 de 9 hechas');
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
