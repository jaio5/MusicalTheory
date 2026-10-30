import { describe, expect, it } from 'vitest';

import {
  crackedUnits,
  dueReview,
  EMPTY_REVIEW,
  isDue,
  isUnitCracked,
  MASTERED_HITS,
  mergeReview,
  recordHit,
  recordMiss,
  REPASO_DIARIO,
  repasoDeHoy,
  REVIEW_INTERVALS,
  REVIEW_LIMIT,
  type ReviewQueue,
} from './review';

const HOY = '2026-07-30';
const MANANA = '2026-07-31';
const PASADO = '2026-08-01';

describe('recordMiss', () => {
  it('apunta la pregunta con sus aciertos a cero', () => {
    const queue = recordMiss(EMPTY_REVIEW, 'e1-grados', 2, HOY);
    expect(queue).toEqual([{ unitId: 'e1-grados', index: 2, seenOn: HOY, hits: 0 }]);
  });

  // Lo que importa es que sigue sin saberse, no cuántas veces se ha fallado.
  it('volver a fallar no duplica: reinicia', () => {
    const primera = recordMiss(EMPTY_REVIEW, 'e1-grados', 2, HOY);
    const acertada = recordHit(primera, 'e1-grados', 2, HOY);
    const otra = recordMiss(acertada, 'e1-grados', 2, MANANA);

    expect(otra).toHaveLength(1);
    expect(otra[0]).toEqual({ unitId: 'e1-grados', index: 2, seenOn: MANANA, hits: 0 });
  });

  it('distingue dos preguntas de la misma unidad', () => {
    const queue = recordMiss(recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY), 'e1-grados', 1, HOY);
    expect(queue).toHaveLength(2);
  });

  it('al llegar al tope suelta lo más viejo', () => {
    let queue: ReviewQueue = EMPTY_REVIEW;
    for (let i = 0; i < REVIEW_LIMIT + 5; i += 1) {
      queue = recordMiss(queue, 'e1-grados', i, HOY);
    }
    expect(queue).toHaveLength(REVIEW_LIMIT);
    expect(queue[0]?.index).toBe(5);
  });
});

describe('recordHit', () => {
  it('sube los aciertos y aplaza la pregunta', () => {
    const queue = recordHit(recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY), 'e1-grados', 0, HOY);
    expect(queue[0]?.hits).toBe(1);
    expect(isDue(queue[0]!, HOY)).toBe(false);
    expect(isDue(queue[0]!, MANANA)).toBe(true);
  });

  it('con los aciertos suficientes, la pregunta se va de la cola', () => {
    let queue = recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY);
    for (let i = 0; i < MASTERED_HITS; i += 1) {
      queue = recordHit(queue, 'e1-grados', 0, HOY);
    }
    expect(queue).toHaveLength(0);
  });

  it('acertar algo que no estaba apuntado no hace nada', () => {
    const queue = recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY);
    expect(recordHit(queue, 'e2-calidades', 3, HOY)).toBe(queue);
  });
});

describe('dueReview', () => {
  it('lo recién fallado toca hoy mismo', () => {
    const queue = recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY);
    expect(dueReview(queue, HOY)).toHaveLength(1);
  });

  it('lo acertado una vez no toca hasta el día siguiente', () => {
    const queue = recordHit(recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY), 'e1-grados', 0, HOY);
    expect(dueReview(queue, HOY)).toHaveLength(0);
    expect(dueReview(queue, MANANA)).toHaveLength(1);
  });

  // Lo que llevas más tiempo sin ver es lo que está más cerca de olvidarse.
  it('pone lo más viejo primero', () => {
    const viejo = recordMiss(EMPTY_REVIEW, 'e1-grados', 5, HOY);
    const nuevo = recordMiss(viejo, 'e2-calidades', 1, MANANA);
    expect(dueReview(nuevo, PASADO).map((item) => item.unitId)).toEqual([
      'e1-grados',
      'e2-calidades',
    ]);
  });

  it('una fecha imposible no deja la pregunta atrapada para siempre', () => {
    const queue: ReviewQueue = [{ unitId: 'e1-grados', index: 0, seenOn: 'ayer', hits: 1 }];
    expect(dueReview(queue, HOY)).toHaveLength(1);
  });
});

