import { describe, expect, it } from 'vitest';

import { DESTREZAS, findUnit } from './curriculum';
import {
  PARTES_DEL_SIMULACRO,
  pasosDelSimulacro,
  puntuarSimulacro,
  simulacroDeAcceso,
  TONALIDADES_DEL_SIMULACRO,
} from './simulacro';

/**
 * El simulacro de la prueba de acceso a 1.º de Profesional (adr/0167): las
 * cuatro partes con el mejor tipo de paso que hay hoy, y la nota de la prueba de
 * Elche (adr/0175).
 */

describe('el registro de partes', () => {
  it('son las cuatro destrezas, en el orden de la prueba', () => {
    expect(PARTES_DEL_SIMULACRO.map((parte) => parte.destreza)).toEqual([
      'ritmo',
      'entonacion',
      'teoria',
      'audicion',
    ]);
    expect(new Set(PARTES_DEL_SIMULACRO.map((parte) => parte.destreza))).toEqual(
      new Set(Object.keys(DESTREZAS)),
    );
    // Lo que se dice al fallar lleva a una unidad que existe.
    for (const parte of PARTES_DEL_SIMULACRO) {
      expect(findUnit(parte.unidadDeRepuesto)).not.toBeNull();
    }
  });

  it.each(TONALIDADES_DEL_SIMULACRO)(
    'en $tonic $mode cada parte se llena con sus tipos, y lo que sale es del Elemental',
    ({ tonic, mode }) => {
      for (const semilla of ['a', 'b', 'c']) {
        const simulacro = simulacroDeAcceso(semilla, tonic, mode);
        const cuantos = Object.fromEntries(
          simulacro.partes.map((parte) => [parte.destreza, parte.pasos.length]),
        );
        // Veinte de teoría y ocho compases de dictado, como la prueba.
        expect(cuantos).toEqual({ ritmo: 8, entonacion: 6, teoria: 20, audicion: 8 });
        for (const parte of simulacro.partes) {
          const registro = PARTES_DEL_SIMULACRO.find((una) => una.destreza === parte.destreza)!;
          for (const paso of parte.pasos) {
            expect(registro.tipos).toContain(paso.ejercicio.tipo);
            expect(paso.id.startsWith(`${parte.destreza}/`)).toBe(true);
            if (paso.origen !== null) {
              expect(findUnit(paso.origen.unitId)!.course.id).toMatch(/^elemental-/);
            }
          }
        }
        const ids = pasosDelSimulacro(simulacro).map((paso) => paso.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
    },
  );

  it('el test de teoría reparte: ninguna unidad pone más de dos preguntas', () => {
    const teoria = simulacroDeAcceso('reparto', 0).partes.find(
      (parte) => parte.destreza === 'teoria',
    )!;
    const porUnidad = new Map<string, number>();
    for (const paso of teoria.pasos) {
      porUnidad.set(paso.origen!.unitId, (porUnidad.get(paso.origen!.unitId) ?? 0) + 1);
    }
    expect(Math.max(...porUnidad.values())).toBeLessThanOrEqual(2);
    // Las claves se leen en la lectura rítmica, no en el test.
    expect(porUnidad.has('e1-claves')).toBe(false);
  });

  it('la entonación empieza por el I–IV–V–I desde el La', () => {
    const entonacion = simulacroDeAcceso('la', 2, 'major').partes.find(
      (parte) => parte.destreza === 'entonacion',
    )!;
    const [tonica, cuarto, quinto] = entonacion.pasos.map((paso) => paso.ejercicio);
    // Re mayor: Re4 desde el La3, y Sol y La desde la tónica.
    expect(tonica).toMatchObject({ tipo: 'cantar', referencia: 57, objetivo: 62, nombre: 'D' });
    expect(cuarto).toMatchObject({ referencia: 62, objetivo: 67, nombre: 'G' });
    expect(quinto).toMatchObject({ referencia: 62, objetivo: 69, nombre: 'A' });
    // Una tónica aguda baja una octava para que se pueda cantar.
    const enLa = simulacroDeAcceso('la', 9, 'minor').partes[1]!.pasos[0]!.ejercicio;
    expect(enLa).toMatchObject({ objetivo: 57, nombre: 'A' });
  });
});

describe('construir el simulacro', () => {
  it('la misma semilla da el mismo; otra, otro', () => {
    expect(simulacroDeAcceso('2026-10-30|0')).toEqual(simulacroDeAcceso('2026-10-30|0'));
    const ids = (semilla: string) =>
      pasosDelSimulacro(simulacroDeAcceso(semilla, 0)).map((p) => p.id);
    expect(ids('uno')).not.toEqual(ids('dos'));
  });

  it('la tonalidad la pone la prueba, salvo que se pida una', () => {
    const vistas = new Set(
      Array.from({ length: 40 }, (_, vez) => {
        const { tonic, mode } = simulacroDeAcceso(`dia|${vez}`);
        return `${tonic}${mode}`;
      }),
    );
    expect(vistas.size).toBeGreaterThan(3);
    for (const vista of vistas) {
      expect(TONALIDADES_DEL_SIMULACRO.map(({ tonic, mode }) => `${tonic}${mode}`)).toContain(
        vista,
      );
    }
    expect(simulacroDeAcceso('x', 7)).toMatchObject({ tonic: 7, mode: 'major' });
    expect(simulacroDeAcceso('x', 4, 'minor')).toMatchObject({ tonic: 4, mode: 'minor' });
  });
});

describe('la nota', () => {
  const simulacro = simulacroDeAcceso('nota', 0);
  const parte = (destreza: string) =>
    simulacro.partes.find((una) => una.destreza === destreza)!.pasos;

  it('todo bien es un diez en cada parte, sin unidades a las que volver', () => {
    const nota = puntuarSimulacro(simulacro, { fallados: [], saltados: [] });
    expect(nota.partes.map((una) => una.nota)).toEqual([10, 10, 10, 10]);
    expect(nota.partes.every((una) => una.unidades.length === 0)).toBe(true);
    expect(nota.media).toBe(10);
  });

  it('el test resta 0,25 por error, como en Elche, y una parte por debajo de 4 no se aprobaría', () => {
    const teoria = parte('teoria');
    const ritmo = parte('ritmo');
    const nota = puntuarSimulacro(simulacro, {
      // Cinco de veinte mal en teoría, y toda la lectura rítmica mal.
      fallados: [...teoria.slice(0, 5), ...ritmo].map((paso) => paso.id),
      saltados: [],
    });
    const [deRitmo, , deTeoria] = nota.partes;
    // 15 × 0,5 − 5 × 0,25 = 6,25, con un decimal.
    expect(deTeoria).toMatchObject({
      nombre: 'Test de teoría',
      aciertos: 15,
      total: 20,
      nota: 6.3,
      apartados: [],
    });
    expect(deTeoria!.fallados).toHaveLength(5);
    expect(deRitmo!.nota).toBe(0);
    // (0 + 10 + 6,3 + 10) / 4: la media pasa de 5, y aun así no se aprobaría.
    expect(nota.media).toBe(6.6);
    expect(nota.prueba).toMatchObject({ seAprobaria: false, porDebajo: [deRitmo], sinNota: [] });
  });

  it('en el test, lo que se deja en blanco vale cero y la nota no baja de cero', () => {
    const teoria = parte('teoria');
    const deTeoria = (lo: { fallados: string[]; saltados: string[] }) =>
      puntuarSimulacro(simulacro, lo).partes[2]!;
    // Catorce bien, dos mal y cuatro en blanco: 7 − 0,5.
    expect(
      deTeoria({
        fallados: teoria.slice(0, 2).map((paso) => paso.id),
        saltados: teoria.slice(2, 6).map((paso) => paso.id),
      }),
    ).toMatchObject({ contestados: 16, aciertos: 14, nota: 6.5 });
    // Cinco bien y quince mal: 2,5 − 3,75 se queda en cero.
    expect(
      deTeoria({ fallados: teoria.slice(0, 15).map((paso) => paso.id), saltados: [] }).nota,
    ).toBe(0);
  });

  it('la media de 5 no basta con una parte en 4 y otra por debajo de la media', () => {
    const entonacion = parte('entonacion');
    const melodias = entonacion.filter((paso) => paso.ejercicio.tipo === 'cantar-melodia');
    const nota = puntuarSimulacro(simulacro, {
      fallados: [
        // Ritmo y dictado, 5; teoría, 20 − 8 = 12 bien y 8 mal: 6 − 2 = 4.
        ...parte('ritmo').slice(0, 4),
        ...parte('audicion').slice(0, 4),
        ...parte('teoria').slice(0, 8),
        // Entonación: un acorde y dos melodías mal: 0,4 × 6,7 + 0,6 × 3,3.
        entonacion[0]!,
        ...melodias.slice(0, 2),
      ].map((paso) => paso.id),
      saltados: [],
    });
    expect(nota.partes.map((una) => una.nota)).toEqual([5, 4.7, 4, 5]);
    expect(nota.media).toBe(4.7);
    // Ninguna baja de 4, pero la media no llega a 5.
    expect(nota.prueba).toEqual({ seAprobaria: false, porDebajo: [], sinNota: [] });
  });

  it('con todo bien se aprobaría', () => {
    expect(puntuarSimulacro(simulacro, { fallados: [], saltados: [] }).prueba).toEqual({
      seAprobaria: true,
      porDebajo: [],
      sinNota: [],
    });
  });

  it('en la entonación los acordes pesan un 40 % y la lectura un 60 %', () => {
    const entonacion = parte('entonacion');
    const acordes = entonacion.filter((paso) => paso.ejercicio.tipo === 'cantar');
    const melodias = entonacion.filter((paso) => paso.ejercicio.tipo === 'cantar-melodia');
    // Los tres del I–IV–V–I son los acordes; las tres melodías, la lectura.
    expect([acordes.length, melodias.length]).toEqual([3, 3]);
    const deEntonacion = (lo: { fallados: string[]; saltados: string[] }) =>
      puntuarSimulacro(simulacro, lo).partes[1]!;

    // Los acordes todos mal y la lectura bien: 6, no el 5 de contar pasos.
    expect(deEntonacion({ fallados: acordes.map((paso) => paso.id), saltados: [] })).toMatchObject({
      nota: 6,
      apartados: [
        { nombre: 'Acordes tonales', peso: 0.4, nota: 0 },
        { nombre: 'Lectura entonada', peso: 0.6, nota: 10 },
      ],
    });
    // Sin las melodías, la parte se queda con los acordes enteros.
    expect(
      deEntonacion({
        fallados: [acordes[0]!.id],
        saltados: melodias.map((paso) => paso.id),
      }),
    ).toMatchObject({
      nota: 6.7,
      apartados: [
        { nombre: 'Acordes tonales', nota: 6.7 },
        { nombre: 'Lectura entonada', nota: null },
      ],
    });
  });

  it('cada apartado es de unos tipos, y los de la entonación cubren todos sus pasos', () => {
    for (const registro of PARTES_DEL_SIMULACRO) {
      if (registro.puntua.como !== 'apartados') {
        continue;
      }
      const { apartados } = registro.puntua;
      expect(apartados.reduce((suma, apartado) => suma + apartado.peso, 0)).toBeCloseTo(1);
      const tipos = apartados.flatMap((apartado) => apartado.tipos);
      expect(new Set(tipos).size).toBe(tipos.length);
      expect([...tipos].sort()).toEqual([...registro.tipos].sort());
    }
  });

  it('lleva a la unidad que más fallos explica primero', () => {
    const dictado = parte('audicion');
    const ritmico = dictado.find((paso) => paso.origen !== null)!;
    const melodicos = dictado.filter((paso) => paso.ejercicio.tipo === 'dictado-melodico');
    const nota = puntuarSimulacro(simulacro, {
      fallados: [ritmico.id, ...melodicos.map((paso) => paso.id)],
      saltados: [],
    });
    expect(nota.partes[3]!.unidades).toEqual(['e3-dictado', ritmico.origen!.unitId]);
  });

  it('lo práctico lleva a la unidad práctica de su destreza (adr/0169)', () => {
    const unidades = (destreza: string, cual: (paso: { ejercicio: { tipo: string } }) => boolean) =>
      puntuarSimulacro(simulacro, {
        fallados: parte(destreza)
          .filter(cual)
          .map((paso) => paso.id),
        saltados: [],
      }).partes.find((una) => una.destreza === destreza)!.unidades;
    expect(unidades('ritmo', (paso) => paso.ejercicio.tipo === 'leer-ritmo')).toEqual([
      'e2-leer-ritmo',
    ]);
    expect(unidades('entonacion', () => true)).toEqual(['e3-cantar']);
    for (const parteDe of PARTES_DEL_SIMULACRO.filter((una) => una.destreza !== 'teoria')) {
      expect(findUnit(parteDe.unidadDeRepuesto)!.unit.kind).toBe('practica');
    }
  });

  it('cantar no sale de una pregunta guardada: lleva a su unidad de repuesto', () => {
    const cantado = parte('entonacion')[0]!;
    const nota = puntuarSimulacro(simulacro, { fallados: [cantado.id], saltados: [] });
    expect(nota.partes[1]!.unidades).toEqual(['e3-cantar']);
    // Uno de los tres acordes: 0,4 × 6,7 + 0,6 × 10.
    expect(nota.partes[1]!.nota).toBe(8.7);
  });

  it('lo saltado no es un fallo: la parte sin nada contestado no tiene nota ni cuenta', () => {
    const entonacion = parte('entonacion');
    const nota = puntuarSimulacro(simulacro, {
      fallados: [entonacion[0]!.id],
      saltados: entonacion.map((paso) => paso.id),
    });
    expect(nota.partes[1]).toMatchObject({ contestados: 0, nota: null, fallados: [] });
    expect(nota.media).toBe(10);
    // Sin la entonación, la prueba no se puede decir.
    expect(nota.prueba).toEqual({ seAprobaria: null, porDebajo: [], sinNota: [nota.partes[1]] });

    const nada = puntuarSimulacro(simulacro, {
      fallados: [],
      saltados: pasosDelSimulacro(simulacro).map((paso) => paso.id),
    });
    expect(nada.media).toBeNull();
    expect(nada.partes.map((una) => una.nota)).toEqual([null, null, null, null]);
    expect(nada.prueba.seAprobaria).toBeNull();
    expect(nada.prueba.sinNota).toHaveLength(4);
  });
});
