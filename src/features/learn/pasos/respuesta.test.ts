import { describe, expect, it } from 'vitest';

import {
  earExercises,
  findUnit,
  leccionesDeLaUnidad,
  type Ejercicio,
  type Paso,
} from '@core/music';

import {
  estaLista,
  laBuena,
  loQueFalta,
  negrasDe,
  partirLaIdea,
  porqueDe,
  tituloDelAcierto,
  tituloDelPaso,
} from './respuesta';

const elegir: Ejercicio = {
  tipo: 'elegir',
  enunciado: '¿Qué viene después de C?',
  opciones: [
    { text: 'D', correct: true },
    { text: 'E', correct: false },
  ],
  porque: 'Después de C va D.',
};

const oido = earExercises('degree', 0, 'major')[0]!;

const DE_TODOS: Readonly<Record<Ejercicio['tipo'], Ejercicio>> = {
  elegir,
  'leer-pentagrama': {
    ...elegir,
    tipo: 'leer-pentagrama',
    pentagrama: { clave: 'sol', notas: [] } as never,
  },
  'escuchar-y-elegir': { tipo: 'escuchar-y-elegir', oido },
  'verdadero-o-falso': {
    tipo: 'verdadero-o-falso',
    enunciado: '¿Qué viene después de C?',
    propuesta: 'E',
    verdadera: false,
    porque: 'Después de C va D.',
  },
  ordenar: { tipo: 'ordenar', enunciado: 'Ordena', fichas: ['C', 'D', 'E'], porque: 'Sube.' },
  emparejar: {
    tipo: 'emparejar',
    enunciado: 'Une',
    parejas: [
      { izquierda: 'I', derecha: 'C' },
      { izquierda: 'V', derecha: 'G' },
    ],
    porque: 'Grados.',
  },
  'dictado-ritmico': {
    tipo: 'dictado-ritmico',
    enunciado: 'Escribe',
    oido,
    ritmo: ['negra', 'blanca', 'negra'],
    fichas: ['negra', 'blanca'],
    compuesto: false,
    porque: 'Así.',
  },
  'marcar-mastil': {
    tipo: 'marcar-mastil',
    enunciado: 'Marca',
    notas: [0, 4],
    nombres: ['C', 'E'],
    porque: 'C y E.',
  },
  tocar: { tipo: 'tocar', enunciado: 'Toca', que: { escala: 'major' }, desde: 0, hasta: 4 },
  cantar: {
    tipo: 'cantar',
    enunciado: 'Canta',
    referencia: 60,
    objetivo: 64,
    nombre: 'E',
    toleranciaCents: 50,
    porque: 'Una tercera.',
  },
};

