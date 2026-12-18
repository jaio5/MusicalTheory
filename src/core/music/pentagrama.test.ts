import { describe, expect, it } from 'vitest';

import { keySignature } from './circle-of-fifths';
import { pitchClassFromName } from './notes';
import {
  describirPentagrama,
  LINEA_DE_LA_CLAVE,
  lugarDelPaso,
  mismaNotaEscrita,
  nombreConOctava,
  notaDelPaso,
  notaEnElTramo,
  notaEscritaArriba,
  pasoDeLaArmadura,
  pasoEnElPentagrama,
} from './pentagrama';
import { spelledNote } from './spelling';

const nota = (letter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B', octave: number, alter = 0) => ({
  letter,
  alter,
  octave,
});

describe('dónde cae una nota', () => {
  it('en clave de sol la primera línea es E4 y la segunda G4', () => {
    expect(pasoEnElPentagrama(nota('E', 4), 'sol')).toBe(0);
    expect(pasoEnElPentagrama(nota('G', 4), 'sol')).toBe(2);
    expect(pasoEnElPentagrama(nota('F', 5), 'sol')).toBe(8);
    // El Do central, en la primera adicional por debajo.
    expect(pasoEnElPentagrama(nota('C', 4), 'sol')).toBe(-2);
  });

  it('en clave de fa la primera línea es G2 y la cuarta F3', () => {
    expect(pasoEnElPentagrama(nota('G', 2), 'fa')).toBe(0);
    expect(pasoEnElPentagrama(nota('F', 3), 'fa')).toBe(6);
    // El Do central, en la primera adicional por encima.
    expect(pasoEnElPentagrama(nota('C', 4), 'fa')).toBe(10);
  });

  // La altura la da la letra, no lo que suena: Dob4 va donde el Do central.
  it('la alteración no mueve la nota de sitio', () => {
    expect(pasoEnElPentagrama(nota('C', 4, -1), 'sol')).toBe(-2);
    expect(pasoEnElPentagrama(nota('E', 4, 1), 'sol')).toBe(0);
  });
});

describe('colocar una nota en un tramo', () => {
  it('busca la octava en la que su letra cae en los siete pasos desde el que se pide', () => {
    // Encima de la quinta línea: Sol es G5 y Do ya es C6.
    expect(notaEnElTramo(spelledNote('G'), 'sol', 9)).toEqual(nota('G', 5));
    expect(notaEnElTramo(spelledNote('C', 1), 'sol', 9)).toEqual(nota('C', 6, 1));
    // Por debajo del pentagrama en clave de sol.
    expect(notaEnElTramo(spelledNote('E'), 'sol', -7)).toEqual(nota('E', 3));
    expect(notaEnElTramo(spelledNote('D'), 'sol', -7)).toEqual(nota('D', 4));
    // Dentro del de fa.
    expect(notaEnElTramo(spelledNote('F'), 'fa', 1)).toEqual(nota('F', 3));
  });

  it('cada letra cae dentro del tramo', () => {
    for (const letra of ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const) {
      for (const desde of [-7, -2, 1, 9]) {
        const paso = pasoEnElPentagrama(notaEnElTramo(spelledNote(letra), 'sol', desde), 'sol');
        expect(paso).toBeGreaterThanOrEqual(desde);
        expect(paso).toBeLessThan(desde + 7);
      }
    }
  });

  it('la de arriba cambia de octava al pasar por el Do', () => {
    // De A4 una tercera son dos letras arriba: C5.
    expect(notaEscritaArriba(nota('A', 4), spelledNote('C', 1), 2)).toEqual(nota('C', 5, 1));
    expect(notaEscritaArriba(nota('C', 4), spelledNote('E'), 2)).toEqual(nota('E', 4));
  });
});

describe('la armadura', () => {
  it('los sostenidos en clave de sol van en zigzag sin salirse: el Fa en la quinta línea', () => {
    const pasos = ['F', 'C', 'G', 'D', 'A', 'E', 'B'].map((letra) =>
      pasoDeLaArmadura(letra, 'sharp', 'sol'),
    );
    expect(pasos).toEqual([8, 5, 9, 6, 3, 7, 4]);
  });

  it('los bemoles empiezan por el Si de la tercera línea', () => {
    expect(pasoDeLaArmadura('B', 'flat', 'sol')).toBe(4);
    expect(pasoDeLaArmadura('F', 'flat', 'sol')).toBe(1);
  });

  it('en clave de fa va todo dos pasos más abajo: el Fa sigue en su línea', () => {
    expect(pasoDeLaArmadura('F', 'sharp', 'fa')).toBe(6);
    expect(pasoDeLaArmadura('B', 'flat', 'fa')).toBe(2);
  });

  it('una letra que no es nota no tiene sitio', () => {
    expect(() => pasoDeLaArmadura('H', 'sharp', 'sol')).toThrow(RangeError);
  });
});

