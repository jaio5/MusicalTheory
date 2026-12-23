import { describe, expect, it } from 'vitest';

import { COURSES, findUnit, UNIT_ORDER } from './curriculum';
import type { PasoDeEjercicio } from './ejercicios/tipos';
import {
  pasosDeLaCola,
  practicaCon,
  practicaDelDia,
  FAMILIAS_DE_OIDO,
  familiasDeOidoHechas,
  practicaDeOido,
  repasoDelCurso,
} from './practica-del-dia';
import { EMPTY_PROGRESS, type Progress } from './progress';
import type { ReviewItem } from './review';

const HOY = '2026-10-30';
const ELEMENTAL = COURSES.filter((course) => course.grade === 'elemental').flatMap((course) =>
  course.units.map((unit) => unit.id),
);
const conHecho = (done: readonly string[]): Progress => ({ ...EMPTY_PROGRESS, done });

/** De qué unidad sale un paso: la de su origen o, en lo práctico, la de su nombre. */
const unidadDe = (paso: PasoDeEjercicio): string =>
  paso.origen?.unitId ?? /^[^:]+:(.+)-(?:aprende|practica|usalo)-\d+$/.exec(paso.id)![1]!;

describe('la práctica del día', () => {
  it('sin nada hecho no se ofrece', () => {
    expect(practicaDelDia(EMPTY_PROGRESS, HOY, 0, 'major')).toBeNull();
  });

  it('se construye con lo hecho: oído, tocar y leer, ocho pasos como mucho', () => {
    const practica = practicaDelDia(conHecho(ELEMENTAL), HOY, 0, 'major')!;
    expect(practica.dia).toBe(HOY);
    expect(practica.pasos.length).toBeGreaterThan(3);
    expect(practica.pasos.length).toBeLessThanOrEqual(8);
    const tipos = practica.pasos.map((paso) => paso.ejercicio.tipo);
    expect(tipos).toContain('escuchar-y-elegir');
    expect(tipos).toContain('tocar');
    expect(tipos).toContain('leer-pentagrama');
    // Todo sale de unidades hechas: lo guardado conserva su origen, y lo
    // práctico, que no lo tiene, lleva su unidad en el nombre del paso.
    for (const paso of practica.pasos) {
      expect(ELEMENTAL).toContain(unidadDe(paso));
    }
  });

  /**
   * Lo práctico —leer un ritmo, cantar, un dictado, leer notas— también vuelve:
   * uno, en el sitio de uno de oído, y otro cada día.
   */
  describe('con una unidad práctica hecha', () => {
    const OIDO = ['e1-oido-ritmo', 'e2-oido-intervalos', 'e2-repaso', 'e1-oido'];
    const practicos = (done: readonly string[], dia = HOY) =>
      practicaDelDia(conHecho(done), dia, 0, 'major')!.pasos.filter(
        (paso) => findUnit(unidadDe(paso))?.unit.kind === 'practica',
      );
    const deOido = (done: readonly string[]) =>
      practicaDelDia(conHecho(done), HOY, 0, 'major')!.pasos.filter(
        (paso) => paso.ejercicio.tipo === 'escuchar-y-elegir',
      );

    it('trae un ejercicio suyo, con su unidad por origen, y quita uno de oído', () => {
      expect(practicos(OIDO)).toEqual([]);
      expect(deOido(OIDO)).toHaveLength(3);

      const suyos = practicos([...OIDO, 'e1-leer-ritmo']);
      expect(suyos.map((paso) => paso.ejercicio.tipo)).toEqual(['leer-ritmo']);
      expect(suyos[0]!.origen).toEqual({ unitId: 'e1-leer-ritmo', index: 0 });
      expect(deOido([...OIDO, 'e1-leer-ritmo'])).toHaveLength(2);
    });

    it('con varias hechas, sigue siendo uno', () => {
      expect(practicos([...OIDO, 'e1-leer-ritmo', 'e1-cantar', 'e1-dictado'])).toHaveLength(1);
    });

    it('no sale el mismo todos los días', () => {
      const dias = Array.from(
        { length: 12 },
        (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`,
      );
      const vistos = new Set(dias.map((dia) => practicos(['e1-leer-ritmo'], dia)[0]!.id));
      expect(vistos.size).toBeGreaterThan(1);
    });
  });

  it('hoy sale igual cada vez, y otro día sale otra', () => {
    const hoy = practicaDelDia(conHecho(ELEMENTAL), HOY, 0, 'major');
    expect(practicaDelDia(conHecho(ELEMENTAL), HOY, 0, 'major')).toEqual(hoy);
    expect(practicaDelDia(conHecho(ELEMENTAL), '2026-10-31', 0, 'major')).not.toEqual(hoy);
  });

  it('con plan, lo de la cola va delante y no se repite', () => {
    const cola: ReviewItem[] = [
      { unitId: 'e1-notas', index: 0, seenOn: HOY, hits: 0 },
      { unitId: 'e1-oido-ritmo', index: 1, seenOn: HOY, hits: 0 },
      { unitId: 'e1-escala', index: 3, seenOn: HOY, hits: 0 },
      { unitId: 'e1-notas', index: 1, seenOn: HOY, hits: 0 },
    ];
    const practica = practicaDelDia(conHecho(['e1-notas']), HOY, 0, 'major', cola)!;
    expect(practica.pasos.slice(0, 3).map((paso) => paso.origen)).toEqual([
      { unitId: 'e1-notas', index: 0 },
      { unitId: 'e1-oido-ritmo', index: 1 },
      { unitId: 'e1-escala', index: 3 },
    ]);
    // Lo de tocar vuelve como su nota sola.
    expect(practica.pasos[2]!.ejercicio).toMatchObject({ tipo: 'tocar', desde: 3, hasta: 4 });
    const ids = practica.pasos.map((paso) => paso.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('lo de la cola que ya no se puede generar se salta', () => {
    const cola: ReviewItem[] = [
      { unitId: 'retirada', index: 0, seenOn: HOY, hits: 0 },
      { unitId: 'e1-notas', index: 999, seenOn: HOY, hits: 0 },
      { unitId: 'e1-oido-ritmo', index: 999, seenOn: HOY, hits: 0 },
    ];
    expect(practicaCon([], HOY, 0, 'major', cola)).toBeNull();
    const deTocar = [{ unitId: 'e1-escala', index: 999, seenOn: HOY, hits: 0 }];
    expect(practicaCon([], HOY, 0, 'major', deTocar)).toBeNull();
  });

  it('sin preguntas dibujadas, lee otra pregunta de teoría', () => {
    const practica = practicaCon(['p1-funciones'], HOY, 0, 'major')!;
    expect(practica.pasos.map((paso) => paso.ejercicio.tipo)).toEqual(['elegir']);
  });

  it('una unidad que no existe en lo hecho se ignora', () => {
    expect(practicaCon(['no-existe'], HOY, 0, 'major')).toBeNull();
  });
});

/** Solo escuchar (adr/0217): las unidades de oído hechas, hasta ocho pasos. */
describe('la práctica de oído', () => {
  const DE_OIDO = UNIT_ORDER.filter((id) => findUnit(id)!.unit.kind === 'ear');
  const ids = (done: readonly string[], ronda = 0, dia = HOY) =>
    practicaDeOido(conHecho(done), dia, 0, 'major', ronda)?.pasos.map((paso) => paso.id);

  it('sin oído hecho no se ofrece, aunque haya otras unidades', () => {
    const sinOido = ELEMENTAL.filter((id) => !DE_OIDO.includes(id));
    expect(practicaDeOido(conHecho(sinOido), HOY, 0, 'major')).toBeNull();
    expect(practicaDeOido(conHecho(['no-existe']), HOY, 0, 'major')).toBeNull();
  });

  it('con mucho oído hecho, ocho pasos, todos de escuchar y de unidades distintas', () => {
    const practica = practicaDeOido(conHecho(UNIT_ORDER), HOY, 0, 'major')!;
    expect(practica.pasos).toHaveLength(8);
    expect(new Set(practica.pasos.map((paso) => paso.origen!.unitId)).size).toBe(8);
    for (const paso of practica.pasos) {
      expect(['escuchar-y-elegir', 'dictado-ritmico', 'dictado-melodico']).toContain(
        paso.ejercicio.tipo,
      );
      expect(DE_OIDO).toContain(paso.origen!.unitId);
    }
  });

  it('con una sola unidad, da varios ejercicios suyos sin repetir ninguno', () => {
    const una = ids([DE_OIDO[0]!])!;
    expect(una.length).toBeGreaterThan(1);
    expect(una.length).toBeLessThanOrEqual(8);
    expect(new Set(una).size).toBe(una.length);
  });

  it('hoy sale igual cada vez; otra ronda y otro día sacan otra', () => {
    expect(ids(UNIT_ORDER)).toEqual(ids(UNIT_ORDER));
    expect(ids(UNIT_ORDER, 1)).not.toEqual(ids(UNIT_ORDER));
    expect(ids(UNIT_ORDER, 0, '2026-10-31')).not.toEqual(ids(UNIT_ORDER));
  });
});

/** Los dictados también se escriben (adr/0224): uno de cada dos, con su origen. */
describe('los dictados de la práctica de oído', () => {
  const tipos = (unidad: string, ronda = 0) =>
    practicaDeOido(conHecho([unidad]), HOY, 0, 'major', ronda)!.pasos.map(
      (paso) => paso.ejercicio.tipo,
    );

  it('el de ritmo sale para elegir y para escribir con fichas, alternando', () => {
    const suyos = tipos('e1-oido-ritmo');
    expect(new Set(suyos)).toEqual(new Set(['escuchar-y-elegir', 'dictado-ritmico']));
    for (let i = 1; i < suyos.length; i += 1) {
      expect(suyos[i]).not.toBe(suyos[i - 1]);
    }
  });

  it('el de melodía se escribe en el pentagrama, con la primera nota dada', () => {
    const practica = practicaDeOido(conHecho(['e2-oido-melodia']), HOY, 0, 'major')!;
    const escritos = practica.pasos.filter((paso) => paso.ejercicio.tipo === 'dictado-melodico');
    expect(escritos.length).toBeGreaterThan(0);
    for (const paso of escritos) {
      expect(paso.origen!.unitId).toBe('e2-oido-melodia');
      expect(
        paso.ejercicio.tipo === 'dictado-melodico' && paso.ejercicio.notas.length,
      ).toBeGreaterThan(1);
    }
    expect(new Set(practica.pasos.map((paso) => paso.id)).size).toBe(practica.pasos.length);
  });

  it('lo que no es un dictado sigue saliendo para elegir', () => {
    expect(new Set(tipos('e2-oido-intervalos'))).toEqual(new Set(['escuchar-y-elegir']));
    expect(new Set(tipos('e2-repaso'))).toEqual(new Set(['escuchar-y-elegir']));
  });
});

/** Elegir de qué se practica (adr/0223): solo las unidades de esa familia. */
describe('el oído, por familias', () => {
  const con = (...ids: string[]) => conHecho(ids);

  it('dice las familias que ya tienen algo hecho, en el orden de la lista', () => {
    expect(familiasDeOidoHechas(con('e1-notas'))).toEqual([]);
    expect(familiasDeOidoHechas(con('e2-repaso', 'e1-oido-ritmo'))).toEqual(['ritmo', 'acordes']);
    expect(familiasDeOidoHechas(conHecho(UNIT_ORDER))).toEqual(
      FAMILIAS_DE_OIDO.map((familia) => familia.id),
    );
  });

  it('con una familia, todos los pasos son de sus unidades', () => {
    const DE_RITMO = ['e1-oido-ritmo', 'e2-oido-sincopa'];
    const practica = practicaDeOido(conHecho(UNIT_ORDER), HOY, 0, 'major', 0, 'ritmo')!;
    expect(practica.pasos.length).toBeGreaterThan(1);
    for (const paso of practica.pasos) {
      expect(DE_RITMO).toContain(paso.origen!.unitId);
    }
  });

  it('las escalas llevan también «con sensible y sin ella»', () => {
    const practica = practicaDeOido(con('p5-oido', 'e2-repaso'), HOY, 0, 'major', 0, 'escalas')!;
    expect(new Set(practica.pasos.map((paso) => paso.origen!.unitId))).toEqual(
      new Set(['p5-oido']),
    );
  });

  it('una familia sin nada hecho no da práctica', () => {
    expect(practicaDeOido(con('e2-repaso'), HOY, 0, 'major', 0, 'ritmo')).toBeNull();
  });
});

describe('la cola como pasos', () => {
  it('toda la cola, en su orden y sin el tope de la práctica', () => {
    const cola: ReviewItem[] = [
      { unitId: 'e1-notas', index: 0, seenOn: HOY, hits: 0 },
      { unitId: 'e1-notas', index: 1, seenOn: HOY, hits: 0 },
      { unitId: 'retirada', index: 0, seenOn: HOY, hits: 0 },
      { unitId: 'e1-oido-ritmo', index: 1, seenOn: HOY, hits: 0 },
      { unitId: 'e1-escala', index: 3, seenOn: HOY, hits: 0 },
    ];
    expect(pasosDeLaCola(cola, 0, 'major').map((paso) => paso.origen)).toEqual([
      { unitId: 'e1-notas', index: 0 },
      { unitId: 'e1-notas', index: 1 },
      { unitId: 'e1-oido-ritmo', index: 1 },
      { unitId: 'e1-escala', index: 3 },
    ]);
  });

  it('lo práctico vuelve como un ejercicio de su unidad (adr/0282)', () => {
    const cola: ReviewItem[] = [
      { unitId: 'e1-cantar', index: 0, seenOn: HOY, hits: 0 },
      { unitId: 'e1-notas', index: 0, seenOn: HOY, hits: 0 },
    ];
    const pasos = pasosDeLaCola(cola, 0, 'major');
    expect(pasos.map((paso) => paso.origen)).toEqual([
      { unitId: 'e1-cantar', index: 0 },
      { unitId: 'e1-notas', index: 0 },
    ]);
    expect(pasos[0]!.ejercicio.tipo).toBe('cantar-melodia');
  });

  it('cada vez que se ve vuelve con otro ejercicio, y el mismo día sale igual', () => {
    const visto = (seenOn: string, hits: number) =>
      pasosDeLaCola([{ unitId: 'e1-leer-ritmo', index: 0, seenOn, hits }], 0, 'major')[0]!.id;

    expect(visto(HOY, 0)).toBe(visto(HOY, 0));
    const distintos = new Set(
      Array.from({ length: 12 }, (_, i) =>
        visto(`2026-11-${String(i + 1).padStart(2, '0')}`, i % 5),
      ),
    );
    expect(distintos.size).toBeGreaterThan(1);
  });

  it('lo práctico solo tiene una posición: otra en la cola se salta', () => {
    const cola: ReviewItem[] = [{ unitId: 'e1-cantar', index: 3, seenOn: HOY, hits: 0 }];
    expect(pasosDeLaCola(cola, 0, 'major')).toEqual([]);
  });
});

describe('el repaso del curso', () => {
  it('solo con lo hecho de ese curso', () => {
    const todo = conHecho(UNIT_ORDER);
    const repaso = repasoDelCurso(todo, 'elemental-2', HOY, 0, 'major')!;
    const delCurso = COURSES.find((course) => course.id === 'elemental-2')!.units.map((u) => u.id);
    for (const paso of repaso.pasos) {
      expect(delCurso).toContain(unidadDe(paso));
    }
    expect(repaso.dia).toBe(HOY);
  });

  it('sin nada hecho del curso, o con un curso que no existe, no hay repaso', () => {
    expect(repasoDelCurso(conHecho(['e1-notas']), 'elemental-2', HOY, 0, 'major')).toBeNull();
    expect(repasoDelCurso(conHecho(UNIT_ORDER), 'no-existe', HOY, 0, 'major')).toBeNull();
  });
});