describe('isUnitCracked', () => {
  it('una unidad con preguntas pendientes está agrietada', () => {
    const queue = recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY);
    expect(isUnitCracked(queue, 'e1-grados', HOY)).toBe(true);
    expect(isUnitCracked(queue, 'e2-calidades', HOY)).toBe(false);
  });

  it('deja de estar agrietada mientras la pregunta espera su turno', () => {
    const queue = recordHit(recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY), 'e1-grados', 0, HOY);
    expect(isUnitCracked(queue, 'e1-grados', HOY)).toBe(false);
    expect(isUnitCracked(queue, 'e1-grados', MANANA)).toBe(true);
  });

  it('crackedUnits no repite unidades', () => {
    const queue = recordMiss(recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY), 'e1-grados', 1, HOY);
    expect(crackedUnits(queue, HOY)).toEqual(['e1-grados']);
  });
});

describe('mergeReview', () => {
  it('junta preguntas de las dos colas', () => {
    const a = recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY);
    const b = recordMiss(EMPTY_REVIEW, 'e2-calidades', 1, HOY);
    expect(mergeReview(a, b)).toHaveLength(2);
  });

  // Dar por sabido lo que no se sabe es el único error que no puede permitirse.
  it('ante la duda se queda con el peor de los dos', () => {
    const sabida = recordHit(recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY), 'e1-grados', 0, HOY);
    const fallada = recordMiss(EMPTY_REVIEW, 'e1-grados', 0, MANANA);

    const merged = mergeReview(sabida, fallada);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.hits).toBe(0);
    expect(merged[0]?.seenOn).toBe(MANANA);
  });

  it('es simétrica en lo que decide', () => {
    const sabida = recordHit(recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY), 'e1-grados', 0, HOY);
    const fallada = recordMiss(EMPTY_REVIEW, 'e1-grados', 0, MANANA);
    expect(mergeReview(sabida, fallada)).toEqual(mergeReview(fallada, sabida));
  });

  it('respeta el tope de la cola', () => {
    let a: ReviewQueue = EMPTY_REVIEW;
    let b: ReviewQueue = EMPTY_REVIEW;
    for (let i = 0; i < REVIEW_LIMIT; i += 1) {
      a = recordMiss(a, 'e1-grados', i, HOY);
      b = recordMiss(b, 'e2-calidades', i, HOY);
    }
    expect(mergeReview(a, b)).toHaveLength(REVIEW_LIMIT);
  });
});

/**
 * Juntar dos colas: **lo último que se sabe**, no lo peor.
 *
 * Se quedaba con el mínimo de aciertos, y eso rompía el repaso entero para quien
 * tiene cuenta: al subir el avance, el servidor fusiona lo que llega con lo
 * guardado, así que los aciertos volvían siempre al número de antes. Medido en el
 * navegador: aciertas, sube a uno, y al terminar el repaso vuelve a cero. Con dos
 * pasos para salir y un contador que no sube, la cola no se vacía nunca.
 */
describe('juntar dos colas', () => {
  const ITEM = { unitId: 'e1-grados', index: 1 } as const;

  it('lo que sube gana a lo guardado, que es de antes', () => {
    const guardado = [{ ...ITEM, seenOn: '2026-09-19', hits: 0 }];
    const sube = [{ ...ITEM, seenOn: '2026-09-19', hits: 1 }];

    expect(mergeReview(guardado, sube)[0]?.hits).toBe(1);
    // Y da igual el orden en que se junten.
    expect(mergeReview(sube, guardado)[0]?.hits).toBe(1);
  });

  it('con fechas distintas manda la más reciente, suba o baje', () => {
    const viejo = [{ ...ITEM, seenOn: '2026-09-18', hits: 1 }];
    const nuevo = [{ ...ITEM, seenOn: '2026-09-19', hits: 0 }];

    // Se falló hoy después de acertar ayer: lo de hoy es lo que vale.
    expect(mergeReview(viejo, nuevo)[0]).toMatchObject({ seenOn: '2026-09-19', hits: 0 });
    expect(mergeReview(nuevo, viejo)[0]).toMatchObject({ seenOn: '2026-09-19', hits: 0 });
  });

  // Lo que solo está en una de las dos sigue entrando entero.
  it('lo que solo tiene una de las dos entra igual', () => {
    const a = [{ ...ITEM, seenOn: '2026-09-19', hits: 1 }];
    const b = [{ unitId: 'e2-calidades', index: 0, seenOn: '2026-09-19', hits: 0 }];

    expect(mergeReview(a, b)).toHaveLength(2);
  });
});

