import { describe, expect, it } from 'vitest';

import { COURSES, findUnit, UNIT_ORDER, type Unit } from '../curriculum';
import { earExercises } from '../ear';
import { lessonNotes } from '../lessons';
import { posicionesDeLaUnidad } from '../posiciones';

import { comprobar } from './en-la-leccion';
import { NOTAS_POR_TRAMO } from './derivar';
import { companeras, intercalar, leccionesDeLaUnidad, retoDeLaUnidad } from './generar';
import type { PasoDeEjercicio, Tarjeta } from './tipos';

const UNIDADES: readonly Unit[] = COURSES.flatMap((course) => course.units);
const unidad = (id: string) => findUnit(id)!.unit;

/** Los pasos que se contestan de una lista. */
function ejercicios(pasos: readonly { clase: string }[]): PasoDeEjercicio[] {
  return pasos.filter((paso): paso is PasoDeEjercicio => paso.clase === 'ejercicio');
}

describe('la unidad de teoría y su lección', () => {
  it('sin quien la escriba no se monta: la lección no ha llegado', () => {
    const teoria = findUnit('e1-notas')!.unit;
    expect(() => leccionesDeLaUnidad(teoria, 0, 'major', null)).toThrow(/no ha llegado/);
  });

  it('las que no son de teoría no la necesitan', () => {
    const oido = findUnit('e1-oido')!.unit;
    expect(leccionesDeLaUnidad(oido, 0, 'major', null)).toEqual(
      leccionesDeLaUnidad(oido, 0, 'major', lessonNotes),
    );
  });
});

describe('cada unidad se parte en tres lecciones', () => {
  it('Aprende, Practica y Úsalo, ninguna vacía, en las dos modalidades', () => {
    for (const unit of UNIDADES) {
      for (const mode of ['major', 'minor'] as const) {
        const lecciones = leccionesDeLaUnidad(unit, 0, mode, lessonNotes);
        expect(lecciones.map((leccion) => leccion.momento)).toEqual([
          'aprende',
          'practica',
          'usalo',
        ]);
        expect(lecciones.map((leccion) => leccion.numero)).toEqual([0, 1, 2]);
        for (const leccion of lecciones) {
          expect(leccion.unitId).toBe(unit.id);
          expect(
            ejercicios(leccion.pasos).length,
            `${unit.id} ${leccion.momento} ${mode}`,
          ).toBeGreaterThan(0);
          // Los ids no se repiten dentro de una lección: son la `key` de cada paso.
          const ids = leccion.pasos.map((paso) => paso.id);
          expect(new Set(ids).size, `${unit.id} ${leccion.momento}`).toBe(ids.length);
        }
      }
    }
  });

  it('Aprende intercala idea y pregunta: empieza por una idea y no lleva dos preguntas sin idea delante', () => {
    for (const unit of UNIDADES) {
      const [aprende] = leccionesDeLaUnidad(unit, 7, 'major', lessonNotes);
      expect(aprende.pasos[0]!.clase, unit.id).toBe('tarjeta');
    }
  });
});

/**
 * Las posiciones del repaso guardadas no se rompen: cada paso que sale de una
 * pregunta lleva su unidad y su posición, y esa posición sigue apuntando a la
 * misma pregunta de siempre.
 */
