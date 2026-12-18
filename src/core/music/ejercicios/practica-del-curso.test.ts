import { describe, expect, it } from 'vitest';

import { COURSES, findUnit, type PracticaUnit, type QuePractica } from '../curriculum';
import { CELDAS, golpesDe } from '../ear';

import { lessonNotes } from '../lessons';

import { leccionesDeLaUnidad } from './generar';
import {
  gradosDelNivel,
  melodiaDelNivel,
  BPM_CON_SEMICORCHEAS,
  NIVELES_PRACTICOS,
  pasosDeLaPractica,
  ritmoDelNivel,
  type NivelPractico,
} from './practica-del-curso';
import { toleranciaDelPulso } from './practicos';
import { MOMENTOS, type Ejercicio } from './tipos';

/**
 * Las unidades prácticas, curso a curso (adr/0169): lo que se lee, se canta y se
 * escribe sale del nivel de su curso, y el nivel sube de un curso al siguiente.
 */

const CURSOS = Object.keys(NIVELES_PRACTICOS);
const NIVELES = Object.values(NIVELES_PRACTICOS);
const SALES = Array.from({ length: 40 }, (_, i) => `sal-${i}`);

const PRACTICAS: readonly PracticaUnit[] = COURSES.flatMap((course) =>
  course.units.filter((unit): unit is PracticaUnit => unit.kind === 'practica'),
);

function nivelDe(unit: PracticaUnit): NivelPractico {
  return NIVELES_PRACTICOS[findUnit(unit.id)!.course.id]!;
}

describe('los niveles', () => {
  it('hay uno por curso de Lenguaje, y toda práctica está en uno de ellos', () => {
    expect(CURSOS).toEqual([
      'elemental-1',
      'elemental-2',
      'elemental-3',
      'elemental-4',
      'profesional-1',
      'profesional-2',
    ]);
    for (const unit of PRACTICAS) {
      expect(nivelDe(unit), unit.id).toBeDefined();
    }
  });

  it('suben de curso en curso: tempo, compases, tonalidades, ámbito y lectura', () => {
    for (let i = 1; i < NIVELES.length; i += 1) {
      const antes = NIVELES[i - 1]!;
      const ahora = NIVELES[i]!;
      expect(ahora.ritmo.bpm).toBeGreaterThan(antes.ritmo.bpm);
      expect(ahora.ritmo.bpmCompuesto).toBeGreaterThan(antes.ritmo.bpmCompuesto);
      expect(ahora.ritmo.compases).toBeGreaterThanOrEqual(antes.ritmo.compases);
      expect(ahora.melodia.tonalidades.length).toBeGreaterThanOrEqual(
        antes.melodia.tonalidades.length,
      );
      expect(ahora.melodia.ambito).toBeGreaterThanOrEqual(antes.melodia.ambito);
      expect(ahora.melodia.salto).toBeGreaterThanOrEqual(antes.melodia.salto);
      expect(ahora.lectura.claves.length).toBeGreaterThanOrEqual(antes.lectura.claves.length);
      expect(ahora.lectura.notas).toBeGreaterThanOrEqual(antes.lectura.notas);
      expect(ahora.lectura.segundosPorNota).toBeLessThanOrEqual(antes.lectura.segundosPorNota);
    }
  });

  it('las claves de do llegan cuando se explican: do en 3.ª en 3.º, do en 4.ª en 4.º', () => {
    const claves = (curso: string) => NIVELES_PRACTICOS[curso]!.lectura.claves;
    expect(claves('elemental-1')).toEqual(['sol', 'fa']);
    expect(claves('elemental-2')).toEqual(['sol', 'fa']);
    expect(claves('elemental-3')).toContain('do3');
    expect(claves('elemental-3')).not.toContain('do4');
    expect(claves('elemental-4')).toEqual(['sol', 'fa', 'do3', 'do4']);
  });

  it('1.º canta y escribe en Do mayor; 2.º, sin menores; la prueba de acceso, hasta cuatro', () => {
    expect(NIVELES_PRACTICOS['elemental-1']!.melodia.tonalidades).toEqual([
      { tonic: 0, mode: 'major' },
    ]);
    expect(
      NIVELES_PRACTICOS['elemental-2']!.melodia.tonalidades.every((t) => t.mode === 'major'),
    ).toBe(true);
    expect(NIVELES_PRACTICOS['elemental-4']!.melodia.tonalidades).toHaveLength(18);
    expect(NIVELES_PRACTICOS['profesional-2']!.melodia.tonalidades).toHaveLength(24);
  });
});

