import { afterEach, describe, expect, it, vi } from 'vitest';

import { COURSES, findUnit, UNIT_ORDER } from './curriculum';
import { earExercises } from './ear';
import {
  huellasDeLaUnidad,
  huellasDelRepaso,
  huellasMovidas,
  informeDeLasMovidas,
  LEEME_DE_LA_REFERENCIA,
  QUE_HACER,
  referenciaAmpliada,
  referenciaEscrita,
  type HuellasDelRepaso,
} from './huellas-del-repaso';
import REFERENCIA from './huellas-del-repaso.json';
import { lessonNotes } from './lessons';
import { posicionesDeLaUnidad } from './posiciones';

/** Lo que hay hoy, calculado una vez: el temario es código y no cambia mientras corre. */
const HOY = huellasDelRepaso();

describe('el candado del repaso', () => {
  it('cada unidad guardada empieza hoy por las mismas preguntas, en el mismo orden', () => {
    // Si esto falla, el mensaje dice qué unidad, qué sitio, qué había y qué hay.
    // **No se arregla rehaciendo la referencia sin más**: la cola de repaso de
    // los alumnos guarda esos sitios, y moverlos les pregunta otra cosa.
    const movidas = huellasMovidas(REFERENCIA.unidades, HOY);

    expect(movidas.length === 0 ? '' : informeDeLasMovidas(movidas)).toBe('');
  });

  it('la referencia dice de sí misma lo mismo que el código', () => {
    expect(REFERENCIA.léeme).toEqual(LEEME_DE_LA_REFERENCIA);
  });

  it('guarda todas las unidades que pueden dejar algo en la cola', () => {
    // Una unidad nueva sin huellas guardadas no tiene candado: `pnpm repaso:huellas`.
    expect(Object.keys(REFERENCIA.unidades).sort()).toEqual(Object.keys(HOY).sort());
  });
});

describe('las huellas de cada unidad', () => {
  it('hay una por cada posición que la cola puede guardar', () => {
    for (const id of UNIT_ORDER) {
      const { unit } = findUnit(id)!;
      expect(huellasDeLaUnidad(unit).length, id).toBe(posicionesDeLaUnidad(unit));
    }
  });

  it('las de práctica guardan una sola: lo que se practica (adr/0282)', () => {
    const practica = COURSES.flatMap((course) => course.units).find(
      (unit) => unit.kind === 'practica',
    )!;

    expect(huellasDeLaUnidad(practica)).toEqual([`practica: ${practica.practica}`]);
    expect(HOY[practica.id]).toHaveLength(1);
  });

  it('en menor las listas tienen las mismas preguntas que en mayor: basta con Do mayor', () => {
    // Si una lección gana una pregunta solo para el menor, el sitio de las de
    // detrás deja de ser el mismo en los dos modos, y la huella en Do mayor ya no
    // las vigila todas: habría que sacarlas también en Do menor.
    for (const unit of COURSES.flatMap((course) => course.units)) {
      if (unit.kind === 'theory') {
        expect(lessonNotes(unit.lesson, 0, 'minor').exercises.length, unit.id).toBe(
          lessonNotes(unit.lesson, 0, 'major').exercises.length,
        );
      }
      if (unit.kind === 'ear') {
        expect(earExercises(unit.ear, 0, 'minor').length, unit.id).toBe(
          earExercises(unit.ear, 0, 'major').length,
        );
      }
    }
  });

  it('la de teoría es el enunciado y la buena', () => {
    const [primera] = huellasDeLaUnidad(findUnit('e1-notas')!.unit);

    expect(primera).toBe('Subiendo desde Do (C), ¿qué nota viene después? → Re (D)');
  });

  it('lleva las octavas en la científica de siempre, no en subíndice (adr/0177)', () => {
    const claves = huellasDeLaUnidad(findUnit('e1-claves')!.unit);

    expect(claves).toContain(
      '¿Dónde se escribe el Do central (C4) en clave de sol? → En la primera línea adicional por debajo',
    );
    expect(claves.join('\n')).not.toMatch(/[₀-₉]/u);
  });

  it('la de oído es su clase, lo que suena y la buena, que desempata lo que suena igual', () => {
    const modos = huellasDeLaUnidad(findUnit('p5-oido')!.unit);

    expect(modos[1]).toBe('modes: I bVII I → No, llega más plano');
    expect(modos[4]).toBe('modes: I bVII I → Mixolidio: la séptima menor');
  });

  it('escribe los pasos de oído con sus campos en orden, sea cual sea el del código', () => {
    const todas = Object.values(HOY).flat();

    expect(todas.some((huella) => /degree=\S+,especie=/.test(huella))).toBe(true);
    expect(todas.some((huella) => huella.includes('notes='))).toBe(true);
  });

  it('la de tocar es la nota de cada paso, con su sentido o su acorde', () => {
    const escala = huellasDeLaUnidad(findUnit('e1-escala')!.unit);
    const arpegio = huellasDeLaUnidad(findUnit('e4-arpegio-tonales')!.unit);

    expect(escala.slice(6, 9)).toEqual(['B subiendo', 'C en la octava', 'B bajando']);
    expect(arpegio.slice(0, 4)).toEqual(['C: C', 'C: E', 'C: G', 'F: F']);
  });
});

