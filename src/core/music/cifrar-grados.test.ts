import { describe, expect, it } from 'vitest';

import { cifrarGrados } from './cifrar-grados';

const DO_MAYOR = { tonic: 0, mode: 'major' } as const;
const LA_MENOR = { tonic: 9, mode: 'minor' } as const;
const DO_SOSTENIDO_MENOR = { tonic: 1, mode: 'minor' } as const;

describe('los grados, con su acorde al lado', () => {
  it('el V de una menor dice cuál es, que es lo que faltaba', () => {
    // Lo que contestó el modelo de casa: bien en grados, sin decir que es G#.
    expect(cifrarGrados('El V es mayor porque es la dominante.', DO_SOSTENIDO_MENOR)).toBe(
      'El V (G#) es mayor porque es la dominante.',
    );
  });

  it('una lista de grados lleva cada uno el suyo', () => {
    expect(cifrarGrados('Van bien i, ii°, III y VI.', LA_MENOR)).toBe(
      'Van bien i (Am), ii° (Bdim), III (C) y VI (F).',
    );
  });

  it('una fórmula lleva la cadena entera detrás', () => {
    expect(cifrarGrados('Un ii–V–I suena a casa.', DO_MAYOR)).toBe(
      'Un ii–V–I (Dm–G–C) suena a casa.',
    );
    expect(cifrarGrados('Del IV → V.', DO_MAYOR)).toBe('Del IV → V (F–G).');
  });

  it('la séptima solo la de la dominante, y las secundarias también', () => {
    expect(cifrarGrados('El V7 y el V/V.', DO_MAYOR)).toBe('El V7 (G7) y el V/V (D).');
    expect(cifrarGrados('Un ii7 suave.', DO_MAYOR)).toBe('Un ii7 suave.');
  });

  it('lo que la frase ya dice no se repite', () => {
    expect(cifrarGrados('El vii°, el Bdim, es inestable.', DO_MAYOR)).toBe(
      'El vii°, el Bdim, es inestable.',
    );
    // En otra frase sí, que es otra explicación.
    expect(cifrarGrados('El Bdim tensa. El vii° también.', DO_MAYOR)).toBe(
      'El Bdim tensa. El vii° (Bdim) también.',
    );
  });

  it('ni dentro ni delante de un paréntesis, ni el verbo «vi», ni un grado que no es de aquí', () => {
    expect(cifrarGrados('La dominante (V) tira.', DO_MAYOR)).toBe('La dominante (V) tira.');
    expect(cifrarGrados('El V (la dominante) tira.', DO_MAYOR)).toBe('El V (la dominante) tira.');
    expect(cifrarGrados('Lo vi claro: el vi es relativo.', DO_MAYOR)).toBe(
      'Lo vi claro: el vi (Am) es relativo.',
    );
    // En mayor no hay ii°: se deja como está.
    expect(cifrarGrados('Un ii° raro.', DO_MAYOR)).toBe('Un ii° raro.');
  });

  it('sin punto al final también', () => {
    expect(cifrarGrados('Prueba el IV', DO_MAYOR)).toBe('Prueba el IV (F)');
  });

  it('en una frase de otra tonalidad no se cifra: sus grados son de aquella', () => {
    // «En C menor, un ii–V–i» en Do mayor salía con (Dm–G), y el ii de Do menor es Ddim.
    expect(cifrarGrados('En C menor, un ii–V–i típico.', DO_MAYOR)).toBe(
      'En C menor, un ii–V–i típico.',
    );
    expect(cifrarGrados('En Do menor el V tira. En Do mayor el V también.', DO_MAYOR)).toBe(
      'En Do menor el V tira. En Do mayor el V (G) también.',
    );
    expect(cifrarGrados('En Si bemol mayor el IV es otro.', DO_MAYOR)).toBe(
      'En Si bemol mayor el IV es otro.',
    );
    expect(cifrarGrados('En F# menor el i suena.', LA_MENOR)).toBe('En F# menor el i suena.');
    expect(cifrarGrados('En Ab mayor el I.', DO_MAYOR)).toBe('En Ab mayor el I.');
  });

  it('un texto sin grados, igual', () => {
    expect(cifrarGrados('Toca despacio.', DO_MAYOR)).toBe('Toca despacio.');
  });
});