describe('leer un ritmo', () => {
  it.each(CURSOS)('en %s, los compases se llenan enteros con lo que el curso ha visto', (curso) => {
    const nivel = NIVELES_PRACTICOS[curso]!;
    for (const sal of SALES) {
      const ejercicio = ritmoDelNivel(nivel, nivel.ritmo.compases, sal);
      const permitidas = ejercicio.compuesto ? nivel.ritmo.compuestas : nivel.ritmo.simples;
      for (const celda of ejercicio.ritmo) {
        expect(permitidas).toContain(celda);
      }
      const negras = golpesDe(ejercicio.ritmo).reduce((suma, golpe) => suma + golpe.negras, 0);
      const porCompas = ejercicio.pulsosPorCompas * (ejercicio.compuesto ? 1.5 : 1);
      expect(negras).toBeCloseTo(porCompas * nivel.ritmo.compases);
      // Empieza sonando, y al tempo del curso.
      expect(CELDAS[ejercicio.ritmo[0]!].golpes[0]!.suena).toBe(true);
      const conSemicorcheas = golpesDe(ejercicio.ritmo).some((golpe) => golpe.negras === 0.25);
      expect(ejercicio.bpm).toBe(
        ejercicio.compuesto
          ? nivel.ritmo.bpmCompuesto
          : conSemicorcheas
            ? Math.min(nivel.ritmo.bpm, BPM_CON_SEMICORCHEAS)
            : nivel.ritmo.bpm,
      );
      if (ejercicio.compuesto) {
        expect(nivel.ritmo.pulsosCompuestos).toContain(ejercicio.pulsosPorCompas);
      } else {
        expect([2, 3, 4]).toContain(ejercicio.pulsosPorCompas);
      }
    }
  });

  it('1.º no lee el compuesto; 2.º sí, y solo el 6/8; desde 3.º, también 9/8 y 12/8', () => {
    const vistos = (curso: string) =>
      SALES.map((sal) => ritmoDelNivel(NIVELES_PRACTICOS[curso]!, 2, sal)).filter(
        (ejercicio) => ejercicio.compuesto,
      );
    expect(vistos('elemental-1')).toEqual([]);
    const deSegundo = vistos('elemental-2');
    expect(deSegundo.length).toBeGreaterThan(0);
    expect(new Set(deSegundo.map((ejercicio) => ejercicio.pulsosPorCompas))).toEqual(new Set([2]));
    expect(new Set(vistos('elemental-3').map((ejercicio) => ejercicio.pulsosPorCompas)).size).toBe(
      3,
    );
  });

  it('las semicorcheas se leen desde 3.º, y nunca más deprisa de lo que da un dedo', () => {
    const conSemicorcheas = (curso: string) =>
      SALES.map((sal) => ritmoDelNivel(NIVELES_PRACTICOS[curso]!, 2, sal)).filter((ejercicio) =>
        golpesDe(ejercicio.ritmo).some((golpe) => golpe.negras === 0.25),
      );
    expect(conSemicorcheas('elemental-1')).toEqual([]);
    expect(conSemicorcheas('elemental-2')).toEqual([]);
    for (const curso of ['elemental-3', 'profesional-2']) {
      const vistos = conSemicorcheas(curso);
      expect(vistos.length).toBeGreaterThan(0);
      for (const ejercicio of vistos) {
        expect(ejercicio.bpm).toBeLessThanOrEqual(BPM_CON_SEMICORCHEAS);
        // El hueco más corto deja sitio a la tolerancia sin pisar la nota de al lado.
        expect(toleranciaDelPulso(ejercicio)).toBeLessThan(0.5 * (60_000 / ejercicio.bpm / 4));
      }
    }
    // En los cursos altos se nota: sin semicorcheas se lee al tempo del curso.
    expect(conSemicorcheas('profesional-2').some((uno) => uno.bpm === BPM_CON_SEMICORCHEAS)).toBe(
      true,
    );
  });

  it('dice el compás y el ritmo, compás a compás', () => {
    const ejercicio = ritmoDelNivel(NIVELES_PRACTICOS['elemental-1']!, 2, 'dice');
    expect(ejercicio.enunciado).toMatch(/en [234]\/4/);
    expect(ejercicio.porque).toContain(' | ');
    expect(ejercicio.porque).toContain('a 60 la negra');
    const compuesto = SALES.map((sal) =>
      ritmoDelNivel(NIVELES_PRACTICOS['elemental-2']!, 1, sal),
    ).find((uno) => uno.compuesto)!;
    expect(compuesto.enunciado).toContain('6/8');
    expect(compuesto.porque).toContain('la negra con puntillo');
  });
});

