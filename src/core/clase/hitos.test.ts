import { describe, expect, it } from 'vitest';

import { LECCIONES_POR_UNIDAD, UNIT_ORDER } from '../music';

import { fecharHitos, hitosNuevos, leccionesHechas } from './hitos';
import { avance } from './clase-para-tests';

const [primera, segunda] = UNIT_ORDER as [string, string];

describe('las lecciones hechas de una unidad', () => {
  it('son todas si la unidad está superada, y si no las del contador, dentro de lo posible', () => {
    expect(leccionesHechas(avance({ done: [primera] }), primera)).toBe(LECCIONES_POR_UNIDAD);
    expect(leccionesHechas(avance({ lecciones: { [primera]: 2 } }), primera)).toBe(2);
    expect(leccionesHechas(avance(), primera)).toBe(0);
    expect(leccionesHechas(avance({ lecciones: { [primera]: 99 } }), primera)).toBe(3);
    expect(leccionesHechas(avance({ lecciones: { [primera]: -4 } }), primera)).toBe(0);
  });
});

describe('hitosNuevos', () => {
  it('cada lección que sube es un hito', () => {
    expect(
      hitosNuevos(avance({ lecciones: { [primera]: 1 } }), avance({ lecciones: { [primera]: 2 } })),
    ).toEqual([{ unitId: primera, leccion: 2 }]);
  });

  it('una unidad que entra en «done» cuenta las lecciones que le faltaban', () => {
    expect(
      hitosNuevos(avance({ lecciones: { [primera]: 1 } }), avance({ done: [primera] })),
    ).toEqual([
      { unitId: primera, leccion: 2 },
      { unitId: primera, leccion: 3 },
    ]);
  });

  it('va en el orden del temario, y lo que baja o no existe no cuenta', () => {
    expect(
      hitosNuevos(
        avance({ lecciones: { [primera]: 2 } }),
        avance({ done: [segunda], lecciones: { [primera]: 1, 'no-existe': 2 } }),
      ),
    ).toEqual([1, 2, 3].map((leccion) => ({ unitId: segunda, leccion })));
  });

  it('sin cambios no hay hitos', () => {
    const igual = avance({ done: [primera] });
    expect(hitosNuevos(igual, igual)).toEqual([]);
  });

  it('el día lo pone quien llama: el servidor', () => {
    expect(fecharHitos([{ unitId: primera, leccion: 1 }], '2026-11-03')).toEqual([
      { unitId: primera, leccion: 1, dia: '2026-11-03' },
    ]);
  });
});
