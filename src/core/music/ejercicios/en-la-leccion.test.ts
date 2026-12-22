import { describe, expect, it } from 'vitest';

import type { EarExercise } from '../ear';
import { earExercises } from '../ear';

import { cantarElIntervalo, dictadoConstruido, fichasBarajadas, verdaderoOFalso } from './derivar';
import {
  avanceDeLaLeccion,
  comprobar,
  empezarLeccion,
  leccionCompleta,
  leccionTerminada,
  loQuePide,
  otraCara,
  pasoActual,
  saltarLosQuePiden,
  seguir,
} from './en-la-leccion';
import type { Ejercicio, Paso, PasoDeEjercicio } from './tipos';

const opciones = [
  { text: 'Sol', correct: true },
  { text: 'Fa', correct: false },
  { text: 'Re', correct: false },
  { text: 'La', correct: false },
];

const OIDO: EarExercise = {
  degrees: [{ notes: [1] }, { notes: [3] }],
  beats: 2,
  reference: 0,
  prompt: '¿Qué intervalo?',
  choices: [
    { text: 'Tercera mayor', correct: true },
    { text: 'Tercera menor', correct: false },
  ],
  why: 'Dos tonos.',
};

function ejercicio(id: string, e: Ejercicio): PasoDeEjercicio {
  return { clase: 'ejercicio', id, origen: { unitId: 'e1-notas', index: 0 }, ejercicio: e };
}

const ELEGIR = ejercicio('a', { tipo: 'elegir', enunciado: '¿?', opciones, porque: 'Porque.' });
const TARJETA: Paso = { clase: 'tarjeta', id: 't', texto: 'Una idea.' };
const TOCAR = ejercicio('b', {
  tipo: 'tocar',
  enunciado: 'Toca',
  que: { escala: 'major' },
  desde: 0,
  hasta: 4,
});
const OIR = ejercicio('c', { tipo: 'escuchar-y-elegir', oido: OIDO });

describe('hacer una lección', () => {
  it('una tarjeta se lee y se sigue; un acierto sale y cuenta a la primera', () => {
    let estado = empezarLeccion({ pasos: [TARJETA, ELEGIR] });
    expect(pasoActual(estado)).toBe(TARJETA);
    expect(avanceDeLaLeccion(estado)).toBe(0);
    estado = seguir(estado, false); // una tarjeta no se falla
    expect(pasoActual(estado)).toBe(ELEGIR);
    estado = seguir(estado, true);
    expect(leccionTerminada(estado)).toBe(true);
    expect(leccionCompleta(estado)).toBe(true);
    expect(estado.aLaPrimera).toBe(1);
    expect(estado.seguidas).toBe(1);
    expect(avanceDeLaLeccion(estado)).toBe(1);
    expect(pasoActual(estado)).toBeNull();
    // Terminada, seguir no hace nada.
    expect(seguir(estado)).toBe(estado);
  });

  it('lo fallado vuelve al final con otra cara, y la lección acaba al acertarlo', () => {
    let estado = empezarLeccion({ pasos: [ELEGIR, OIR] });
    estado = seguir(estado, false);
    expect(estado.seguidas).toBe(0);
    expect(estado.fallados).toEqual(['a']);
    expect(estado.cola.map((paso) => paso.id)).toEqual(['c', 'a']);
    expect(avanceDeLaLeccion(estado)).toBe(0);
    estado = seguir(estado, true);
    // Vuelve a fallarla: no se apunta dos veces, y vuelve otra vez.
    estado = seguir(estado, false);
    expect(estado.fallados).toEqual(['a']);
    expect(estado.vueltas).toEqual({ a: 2 });
    estado = seguir(estado, true);
    expect(leccionTerminada(estado)).toBe(true);
    // A la primera solo la que no se falló.
    expect(estado.aLaPrimera).toBe(1);
    expect(estado.hechos).toBe(2);
  });

  it('sin volver, como en el simulacro, lo fallado se apunta y no se repite', () => {
    let estado = empezarLeccion({ pasos: [ELEGIR, OIR] }, { sinVolver: true });
    estado = seguir(estado, false);
    expect(estado.fallados).toEqual(['a']);
    expect(estado.cola.map((paso) => paso.id)).toEqual(['c']);
    expect(estado.hechos).toBe(1);
    expect(estado.seguidas).toBe(0);
    estado = seguir(estado, true);
    expect(leccionTerminada(estado)).toBe(true);
    expect(estado.aLaPrimera).toBe(1);
    expect(estado.vueltas).toEqual({});
    // De partida, vuelve: es la lección.
    expect(empezarLeccion({ pasos: [ELEGIR] }).sinVolver).toBeUndefined();
  });

  it('al primer fallo, como en el reto de la unidad, se acaba ahí', () => {
    let estado = empezarLeccion({ pasos: [ELEGIR, OIR] }, { alPrimerFallo: true });
    estado = seguir(estado, true);
    expect(estado.cola.map((paso) => paso.id)).toEqual(['c']);
    estado = seguir(estado, false);
    expect(leccionTerminada(estado)).toBe(true);
    expect(estado.fallados).toEqual(['c']);
    expect(estado.aLaPrimera).toBe(1);
    expect(estado.hechos).toBe(1);
    expect(estado.seguidas).toBe(0);
    expect(empezarLeccion({ pasos: [ELEGIR] }).alPrimerFallo).toBeUndefined();
  });

  it('«Ahora sin guitarra» quita lo que queda de tocar y deja la lección pendiente', () => {
    const cantar = ejercicio('d', {
      tipo: 'cantar',
      enunciado: 'Canta',
      referencia: 60,
      objetivo: 64,
      nombre: 'E',
      toleranciaCents: 50,
      porque: '.',
    });
    let estado = empezarLeccion({ pasos: [ELEGIR, TOCAR, cantar, OIR] });
    estado = saltarLosQuePiden(estado, 'guitarra');
    expect(estado.cola.map((paso) => paso.id)).toEqual(['a', 'c']);
    expect(estado.saltados).toBe(2);
    estado = saltarLosQuePiden(estado, 'sonido');
    expect(estado.cola.map((paso) => paso.id)).toEqual(['a']);
    estado = seguir(estado, true);
    expect(leccionTerminada(estado)).toBe(true);
    expect(leccionCompleta(estado)).toBe(false);
  });

  it('una lista vacía está hecha', () => {
    const estado = empezarLeccion({ pasos: [] });
    expect(avanceDeLaLeccion(estado)).toBe(1);
    expect(leccionTerminada(estado)).toBe(true);
  });
});