describe('lo que la lección necesita de cada ejercicio', () => {
  it('el ritmo mide lo que suman sus figuras, en negras', () => {
    expect(negrasDe(['negra', 'blanca', 'negra'])).toBe(4);
    expect(negrasDe(['tresCorcheas', 'negraConPuntillo'])).toBe(3);
  });

  it('el título del paso es su enunciado, o la pregunta de oído, o la primera frase de la idea', () => {
    const tarjeta: Paso = { clase: 'tarjeta', id: 't', texto: 'Una idea. Y lo demás.' };
    expect(tituloDelPaso(tarjeta)).toBe('Una idea.');
    const deOido: Paso = {
      clase: 'ejercicio',
      id: 'o',
      origen: null,
      ejercicio: DE_TODOS['escuchar-y-elegir'],
    };
    expect(tituloDelPaso(deOido)).toBe(oido.prompt);
    expect(tituloDelPaso({ clase: 'ejercicio', id: 'e', origen: null, ejercicio: elegir })).toBe(
      elegir.enunciado,
    );
  });

  /**
   * Por el punto y seguido, no por los dos puntos: «van en el mismo orden: Do, Re,
   * Mi» es una frase, y partida ahí dejaba debajo una lista suelta.
   */
  it('parte la idea por la primera frase, no por los dos puntos', () => {
    expect(partirLaIdea('Las notas son siete: Do, Re y Mi. Después de Si vuelve Do.')).toEqual({
      titulo: 'Las notas son siete: Do, Re y Mi.',
      resto: 'Después de Si vuelve Do.',
    });
    expect(partirLaIdea('Oír el pulso y contar las partes')).toEqual({
      titulo: 'Oír el pulso y contar las partes',
      resto: '',
    });
    // Un punto que no acaba frase —una abreviatura seguida de minúscula— no parte.
    expect(partirLaIdea('Vale 2 p. ej. en un compás').resto).toBe('');
  });

  it('está lista cuando hay algo que comprobar, y entera donde se construye', () => {
    expect(estaLista(elegir, null)).toBe(false);
    expect(estaLista(elegir, { tipo: 'opcion', texto: 'D' })).toBe(true);
    expect(estaLista(DE_TODOS.ordenar, { tipo: 'orden', fichas: ['C'] })).toBe(false);
    expect(estaLista(DE_TODOS.ordenar, { tipo: 'orden', fichas: ['C', 'E', 'D'] })).toBe(true);
    expect(estaLista(elegir, { tipo: 'orden', fichas: ['C', 'E'] })).toBe(false);
    expect(estaLista(DE_TODOS.emparejar, { tipo: 'parejas', parejas: { I: 'G' } })).toBe(false);
    expect(estaLista(DE_TODOS.emparejar, { tipo: 'parejas', parejas: { I: 'G', V: 'C' } })).toBe(
      true,
    );
    expect(estaLista(elegir, { tipo: 'parejas', parejas: {} })).toBe(false);
    expect(estaLista(DE_TODOS['dictado-ritmico'], { tipo: 'ritmo', celdas: ['blanca'] })).toBe(
      false,
    );
    expect(
      estaLista(DE_TODOS['dictado-ritmico'], { tipo: 'ritmo', celdas: ['blanca', 'blanca'] }),
    ).toBe(true);
    expect(estaLista(elegir, { tipo: 'ritmo', celdas: ['blanca', 'blanca'] })).toBe(false);
    expect(estaLista(DE_TODOS['marcar-mastil'], { tipo: 'mastil', notas: [] })).toBe(false);
    expect(estaLista(DE_TODOS['marcar-mastil'], { tipo: 'mastil', notas: [3] })).toBe(true);
  });

  it('lo que falta se dice según lo que hay que hacer', () => {
    expect(loQueFalta(DE_TODOS.ordenar)).toMatch(/fichas/);
    expect(loQueFalta(DE_TODOS.emparejar)).toMatch(/parejas/);
    expect(loQueFalta(DE_TODOS['dictado-ritmico'])).toMatch(/compás/);
    expect(loQueFalta(DE_TODOS['marcar-mastil'])).toMatch(/mástil/);
    expect(loQueFalta(elegir)).toBe('Elige una respuesta primero.');
  });

  it('la buena se escribe para la hoja, en la notación elegida', () => {
    const buenas = Object.fromEntries(
      Object.entries(DE_TODOS).map(([tipo, ejercicio]) => [tipo, laBuena(ejercicio, 'latina')]),
    );
    expect(buenas).toMatchObject({
      elegir: 'Re',
      'leer-pentagrama': 'Re',
      'verdadero-o-falso': 'Falso',
      ordenar: 'Do, Re, Mi',
      emparejar: 'I: Do; V: Sol',
      'dictado-ritmico': 'negra · blanca · negra',
      'marcar-mastil': 'Do, Mi',
      cantar: 'Mi',
      tocar: 'Tocar el tramo entero',
    });
    expect(buenas['escuchar-y-elegir']).toBeTruthy();
    expect(
      laBuena({ ...DE_TODOS['verdadero-o-falso'], verdadera: true } as Ejercicio, 'latina'),
    ).toBe('Verdadero');
  });

  it('el porqué sale de su ejercicio; tocar no lo trae', () => {
    expect(porqueDe(elegir, 'latina')).toBe('Después de Do va Re.');
    expect(porqueDe(DE_TODOS['escuchar-y-elegir'], 'anglosajona')).toBe(oido.why);
    expect(porqueDe(DE_TODOS.tocar, 'latina')).toBeUndefined();
  });

  it('el acierto rota, dice lo de su tipo, y celebra a las cinco y a las diez', () => {
    expect(tituloDelAcierto(elegir, 1)).toBe('Eso es.');
    expect(tituloDelAcierto(elegir, 2)).toBe('Exacto.');
    expect(tituloDelAcierto(DE_TODOS['escuchar-y-elegir'], 1)).toBe('Bien oído.');
    expect(tituloDelAcierto(DE_TODOS['leer-pentagrama'], 1)).toBe('Así se lee.');
    expect(tituloDelAcierto(DE_TODOS.tocar, 1)).toBe('Sonó limpio.');
    expect(tituloDelAcierto(elegir, 5)).toBe('¡Así!');
    expect(tituloDelAcierto(elegir, 10)).toBe('Diez sin fallar.');
  });

  // Que las lecciones de verdad dan títulos que se leen: ninguno vacío.
  it('todos los pasos de una unidad tienen título', () => {
    const unidad = findUnit('e1-notas')!.unit;
    for (const leccion of leccionesDeLaUnidad(unidad, 0, 'major')) {
      for (const paso of leccion.pasos) {
        expect(tituloDelPaso(paso).length).toBeGreaterThan(3);
      }
    }
  });
});