describe('los pasos conservan la identidad de la pregunta', () => {
  it('en teoría, el origen apunta a la pregunta de la lección de la que sale', () => {
    for (const unit of UNIDADES.filter((u) => u.kind === 'theory')) {
      if (unit.kind !== 'theory') continue;
      const notas = lessonNotes(unit.lesson, 2, 'minor');
      const [aprende, practica] = leccionesDeLaUnidad(unit, 2, 'minor', lessonNotes);
      for (const paso of ejercicios([...aprende.pasos, ...practica.pasos])) {
        if (paso.origen === null) continue;
        expect(paso.origen.unitId).toBe(unit.id);
        const pregunta = notas.exercises[paso.origen.index]!;
        const ej = paso.ejercicio;
        if (
          ej.tipo === 'elegir' ||
          ej.tipo === 'leer-pentagrama' ||
          ej.tipo === 'verdadero-o-falso'
        ) {
          expect(ej.enunciado, `${unit.id} ${paso.origen.index}`).toBe(pregunta.prompt);
        }
      }
    }
  });

  it('cada pregunta de teoría sale al menos una vez entre Aprende y Practica', () => {
    for (const unit of UNIDADES) {
      if (unit.kind !== 'theory') continue;
      const [aprende, practica] = leccionesDeLaUnidad(unit, 0, 'major', lessonNotes);
      const sitios = new Set(
        ejercicios([...aprende.pasos, ...practica.pasos]).flatMap((paso) =>
          paso.origen === null ? [] : [paso.origen.index],
        ),
      );
      expect(sitios.size, unit.id).toBe(lessonNotes(unit.lesson, 0, 'major').exercises.length);
    }
  });

  it('en oído, cada posición es el ejercicio de oído de esa posición', () => {
    for (const unit of UNIDADES) {
      if (unit.kind !== 'ear') continue;
      const oidos = earExercises(unit.ear, 5, 'major');
      for (const leccion of leccionesDeLaUnidad(unit, 5, 'major', lessonNotes)) {
        for (const paso of ejercicios(leccion.pasos)) {
          if (paso.origen === null || paso.origen.unitId !== unit.id) continue;
          const ej = paso.ejercicio;
          const oido =
            ej.tipo === 'escuchar-y-elegir' || ej.tipo === 'dictado-ritmico'
              ? ej.oido
              : ej.tipo === 'verdadero-o-falso'
                ? ej.oido
                : undefined;
          expect(oido, `${unit.id} ${paso.origen.index}`).toEqual(oidos[paso.origen.index]);
        }
      }
    }
  });

  it('ningún origen apunta más allá de lo que su unidad tiene', () => {
    for (const unit of UNIDADES) {
      for (const leccion of leccionesDeLaUnidad(unit, 9, 'minor', lessonNotes)) {
        for (const paso of ejercicios(leccion.pasos)) {
          if (paso.origen === null) continue;
          const suya = findUnit(paso.origen.unitId)!.unit;
          expect(paso.origen.index, paso.id).toBeLessThan(posicionesDeLaUnidad(suya));
        }
      }
    }
  });
});

describe('Úsalo lleva lo aprendido al oído o a la guitarra', () => {
  it('la teoría de los intervalos se oye en Úsalo con su unidad de oído', () => {
    const [, , usalo] = leccionesDeLaUnidad(unidad('e2-intervalos'), 0, 'major', lessonNotes);
    expect(
      ejercicios(usalo.pasos).every((paso) => paso.origen?.unitId === 'e2-oido-intervalos'),
    ).toBe(true);
  });

  it('las figuras se escriben de oído: el dictado construido', () => {
    const [, , usalo] = leccionesDeLaUnidad(unidad('e1-ritmo'), 0, 'major', lessonNotes);
    expect(ejercicios(usalo.pasos).map((paso) => paso.ejercicio.tipo)).toContain('dictado-ritmico');
  });

  it('las menores se tocan en Úsalo, y los modos se oyen y se tocan', () => {
    const [, , menores] = leccionesDeLaUnidad(unidad('e3-menores'), 9, 'minor', lessonNotes);
    expect(ejercicios(menores.pasos).map((paso) => paso.ejercicio.tipo)).toContain('tocar');
    const [, , modos] = leccionesDeLaUnidad(unidad('p5-modos'), 2, 'major', lessonNotes);
    const tipos = ejercicios(modos.pasos).map((paso) => paso.ejercicio.tipo);
    expect(tipos).toContain('escuchar-y-elegir');
    expect(tipos).toContain('tocar');
  });

  it('la teoría sin oído ni guitarra detrás se usa con la otra cara', () => {
    const [, , usalo] = leccionesDeLaUnidad(unidad('e1-expresion'), 0, 'major', lessonNotes);
    expect(new Set(ejercicios(usalo.pasos).map((paso) => paso.ejercicio.tipo))).toEqual(
      new Set(['verdadero-o-falso']),
    );
  });

  it('el oído de intervalos se canta, y el de los grados se toca con su arpegio', () => {
    const [, , intervalos] = leccionesDeLaUnidad(
      unidad('e2-oido-intervalos'),
      0,
      'major',
      lessonNotes,
    );
    expect(ejercicios(intervalos.pasos).every((paso) => paso.ejercicio.tipo === 'cantar')).toBe(
      true,
    );
    const [, , grados] = leccionesDeLaUnidad(unidad('e1-oido'), 0, 'major', lessonNotes);
    expect(
      ejercicios(grados.pasos).every((paso) => paso.origen?.unitId === 'e4-arpegio-tonales'),
    ).toBe(true);
  });

  it('un oído sin producción ni guitarra detrás se vuelve a oír, como verdadero o falso', () => {
    const [, , usalo] = leccionesDeLaUnidad(unidad('p6-oido'), 0, 'major', lessonNotes);
    for (const paso of ejercicios(usalo.pasos)) {
      expect(paso.ejercicio.tipo).toBe('verdadero-o-falso');
      expect(paso.ejercicio.tipo === 'verdadero-o-falso' && paso.ejercicio.oido).toBeTruthy();
    }
  });

  it('lo que se toca se ordena, se marca, se toca a tramos y, en Úsalo, entero', () => {
    const escala = unidad('e1-escala');
    const [aprende, practica, usalo] = leccionesDeLaUnidad(escala, 0, 'major', lessonNotes);
    const tipos = ejercicios(aprende.pasos).map((paso) => paso.ejercicio.tipo);
    expect(tipos).toEqual(['ordenar', 'marcar-mastil', 'tocar']);
    const tramos = ejercicios(practica.pasos);
    expect(tramos.every((paso) => paso.ejercicio.tipo === 'tocar')).toBe(true);
    const [entera] = ejercicios(usalo.pasos);
    expect(entera!.ejercicio).toMatchObject({
      tipo: 'tocar',
      desde: 0,
      hasta: posicionesDeLaUnidad(escala),
    });
    // Los tramos cubren la escala entera, sin huecos.
    const cubiertos = [ejercicios(aprende.pasos)[2]!, ...tramos].map((paso) =>
      paso.ejercicio.tipo === 'tocar' ? [paso.ejercicio.desde, paso.ejercicio.hasta] : [],
    );
    expect(cubiertos[0]).toEqual([0, NOTAS_POR_TRAMO]);
    expect(cubiertos.at(-1)![1]).toBe(posicionesDeLaUnidad(escala));
    // Un arpegio no se ordena: se marca y se toca.
    const [deArpegio] = leccionesDeLaUnidad(unidad('e4-arpegio-tonales'), 0, 'major', lessonNotes);
    expect(ejercicios(deArpegio.pasos).map((paso) => paso.ejercicio.tipo)).toEqual([
      'marcar-mastil',
      'tocar',
    ]);
  });

  it('lo derivado del dominio se contesta con lo que dice: ordenar y marcar', () => {
    const [aprende] = leccionesDeLaUnidad(unidad('e1-escala'), 7, 'major', lessonNotes);
    const [ordenar, marcar] = ejercicios(aprende.pasos);
    if (ordenar!.ejercicio.tipo !== 'ordenar' || marcar!.ejercicio.tipo !== 'marcar-mastil') {
      throw new Error('no son los pasos esperados');
    }
    expect(ordenar!.ejercicio.fichas).toEqual(['G', 'A', 'B', 'C', 'D', 'E', 'F#']);
    expect(
      comprobar(marcar!.ejercicio, { tipo: 'mastil', notas: [...marcar!.ejercicio.notas] }),
    ).toBe(true);
  });
});