describe('lo que pide cada paso', () => {
  it('las tarjetas y lo escrito, nada; el oído, sonido; tocar, guitarra; cantar, micro', () => {
    expect(loQuePide(TARJETA)).toBe('nada');
    expect(loQuePide(ELEGIR)).toBe('nada');
    expect(loQuePide(OIR)).toBe('sonido');
    expect(loQuePide(TOCAR)).toBe('guitarra');
    const dictado = dictadoConstruido(
      { unitId: 'e1-oido-ritmo', index: 0 },
      earExercises('rhythm', 0, 'major')[0]!,
    )!;
    expect(loQuePide(dictado)).toBe('sonido');
    expect(loQuePide(verdaderoOFalso({ unitId: 'x', index: 0 }, OIDO, OIDO))).toBe('sonido');
    expect(loQuePide(verdaderoOFalso({ unitId: 'x', index: 0 }, OIDO))).toBe('nada');
    expect(loQuePide(cantarElIntervalo(OIDO, 0, 'major', 'k')!)).toBe('micro');
  });
});

describe('la otra cara', () => {
  it('baraja las opciones de elegir, de leer y de oír, y deja igual lo demás', () => {
    const elegir = otraCara(ELEGIR.ejercicio, 'x|1');
    expect(
      elegir.tipo === 'elegir' && [...elegir.opciones].sort((a, b) => a.text.localeCompare(b.text)),
    ).toEqual([...opciones].sort((a, b) => a.text.localeCompare(b.text)));
    const leer: Ejercicio = {
      tipo: 'leer-pentagrama',
      enunciado: '¿?',
      pentagrama: { clave: 'sol', notas: [] },
      opciones,
      porque: '.',
    };
    expect(otraCara(leer, 'y').tipo).toBe('leer-pentagrama');
    const oir = otraCara(OIR.ejercicio, 'z');
    expect(oir.tipo === 'escuchar-y-elegir' && oir.oido.choices).toHaveLength(2);
    expect(otraCara(TOCAR.ejercicio, 'w')).toBe(TOCAR.ejercicio);
  });
});