describe('sin azar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('salen igual cada vez y no dependen de Math.random', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);

    expect(huellasDelRepaso()).toEqual(HOY);
  });
});

describe('lo que el candado deja pasar y lo que no', () => {
  const GUARDADA: HuellasDelRepaso = { a: ['uno', 'dos', 'tres'], b: ['x'] };

  it('añadir preguntas al final, o unidades nuevas, pasa', () => {
    const ampliada = { a: ['uno', 'dos', 'tres', 'cuatro'], b: ['x'], c: ['nueva'] };

    expect(huellasMovidas(GUARDADA, ampliada)).toEqual([]);
  });

  it('reordenar falla en el primer sitio que cambia, con lo que había y lo que hay', () => {
    const movidas = huellasMovidas(GUARDADA, { a: ['uno', 'tres', 'dos'], b: ['x'] });

    expect(movidas).toEqual([
      { tipo: 'pregunta', unitId: 'a', index: 1, habia: 'dos', hay: 'tres' },
    ]);
    const informe = informeDeLasMovidas(movidas);
    expect(informe).toContain('«a»');
    expect(informe).toContain('posición 1 (la 2.ª)');
    expect(informe).toContain('Había «dos» y ahora hay «tres»');
    expect(informe).toContain('van al final');
    expect(informe).toContain('pnpm repaso:huellas --rehacer');
    expect(informe).toContain('commit');
  });

  it('cambiar una pregunta falla', () => {
    expect(huellasMovidas(GUARDADA, { a: ['uno', 'DOS', 'tres'], b: ['x'] })).toHaveLength(1);
  });

  it('borrar la última falla diciendo que la lista se ha acortado', () => {
    const movidas = huellasMovidas(GUARDADA, { a: ['uno', 'dos'], b: ['x'] });

    expect(movidas).toEqual([
      { tipo: 'pregunta', unitId: 'a', index: 2, habia: 'tres', hay: null },
    ]);
    expect(informeDeLasMovidas(movidas)).toContain('ahora hay nada: la lista se ha acortado');
  });

  it('que una unidad desaparezca falla', () => {
    const movidas = huellasMovidas(GUARDADA, { a: ['uno', 'dos', 'tres'] });

    expect(movidas).toEqual([{ tipo: 'unidad', unitId: 'b' }]);
    expect(informeDeLasMovidas(movidas)).toContain('La unidad «b» ya no tiene preguntas');
  });

  it('el qué hacer se dice una vez, al final, aunque haya varias', () => {
    const informe = informeDeLasMovidas(huellasMovidas(GUARDADA, {}));

    expect(informe.split(QUE_HACER)).toHaveLength(2);
    expect(informe.endsWith(QUE_HACER)).toBe(true);
  });
});

describe('poner la referencia al día', () => {
  const GUARDADA: HuellasDelRepaso = { a: ['uno'] };

  it('sin opciones, añade lo nuevo al final', () => {
    const hoy = { a: ['uno', 'dos'], b: ['nueva'] };

    expect(referenciaAmpliada(GUARDADA, hoy)).toEqual(hoy);
  });

  it('sin opciones, si algo se ha movido no añade nada y dice qué', () => {
    expect(() => referenciaAmpliada(GUARDADA, { a: ['otra'] })).toThrow(
      'Había «uno» y ahora hay «otra»',
    );
  });

  it('con rehacer, la referencia pasa a ser lo de hoy', () => {
    expect(referenciaAmpliada(GUARDADA, { a: ['otra'] }, true)).toEqual({ a: ['otra'] });
  });

  it('se escribe con su explicación delante', () => {
    expect(referenciaEscrita(GUARDADA)).toEqual({
      léeme: LEEME_DE_LA_REFERENCIA,
      unidades: GUARDADA,
    });
  });
});
