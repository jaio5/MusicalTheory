import { describe, expect, it } from 'vitest';

import { MAX_OFFSET, offsetMasGrave, pitchClassFromName } from '@core/music';

import { offsetMasAgudo, TECHO_DE_LA_GUITARRA } from './techo-del-punteo';

import { alterada } from './use-teclas-del-lienzo';

/** Más y menos alteran medio tono, sin salirse de la guitarra. */
describe('Alterar la nota con más y menos', () => {
  const DO = pitchClassFromName('C');
  const suelo = offsetMasGrave(DO);

  it('medio tono arriba y abajo', () => {
    expect(alterada(0, '+', DO)).toBe(1);
    expect(alterada(0, '-', DO)).toBe(-1);
  });

  it('menos se para en el Mi2', () => {
    expect(alterada(suelo, '-', DO)).toBe(suelo);
    // Con la sexta en Re se baja dos semitonos más, hasta ella (adr/0257).
    expect(alterada(suelo, '-', DO, 38)).toBe(suelo - 1);
    expect(alterada(suelo - 2, '-', DO, 38)).toBe(suelo - 2);
  });

  it('una nota que ya estaba por debajo no baja, y tampoco sube de golpe', () => {
    expect(alterada(suelo - 3, '-', DO)).toBe(suelo - 3);
  });

  it('más se para en el Re6, que en Si cae por debajo del techo del modelo', () => {
    const si = pitchClassFromName('B');
    const re6 = offsetMasAgudo(si);

    // La tónica de Si cae en el 71: el Re6 son quince semitonos por encima.
    expect(TECHO_DE_LA_GUITARRA).toBe(86);
    expect(re6).toBe(15);
    expect(alterada(re6, '+', si)).toBe(re6);
    expect(alterada(re6 + 4, '+', si)).toBe(re6 + 4);
  });

  it('en Do manda el techo del modelo, que llega antes', () => {
    expect(offsetMasAgudo(DO)).toBe(MAX_OFFSET);
    expect(alterada(MAX_OFFSET, '+', DO)).toBe(MAX_OFFSET);
  });
});