describe('comprobar', () => {
  it('elegir, leer y oír se contestan por el texto de la opción', () => {
    expect(comprobar(ELEGIR.ejercicio, { tipo: 'opcion', texto: 'Sol' })).toBe(true);
    expect(comprobar(ELEGIR.ejercicio, { tipo: 'opcion', texto: 'Fa' })).toBe(false);
    expect(comprobar(ELEGIR.ejercicio, { tipo: 'verdadero-o-falso', dice: true })).toBe(false);
    const leer: Ejercicio = {
      tipo: 'leer-pentagrama',
      enunciado: '¿?',
      pentagrama: { clave: 'fa', notas: [] },
      opciones,
      porque: '.',
    };
    expect(comprobar(leer, { tipo: 'opcion', texto: 'Sol' })).toBe(true);
    expect(comprobar(OIR.ejercicio, { tipo: 'opcion', texto: 'Tercera mayor' })).toBe(true);
    expect(comprobar(OIR.ejercicio, { tipo: 'opcion', texto: 'Tercera menor' })).toBe(false);
    expect(comprobar(OIR.ejercicio, { tipo: 'del-micro', acierto: true })).toBe(false);
  });

  it('verdadero o falso, ordenar, emparejar, el dictado y el mástil', () => {
    const vf = verdaderoOFalso(
      { unitId: 'e1-notas', index: 1 },
      { prompt: '¿?', choices: opciones, why: '.' },
    );
    if (vf.ejercicio.tipo !== 'verdadero-o-falso') throw new Error();
    expect(
      comprobar(vf.ejercicio, { tipo: 'verdadero-o-falso', dice: vf.ejercicio.verdadera }),
    ).toBe(true);
    expect(
      comprobar(vf.ejercicio, { tipo: 'verdadero-o-falso', dice: !vf.ejercicio.verdadera }),
    ).toBe(false);

    const ordenar: Ejercicio = {
      tipo: 'ordenar',
      enunciado: '',
      fichas: ['C', 'D', 'E'],
      porque: '',
    };
    expect(comprobar(ordenar, { tipo: 'orden', fichas: ['C', 'D', 'E'] })).toBe(true);
    expect(comprobar(ordenar, { tipo: 'orden', fichas: ['D', 'C', 'E'] })).toBe(false);
    expect(comprobar(ordenar, { tipo: 'orden', fichas: ['C', 'D'] })).toBe(false);

    const emparejar: Ejercicio = {
      tipo: 'emparejar',
      enunciado: '',
      parejas: [
        { izquierda: 'I', derecha: 'C' },
        { izquierda: 'V', derecha: 'G' },
      ],
      porque: '',
    };
    expect(comprobar(emparejar, { tipo: 'parejas', parejas: { I: 'C', V: 'G' } })).toBe(true);
    expect(comprobar(emparejar, { tipo: 'parejas', parejas: { I: 'G', V: 'C' } })).toBe(false);
    expect(comprobar(emparejar, { tipo: 'parejas', parejas: { I: 'C' } })).toBe(false);
    expect(comprobar(emparejar, { tipo: 'orden', fichas: [] })).toBe(false);

    const dictado = dictadoConstruido(
      { unitId: 'e1-oido-ritmo', index: 0 },
      earExercises('rhythm', 0, 'major')[0]!,
    )!;
    if (dictado.ejercicio.tipo !== 'dictado-ritmico') throw new Error();
    expect(comprobar(dictado.ejercicio, { tipo: 'ritmo', celdas: dictado.ejercicio.ritmo })).toBe(
      true,
    );
    expect(comprobar(dictado.ejercicio, { tipo: 'ritmo', celdas: ['blanca', 'blanca'] })).toBe(
      false,
    );
    expect(comprobar(dictado.ejercicio, { tipo: 'opcion', texto: '' })).toBe(false);

    const mastil: Ejercicio = {
      tipo: 'marcar-mastil',
      enunciado: '',
      notas: [0, 4, 7],
      nombres: [],
      porque: '',
    };
    expect(comprobar(mastil, { tipo: 'mastil', notas: [7, 4, 0, 0] })).toBe(true);
    expect(comprobar(mastil, { tipo: 'mastil', notas: [0, 4] })).toBe(false);
    expect(comprobar(mastil, { tipo: 'mastil', notas: [0, 4, 7, 11] })).toBe(false);
    expect(comprobar(mastil, { tipo: 'opcion', texto: '' })).toBe(false);
  });

  it('tocar y cantar los juzga el micro', () => {
    expect(comprobar(TOCAR.ejercicio, { tipo: 'del-micro', acierto: true })).toBe(true);
    expect(comprobar(TOCAR.ejercicio, { tipo: 'del-micro', acierto: false })).toBe(false);
    expect(comprobar(TOCAR.ejercicio, { tipo: 'opcion', texto: '' })).toBe(false);
  });
});