describe('la melodía de cantar y de dictar', () => {
  it.each(CURSOS)(
    'en %s empieza y acaba en la tónica, sin repetir y sin saltar más de la cuenta',
    (curso) => {
      const nivel = NIVELES_PRACTICOS[curso]!;
      for (const sal of SALES) {
        for (const cuantas of [3, 5, 8]) {
          const grados = gradosDelNivel(nivel, cuantas, sal);
          expect(grados).toHaveLength(cuantas);
          expect(grados[0]).toBe(1);
          expect([1, 8]).toContain(grados.at(-1));
          for (let i = 1; i < grados.length; i += 1) {
            const salto = Math.abs(grados[i]! - grados[i - 1]!);
            expect(salto).toBeGreaterThan(0);
            expect(salto).toBeLessThanOrEqual(nivel.melodia.salto);
          }
          expect(Math.max(...grados)).toBeLessThanOrEqual(nivel.melodia.ambito);
        }
      }
    },
  );

  it('va en una tonalidad del curso y dice sus notas en el porqué', () => {
    const nivel = NIVELES_PRACTICOS['elemental-3']!;
    const vistas = new Set<string>();
    for (const sal of SALES) {
      const { oido, tonalidad } = melodiaDelNivel(nivel, 5, sal);
      expect(nivel.melodia.tonalidades).toContainEqual(tonalidad);
      vistas.add(`${tonalidad.tonic}${tonalidad.mode}`);
      expect(oido.degrees).toHaveLength(6);
      expect(oido.why).toMatch(/^En .* (mayor|menor): /);
    }
    // Con la sal cambia de tonalidad, no siempre la misma.
    expect(vistas.size).toBeGreaterThan(2);
    expect(melodiaDelNivel(NIVELES_PRACTICOS['elemental-1']!, 4, 'do').oido.why).toMatch(
      /^En C mayor: C – /,
    );
  });
});

/** Los ejercicios de todas las lecciones de una unidad. */
function ejerciciosDe(unit: PracticaUnit): readonly (readonly Ejercicio[])[] {
  return MOMENTOS.map((momento) =>
    pasosDeLaPractica(unit, nivelDe(unit), momento).map((paso) => paso.ejercicio),
  );
}