describe('el orden de lo que toca repasar', () => {
  /**
   * Lo más viejo primero, y entre dos del mismo día, la que va antes en la
   * unidad: dos sesiones con los mismos datos tienen que dar el mismo orden, o
   * repasar se vuelve una lotería distinta cada vez.
   */
  it('lo mas viejo primero, y a igual dia por el orden de la unidad', () => {
    const cola = [
      { unitId: 'e1', index: 3, seenOn: '2026-01-02', hits: 0 },
      { unitId: 'e1', index: 1, seenOn: '2026-01-02', hits: 0 },
      { unitId: 'e1', index: 2, seenOn: '2026-01-01', hits: 0 },
    ];

    expect(dueReview(cola, '2026-01-10').map((item) => item.index)).toEqual([2, 1, 3]);
    // Y la cola que nos pasan no se toca: esto es dominio puro.
    expect(cola.map((item) => item.index)).toEqual([3, 1, 2]);
  });
});

describe('acertar una de varias en la cola', () => {
  /**
   * Acertar una no toca a las demás: la cola es de lo que se falló, y cada
   * pregunta lleva su propia cuenta de aciertos y su propia fecha.
   */
  it('solo se apunta la que se acerto', () => {
    const cola = [
      { unitId: 'e1', index: 0, seenOn: '2026-01-01', hits: 0 },
      { unitId: 'e1', index: 1, seenOn: '2026-01-01', hits: 0 },
    ];

    const despues = recordHit(cola, 'e1', 0, '2026-01-05');

    expect(despues[0]).toMatchObject({ index: 0, hits: 1, seenOn: '2026-01-05' });
    expect(despues[1]).toBe(cola[1]);
  });
});

/**
 * La espera de verdad (adr/0162): lo fallado vuelve hoy, y cada acierto lo aleja
 * 1, 3, 7, 16 y 35 días. Antes eran hoy y mañana, y a la semana no volvía nada.
 */
describe('la espera crece con cada acierto', () => {
  /** El día que es `dias` después de HOY. */
  const despues = (dias: number) => {
    const fecha = new Date(`${HOY}T12:00:00Z`);
    fecha.setUTCDate(fecha.getUTCDate() + dias);
    return fecha.toISOString().slice(0, 10);
  };

  it('son 1, 3, 7, 16 y 35 días, y sale de la cola al acertarla tras la última', () => {
    expect(REVIEW_INTERVALS).toEqual([1, 3, 7, 16, 35]);
    expect(MASTERED_HITS).toBe(REVIEW_INTERVALS.length + 1);

    let queue = recordMiss(EMPTY_REVIEW, 'e1-grados', 0, HOY);
    let dia = 0;
    for (const espera of REVIEW_INTERVALS) {
      queue = recordHit(queue, 'e1-grados', 0, despues(dia));
      expect(isDue(queue[0]!, despues(dia + espera - 1)), `espera ${espera}`).toBe(false);
      expect(isDue(queue[0]!, despues(dia + espera)), `espera ${espera}`).toBe(true);
      dia += espera;
    }
    queue = recordHit(queue, 'e1-grados', 0, despues(dia));
    expect(queue).toEqual([]);
  });

  it('lo guardado con un acierto de antes vuelve al día siguiente, como esperaba', () => {
    const guardada: ReviewQueue = [{ unitId: 'e1-grados', index: 0, seenOn: HOY, hits: 1 }];
    expect(isDue(guardada[0]!, MANANA)).toBe(true);
  });
});

describe('repasoDeHoy', () => {
  const muchas = (cuantas: number, dia = HOY): ReviewQueue =>
    Array.from({ length: cuantas }, (_, index) => ({
      unitId: 'e1-grados',
      index,
      seenOn: dia,
      hits: 0,
    }));

  it('no da más del tope diario, lo más viejo primero', () => {
    const queue = [
      ...muchas(15, HOY),
      ...muchas(3, '2026-07-20').map((i) => ({ ...i, index: i.index + 100 })),
    ];
    const hoy = repasoDeHoy(queue, HOY);
    expect(hoy).toHaveLength(REPASO_DIARIO);
    expect(hoy.slice(0, 3).map((item) => item.index)).toEqual([100, 101, 102]);
  });

  it('descuenta lo ya acertado hoy', () => {
    const queue = muchas(12);
    const conTres = [0, 1, 2].reduce((q, index) => recordHit(q, 'e1-grados', index, HOY), queue);
    expect(repasoDeHoy(conTres, HOY)).toHaveLength(REPASO_DIARIO - 3);
  });

  it('con el tope gastado no da nada, y acepta otro tope', () => {
    const acertadas: ReviewQueue = muchas(12).map((item) => ({ ...item, hits: 1 }));
    expect(repasoDeHoy([...acertadas, ...muchas(1, '2026-07-01')], HOY)).toEqual([]);
    expect(repasoDeHoy(muchas(5), HOY, 2)).toHaveLength(2);
  });
});