describe('lo derivado', () => {
  it('verdadero o falso propone la buena o una mala, siempre la misma para la misma pregunta', () => {
    const propuestas = new Set<boolean>();
    for (let index = 0; index < 20; index += 1) {
      const paso = verdaderoOFalso(
        { unitId: 'e1-grados', index },
        { prompt: '¿?', choices: opciones, why: 'Así.' },
      );
      if (paso.ejercicio.tipo !== 'verdadero-o-falso') throw new Error();
      propuestas.add(paso.ejercicio.verdadera);
      const buena = opciones.find((o) => o.correct)!.text;
      expect(paso.ejercicio.propuesta === buena).toBe(paso.ejercicio.verdadera);
      if (!paso.ejercicio.verdadera) {
        expect(paso.ejercicio.porque).toContain(`«${buena}»`);
      }
      expect(
        verdaderoOFalso(
          { unitId: 'e1-grados', index },
          { prompt: '¿?', choices: opciones, why: 'Así.' },
        ),
      ).toEqual(paso);
    }
    expect(propuestas).toEqual(new Set([true, false]));
    // Con una sola opción, solo puede proponer la buena.
    const sola = verdaderoOFalso(
      { unitId: 'x', index: 3 },
      { prompt: '¿?', choices: [opciones[0]!], why: '.' },
    );
    expect(sola.ejercicio.tipo === 'verdadero-o-falso' && sola.ejercicio.verdadera).toBe(true);
  });

  it('el dictado construido solo sale de un dictado, y en 6/8 ofrece las fichas del compuesto', () => {
    expect(dictadoConstruido({ unitId: 'x', index: 0 }, OIDO)).toBeNull();
    const sincopas = earExercises('syncopation', 0, 'major');
    const compuestos = sincopas
      .map((oido, index) => dictadoConstruido({ unitId: 'e2-oido-sincopa', index }, oido)!)
      .filter((paso) => paso.ejercicio.tipo === 'dictado-ritmico' && paso.ejercicio.compuesto);
    expect(compuestos.length).toBeGreaterThan(0);
    for (const paso of compuestos) {
      if (paso.ejercicio.tipo !== 'dictado-ritmico') throw new Error();
      expect(paso.ejercicio.fichas).toContain('negraConPuntillo');
      for (const celda of paso.ejercicio.ritmo) {
        expect(paso.ejercicio.fichas).toContain(celda);
      }
    }
  });

  it('cantar sale de un intervalo melódico, no de uno armónico, con la tónica en una altura cantable', () => {
    const armonico: EarExercise = { ...OIDO, degrees: [{ notes: [1, 3] }] };
    expect(cantarElIntervalo(armonico, 0, 'major', 'k')).toBeNull();
    const deAcorde: EarExercise = { ...OIDO, degrees: ['I', { notes: [3] }] };
    expect(cantarElIntervalo(deAcorde, 0, 'major', 'k')).toBeNull();
    const enDo = cantarElIntervalo(OIDO, 0, 'major', 'k')!;
    expect(enDo.ejercicio).toMatchObject({
      tipo: 'cantar',
      referencia: 60,
      objetivo: 64,
      nombre: 'E',
    });
    expect(enDo.origen).toBeNull();
    // En La la tónica baja una octava: La3, no La4.
    const enLa = cantarElIntervalo(
      { ...OIDO, degrees: [{ notes: [1] }, { notes: [8] }] },
      9,
      'minor',
      'k',
    )!;
    expect(enLa.ejercicio).toMatchObject({ referencia: 57, objetivo: 69, nombre: 'A' });
  });

  it('las fichas de ordenar se enseñan barajadas y nunca en orden', () => {
    for (const fichas of [['C', 'D'], ['C', 'D', 'E', 'F', 'G', 'A', 'B'], ['C']]) {
      const ordenar = { tipo: 'ordenar' as const, enunciado: '', fichas, porque: '' };
      for (const sal of ['', 'a', 'b', 'c', 'd']) {
        const barajadas = fichasBarajadas(ordenar, sal);
        expect([...barajadas].sort()).toEqual([...fichas].sort());
        if (fichas.length > 1) {
          expect(barajadas).not.toEqual(fichas);
        }
      }
    }
  });
});
