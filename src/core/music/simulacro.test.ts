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
 * cuatro partes con el mejor tipo de paso que hay hoy, y una nota proporcional.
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

  it('es proporcional y sin eliminatorias: un cero en una parte no anula las demás', () => {
    const teoria = parte('teoria');
    const ritmo = parte('ritmo');
    const nota = puntuarSimulacro(simulacro, {
      // Cinco de veinte mal en teoría, y toda la lectura rítmica mal.
      fallados: [...teoria.slice(0, 5), ...ritmo].map((paso) => paso.id),
      saltados: [],
    });
    const [deRitmo, , deTeoria] = nota.partes;
    expect(deTeoria).toMatchObject({
      nombre: 'Test de teoría',
      aciertos: 15,
      total: 20,
      nota: 7.5,
    });
    expect(deTeoria!.fallados).toHaveLength(5);
    expect(deRitmo!.nota).toBe(0);
    // (0 + 10 + 7,5 + 10) / 4
    expect(nota.media).toBe(6.9);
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
    expect(nota.partes[1]!.nota).toBe(8.3);
  });

  it('lo saltado no es un fallo: la parte sin nada contestado no tiene nota ni cuenta', () => {
    const entonacion = parte('entonacion');
    const nota = puntuarSimulacro(simulacro, {
      fallados: [entonacion[0]!.id],
      saltados: entonacion.map((paso) => paso.id),
    });
    expect(nota.partes[1]).toMatchObject({ contestados: 0, nota: null, fallados: [] });
    expect(nota.media).toBe(10);

    const nada = puntuarSimulacro(simulacro, {
      fallados: [],
      saltados: pasosDelSimulacro(simulacro).map((paso) => paso.id),
    });
    expect(nada.media).toBeNull();
  });
});
