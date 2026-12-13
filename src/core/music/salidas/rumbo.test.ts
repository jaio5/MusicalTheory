/** El rumbo: lo que tenías pensado, en una lista cerrada que decide el `kind` (adr/0151). */
import { describe, expect, it } from 'vitest';

import type { DegreeSymbol } from '../progressions';
import { esRumbo, kindDelRumbo, RUMBO_IDS, RUMBOS } from './rumbo';
import type { PathStep, SalidaPosible } from './tipos';

const pasos = (texto: string): PathStep[] =>
  texto.split(' ').map((degree) => ({ degree: degree as DegreeSymbol, beats: 4 }));

function salida(
  path: SalidaPosible['path'],
  colores: SalidaPosible['colores'],
  nuevo = 'IV V I',
): SalidaPosible {
  const steps = pasos(nuevo).map((p) => ({ ...p, move: null }));
  return {
    path,
    secciones: [
      {
        name: 'Lo que llevas',
        yours: true,
        steps: pasos('I vi').map((p) => ({ ...p, move: null })),
      },
      { name: 'Sigue', yours: false, steps },
    ],
    nombre: 'x',
    que: 'x',
    colores,
  };
}

describe('el rumbo', () => {
  it('cada uno es el suyo y decide el kind', () => {
    for (const id of RUMBO_IDS) {
      expect(RUMBOS[id].id).toBe(id);
    }
    expect(kindDelRumbo('seguir')).toBe('continuar');
    expect(kindDelRumbo('otro-final')).toBe('retocar');
    expect(esRumbo('mas-lenta')).toBe(true);
    expect(esRumbo('toString')).toBe(false);
    expect(esRumbo(null)).toBe(false);
  });

  it('se cumple por camino, color o lo que se añade', () => {
    const tuyos = pasos('I vi');
    const de = (id: (typeof RUMBO_IDS)[number], s: SalidaPosible) => RUMBOS[id].cumple(s, tuyos);
    expect(de('seguir', salida('seguir', []))).toBe(true);
    expect(de('seguir', salida('contraste', []))).toBe(false);
    expect(de('que-cierre', salida('seguir', ['cierra']))).toBe(true);
    expect(de('abierto', salida('seguir', ['abierto']))).toBe(true);
    expect(de('mas-largo', salida('seguir', []))).toBe(true);
    expect(de('mas-largo', salida('seguir', [], 'I'))).toBe(false);
    expect(de('contraste', salida('contraste', []))).toBe(true);
    expect(de('estribillo-que-levante', salida('seguir', ['aclara']))).toBe(true);
    expect(de('estribillo-que-levante', salida('seguir', ['tension']))).toBe(true);
    expect(de('estribillo-que-levante', salida('seguir', ['cierra']))).toBe(false);
    expect(de('otro-final', salida('otro-final', []))).toBe(true);
    expect(de('rearmonizar', salida('rearmonizar', []))).toBe(true);
    expect(de('mas-lenta', salida('estirar', ['mas-lento']))).toBe(true);
    expect(de('mas-movida', salida('estirar', ['mas-rapido']))).toBe(true);
  });
});