describe('las piezas del generador', () => {
  const idea = (n: number): Tarjeta => ({ clase: 'tarjeta', id: `i${n}`, texto: `idea ${n}` });

  it('intercalar sin ideas deja los pasos, y con más ideas que pasos las junta al final', () => {
    const pasos = [idea(10), idea(11)];
    expect(intercalar([], pasos)).toEqual(pasos);
    expect(intercalar([idea(1), idea(2), idea(3)], [idea(10)]).map((p) => p.id)).toEqual([
      'i1',
      'i10',
      'i2',
      'i3',
    ]);
  });

  it('las compañeras de una unidad son el oído y lo tocado que van justo detrás', () => {
    expect(companeras(unidad('e3-menores')).map((u) => u.id)).toEqual([
      'e2-menor',
      'p6-armonica',
      'e3-melodica',
    ]);
    expect(companeras(unidad('e1-notas'))).toEqual([]);
    // La última del temario no tiene nada detrás.
    expect(companeras(unidad(UNIT_ORDER.at(-1)!))).toEqual([]);
  });

  it('emparejar sale en Practica donde la teoría da parejas', () => {
    for (const id of ['e1-ritmo', 'p5-modos', 'e1-grados']) {
      for (const mode of ['major', 'minor'] as const) {
        const [, practica] = leccionesDeLaUnidad(unidad(id), 3, mode, lessonNotes);
        const [primera] = ejercicios(practica.pasos);
        expect(primera!.ejercicio.tipo, id).toBe('emparejar');
        expect(primera!.origen).toBeNull();
      }
    }
  });
});

describe('el reto de la unidad', () => {
  it('son los ejercicios de las tres lecciones, en su orden, sin tarjetas y con ids propios', () => {
    for (const unit of UNIDADES) {
      const lecciones = leccionesDeLaUnidad(unit, 0, 'major', lessonNotes);
      const reto = retoDeLaUnidad(lecciones);
      const deLasTres = ejercicios(lecciones.flatMap((leccion) => leccion.pasos));
      expect(reto.map((paso) => paso.ejercicio)).toEqual(deLasTres.map((paso) => paso.ejercicio));
      expect(reto.map((paso) => paso.origen)).toEqual(deLasTres.map((paso) => paso.origen));
      // Practica repite ids de Aprende: en el reto ninguno se repite.
      expect(new Set(reto.map((paso) => paso.id)).size).toBe(reto.length);
      expect(reto.length).toBeGreaterThan(0);
    }
  });
});
