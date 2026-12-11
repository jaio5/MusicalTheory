import { describe, expect, it } from 'vitest';

import { writtenBlock, type Arrangement, type Part } from './arrangement';
import type { LeadNote } from './melody';
import type { DegreeSymbol } from './progressions';
import {
  escribirLosRetos,
  leerLosRetos,
  NADA_GUARDADO,
  NOTAS_DE_UNA_MELODIA,
  RETOS,
  retoDeAhora,
  retosCumplidos,
  type Logro,
  type RetoId,
} from './retos';

/**
 * Los retos de componer (adr/0195): cada uno se comprueba con la canción o con
 * un logro apuntado, y lo conseguido no se pierde.
 */
function parte(id: string, grados: DegreeSymbol[], notas = 0): Part {
  return {
    id,
    name: id,
    bars: 4,
    blocks: grados.map((grado, indice) => writtenBlock(`${id}-${indice}`, grado, 4)),
    notes: Array.from({ length: notas }, (_, indice): LeadNote => ({
      id: `${id}-n${indice}`,
      offset: 0,
      start: indice,
      length: 1,
    })),
  };
}

function cancion(...parts: Part[]): Arrangement {
  return { parts };
}

const NADA: ReadonlySet<never> = new Set();

function cumple(id: RetoId, arrangement: Arrangement, logros: ReadonlySet<Logro> = NADA): boolean {
  return retosCumplidos(arrangement, logros, NADA).has(id);
}

describe('los retos de componer', () => {
  it('son ocho, con ids distintos, y empiezan por afinar', () => {
    expect(RETOS).toHaveLength(8);
    expect(new Set(RETOS.map((reto) => reto.id)).size).toBe(8);
    expect(RETOS[0]?.id).toBe('afinar');
    for (const reto of RETOS) {
      expect(reto.titulo).not.toBe('');
      expect(reto.que).toMatch(/\.$/);
      expect(reto.pista).toMatch(/\.$/);
    }
  });

  it('con la canción vacía y sin logros no se cumple ninguno', () => {
    expect(retosCumplidos(cancion(), NADA, NADA).size).toBe(0);
    expect(retoDeAhora(new Set())?.id).toBe('afinar');
  });

  it('afinar y tocarla entera solo llegan como logros', () => {
    const llena = cancion(parte('a', ['I', 'IV', 'V', 'I'], 8), parte('b', ['vi']));
    expect(cumple('afinar', llena)).toBe(false);
    expect(cumple('tocarla-entera', llena)).toBe(false);
    expect(cumple('afinar', cancion(), new Set(['afinado']))).toBe(true);
    expect(cumple('tocarla-entera', cancion(), new Set(['ensayado']))).toBe(true);
  });

  it('el primer acorde pide un bloque en cualquier parte', () => {
    expect(cumple('primer-acorde', cancion(parte('a', [])))).toBe(false);
    expect(cumple('primer-acorde', cancion(parte('a', []), parte('b', ['IV'])))).toBe(true);
  });

  it('tres acordes distintos tienen que estar en la misma parte', () => {
    expect(cumple('tres-acordes', cancion(parte('a', ['I', 'I', 'IV', 'IV'])))).toBe(false);
    expect(cumple('tres-acordes', cancion(parte('a', ['I', 'IV']), parte('b', ['V'])))).toBe(false);
    expect(cumple('tres-acordes', cancion(parte('a', ['I', 'IV', 'V'])))).toBe(true);
  });

  it('acabar en casa mira el último acorde de la última parte, en mayor y en menor', () => {
    expect(cumple('acaba-en-casa', cancion())).toBe(false);
    expect(cumple('acaba-en-casa', cancion(parte('a', ['I', 'V'])))).toBe(false);
    expect(cumple('acaba-en-casa', cancion(parte('a', ['V', 'I'])))).toBe(true);
    expect(cumple('acaba-en-casa', cancion(parte('a', ['iv', 'i'])))).toBe(true);
    expect(cumple('acaba-en-casa', cancion(parte('a', ['I']), parte('b', ['IV'])))).toBe(false);
    expect(cumple('acaba-en-casa', cancion(parte('a', ['I']), parte('b', [])))).toBe(true);
  });

  it('tensión y vuelta pide un V justo antes de la casa, dentro de una parte', () => {
    expect(cumple('tension-y-vuelta', cancion(parte('a', ['I', 'V'])))).toBe(false);
    expect(cumple('tension-y-vuelta', cancion(parte('a', ['V', 'IV', 'I'])))).toBe(false);
    expect(cumple('tension-y-vuelta', cancion(parte('a', ['V']), parte('b', ['I'])))).toBe(false);
    expect(cumple('tension-y-vuelta', cancion(parte('a', ['IV', 'V', 'I'])))).toBe(true);
    expect(cumple('tension-y-vuelta', cancion(parte('a', ['V', 'i'])))).toBe(true);
  });

  it(`la melodía pide ${NOTAS_DE_UNA_MELODIA} notas en una parte`, () => {
    expect(cumple('melodia', cancion(parte('a', [], NOTAS_DE_UNA_MELODIA - 1)))).toBe(false);
    expect(cumple('melodia', cancion(parte('a', [], NOTAS_DE_UNA_MELODIA)))).toBe(true);
  });

  it('dos partes son dos partes', () => {
    expect(cumple('dos-partes', cancion(parte('a', ['I'])))).toBe(false);
    expect(cumple('dos-partes', cancion(parte('a', []), parte('b', [])))).toBe(true);
  });

  it('lo ya conseguido se queda aunque la canción ya no lo cumpla', () => {
    const cumplidos = retosCumplidos(cancion(), NADA, new Set(['dos-partes', 'melodia']));
    expect([...cumplidos].sort()).toEqual(['dos-partes', 'melodia']);
  });

  it('el reto de ahora es el primero sin cumplir, aunque se hayan cumplido otros después', () => {
    const cumplidos = retosCumplidos(
      cancion(parte('a', ['I', 'IV', 'V', 'I'])),
      new Set(['afinado']),
      NADA,
    );
    expect(retoDeAhora(cumplidos)?.id).toBe('melodia');
    expect(retoDeAhora(new Set(['primer-acorde']))?.id).toBe('afinar');
    expect(retoDeAhora(new Set(RETOS.map((reto) => reto.id)))).toBeNull();
  });
});

describe('lo guardado de los retos', () => {
  it('va y vuelve, ordenado', () => {
    const guardado = {
      conseguidos: new Set<RetoId>(['melodia', 'afinar']),
      logros: new Set<Logro>(['afinado']),
    };
    const crudo = escribirLosRetos(guardado);
    expect(crudo).toBe('{"conseguidos":["afinar","melodia"],"logros":["afinado"]}');
    expect(leerLosRetos(crudo)).toEqual(guardado);
  });

  it('sin nada, roto o de otra forma, no se ha conseguido nada', () => {
    expect(leerLosRetos(null)).toBe(NADA_GUARDADO);
    expect(leerLosRetos('{no es json')).toBe(NADA_GUARDADO);
    expect(leerLosRetos('null')).toEqual(NADA_GUARDADO);
    expect(leerLosRetos('{"conseguidos":"afinar"}')).toEqual(NADA_GUARDADO);
  });

  it('se queda con lo que reconoce y descarta lo demás', () => {
    const leido = leerLosRetos(
      '{"conseguidos":["afinar",3,"un-reto-viejo"],"logros":["ensayado","volar"]}',
    );
    expect([...leido.conseguidos]).toEqual(['afinar']);
    expect([...leido.logros]).toEqual(['ensayado']);
  });
});