describe('el sitio dicho con palabras', () => {
  it('dentro del pentagrama, líneas y espacios', () => {
    expect(lugarDelPaso(0)).toBe('en la primera línea');
    expect(lugarDelPaso(5)).toBe('en el tercer espacio');
    expect(lugarDelPaso(8)).toBe('en la quinta línea');
  });

  it('justo fuera, sin líneas adicionales', () => {
    expect(lugarDelPaso(-1)).toBe('debajo de la primera línea');
    expect(lugarDelPaso(9)).toBe('encima de la quinta línea');
  });

  it('con líneas adicionales, por arriba y por abajo', () => {
    expect(lugarDelPaso(-2)).toBe('en la primera línea adicional por debajo');
    expect(lugarDelPaso(-7)).toBe('debajo de la tercera línea adicional por debajo');
    expect(lugarDelPaso(10)).toBe('en la primera línea adicional por encima');
    expect(lugarDelPaso(13)).toBe('encima de la segunda línea adicional por encima');
  });
});

describe('el dibujo para quien no lo ve', () => {
  it('dice la clave y el sitio de la nota, nunca su nombre', () => {
    const dicho = describirPentagrama({ clave: 'sol', notas: [nota('F', 6, 1)] });

    expect(dicho).toBe(
      'Pentagrama en clave de sol. Una nota encima de la tercera línea adicional por encima, con sostenido.',
    );
    expect(dicho).not.toMatch(/\bFa\b|F#/);
  });

  it('cuenta la armadura sin decir la tonalidad', () => {
    expect(
      describirPentagrama({
        clave: 'fa',
        notas: [],
        armadura: keySignature(pitchClassFromName('C'), 'major'),
      }),
    ).toBe('Pentagrama en clave de fa, sin alteraciones en la armadura.');
    expect(
      describirPentagrama({
        clave: 'fa',
        notas: [],
        armadura: keySignature(pitchClassFromName('G'), 'major'),
      }),
    ).toBe('Pentagrama en clave de fa, con un sostenido en la armadura.');
    expect(
      describirPentagrama({
        clave: 'sol',
        notas: [],
        armadura: keySignature(pitchClassFromName('Eb'), 'major'),
      }),
    ).toBe('Pentagrama en clave de sol, con tres bemoles en la armadura.');
    expect(
      describirPentagrama({
        clave: 'sol',
        notas: [],
        armadura: keySignature(pitchClassFromName('E'), 'major'),
      }),
    ).toBe('Pentagrama en clave de sol, con cuatro sostenidos en la armadura.');
    expect(
      describirPentagrama({
        clave: 'sol',
        notas: [],
        armadura: keySignature(pitchClassFromName('F'), 'major'),
      }),
    ).toBe('Pentagrama en clave de sol, con un bemol en la armadura.');
  });

  it('varias notas, en orden y con sus alteraciones', () => {
    expect(
      describirPentagrama({
        clave: 'sol',
        notas: [nota('C', 4), nota('E', 4, -1), nota('G', 4, 2), nota('B', 4, -2)],
      }),
    ).toBe(
      'Pentagrama en clave de sol. Cuatro notas: la primera en la primera línea adicional por debajo; la segunda en la primera línea, con bemol; la tercera en la segunda línea, con doble sostenido; la cuarta en la tercera línea, con doble bemol.',
    );
  });
});

describe('las claves de do', () => {
  it('en do en tercera el Do central está en la tercera línea, y la primera es F3', () => {
    expect(pasoEnElPentagrama(nota('C', 4), 'do3')).toBe(4);
    expect(pasoEnElPentagrama(nota('F', 3), 'do3')).toBe(0);
    expect(pasoEnElPentagrama(nota('G', 4), 'do3')).toBe(8);
    expect(pasoEnElPentagrama(nota('D', 4), 'do3')).toBe(5);
  });

  it('do en primera y en segunda ponen el Do central en su línea, y fa en tercera, el Fa', () => {
    expect(pasoEnElPentagrama(nota('C', 4), 'do1')).toBe(0);
    expect(pasoEnElPentagrama(nota('C', 4), 'do2')).toBe(2);
    expect(pasoEnElPentagrama(nota('A', 3), 'do2')).toBe(0);
    expect(pasoEnElPentagrama(nota('F', 3), 'fa3')).toBe(4);
    expect(pasoEnElPentagrama(nota('B', 2), 'fa3')).toBe(0);
    for (const clave of ['do1', 'do2'] as const) {
      expect(notaDelPaso(LINEA_DE_LA_CLAVE[clave], clave)).toEqual(nota('C', 4));
    }
    expect(notaDelPaso(LINEA_DE_LA_CLAVE.fa3, 'fa3')).toEqual(nota('F', 3));
    expect(describirPentagrama({ clave: 'fa3', notas: [] })).toBe(
      'Pentagrama en clave de fa en tercera.',
    );
  });

  it('las tres claves del Profesional no llevan armadura: no se inventa dónde cae', () => {
    for (const clave of ['do1', 'do2', 'fa3'] as const) {
      expect(() => pasoDeLaArmadura('F', 'sharp', clave)).toThrow(RangeError);
    }
  });

  it('en do en cuarta el Do central está en la cuarta línea, y la primera es D3', () => {
    expect(pasoEnElPentagrama(nota('C', 4), 'do4')).toBe(6);
    expect(pasoEnElPentagrama(nota('D', 3), 'do4')).toBe(0);
    expect(pasoEnElPentagrama(nota('E', 4), 'do4')).toBe(8);
    expect(pasoEnElPentagrama(nota('A', 3), 'do4')).toBe(4);
  });

  it('cada clave se planta en su línea, y ahí cae la nota que le da nombre', () => {
    expect(notaDelPaso(LINEA_DE_LA_CLAVE.sol, 'sol')).toEqual(nota('G', 4));
    expect(notaDelPaso(LINEA_DE_LA_CLAVE.fa, 'fa')).toEqual(nota('F', 3));
    expect(notaDelPaso(LINEA_DE_LA_CLAVE.do3, 'do3')).toEqual(nota('C', 4));
    expect(notaDelPaso(LINEA_DE_LA_CLAVE.do4, 'do4')).toEqual(nota('C', 4));
  });

  it('leer un paso es lo contrario de colocar la nota, también por debajo', () => {
    for (const clave of ['sol', 'fa', 'do3', 'do4'] as const) {
      for (let paso = -6; paso <= 14; paso += 1) {
        expect(pasoEnElPentagrama(notaDelPaso(paso, clave), clave)).toBe(paso);
      }
    }
    expect(notaDelPaso(-1, 'do3', -1)).toEqual(nota('E', 3, -1));
  });

  it('en do en tercera la armadura es la de sol un paso más abajo', () => {
    expect(
      ['F', 'C', 'G', 'D', 'A', 'E', 'B'].map((l) => pasoDeLaArmadura(l, 'sharp', 'do3')),
    ).toEqual([7, 4, 8, 5, 2, 6, 3]);
    expect(pasoDeLaArmadura('B', 'flat', 'do3')).toBe(3);
  });

  it('en do en cuarta los sostenidos empiezan abajo, en la segunda línea, y los bemoles suben un paso', () => {
    expect(
      ['F', 'C', 'G', 'D', 'A', 'E', 'B'].map((l) => pasoDeLaArmadura(l, 'sharp', 'do4')),
    ).toEqual([2, 6, 3, 7, 4, 8, 5]);
    expect(
      ['B', 'E', 'A', 'D', 'G', 'C', 'F'].map((l) => pasoDeLaArmadura(l, 'flat', 'do4')),
    ).toEqual([5, 8, 4, 7, 3, 6, 2]);
    expect(() => pasoDeLaArmadura('H', 'sharp', 'do4')).toThrow(RangeError);
  });

  it('se dicen por su nombre entero', () => {
    expect(describirPentagrama({ clave: 'do3', notas: [nota('C', 4)] })).toBe(
      'Pentagrama en clave de do en tercera. Una nota en la tercera línea.',
    );
    expect(describirPentagrama({ clave: 'do4', notas: [] })).toBe(
      'Pentagrama en clave de do en cuarta.',
    );
  });

  it('una nota se escribe con su octava, y es la misma si coinciden letra, alteración y octava', () => {
    expect(nombreConOctava(nota('F', 3, 1), 'cientifica')).toBe('F#3');
    expect(nombreConOctava(nota('F', 3, 1), 'conservatorio')).toBe('F#2');
    expect(nombreConOctava(nota('B', 5, -2), 'cientifica')).toBe('Bbb5');
    expect(mismaNotaEscrita(nota('E', 4), nota('E', 4))).toBe(true);
    expect(mismaNotaEscrita(nota('E', 4), nota('F', 4, -1))).toBe(false);
    expect(mismaNotaEscrita(nota('E', 4), nota('E', 5))).toBe(false);
    expect(mismaNotaEscrita(nota('E', 4), nota('E', 4, 1))).toBe(false);
  });
});

describe('muchas notas a la vez', () => {
  it('ocho se cuentan con palabras, y de la novena en adelante con su número', () => {
    const notas = Array.from({ length: 9 }, () => nota('G', 4));
    expect(describirPentagrama({ clave: 'sol', notas: notas.slice(0, 8) })).toMatch(
      /Ocho notas: .*la octava en la segunda línea\.$/,
    );
    expect(describirPentagrama({ clave: 'sol', notas })).toMatch(
      /^Pentagrama en clave de sol\. 9 notas: .*la 9\.ª en la segunda línea\.$/,
    );
  });
});
