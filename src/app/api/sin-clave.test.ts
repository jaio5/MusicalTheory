import { describe, expect, it } from 'vitest';

/**
 * Vive en `app/` y no al lado de `server/fake-model.ts`, y no es por gusto: lo
 * que se comprueba aquí es que lo que construye el servidor **pasa la
 * verificación de los contratos de `features/`**, y `server/` no puede importar
 * de `features/` —la regla 5, que ESLint vigila en los dos sentidos—. `app/` es
 * la única capa que ve las dos, que es exactamente donde este comportamiento
 * ocurre.
 */

import { validateTeacherAnswer } from '@features/learn/teacher-contract';
import type { SalidasRequest } from '@features/salidas/peticion';

import { ideasDelDominio, respuestaDelDominio } from './salidas/salidas';

import { respuestaSinIA, SIN_IA } from '@server/fake-model';

const EN_DO: SalidasRequest = {
  key: { tonic: 'C', mode: 'major' },
  kind: 'retocar',
  progression: [
    { degree: 'I', beats: 4 },
    { degree: 'V', beats: 4 },
    { degree: 'vi', beats: 4 },
    { degree: 'IV', beats: 4 },
  ],
};

/** Las ideas que elige el dominio, ya validadas contra el contrato. */
const sinIA = ideasDelDominio;

describe('las ideas sin IA', () => {
  /**
   * Las ideas las elige siempre el dominio (adr/0155), por número del mismo menú,
   * y **pasan la misma verificación** que cualquier idea. Eso es lo que permite
   * probar la pantalla, la reproducción y «ponerla en el camino» sin gastar un
   * céntimo, y lo que se sirve con o sin modelo.
   */
  it('pasan la verificación de verdad, y son de más de un camino', () => {
    for (const kind of ['retocar', 'continuar'] as const) {
      const versiones = sinIA({ ...EN_DO, kind });

      expect(versiones.length, kind).toBeGreaterThan(1);
      expect(new Set(versiones.map((v) => v.path)).size, kind).toBeGreaterThan(1);
    }
  });

  /** Sin «Sin IA» en el título: ya no hay otro que las elija (adr/0151, adr/0155). */
  it('no llevan marca en el título, y la respuesta no dice quién las eligió', () => {
    const respuesta = respuestaDelDominio(EN_DO, null);
    expect(respuesta).not.toHaveProperty('origen');
    expect(respuesta).not.toHaveProperty('motivo');
    for (const version of respuesta.versions) {
      expect(version.title).not.toContain(SIN_IA);
    }
  });

  it('en menor también salen, y también pasan', () => {
    const enLa: SalidasRequest = {
      kind: 'retocar',
      key: { tonic: 'A', mode: 'minor' },
      progression: [
        { degree: 'i', beats: 4 },
        { degree: 'VI', beats: 4 },
        { degree: 'iv', beats: 4 },
        { degree: 'V', beats: 4 },
      ],
    };

    expect(sinIA(enLa).length).toBeGreaterThan(0);
  });

  it('una progresión con poco que hacer da lo que haya, sin inventar', () => {
    const rara: SalidasRequest = {
      kind: 'retocar',
      key: { tonic: 'C', mode: 'major' },
      progression: [
        { degree: 'vii°', beats: 4 },
        { degree: 'vii°', beats: 4 },
      ],
    };

    expect(Array.isArray(sinIA(rara))).toBe(true);
  });
});

describe('la respuesta del profesor sin IA', () => {
  it('dice que no hay modelo y qué hacer, en vez de fingir una respuesta', () => {
    const { answer } = respuestaSinIA() as { answer: string };

    expect(answer).toMatch(/no hay modelo conectado/i);
    expect(answer).toContain('ANTHROPIC_API_KEY');
  });

  /**
   * Lo que contesta el glosario pasa el mismo validador que la respuesta de un
   * modelo, en todas las cadencias y en los dos modos: es la misma teoría que va
   * en el prompt, así que si no lo pasara, el validador estaría rechazando la
   * referencia que se le da al modelo.
   */
  it('lo que contesta el glosario pasa la comprobación del profesor', () => {
    for (const mode of ['major', 'minor'] as const) {
      for (const question of [
        '¿Qué es una cadencia perfecta?',
        '¿Qué es una cadencia plagal?',
        '¿Qué es una cadencia rota?',
        '¿Qué es una semicadencia?',
        '¿Cuál es la relativa?',
      ]) {
        const peticion = { key: { tonic: 'E' as const, mode }, question };
        const validada = validateTeacherAnswer(respuestaSinIA(peticion), peticion);

        expect(validada?.answer, `${question} en ${mode}`).toContain(SIN_IA);
      }
    }
  });
});
