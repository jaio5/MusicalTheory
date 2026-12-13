import { describe, expect, it } from 'vitest';

import { enNotacion, esNotacion, NOTACION_DE_PARTIDA, NOTACIONES, nombreDeNota } from './notacion';
import { spelledNote } from './spelling';

describe('nombreDeNota', () => {
  it('en C-D-E, como la escribe el dominio', () => {
    expect(nombreDeNota(spelledNote('F', 1), 'anglosajona')).toBe('F#');
    expect(nombreDeNota('Bbb', 'anglosajona')).toBe('Bbb');
  });

  it('en Do-Re-Mi, con las alteraciones como estaban', () => {
    expect(nombreDeNota(spelledNote('F', 1), 'latina')).toBe('Fa#');
    expect(nombreDeNota(spelledNote('B', -1), 'latina')).toBe('Sib');
    expect(nombreDeNota(spelledNote('G'), 'latina')).toBe('Sol');
    expect(nombreDeNota('F##', 'latina')).toBe('Fa##');
    // Lo que no es una nota no se toca.
    expect(nombreDeNota('?', 'latina')).toBe('?');
  });

  it('las dos notaciones, con su nombre, y la de partida es la de siempre', () => {
    expect(NOTACIONES.map((n) => n.nombre)).toEqual(['Do-Re-Mi', 'C-D-E']);
    expect(NOTACION_DE_PARTIDA).toBe('anglosajona');
    expect(esNotacion('latina')).toBe(true);
    expect(esNotacion('solfeo')).toBe(false);
  });
});

describe('enNotacion', () => {
  it('en C-D-E deja el texto como está', () => {
    const texto = 'En G mayor el V es D7.';
    expect(enNotacion(texto, 'anglosajona')).toBe(texto);
  });

  it('cambia las notas sueltas y las de los cifrados', () => {
    expect(enNotacion('En G mayor el V es D7, y el ii, Am7.', 'latina')).toBe(
      'En Sol mayor el V es Re7, y el ii, Lam7.',
    );
    expect(enNotacion('Bbmaj7, F#m, C/E, G7b9, Esus4, Ebdim y Caug.', 'latina')).toBe(
      'Sibmaj7, Fa#m, Do/Mi, Sol7b9, Misus4, Mibdim y Doaug.',
    );
    expect(enNotacion('C, D, E, F, G, A y B.', 'latina')).toBe('Do, Re, Mi, Fa, Sol, La y Si.');
    expect(enNotacion('(E-F) y C4.', 'latina')).toBe('(Mi-Fa) y Do4.');
  });

  it('no toca palabras que empiezan como una nota, ni los grados', () => {
    const texto = 'Cada acorde. Bien. Desde abajo. El bVII y el V/V. Do, Re, Mi. Abajo. Es así.';
    expect(enNotacion(texto, 'latina')).toBe(texto);
  });

  it('la «A» preposición se queda; la «A» nota cambia', () => {
    expect(enNotacion('A la dominante le sigue la tónica.', 'latina')).toBe(
      'A la dominante le sigue la tónica.',
    );
    expect(enNotacion('A mayor. A es la sexta. Sube a A.', 'latina')).toBe(
      'La mayor. La es la sexta. Sube a La.',
    );
    expect(enNotacion('A, B', 'latina')).toBe('La, Si');
  });

  it('lo que se dice dos veces se dice una: «Do (C)» es «Do»', () => {
    expect(enNotacion('Empieza en Do (C) y sube a Fa# (F#).', 'latina')).toBe(
      'Empieza en Do y sube a Fa#.',
    );
    // Y lo que no es lo mismo se queda.
    expect(enNotacion('Re (C)', 'latina')).toBe('Re (Do)');
  });
});