describe('las lecciones de cada práctica', () => {
  const DEL_TIPO: Readonly<Record<QuePractica, readonly string[]>> = {
    'leer-ritmo': ['leer-ritmo'],
    cantar: ['cantar-melodia'],
    dictado: ['dictado-melodico'],
    'leer-notas': ['leer-pentagrama', 'lectura-rapida'],
  };

  it.each(PRACTICAS.map((unit) => [unit.id, unit] as const))(
    '%s: tres lecciones de su tipo, sin origen y con ids únicos',
    (_, unit) => {
      const lecciones = leccionesDeLaUnidad(unit, 0, 'major', lessonNotes);
      for (const leccion of lecciones) {
        const pasos = leccion.pasos.filter((paso) => paso.clase === 'ejercicio');
        expect(pasos.length, leccion.momento).toBeGreaterThan(0);
        for (const paso of pasos) {
          expect(paso.origen).toBeNull();
          expect(DEL_TIPO[unit.practica]).toContain(paso.ejercicio.tipo);
        }
        const ids = leccion.pasos.map((paso) => paso.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
      // Aprende abre con la presentación en tarjetas.
      expect(lecciones[0].pasos[0]!.clase).toBe('tarjeta');
      expect(lecciones[1].pasos.every((paso) => paso.clase === 'ejercicio')).toBe(true);
    },
  );

  it('no dependen de la tonalidad de quien estudia: la pone el curso', () => {
    for (const unit of PRACTICAS) {
      expect(leccionesDeLaUnidad(unit, 7, 'minor', lessonNotes)).toEqual(
        leccionesDeLaUnidad(unit, 0, 'major', lessonNotes),
      );
    }
  });

  it('Aprende es más corto y Úsalo más largo', () => {
    const ritmo = PRACTICAS.find((unit) => unit.id === 'e4-leer-ritmo')!;
    const [aprende, practica, usalo] = ejerciciosDe(ritmo).map((lista) =>
      lista.map((uno) => (uno.tipo === 'leer-ritmo' ? golpesDe(uno.ritmo).length : 0)),
    );
    expect(Math.max(...aprende!)).toBeLessThan(Math.max(...usalo!));
    expect(practica!.length).toBe(3);

    const cantar = PRACTICAS.find((unit) => unit.id === 'e1-cantar')!;
    const notas = ejerciciosDe(cantar).map((lista) =>
      lista.map((uno) => (uno.tipo === 'cantar-melodia' ? uno.alturas.length : 0)),
    );
    expect(notas).toEqual([
      [3, 3],
      [5, 5, 5],
      [7, 7],
    ]);
  });

  it('cantar nunca pasa de ocho notas, y el dictado da la primera', () => {
    for (const unit of PRACTICAS.filter((u) => u.practica !== 'leer-ritmo')) {
      for (const ejercicio of ejerciciosDe(unit).flat()) {
        if (ejercicio.tipo === 'cantar-melodia') {
          expect(ejercicio.alturas.length).toBeLessThanOrEqual(8);
          expect(ejercicio.nombres).toHaveLength(ejercicio.alturas.length);
        }
        if (ejercicio.tipo === 'dictado-melodico') {
          expect(ejercicio.notas.length).toBeLessThanOrEqual(8);
          expect(ejercicio.dadas).toBe(1);
        }
      }
    }
  });

  it('leer notas usa las claves del curso, con su tiempo y sus adicionales', () => {
    for (const unit of PRACTICAS.filter((u) => u.practica === 'leer-notas')) {
      const { lectura } = nivelDe(unit);
      const [aprende, practica, usalo] = ejerciciosDe(unit);
      for (const ejercicio of [...aprende!, ...practica!, ...usalo!]) {
        const clave =
          ejercicio.tipo === 'lectura-rapida'
            ? ejercicio.clave
            : ejercicio.tipo === 'leer-pentagrama'
              ? ejercicio.pentagrama.clave
              : null;
        expect(lectura.claves).toContain(clave);
      }
      // Practica: una lectura entera por clave, al tiempo del curso; cuatro como
      // mucho, y entonces las últimas.
      expect(practica).toHaveLength(Math.min(4, lectura.claves.length));
      expect(practica!.at(-1)).toMatchObject({ clave: lectura.claves.at(-1) });
      // Aprende: cada clave nueva sale sola antes de leerla seguida.
      const sueltas = aprende!.flatMap((uno) =>
        uno.tipo === 'leer-pentagrama' ? [uno.pentagrama.clave] : [],
      );
      expect(sueltas).toEqual(lectura.claves.slice(-Math.max(2, lectura.nuevas ?? 1)));
      for (const ejercicio of practica!) {
        expect(ejercicio).toMatchObject({
          tipo: 'lectura-rapida',
          segundos: lectura.notas * lectura.segundosPorNota,
        });
        if (ejercicio.tipo === 'lectura-rapida') {
          expect(ejercicio.notas).toHaveLength(lectura.notas);
        }
      }
      // Úsalo: la clave nueva del curso, y con más notas.
      expect(usalo![0]).toMatchObject({ clave: lectura.claves.at(-1) });
      expect(usalo!.every((uno) => uno.tipo === 'lectura-rapida')).toBe(true);
    }
  });
});

describe('las siete claves', () => {
  it('solo 2.º del Profesional lee do en 1.ª y 2.ª y fa en 3.ª', () => {
    const nuevas = ['do1', 'do2', 'fa3'] as const;
    for (const [curso, nivel] of Object.entries(NIVELES_PRACTICOS)) {
      const lee = nuevas.filter((clave) => nivel.lectura.claves.includes(clave));
      expect(lee).toEqual(curso === 'profesional-2' ? nuevas : []);
    }
    expect(NIVELES_PRACTICOS['profesional-2']!.lectura.claves).toHaveLength(7);
  });
});

describe('una práctica fuera de los cursos de Lenguaje', () => {
  it('es un fallo del temario, no una lección vacía', () => {
    const fuera: PracticaUnit = {
      id: 'p1-funciones',
      title: 'Fuera de sitio',
      kind: 'practica',
      practica: 'cantar',
      xp: 30,
      asignatura: 'lenguaje',
      destreza: 'entonacion',
    };
    expect(() => leccionesDeLaUnidad(fuera, 0, 'major', lessonNotes)).toThrow(/sin nivel práctico/);
  });
});
