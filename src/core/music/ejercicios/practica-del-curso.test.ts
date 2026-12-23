import { describe, expect, it } from 'vitest';

import { COURSES, findUnit, type PracticaUnit, type QuePractica } from '../curriculum';
import { CELDAS, golpesDe, programaDe } from '../ear';
import type { PitchClass } from '../notes';
import { pasoEnElPentagrama } from '../pentagrama';

import { lessonNotes } from '../lessons';

import { leccionesDeLaUnidad } from './generar';
import {
  conCromatismo,
  conLaSubidaMelodica,
  esElSexto,
  esTritono,
  gradosDelNivel,
  melodiaConCromatismo,
  melodiaConSensible,
  melodiaDelNivel,
  melodiaDeRespaldo,
  sensiblesDe,
  BPM_CON_SEMICORCHEAS,
  NIVELES_PRACTICOS,
  pasosDeLaPractica,
  ritmoDelNivel,
  ritmoConCambios,
  ritmoConEquivalencia,
  ritmoConGrupo,
  ritmoEnAmalgama,
  BPM_DE_LA_CORCHEA_EN_AMALGAMA,
  type NivelPractico,
} from './practica-del-curso';
import {
  dictadoEscrito,
  golpesEsperados,
  msPorPulso,
  melodiaEscrita,
  negrasPorPulso,
  toleranciaDelPulso,
} from './practicos';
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

  it('el dosillo se lee desde 4.º, solo en compuesto y llenando un pulso (adr/0265)', () => {
    const conDosillo = (curso: string) =>
      SALES.map((sal) => ritmoDelNivel(NIVELES_PRACTICOS[curso]!, 2, sal)).filter((ejercicio) =>
        ejercicio.ritmo.includes('dosillo'),
      );
    for (const curso of ['elemental-1', 'elemental-2', 'elemental-3']) {
      expect(conDosillo(curso)).toEqual([]);
    }
    for (const curso of ['elemental-4', 'profesional-1', 'profesional-2']) {
      const vistos = conDosillo(curso);
      expect(vistos.length).toBeGreaterThan(0);
      expect(vistos.every((ejercicio) => ejercicio.compuesto)).toBe(true);
      // La amalgama cuenta corcheas: ahí un dosillo no tiene pulso que llenar.
      expect(
        SALES.every(
          (sal) => !ritmoEnAmalgama(NIVELES_PRACTICOS[curso]!, 2, sal)!.ritmo.includes('dosillo'),
        ),
      ).toBe(true);
    }
    // Dos golpes iguales en una negra con puntillo.
    expect(CELDAS.dosillo.golpes).toEqual([
      { negras: 0.75, suena: true },
      { negras: 0.75, suena: true },
    ]);
  });

  it('los cambios de compás se leen desde 4.º, alternando dos compases con la negra igual (adr/0266)', () => {
    for (const curso of ['elemental-1', 'elemental-2', 'elemental-3']) {
      expect(ritmoConCambios(NIVELES_PRACTICOS[curso]!, 3, 'x')).toBeNull();
    }
    for (const curso of ['elemental-4', 'profesional-1', 'profesional-2']) {
      const nivel = NIVELES_PRACTICOS[curso]!;
      const pares = new Set<string>();
      for (const sal of SALES) {
        const ejercicio = ritmoConCambios(nivel, 3, sal)!;
        const cambios = ejercicio.cambios!;
        pares.add(cambios.slice(0, 2).join('-'));
        expect(cambios).toHaveLength(3);
        expect(cambios[0]).not.toBe(cambios[1]);
        expect(cambios[2]).toBe(cambios[0]);
        expect(ejercicio.pulsosPorCompas).toBe(cambios[0]);
        // Cada compás se llena entero: ninguna figura cruza la barra.
        const resto = [...ejercicio.ritmo];
        for (const medida of cambios) {
          let negras = 0;
          while (negras < medida - 1e-9) {
            negras += CELDAS[resto.shift()!].golpes.reduce((suma, golpe) => suma + golpe.negras, 0);
          }
          expect(negras).toBeCloseTo(medida);
        }
        expect(resto).toEqual([]);
        expect(ejercicio.enunciado).toContain(`${cambios[0]}/4, ${cambios[1]}/4 y ${cambios[2]}/4`);
        expect(ejercicio.bpm).toBeLessThanOrEqual(nivel.ritmo.bpm);
        if (golpesDe(ejercicio.ritmo).some((golpe) => golpe.negras === 0.25)) {
          expect(ejercicio.bpm).toBeLessThanOrEqual(BPM_CON_SEMICORCHEAS);
        }
      }
      expect(pares.size).toBe(4);
      // Con un compás solo no habría cambio: se leen dos.
      expect(ritmoConCambios(nivel, 1, 'x')!.cambios).toHaveLength(2);
    }
  });

  it('la primera lectura de Practica y de Úsalo cambia de compás donde el curso lo lee', () => {
    const lecturas = (unidad: string, curso: string, momento: (typeof MOMENTOS)[number]) =>
      pasosDeLaPractica(
        findUnit(unidad)!.unit as PracticaUnit,
        NIVELES_PRACTICOS[curso]!,
        momento,
      ).map((paso) => paso.ejercicio as Extract<Ejercicio, { tipo: 'leer-ritmo' }>);
    for (const momento of MOMENTOS) {
      const deCuarto = lecturas('e4-leer-ritmo', 'elemental-4', momento);
      expect(deCuarto.map((lectura) => lectura.cambios !== undefined)).toEqual(
        deCuarto.map((_, indice) => momento !== 'aprende' && indice === 0),
      );
      expect(
        lecturas('e3-leer-ritmo', 'elemental-3', momento).every(
          (lectura) => lectura.cambios === undefined,
        ),
      ).toBe(true);
    }
  });

  it('la equivalencia se lee en el Profesional: simple y compuesto alternados con el pulso igual (adr/0267)', () => {
    for (const curso of ['elemental-1', 'elemental-2', 'elemental-3', 'elemental-4']) {
      expect(ritmoConEquivalencia(NIVELES_PRACTICOS[curso]!, 3, 'x')).toBeNull();
    }
    for (const curso of ['profesional-1', 'profesional-2']) {
      const nivel = NIVELES_PRACTICOS[curso]!;
      const vistos = new Set<string>();
      for (const sal of SALES) {
        const ejercicio = ritmoConEquivalencia(nivel, 3, sal)!;
        const equivalencia = ejercicio.equivalencia!;
        const pulsos = ejercicio.pulsosPorCompas;
        vistos.add(`${pulsos}-${equivalencia[0]}`);
        expect(equivalencia).toEqual([equivalencia[0], !equivalencia[0], equivalencia[0]]);
        expect(ejercicio.compuesto).toBe(equivalencia[0]);
        // Cada compás se llena con sus pulsos: negra y media por pulso en el compuesto.
        const resto = [...ejercicio.ritmo];
        for (const compuesto of equivalencia) {
          const mide = pulsos * (compuesto ? 1.5 : 1);
          let negras = 0;
          while (negras < mide - 1e-9) {
            negras += CELDAS[resto.shift()!].golpes.reduce((suma, golpe) => suma + golpe.negras, 0);
          }
          expect(negras).toBeCloseTo(mide);
        }
        expect(resto).toEqual([]);
        expect(ejercicio.enunciado).toContain(`${pulsos}/4`);
        expect(ejercicio.enunciado).toContain(`${pulsos * 3}/8`);
        expect(ejercicio.bpm).toBeLessThanOrEqual(nivel.ritmo.bpmCompuesto);
        // Todos los golpes caen dentro de los pulsos que hay, y en orden.
        const esperados = golpesEsperados(ejercicio);
        expect([...esperados].sort((a, b) => a - b)).toEqual(esperados);
        expect(esperados.at(-1)!).toBeLessThan(3 * pulsos * msPorPulso(ejercicio));
      }
      // Dos y tres pulsos, empezando por el simple o por el compuesto.
      expect(vistos.size).toBe(4);
      expect(ritmoConEquivalencia(nivel, 1, 'x')!.equivalencia).toHaveLength(2);
    }
    // Solo la de en medio de Practica.
    const lecturas = (momento: (typeof MOMENTOS)[number]) =>
      pasosDeLaPractica(
        findUnit('p1-leer-ritmo')!.unit as PracticaUnit,
        NIVELES_PRACTICOS['profesional-1']!,
        momento,
      ).map((paso) => (paso.ejercicio as Extract<Ejercicio, { tipo: 'leer-ritmo' }>).equivalencia);
    expect(lecturas('practica').map((una) => una !== undefined)).toEqual([false, true, false]);
    expect(lecturas('aprende').every((una) => una === undefined)).toBe(true);
    expect(lecturas('usalo').every((una) => una === undefined)).toBe(true);
  });

  it('con equivalencia el pulso dura lo mismo y la negra no', () => {
    // 2/4 y 6/8 a 60: dos negras, y luego tres corcheas y una negra con puntillo.
    const esperados = golpesEsperados({
      tipo: 'leer-ritmo',
      enunciado: '',
      ritmo: ['negra', 'negra', 'tresCorcheas', 'negraConPuntillo'],
      compuesto: false,
      pulsosPorCompas: 2,
      bpm: 60,
      equivalencia: [false, true],
      porque: '',
    });
    expect(esperados).toEqual([0, 1000, 2000, 2333, 2667, 3000]);
  });

  it('el cuatrillo se lee desde 4.º, en compuesto, y no más deprisa que una semicorchea (adr/0274)', () => {
    const conCuatrillo = (curso: string) =>
      SALES.map((sal) => ritmoDelNivel(NIVELES_PRACTICOS[curso]!, 2, sal)).filter((ejercicio) =>
        ejercicio.ritmo.includes('cuatrillo'),
      );
    for (const curso of ['elemental-1', 'elemental-2', 'elemental-3']) {
      expect(conCuatrillo(curso)).toEqual([]);
    }
    // Lo que dura una semicorchea al tempo más rápido al que se leen.
    const semicorchea = 60_000 / BPM_CON_SEMICORCHEAS / 4;
    for (const curso of ['elemental-4', 'profesional-1', 'profesional-2']) {
      const vistos = conCuatrillo(curso);
      expect(vistos.length).toBeGreaterThan(0);
      for (const ejercicio of vistos) {
        expect(ejercicio.compuesto).toBe(true);
        const golpes = golpesEsperados(ejercicio);
        const huecos = golpes.slice(1).map((golpe, indice) => golpe - golpes[indice]!);
        expect(Math.min(...huecos)).toBeGreaterThanOrEqual(semicorchea - 1);
        expect(toleranciaDelPulso(ejercicio)).toBeLessThan(0.5 * Math.min(...huecos));
      }
      expect(
        SALES.every(
          (sal) => !ritmoEnAmalgama(NIVELES_PRACTICOS[curso]!, 2, sal)!.ritmo.includes('cuatrillo'),
        ),
      ).toBe(true);
    }
    // Cuatro golpes iguales que llenan una negra con puntillo.
    expect(CELDAS.cuatrillo.golpes).toHaveLength(4);
    expect(CELDAS.cuatrillo.golpes.reduce((suma, golpe) => suma + golpe.negras, 0)).toBe(1.5);
  });

  it('el quintillo y el seisillo se leen desde 4.º, uno por lectura y con la toma frenada (adr/0277)', () => {
    for (const curso of ['elemental-1', 'elemental-2', 'elemental-3']) {
      expect(ritmoConGrupo(NIVELES_PRACTICOS[curso]!, 2, 'x')).toBeNull();
    }
    // Lo que dura una semicorchea al tempo más rápido al que se leen.
    const semicorchea = 60_000 / BPM_CON_SEMICORCHEAS / 4;
    const vistos = new Set<string>();
    for (const curso of ['elemental-4', 'profesional-1', 'profesional-2']) {
      const nivel = NIVELES_PRACTICOS[curso]!;
      for (const sal of SALES) {
        for (const compases of [1, nivel.ritmo.compases]) {
          const ejercicio = ritmoConGrupo(nivel, compases, sal)!;
          const grupos = ejercicio.ritmo.filter(
            (celda) => celda === 'quintillo' || celda === 'seisillo',
          );
          expect(grupos).toHaveLength(1);
          vistos.add(grupos[0]!);
          expect(ejercicio.compuesto).toBe(false);
          expect(ejercicio.enunciado).toContain(`un ${grupos[0]}`);
          expect(ejercicio.bpm).toBeLessThanOrEqual(grupos[0] === 'seisillo' ? 48 : 57);
          // Los compases se llenan enteros, y lo primero suena.
          const negras = golpesDe(ejercicio.ritmo).reduce((suma, golpe) => suma + golpe.negras, 0);
          expect(negras).toBeCloseTo(ejercicio.pulsosPorCompas * compases);
          expect(CELDAS[ejercicio.ritmo[0]!].golpes[0]!.suena).toBe(true);
          // Ningún toque más seguido que una semicorchea a 72, con el redondeo.
          const golpes = golpesEsperados(ejercicio);
          const huecos = golpes.slice(1).map((golpe, indice) => golpe - golpes[indice]!);
          expect(Math.min(...huecos)).toBeGreaterThanOrEqual(semicorchea - 2);
          expect(toleranciaDelPulso(ejercicio)).toBeLessThan(0.5 * Math.min(...huecos));
        }
        // Las demás lecturas no los llevan: seguirían todas frenadas.
        const corriente = ritmoDelNivel(nivel, nivel.ritmo.compases, sal).ritmo;
        expect(corriente).not.toContain('quintillo');
        expect(corriente).not.toContain('seisillo');
      }
    }
    expect([...vistos].sort()).toEqual(['quintillo', 'seisillo']);
  });

  it('la última lectura de Aprende lleva el grupo donde el curso lo lee (adr/0277)', () => {
    const lecturas = (unidad: string, curso: string, momento: (typeof MOMENTOS)[number]) =>
      pasosDeLaPractica(
        findUnit(unidad)!.unit as PracticaUnit,
        NIVELES_PRACTICOS[curso]!,
        momento,
      ).map((paso) => paso.ejercicio as Extract<Ejercicio, { tipo: 'leer-ritmo' }>);
    const conGrupo = (lectura: { readonly ritmo: readonly string[] }) =>
      lectura.ritmo.includes('quintillo') || lectura.ritmo.includes('seisillo');
    for (const momento of MOMENTOS) {
      const deCuarto = lecturas('e4-leer-ritmo', 'elemental-4', momento);
      expect(deCuarto.map(conGrupo)).toEqual(
        deCuarto.map((_, indice) => momento === 'aprende' && indice === deCuarto.length - 1),
      );
      expect(lecturas('e3-leer-ritmo', 'elemental-3', momento).some(conGrupo)).toBe(false);
    }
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

  it('un tritono es la cuarta aumentada o la quinta disminuida: IV–VII en mayor, II–VI en menor', () => {
    expect(esTritono(4, 7, 'major')).toBe(true);
    expect(esTritono(7, 11, 'major')).toBe(true);
    expect(esTritono(4, 8, 'major')).toBe(false);
    expect(esTritono(2, 6, 'minor')).toBe(true);
    expect(esTritono(6, 9, 'minor')).toBe(true);
    expect(esTritono(4, 7, 'minor')).toBe(false);
  });

  it('en el Elemental ninguna melodía salta un tritono, y en el Profesional sí puede', () => {
    const conTritono = (curso: string, mode: 'major' | 'minor') => {
      const nivel = NIVELES_PRACTICOS[curso]!;
      return SALES.flatMap((sal) =>
        [5, 7, 8].map((cuantas) => gradosDelNivel(nivel, cuantas, sal, mode)),
      ).filter((grados) =>
        grados.some((grado, i) => i > 0 && esTritono(grados[i - 1]!, grado, mode)),
      ).length;
    };
    for (const curso of CURSOS) {
      const elemental = curso.startsWith('elemental');
      expect(NIVELES_PRACTICOS[curso]!.melodia.sinTritono === true).toBe(elemental);
      for (const mode of ['major', 'minor'] as const) {
        if (elemental) {
          expect(conTritono(curso, mode)).toBe(0);
        }
      }
    }
    expect(conTritono('profesional-1', 'major')).toBeGreaterThan(0);
    // Y las que se cantan y se dictan, con su tonalidad y su sensible, tampoco.
    for (const curso of ['elemental-2', 'elemental-3', 'elemental-4']) {
      for (const sal of SALES) {
        const { oido, tonalidad } = melodiaDelNivel(NIVELES_PRACTICOS[curso]!, 7, sal);
        const grados = oido.degrees.flatMap((paso) =>
          typeof paso !== 'string' && 'notes' in paso ? [paso.notes[0]!] : [],
        );
        expect(
          grados.some((grado, i) => i > 0 && esTritono(grados[i - 1]!, grado, tonalidad.mode)),
        ).toBe(false);
      }
    }
  });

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

/** La sensible en las melodías en menor (adr/0248). */
describe('la sensible en menor', () => {
  it('un séptimo que sube a la tónica es la sensible, si viene de la tónica o del quinto', () => {
    expect(sensiblesDe([1, 5, 8, 7, 8], 2)).toEqual([3]);
    expect(sensiblesDe([1, 3, 5, 7, 8], 2)).toEqual([3]);
    // Sin séptimo no hay nada que alzar.
    expect(sensiblesDe([1, 2, 3, 2, 1], 2)).toEqual([]);
  });

  it('desde el sexto o el cuarto no se llega: segunda aumentada y cuarta aumentada', () => {
    expect(sensiblesDe([1, 5, 6, 7, 8], 2)).toBeNull();
    expect(sensiblesDe([1, 3, 4, 7, 8], 2)).toBeNull();
  });

  it('el séptimo natural solo vale bajando de la tónica al sexto', () => {
    expect(sensiblesDe([1, 5, 8, 7, 6, 5, 1], 2)).toEqual([]);
    expect(sensiblesDe([1, 5, 7, 5, 1], 2)).toBeNull();
    expect(sensiblesDe([1, 6, 7, 6, 8], 2)).toBeNull();
  });

  it('no conviven el alzado y el natural, ni pasan de las que caben', () => {
    expect(sensiblesDe([1, 8, 7, 6, 5, 7, 8], 2)).toBeNull();
    expect(sensiblesDe([1, 8, 7, 8, 7, 8, 7, 8], 2)).toBeNull();
    expect(sensiblesDe([1, 8, 7, 8, 7, 8, 7, 8], 3)).toEqual([2, 4, 6]);
  });

  it('con la melódica, 5–6–7–8 sube con el sexto y el séptimo alzados', () => {
    expect(sensiblesDe([1, 5, 6, 7, 8], 3, true)).toEqual([2, 3]);
    // Sin ella sigue siendo una segunda aumentada.
    expect(sensiblesDe([1, 5, 6, 7, 8], 3)).toBeNull();
    // Al sexto se llega desde el quinto, y no antes de la tercera nota.
    expect(sensiblesDe([1, 8, 6, 7, 8], 3, true)).toBeNull();
    expect(sensiblesDe([5, 6, 7, 8], 3, true)).toBeNull();
    // Las dos cuentan para el tope.
    expect(sensiblesDe([1, 5, 6, 7, 8], 1, true)).toBeNull();
    expect(sensiblesDe([1, 5, 6, 7, 8, 7, 8], 3, true)).toEqual([2, 3, 5]);
  });

  it('la subida melódica se pone al final si la nota de antes llega al quinto', () => {
    expect(conLaSubidaMelodica([1, 2, 3, 2, 3, 2, 1], 4)).toEqual([1, 2, 3, 5, 6, 7, 8]);
    expect(conLaSubidaMelodica([1, 3, 2, 3, 1], 4)).toEqual([1, 5, 6, 7, 8]);
    // Desde el quinto sería repetir nota, y desde el décimo con saltos de cuarta no se llega.
    expect(conLaSubidaMelodica([1, 3, 5, 4, 3, 2, 1], 4)).toEqual([1, 3, 5, 4, 3, 2, 1]);
    expect(conLaSubidaMelodica([1, 8, 10, 9, 8, 9, 8], 4)).toEqual([1, 8, 10, 9, 8, 9, 8]);
    // Con menos de cinco notas no cabe.
    expect(conLaSubidaMelodica([1, 2, 3, 1], 4)).toEqual([1, 2, 3, 1]);
  });

  it('un sexto alzado no convive con uno natural', () => {
    expect(sensiblesDe([1, 6, 5, 6, 7, 8], 3, true)).toBeNull();
    expect(sensiblesDe([1, 5, 6, 7, 8, 6, 8], 3, true)).toBeNull();
    // Sin sexto alzado, el natural sigue valiendo junto a la sensible.
    expect(sensiblesDe([1, 6, 5, 7, 8], 3, true)).toEqual([3]);
  });

  it('la primera no va antes de la tercera nota', () => {
    // La melodía empieza en el primero: un séptimo en la segunda no tiene de dónde venir.
    expect(sensiblesDe([8, 7, 8], 2)).toBeNull();
  });

  const CON_SENSIBLE = CURSOS.filter(
    (curso) => NIVELES_PRACTICOS[curso]!.melodia.sensible !== undefined,
  );

  it('entra en 3.º del Elemental y sigue hasta el final; antes, el menor no existe', () => {
    expect(CON_SENSIBLE).toEqual(['elemental-3', 'elemental-4', 'profesional-1', 'profesional-2']);
  });

  it.each(CON_SENSIBLE)('en %s toda melodía cumple las reglas y la mayoría la lleva', (curso) => {
    const nivel = NIVELES_PRACTICOS[curso]!;
    let conElla = 0;
    let conMelodica = 0;
    for (const sal of SALES) {
      for (const cuantas of [5, 7, 8]) {
        const { grados, sensibles } = melodiaConSensible(nivel, cuantas, sal);
        expect(grados).toHaveLength(cuantas);
        expect(grados[0]).toBe(1);
        expect([1, 8]).toContain(grados.at(-1));
        const { cuantas: maximo, melodica } = nivel.melodia.sensible!;
        expect(sensiblesDe(grados, maximo, melodica)).toEqual(sensibles);
        expect(sensibles.length).toBeLessThanOrEqual(maximo);
        for (const i of sensibles) {
          // Sube por grados: el sexto alzado al séptimo, y el séptimo a la tónica.
          expect(grados[i + 1]).toBe(grados[i]! + 1);
          if (esElSexto(grados[i]!)) {
            // Solo donde se canta la melódica, viniendo del quinto y con el séptimo alzado detrás.
            expect(melodica).toBe(true);
            expect(grados[i - 1]).toBe(grados[i]! - 1);
            expect(sensibles).toContain(i + 1);
          } else if (!sensibles.includes(i - 1)) {
            // La sensible sola viene de la tónica o del quinto.
            expect([grados[i]! + 1, grados[i]! - 2]).toContain(grados[i - 1]);
          }
        }
        // Un sexto alzado no convive con uno natural.
        if (sensibles.some((i) => esElSexto(grados[i]!))) {
          conMelodica += 1;
          expect(grados.every((grado, i) => !esElSexto(grado) || sensibles.includes(i))).toBe(true);
        }
        conElla += sensibles.length > 0 ? 1 : 0;
      }
    }
    expect(conElla).toBeGreaterThan((SALES.length * 3) / 2);
    // La melódica sale donde el curso la canta, y en 3.º nunca.
    if (nivel.melodia.sensible!.melodica) {
      expect(conMelodica).toBeGreaterThan(SALES.length / 4);
    } else {
      expect(conMelodica).toBe(0);
    }
  });

  it('en menor se oye alzada, se dice en el porqué y en mayor no cambia nada', () => {
    const nivel = NIVELES_PRACTICOS['elemental-3']!;
    let vistas = 0;
    for (const sal of SALES) {
      const { oido, tonalidad } = melodiaDelNivel(nivel, 7, sal);
      const alzadas = oido.degrees.filter(
        (paso) => typeof paso !== 'string' && 'notes' in paso && paso.alter !== undefined,
      );
      if (tonalidad.mode === 'major') {
        expect(alzadas).toEqual([]);
        expect(oido.why).not.toMatch(/sensible/);
      } else if (alzadas.length > 0) {
        vistas += 1;
        expect(
          alzadas.every(
            (paso) => typeof paso !== 'string' && 'notes' in paso && paso.notes[0] === 7,
          ),
        ).toBe(true);
        expect(oido.why).toMatch(/El VII sube a .* es la sensible/);
      } else {
        expect(oido.why).not.toMatch(/sensible/);
      }
    }
    expect(vistas).toBeGreaterThan(3);
  });

  it('en 4.º el porqué explica la melódica cuando la melodía sube por ella', () => {
    const nivel = NIVELES_PRACTICOS['elemental-4']!;
    let vistas = 0;
    for (const sal of SALES) {
      const { oido, tonalidad } = melodiaDelNivel(nivel, 7, sal);
      const sextoAlzado = oido.degrees.some(
        (paso) =>
          typeof paso !== 'string' &&
          'notes' in paso &&
          paso.alter !== undefined &&
          esElSexto(paso.notes[0]!),
      );
      if (sextoAlzado) {
        vistas += 1;
        expect(tonalidad.mode).toBe('minor');
        expect(oido.why).toMatch(
          /Sube por la menor melódica: el VI y el VII se alzan, a .+ y .+, para/,
        );
        expect(oido.why).not.toMatch(/es la sensible/);
      } else {
        expect(oido.why).not.toMatch(/melódica/);
      }
    }
    expect(vistas).toBeGreaterThan(0);
  });

  it('donde se canta la melódica, la última melodía de Practica y de Úsalo sube por ella', () => {
    const ultimo = (unidad: string, curso: string, momento: 'aprende' | 'practica' | 'usalo') =>
      JSON.stringify(
        pasosDeLaPractica(
          findUnit(unidad)!.unit as PracticaUnit,
          NIVELES_PRACTICOS[curso]!,
          momento,
        ).at(-1)!.ejercicio,
      );
    for (const unidad of ['e4-dictado', 'e4-cantar']) {
      expect(ultimo(unidad, 'elemental-4', 'practica')).toMatch(
        /melódica: el VI y el VII se alzan/,
      );
      expect(ultimo(unidad, 'elemental-4', 'usalo')).toMatch(/melódica: el VI y el VII se alzan/);
    }
    // En 4.º el dictado avisa de las dos notas; en el Profesional sube sin avisar.
    expect(ultimo('e4-dictado', 'elemental-4', 'usalo')).toMatch(/Sube por la menor melódica, con/);
    expect(ultimo('p1-dictado', 'profesional-1', 'usalo')).toMatch(
      /melódica: el VI y el VII se alzan/,
    );
    expect(ultimo('p1-dictado', 'profesional-1', 'usalo')).not.toMatch(/menor melódica, con/);
    // En 3.º no se canta, y pedirla no cambia nada.
    for (const momento of MOMENTOS) {
      expect(ultimo('e3-dictado', 'elemental-3', momento)).not.toMatch(/melódica/);
    }
    const tercero = NIVELES_PRACTICOS['elemental-3']!;
    expect(melodiaDelNivel(tercero, 7, 'x', 'melodica')).toEqual(melodiaDelNivel(tercero, 7, 'x'));
  });

  it('el dictado avisa de la sensible en el Elemental, y en el Profesional ya no', () => {
    const unidad = findUnit('e3-dictado')!.unit as PracticaUnit;
    const dictados = MOMENTOS.flatMap((momento) =>
      pasosDeLaPractica(unidad, NIVELES_PRACTICOS['elemental-3']!, momento).map(
        (paso) => paso.ejercicio,
      ),
    ).filter((ejercicio) => ejercicio.tipo === 'dictado-melodico');
    const conAviso = dictados.filter((dictado) => /Lleva la sensible/.test(dictado.enunciado));
    expect(conAviso.length).toBeGreaterThan(0);
    for (const dictado of conAviso) {
      expect(dictado.porque).toMatch(/es la sensible/);
    }
    // En el Profesional ya no se avisa.
    const mayores = MOMENTOS.flatMap((momento) =>
      pasosDeLaPractica(
        findUnit('p1-dictado')!.unit as PracticaUnit,
        NIVELES_PRACTICOS['profesional-1']!,
        momento,
      ).map((paso) => paso.ejercicio),
    );
    expect(mayores.some((ejercicio) => /Lleva la sensible/.test(JSON.stringify(ejercicio)))).toBe(
      false,
    );
  });

  it('sin ninguna melodía que sirva, se canta una por grados conjuntos', () => {
    const nivel = NIVELES_PRACTICOS['elemental-3']!;
    expect(melodiaConSensible(nivel, 5, 'x', 0)).toEqual({
      grados: [1, 2, 3, 2, 1],
      sensibles: [],
    });
    // No repite nota al acabar: la penúltima sube al tercero.
    expect(melodiaDeRespaldo(6)).toEqual([1, 2, 3, 2, 3, 1]);
    expect(melodiaDeRespaldo(3)).toEqual([1, 2, 1]);
    for (const cuantas of [3, 4, 5, 6, 7, 8]) {
      expect(sensiblesDe(melodiaDeRespaldo(cuantas), 2)).toEqual([]);
    }
  });

  it('a un curso que aún no la canta no se le da ninguna', () => {
    const nivel = NIVELES_PRACTICOS['elemental-2']!;
    expect(nivel.melodia.sensible).toBeUndefined();
    for (const sal of SALES) {
      expect(melodiaConSensible(nivel, 6, sal).sensibles).toEqual([]);
    }
  });
});

describe('el cromatismo en mayor', () => {
  const siempre = () => true;

  it('el floreo alza la de en medio de un giro que baja un tono y vuelve', () => {
    expect(conCromatismo([1, 3, 5, 4, 5, 8], 'floreo', siempre)).toEqual({
      grados: [1, 3, 5, 4, 5, 8],
      alter: [0, 0, 0, 1, 0, 0],
      donde: 3,
    });
    // 4–3–4 ya está a medio tono, y antes de la tercera nota no entra.
    expect(conCromatismo([1, 5, 4, 3, 4, 1], 'floreo', siempre)).toBeNull();
    expect(conCromatismo([2, 1, 2, 3, 1], 'floreo', siempre)).toBeNull();
  });

  it('la nota de paso se mete entre dos grados a un tono, subiendo o bajando', () => {
    expect(conCromatismo([1, 5, 6, 8], 'paso-que-sube', siempre)).toEqual({
      grados: [1, 5, 5, 6, 8],
      alter: [0, 0, 1, 0, 0],
      donde: 2,
    });
    expect(conCromatismo([1, 6, 5, 8], 'paso-que-baja', siempre)).toEqual({
      grados: [1, 6, 6, 5, 8],
      alter: [0, 0, -1, 0, 0],
      donde: 2,
    });
    // Del tercero al cuarto ya hay medio tono, y el paso tiene que ir en su sentido.
    expect(conCromatismo([1, 3, 4, 1], 'paso-que-sube', siempre)).toBeNull();
    expect(conCromatismo([1, 6, 5, 8], 'paso-que-sube', siempre)).toBeNull();
  });

  it('el grado alterado no vuelve natural después, y no se escribe con doble alteración', () => {
    // Fa sostenido de paso y luego Fa natural: haría falta un becuadro.
    expect(conCromatismo([1, 4, 5, 4, 1], 'paso-que-sube', siempre)).toBeNull();
    // Antes sí puede haber sonado natural.
    expect(conCromatismo([1, 4, 2, 4, 5, 8], 'paso-que-sube', siempre)?.donde).toBe(4);
    // Si el primer sitio pide doble alteración, se busca el siguiente.
    const sinElQuinto = (grado: number) => grado !== 5;
    expect(conCromatismo([1, 5, 6, 2, 3, 1], 'paso-que-sube', sinElQuinto)?.donde).toBe(4);
    expect(conCromatismo([1, 5, 6, 8], 'paso-que-sube', sinElQuinto)).toBeNull();
  });

  it('entra en el Profesional: en 1.º floreo y paso que sube, y en 2.º también bajando', () => {
    for (const curso of CURSOS) {
      const { cromatismo } = NIVELES_PRACTICOS[curso]!.melodia;
      expect(cromatismo).toEqual(
        curso === 'profesional-1'
          ? { baja: false }
          : curso === 'profesional-2'
            ? { baja: true }
            : undefined,
      );
    }
  });

  it.each(['profesional-1', 'profesional-2'])(
    'en %s la mitad de las melodías en mayor llevan una, bien puesta',
    (curso) => {
      const nivel = NIVELES_PRACTICOS[curso]!;
      const clases = new Set<string>();
      let con = 0;
      for (const sal of SALES) {
        for (const cuantas of [5, 7, 8]) {
          const { grados, alter, clase } = melodiaConCromatismo(
            nivel,
            cuantas,
            sal,
            'major',
            siempre,
          );
          expect(grados).toHaveLength(cuantas);
          expect(grados[0]).toBe(1);
          expect([1, 8]).toContain(grados.at(-1));
          const alteradas = alter.flatMap((cuanto, i) => (cuanto === 0 ? [] : [i]));
          if (clase === null) {
            expect(alteradas).toEqual([]);
            expect(grados).toEqual(gradosDelNivel(nivel, cuantas, sal, 'major'));
            continue;
          }
          con += 1;
          clases.add(clase);
          // Una sola, no antes de la tercera nota, y a medio tono de la que sigue.
          expect(alteradas).toHaveLength(1);
          const i = alteradas[0]!;
          expect(i).toBeGreaterThanOrEqual(2);
          expect(alter[i]).toBe(clase === 'paso-que-baja' ? -1 : 1);
          expect(grados[i + 1]).toBe(
            clase === 'paso-que-sube' || clase === 'floreo' ? grados[i]! + 1 : grados[i]! - 1,
          );
          expect(grados[i - 1]).toBe(clase === 'floreo' ? grados[i]! + 1 : grados[i]);
          // El grado alterado no vuelve después.
          expect(grados.slice(i + 1).some((grado) => (grado - grados[i]!) % 7 === 0)).toBe(false);
        }
      }
      expect(con).toBeGreaterThan(SALES.length);
      expect(con).toBeLessThan(SALES.length * 2);
      expect([...clases].sort()).toEqual(
        nivel.melodia.cromatismo!.baja
          ? ['floreo', 'paso-que-baja', 'paso-que-sube']
          : ['floreo', 'paso-que-sube'],
      );
    },
  );

  it('en un curso que no lo canta o sin sitio, la melodía sale sin tocar', () => {
    const primero = NIVELES_PRACTICOS['profesional-1']!;
    const cuarto = NIVELES_PRACTICOS['elemental-4']!;
    for (const sal of SALES) {
      expect(melodiaConCromatismo(cuarto, 7, sal, 'minor', siempre, 200, true)).toEqual({
        grados: gradosDelNivel(cuarto, 7, sal, 'minor'),
        alter: [0, 0, 0, 0, 0, 0, 0],
        clase: null,
      });
      expect(melodiaConCromatismo(cuarto, 7, sal, 'major', siempre, 200, true).clase).toBeNull();
      // Pedida y sin intentos, o sin nada que se pueda escribir: la del curso.
      expect(melodiaConCromatismo(primero, 7, sal, 'major', siempre, 0, true).clase).toBeNull();
      expect(melodiaConCromatismo(primero, 7, sal, 'major', () => false, 5, true).clase).toBeNull();
      // Pedida, sale siempre.
      expect(
        melodiaConCromatismo(primero, 7, sal, 'major', siempre, 200, true).clase,
      ).not.toBeNull();
    }
  });

  it('se escribe con un solo signo, se oye y se explica', () => {
    const nivel = NIVELES_PRACTICOS['profesional-2']!;
    const vistas = new Set<string>();
    for (const sal of SALES) {
      const { oido, tonalidad } = melodiaDelNivel(nivel, 7, sal, 'cromatismo');
      expect(tonalidad.mode).toBe('major');
      const alteradas = oido.degrees.filter(
        (paso) => typeof paso !== 'string' && 'notes' in paso && paso.alter !== undefined,
      );
      expect(alteradas).toHaveLength(1);
      const dictado = dictadoEscrito(oido, tonalidad.tonic, tonalidad.mode);
      expect(dictado.notas.every((nota) => Math.abs(nota.alter) <= 1)).toBe(true);
      expect(dictado.enunciado).not.toMatch(/sensible|melódica/);
      const clase = /floreo cromático: baja medio tono desde .+ y vuelve/.test(oido.why)
        ? 'floreo'
        : 'paso';
      vistas.add(clase);
      if (clase === 'paso') {
        expect(oido.why).toMatch(/es una nota de paso cromática entre .+ y .+: parte el tono/);
      }
    }
    expect([...vistas].sort()).toEqual(['floreo', 'paso']);
  });

  it('si la alterada queda natural, la explicación dice que es un becuadro', () => {
    const nivel = NIVELES_PRACTICOS['profesional-2']!;
    const porques = Array.from(
      { length: 120 },
      (_, n) => melodiaDelNivel(nivel, 7, `becuadro ${n}`, 'cromatismo').oido.why,
    );
    expect(porques.some((porque) => / [A-G] becuadro es un/.test(porque))).toBe(true);
    expect(porques.some((porque) => / [A-G][#b] es un/.test(porque))).toBe(true);
    expect(porques.some((porque) => / [A-G][#b] becuadro/.test(porque))).toBe(false);
  });

  it('en el Profesional, la primera melodía de Practica y de Úsalo la lleva', () => {
    for (const [unidad, curso] of [
      ['p1-dictado', 'profesional-1'],
      ['p2-cantar', 'profesional-2'],
    ] as const) {
      for (const momento of ['practica', 'usalo'] as const) {
        const pasos = pasosDeLaPractica(
          findUnit(unidad)!.unit as PracticaUnit,
          NIVELES_PRACTICOS[curso]!,
          momento,
        );
        expect(JSON.stringify(pasos[0]!.ejercicio)).toMatch(/cromátic[oa]/);
        expect(JSON.stringify(pasos.at(-1)!.ejercicio)).toMatch(/menor melódica/);
      }
    }
    // En el Elemental no se pide, y sus melodías en mayor no cambian.
    const cuarto = NIVELES_PRACTICOS['elemental-4']!;
    expect(melodiaDelNivel(cuarto, 7, 'x', 'cromatismo')).toEqual(melodiaDelNivel(cuarto, 7, 'x'));
  });
});

describe('el cromatismo en menor', () => {
  const siempre = () => true;

  it('solo se alza el cuarto, que va al quinto, como floreo o de paso', () => {
    expect(conCromatismo([1, 3, 5, 4, 5, 8], 'floreo', siempre, 'minor')).toEqual({
      grados: [1, 3, 5, 4, 5, 8],
      alter: [0, 0, 0, 1, 0, 0],
      donde: 3,
    });
    expect(conCromatismo([1, 3, 4, 5, 8], 'paso-que-sube', siempre, 'minor')).toEqual({
      grados: [1, 3, 4, 4, 5, 8],
      alter: [0, 0, 0, 1, 0, 0],
      donde: 3,
    });
    // Otros tonos de la escala menor no se parten: ni 3–4 ni 1–2, ni el floreo del tercero.
    expect(conCromatismo([1, 2, 3, 4, 3, 1], 'paso-que-sube', siempre, 'minor')).toBeNull();
    expect(conCromatismo([1, 5, 4, 3, 4, 1], 'floreo', siempre, 'minor')).toBeNull();
    // Y en mayor sí: la regla de la dominante es solo del menor.
    expect(conCromatismo([1, 5, 2, 3, 1], 'paso-que-sube', siempre)?.donde).toBe(3);
  });

  it('solo se baja el quinto, que baja al cuarto', () => {
    expect(conCromatismo([1, 3, 5, 4, 3, 1], 'paso-que-baja', siempre, 'minor')).toEqual({
      grados: [1, 3, 5, 5, 4, 3, 1],
      alter: [0, 0, 0, -1, 0, 0, 0],
      donde: 3,
    });
    expect(conCromatismo([1, 5, 8, 7, 6, 5, 1], 'paso-que-baja', siempre, 'minor')).toBeNull();
  });

  it('no convive con la sensible: un séptimo que sube a la tónica la descarta', () => {
    expect(conCromatismo([1, 5, 4, 5, 7, 8], 'floreo', siempre, 'minor')).toBeNull();
    // Un séptimo que baja natural sí cabe.
    expect(conCromatismo([1, 8, 7, 6, 5, 4, 5, 1], 'floreo', siempre, 'minor')?.donde).toBe(5);
  });

  it.each(['profesional-1', 'profesional-2'])(
    'en %s la llevan algunas melodías en menor, y las demás salen con su sensible',
    (curso) => {
      const nivel = NIVELES_PRACTICOS[curso]!;
      const clases = new Set<string>();
      let conNota = 0;
      let menores = 0;
      for (let n = 0; n < 300; n += 1) {
        const { oido, tonalidad } = melodiaDelNivel(nivel, 7, `menor ${n}`);
        if (tonalidad.mode !== 'minor') {
          continue;
        }
        menores += 1;
        const cromatica = /floreo cromático|nota de paso cromática/.test(oido.why);
        const notas = oido.degrees.filter(
          (paso): paso is { notes: number[]; alter?: number[] } =>
            typeof paso !== 'string' && 'notes' in paso,
        );
        if (!cromatica) {
          expect(notas.every((nota) => (nota.alter?.[0] ?? 0) >= 0)).toBe(true);
          continue;
        }
        conNota += 1;
        // Una sola alterada, y es el cuarto alzado o el quinto bajado.
        const alteradas = notas.filter((nota) => nota.alter !== undefined);
        expect(alteradas).toHaveLength(1);
        const [grado] = alteradas[0]!.notes;
        const [cuanto] = alteradas[0]!.alter!;
        expect(((grado! - 1) % 7) + 1).toBe(cuanto === 1 ? 4 : 5);
        clases.add(cuanto === 1 ? 'sube' : 'baja');
        expect(oido.why).not.toMatch(/sensible|melódica/);
        const dictado = dictadoEscrito(oido, tonalidad.tonic, 'minor');
        expect(dictado.notas.every((nota) => Math.abs(nota.alter) <= 1)).toBe(true);
      }
      // Se pide una de cada tres y no siempre hay sitio: sale entre una de diez y cuatro de diez.
      expect(conNota / menores).toBeGreaterThan(0.1);
      expect(conNota / menores).toBeLessThan(0.4);
      expect([...clases].sort()).toEqual(
        nivel.melodia.cromatismo!.baja ? ['baja', 'sube'] : ['sube'],
      );
    },
  );

  it('pedida, sale siempre, y en una tonalidad donde el cuarto alzado cabe en un signo', () => {
    for (const curso of ['profesional-1', 'profesional-2']) {
      for (let n = 0; n < 120; n += 1) {
        const { oido, tonalidad } = melodiaDelNivel(
          NIVELES_PRACTICOS[curso]!,
          7,
          `pedida ${n}`,
          'cromatismo-en-menor',
        );
        expect(tonalidad.mode).toBe('minor');
        // Ni Do♯ ni Sol♯ menor: su cuarto ya lleva sostenido.
        expect([1, 8]).not.toContain(tonalidad.tonic);
        expect(oido.why).toMatch(/floreo cromático|nota de paso cromática/);
      }
    }
  });

  it('en el Elemental las melodías en menor no cambian', () => {
    const cuarto = NIVELES_PRACTICOS['elemental-4']!;
    for (const sal of SALES) {
      expect(melodiaDelNivel(cuarto, 7, sal, 'cromatismo-en-menor')).toEqual(
        melodiaDelNivel(cuarto, 7, sal),
      );
      expect(melodiaDelNivel(cuarto, 7, sal).oido.why).not.toMatch(/cromátic/);
    }
  });

  it('en el Profesional, la melodía de en medio de Practica la lleva en menor', () => {
    for (const [unidad, curso] of [
      ['p1-dictado', 'profesional-1'],
      ['p2-cantar', 'profesional-2'],
    ] as const) {
      const pasos = pasosDeLaPractica(
        findUnit(unidad)!.unit as PracticaUnit,
        NIVELES_PRACTICOS[curso]!,
        'practica',
      );
      expect(pasos).toHaveLength(3);
      const enMedio = JSON.stringify(pasos[1]!.ejercicio);
      expect(enMedio).toMatch(/cromátic[oa]/);
      expect(enMedio).toMatch(/En [A-G][#b]? menor/);
    }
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
    '%s: tres lecciones de su tipo, con la unidad por origen y con ids únicos',
    (_, unit) => {
      const lecciones = leccionesDeLaUnidad(unit, 0, 'major', lessonNotes);
      for (const leccion of lecciones) {
        const pasos = leccion.pasos.filter((paso) => paso.clase === 'ejercicio');
        expect(pasos.length, leccion.momento).toBeGreaterThan(0);
        for (const paso of pasos) {
          // La única posición de la unidad en la cola del repaso (adr/0282).
          expect(paso.origen).toEqual({ unitId: unit.id, index: 0 });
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

/**
 * El dictado en clave de fa (adr/0262): el segundo de cada lección desde 3.º del
 * Elemental, escrito en las mismas líneas que el de sol y sonando donde se escribe.
 */
describe('el dictado en clave de fa', () => {
  const dictados = (unidad: string, curso: string) =>
    MOMENTOS.map((momento) =>
      pasosDeLaPractica(
        findUnit(unidad)!.unit as PracticaUnit,
        NIVELES_PRACTICOS[curso]!,
        momento,
      ).map((paso) => paso.ejercicio as Extract<Ejercicio, { tipo: 'dictado-melodico' }>),
    );

  it('es el segundo de cada lección desde 3.º del Elemental, y antes ninguno', () => {
    for (const [unidad, curso] of [
      ['e3-dictado', 'elemental-3'],
      ['e4-dictado', 'elemental-4'],
      ['p1-dictado', 'profesional-1'],
      ['p2-dictado', 'profesional-2'],
    ] as const) {
      for (const leccion of dictados(unidad, curso)) {
        expect(leccion.map((dictado, indice) => [indice, dictado.clave])).toEqual(
          leccion.map((_, indice) => [indice, indice === 1 ? 'fa' : 'sol']),
        );
        expect(leccion[1]!.enunciado).toMatch(/Va en clave de fa, y suena grave\.$/);
        expect(leccion[0]!.enunciado).not.toMatch(/clave de fa/);
      }
    }
    for (const [unidad, curso] of [
      ['e1-dictado', 'elemental-1'],
      ['e2-dictado', 'elemental-2'],
    ] as const) {
      expect(
        dictados(unidad, curso)
          .flat()
          .every((dictado) => dictado.clave === 'sol'),
      ).toBe(true);
    }
  });

  it('en las doce tónicas y los dos modos ocupa las mismas líneas que en sol y suena donde se escribe', () => {
    const melodia = melodiaDelNivel(NIVELES_PRACTICOS['elemental-4']!, 7, 'fa').oido;
    for (const mode of ['major', 'minor'] as const) {
      // La misma melodía con la casa de cada modo.
      const oido = {
        ...melodia,
        degrees: [mode === 'major' ? ('I' as const) : ('i' as const), ...melodia.degrees.slice(1)],
      };
      for (let tonic = 0; tonic < 12; tonic += 1) {
        const enSol = dictadoEscrito(oido, tonic as PitchClass, mode);
        const enFa = dictadoEscrito(oido, tonic as PitchClass, mode, false, 'fa');
        expect(enFa.clave).toBe('fa');
        expect(enFa.armadura).toEqual(enSol.armadura);
        // Las mismas letras y alteraciones, una o dos octavas abajo.
        const octavas = enSol.notas[0]!.octave - enFa.notas[0]!.octave;
        expect([1, 2]).toContain(octavas);
        expect(enFa.notas).toEqual(
          enSol.notas.map((nota) => ({ ...nota, octave: nota.octave - octavas })),
        );
        // La tónica cae donde cae en sol: entre la segunda adicional de abajo y la tercera línea.
        const tonica = (dictado: typeof enSol, clave: 'sol' | 'fa') => {
          const primera = dictado.notas[0]!;
          const grado = melodiaEscrita(oido, tonic as PitchClass, mode).grados[0]!;
          return pasoEnElPentagrama(primera, clave) - (grado - 1);
        };
        expect(tonica(enFa, 'fa')).toBeGreaterThanOrEqual(-2);
        expect(tonica(enFa, 'fa')).toBeLessThanOrEqual(4);
        // Lleva la tonalidad en la que está escrito, para sonar en ella.
        expect(enSol.oido.en).toEqual({ tonic, mode });
        expect(enFa.oido.en).toEqual({ tonic, mode });
        // Y suena esas octavas abajo: la casa no baja, la melodía sí.
        const arriba = programaDe(enSol.oido, tonic as PitchClass, mode, 60);
        const abajo = programaDe(enFa.oido, tonic as PitchClass, mode, 60);
        expect(abajo[0]!.midis).toEqual(arriba[0]!.midis);
        expect(abajo.slice(1).map((paso) => paso.midis)).toEqual(
          arriba.slice(1).map((paso) => paso.midis.map((midi) => midi - 12 * octavas)),
        );
      }
    }
  });
});

/**
 * Leer un ritmo en compás de amalgama (adr/0263): el 5/8 y el 7/8, desde 4.º del
 * Elemental, que es donde se explican, con la corchea de pulso.
 */
describe('el ritmo en amalgama', () => {
  const lecturas = (unidad: string, curso: string, momento: (typeof MOMENTOS)[number]) =>
    pasosDeLaPractica(
      findUnit(unidad)!.unit as PracticaUnit,
      NIVELES_PRACTICOS[curso]!,
      momento,
    ).map((paso) => paso.ejercicio as Extract<Ejercicio, { tipo: 'leer-ritmo' }>);

  it('los cursos que no la han visto no la leen', () => {
    for (const curso of ['elemental-1', 'elemental-2', 'elemental-3']) {
      expect(ritmoEnAmalgama(NIVELES_PRACTICOS[curso]!, 2, 'x')).toBeNull();
    }
    for (const momento of MOMENTOS) {
      expect(
        lecturas('e3-leer-ritmo', 'elemental-3', momento).every(
          (ritmo) => ritmo.amalgama === undefined,
        ),
      ).toBe(true);
    }
  });

  it('desde 4.º es la última lectura de Practica y de Úsalo, y ninguna de Aprende', () => {
    for (const [unidad, curso] of [
      ['e4-leer-ritmo', 'elemental-4'],
      ['p1-leer-ritmo', 'profesional-1'],
      ['p2-leer-ritmo', 'profesional-2'],
    ] as const) {
      for (const momento of MOMENTOS) {
        const leidas = lecturas(unidad, curso, momento);
        expect(leidas.map((ritmo) => ritmo.amalgama !== undefined)).toEqual(
          leidas.map((_, indice) => momento !== 'aprende' && indice === leidas.length - 1),
        );
      }
    }
  });

  it('cada grupo lo llena una celda, el pulso es la corchea y el compás suma lo que dice', () => {
    const cuarto = NIVELES_PRACTICOS['elemental-4']!;
    const vistas = new Set<string>();
    for (let n = 0; n < 60; n += 1) {
      const ritmo = ritmoEnAmalgama(cuarto, 2, `amalgama-${n}`)!;
      const grupos = ritmo.amalgama!;
      vistas.add(grupos.join('+'));
      const corcheas = grupos.reduce((suma, uno) => suma + uno, 0);
      expect([5, 7]).toContain(corcheas);
      expect(ritmo.pulsosPorCompas).toBe(corcheas);
      expect(ritmo.compuesto).toBe(false);
      expect(negrasPorPulso(ritmo)).toBe(0.5);
      expect(ritmo.bpm).toBeLessThanOrEqual(BPM_DE_LA_CORCHEA_EN_AMALGAMA);
      // Dos compases: una celda por grupo, y cada una dura lo que su grupo.
      expect(ritmo.ritmo).toHaveLength(2 * grupos.length);
      ritmo.ritmo.forEach((celda, indice) => {
        const negras = CELDAS[celda].golpes.reduce((suma, golpe) => suma + golpe.negras, 0);
        expect(negras).toBe(grupos[indice % grupos.length]! / 2);
      });
      expect(ritmo.enunciado).toContain(`en ${corcheas}/8 (${grupos.join('+')})`);
      expect(ritmo.enunciado).toMatch(/El metrónomo marca cada corchea\.$/);
      expect(ritmo.porque).toContain(`a ${ritmo.bpm} la corchea`);
      // Los golpes caen en corcheas enteras, y la tolerancia no baja de la de siempre.
      const corchea = 60_000 / ritmo.bpm;
      for (const golpe of golpesEsperados(ritmo)) {
        expect(Math.abs(golpe / corchea - Math.round(golpe / corchea))).toBeLessThan(0.01);
      }
      expect(toleranciaDelPulso(ritmo)).toBeGreaterThanOrEqual(46);
    }
    expect([...vistas].sort()).toEqual(['2+2+3', '2+3', '3+2', '3+2+2']);
  });

  it('el pulso de un simple es la negra y el de un compuesto, la negra con puntillo', () => {
    expect(negrasPorPulso({ compuesto: false })).toBe(1);
    expect(negrasPorPulso({ compuesto: true })).toBe(1.5);
  });
});
