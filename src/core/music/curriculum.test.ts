import { describe, expect, it } from 'vitest';

import { ARPEGIO_IDS } from './arpegios';
import {
  ASIGNATURAS,
  COURSES,
  DESTREZA_DE_LA_PRACTICA,
  DESTREZAS,
  findUnit,
  GRADES,
  porAsignatura,
  TOTAL_XP,
  UNIT_ORDER,
  type Asignatura,
  type Unit,
} from './curriculum';
import { LESSONS } from './lessons';
import { companeras } from './ejercicios/generar';

/**
 * Lo que tiene que cumplir el temario aunque se reordene.
 *
 * Se reescribió al estilo del conservatorio y por el camino salió a la luz que
 * cinco unidades repetían palabra por palabra la lección de otra: prometían algo
 * nuevo en el camino y daban lo mismo. Nada lo vigilaba. Estas pruebas no miran
 * qué se enseña —eso es del temario— sino que el temario no se contradiga ni deje
 * a nadie con un avance que ya no encaja.
 */

const UNIDADES: readonly Unit[] = COURSES.flatMap((course) => course.units);

/**
 * Las unidades que han existido alguna vez, tal cual se guardaban.
 *
 * Es una lista fija a propósito: el avance de quien ya estudió las guarda por
 * este nombre —en su navegador y en su cuenta—, y renombrar una sin más le
 * borraría lo hecho sin avisar. Sale de la historia de `curriculum.ts`.
 */
const LAS_QUE_HABIA = [
  'e1-grados',
  'e1-escala',
  'e1-oido',
  'e1-repaso',
  'e2-calidades',
  'e2-menor',
  'e2-repaso',
  'e3-rueda',
  'e3-oido',
  'e3-pentatonica',
  'e4-escalas',
  'e4-pentatonica',
  'e4-blues',
  'p1-funciones',
  'p1-oido',
  'p1-escala',
  'p1-repaso',
  'p2-cuatriadas',
  'p2-cifrado',
  'p2-oido',
  'p3-prestados',
  'p3-oido',
  'p3-mixolidio',
  'p4-sustituciones',
  'p4-tritono',
  'p4-oido',
  'p5-modos',
  'p5-oido',
  'p5-dorico',
  'p5-frigio',
  'p6-cadencias',
  'p6-armonica',
  'p6-oido',
  'p6-repaso',
  // Las del temario del conservatorio (adr/0096), que se quedaron fuera de la
  // lista al escribirlas: sin ellas, renombrar una no lo cazaba nadie.
  'e1-notas',
  'e1-claves',
  'e1-ritmo',
  'e2-escala-mayor',
  'e2-intervalos',
  'e2-oido-intervalos',
  'e3-menores',
  'p2-inversiones',
  'p2-enlaces',
  'p4-secundarias',
  'p4-modulacion',
  'p5-napolitana',
  // El temario ampliado: lenguaje moderno, armonía, composición, oído y tocar.
  'e2-sincopa',
  'e3-compuesto',
  'e3-cromatica',
  'e4-cifrado',
  'e4-transporte',
  'e4-compuestos',
  'p1-menor-andaluza',
  'p2-notas-extranas',
  'p2-pedal',
  'p3-cuatriadas-diatonicas',
  'p3-quintas',
  'p5-tensiones',
  'e2-motivo-y-frase',
  'e3-periodo-y-forma',
  'e4-esquemas-pop',
  'e4-armonizar',
  'p1-plagal-rock',
  'p4-rearmonizar',
  'e2-oido-melodia',
  'e4-oido-esquemas',
  'p2-oido-inversiones',
  'p3-oido-especies',
  'p4-oido-secundarias',
  'e3-blues-mayor',
  'e3-melodica',
  'p5-tonos',
  'p6-lidio',
  'p6-locrio',
  // La segunda oleada: armonía avanzada y jazz, forma, análisis y CAGED.
  'p6-acorde-escala',
  'p5-disminuidos',
  'p5-modulacion-cromatica',
  'p6-jazz',
  'e1-expresion',
  'e3-formas-clasicas',
  'p1-analisis',
  'e4-caged',
  // Los arpegios: los cursos de acordes, que no tenían nada que tocar.
  'e4-arpegio-tonales',
  'p2-arpegio-inversiones',
  'p3-arpegio-septimas',
  'p3-arpegio-ii-v-i',
  'p4-arpegio-secundaria',
  // El oído que suena: el dictado rítmico y las escalas enteras.
  'e1-oido-ritmo',
  'e2-oido-sincopa',
  'e3-oido-escalas',
  'p6-oido-modos',
  // El reparto del Profesional por asignatura (adr/0160) no añadió ni renombró
  // ninguna: movió 46 de curso y les puso asignatura. Si una se renombrara aquí,
  // el avance de quien la hizo se perdería sin avisar.
  // La teoría que faltaba de Lenguaje Musical y de Análisis (adr/0169).
  'e3-intervalos-alterados',
  'e3-siete-claves',
  'e4-amalgama',
  'e4-grupos-artificiales',
  'e4-enarmonias',
  'p2-ornamentos',
  'p5-texturas',
  'p5-variacion-y-rondo',
  'p5-forma-sonata',
  'p6-coral',
  'p6-estilos',
  // La teoría de 2.º del Profesional cuando los ornamentos pasaron a 1.º (adr/0176).
  'p2-claves-y-transporte',
  // Las prácticas de Lenguaje Musical, cuatro por curso (adr/0169).
  'e1-leer-ritmo',
  'e1-cantar',
  'e1-dictado',
  'e1-leer-notas',
  'e2-leer-ritmo',
  'e2-cantar',
  'e2-dictado',
  'e2-leer-notas',
  'e3-leer-ritmo',
  'e3-cantar',
  'e3-dictado',
  'e3-leer-notas',
  'e4-leer-ritmo',
  'e4-cantar',
  'e4-dictado',
  'e4-leer-notas',
  'p1-leer-ritmo',
  'p1-cantar',
  'p1-dictado',
  'p1-leer-notas',
  'p2-leer-ritmo',
  'p2-cantar',
  'p2-dictado',
  'p2-leer-notas',
];

/**
 * Las unidades que eran del Profesional antes del reparto por asignatura.
 *
 * El reparto las cambió de curso **dentro del mismo grado**, y eso es lo que deja
 * igual lo que abre cada plan: el plan cuelga del grado (`core/billing/access.ts`).
 * Una que saltara al Elemental se regalaría, y una que saltara al Profesional se
 * cerraría a quien la tenía gratis.
 */
const DEL_PROFESIONAL_ANTES_DEL_REPARTO = [
  'p1-funciones',
  'p1-oido',
  'p6-cadencias',
  'p6-oido',
  'p1-menor-andaluza',
  'p1-analisis',
  'p2-inversiones',
  'p2-oido-inversiones',
  'p2-arpegio-inversiones',
  'p2-enlaces',
  'p2-notas-extranas',
  'p2-pedal',
  'p2-cuatriadas',
  'p2-cifrado',
  'p2-oido',
  'p3-oido-especies',
  'p3-arpegio-septimas',
  'p3-cuatriadas-diatonicas',
  'p3-arpegio-ii-v-i',
  'p3-quintas',
  'p4-secundarias',
  'p4-oido-secundarias',
  'p4-arpegio-secundaria',
  'p4-modulacion',
  'p3-prestados',
  'p3-oido',
  'p1-plagal-rock',
  'p5-napolitana',
  'p4-sustituciones',
  'p4-oido',
  'p4-rearmonizar',
  'e4-compuestos',
  'p5-tensiones',
  'p5-tonos',
  'p5-disminuidos',
  'p5-modulacion-cromatica',
  'p5-modos',
  'p5-oido',
  'p5-dorico',
  'p5-frigio',
  'p3-mixolidio',
  'p6-lidio',
  'p6-locrio',
  'p6-oido-modos',
  'p6-acorde-escala',
  'p6-jazz',
];

/**
 * Las que llegaron al Profesional después del reparto, nuevas y en su curso: la
 * teoría de Lenguaje de 2.º, el Análisis de 5.º y 6.º y las prácticas de 1.º y 2.º
 * (adr/0169). No movieron ninguna de las de antes.
 */
const NUEVAS_DEL_PROFESIONAL = [
  'p2-ornamentos',
  'p5-texturas',
  'p5-variacion-y-rondo',
  'p5-forma-sonata',
  'p6-coral',
  'p6-estilos',
  'p1-leer-ritmo',
  'p1-cantar',
  'p1-dictado',
  'p1-leer-notas',
  'p2-leer-ritmo',
  'p2-cantar',
  'p2-dictado',
  'p2-leer-notas',
  // Los ornamentos pasaron a 1.º y 2.º se quedaba sin teoría (adr/0176).
  'p2-claves-y-transporte',
];

/**
 * Las que se quitaron, y por qué: las cinco repetían la lección de otra unidad
 * —los dos «repaso» de grados y de funciones, el de cadencias, el sustituto
 * tritonal y la escala mayor tocada otra vez—. Lo que tuviera hecho alguien en
 * ellas se suelta al leer el avance (`parseProgress`).
 */
const RETIRADAS = ['e1-repaso', 'p1-escala', 'p1-repaso', 'p4-tritono', 'p6-repaso'];

/** Los cursos por los que alguien pudo elegir empezar, que también se guardan. */
const CURSOS_QUE_HABIA = [
  'elemental-1',
  'elemental-2',
  'elemental-3',
  'elemental-4',
  'profesional-1',
  'profesional-2',
  'profesional-3',
  'profesional-4',
  'profesional-5',
  'profesional-6',
];

/** Los cursos de Lenguaje Musical: el Elemental entero y 1.º y 2.º del Profesional. */
const CURSOS_DE_LENGUAJE = [
  'elemental-1',
  'elemental-2',
  'elemental-3',
  'elemental-4',
  'profesional-1',
  'profesional-2',
] as const;

/** Los valores que salen más de una vez, una vez por cada repetición. */
function repetidos(valores: readonly string[]): readonly string[] {
  return valores.filter((valor, indice) => valores.indexOf(valor) !== indice);
}

describe('el temario', () => {
  it('no repite identificadores de unidad ni de curso', () => {
    expect(repetidos(UNIT_ORDER)).toEqual([]);
    expect(repetidos(COURSES.map((course) => course.id))).toEqual([]);
  });

  it('el orden de estudio son las unidades de los cursos, una vez cada una', () => {
    expect(UNIT_ORDER).toEqual(UNIDADES.map((unit) => unit.id));
    for (const course of COURSES) {
      for (const unit of course.units) {
        expect(findUnit(unit.id)).toEqual({ course, unit });
      }
    }
    expect(findUnit('no-existe')).toBeNull();
  });

  it('ningún curso está vacío', () => {
    for (const course of COURSES) {
      expect(course.units.length, course.id).toBeGreaterThan(0);
    }
  });

  it('cada curso tiene su año correlativo dentro del grado, empezando por el primero', () => {
    for (const grade of GRADES) {
      const years = COURSES.filter((course) => course.grade === grade.id).map(
        (course) => course.year,
      );
      expect(years.length, grade.id).toBeGreaterThan(0);
      expect(years, grade.id).toEqual(years.map((_, index) => index + 1));
    }
  });

  it('los grados van en orden: todo el Elemental antes que el Profesional', () => {
    const puestos = COURSES.map((course) => GRADES.findIndex((grade) => grade.id === course.grade));
    expect(puestos).toEqual([...puestos].sort((a, b) => a - b));
  });

  it('el oído de la rueda va detrás de las tríadas y los grados, que es lo que se oye', () => {
    // Pregunta por el IV, el bVII y la dominante del iv: sin acordes no se puede contar.
    const puesto = (id: string) => UNIT_ORDER.indexOf(id);
    expect(puesto('e3-oido')).toBeGreaterThan(puesto('e2-calidades'));
    expect(puesto('e3-oido')).toBeGreaterThan(puesto('e1-grados'));
    expect(puesto('e3-oido')).toBeGreaterThan(puesto('e3-rueda'));
  });

  /**
   * Un arpegio se toca detrás de la teoría que nombra sus acordes y del oído que
   * los distingue: tocar un V7/V sin saber qué es una dominante secundaria es
   * mover los dedos a ciegas.
   */
  it('cada arpegio va detrás de su teoría y de su oído', () => {
    const puesto = (id: string) => UNIT_ORDER.indexOf(id);
    const detras: Readonly<Record<string, readonly string[]>> = {
      'e4-arpegio-tonales': ['e2-calidades', 'e1-grados', 'e1-oido'],
      'p2-arpegio-inversiones': ['p2-inversiones', 'p2-oido-inversiones'],
      'p3-arpegio-septimas': ['p2-cuatriadas', 'p3-oido-especies'],
      'p3-arpegio-ii-v-i': ['p3-cuatriadas-diatonicas'],
      'p4-arpegio-secundaria': ['p4-secundarias', 'p4-oido-secundarias'],
    };
    for (const [arpegio, antes] of Object.entries(detras)) {
      expect(puesto(arpegio), arpegio).toBeGreaterThan(-1);
      for (const id of antes) {
        expect(puesto(arpegio), `${arpegio} detrás de ${id}`).toBeGreaterThan(puesto(id));
      }
    }
  });

  /**
   * Lo que se oye va detrás de lo que lo explica: un dictado de síncopas sin saber
   * qué es una síncopa, o un dórico de oído sin haberlo tocado, se contesta a
   * ciegas.
   */
  it('el dictado rítmico y las escalas de oído van detrás de lo que preguntan', () => {
    const puesto = (id: string) => UNIT_ORDER.indexOf(id);
    const detras: Readonly<Record<string, readonly string[]>> = {
      'e1-oido-ritmo': ['e1-ritmo'],
      'e2-oido-sincopa': ['e1-oido-ritmo', 'e2-sincopa', 'e3-compuesto'],
      'e3-oido-escalas': ['e3-menores', 'e4-escalas', 'e3-melodica', 'e4-blues'],
      'p6-oido-modos': ['p5-modos', 'p5-dorico', 'p6-lidio', 'p6-locrio'],
    };
    for (const [oido, antes] of Object.entries(detras)) {
      expect(puesto(oido), oido).toBeGreaterThan(-1);
      for (const id of antes) {
        expect(puesto(oido), `${oido} detrás de ${id}`).toBeGreaterThan(puesto(id));
      }
    }
    // El compás compuesto y el tresillo, en 2.º como en Elda (adr/0176), y
    // delante de su oído y de su lectura: son su Úsalo.
    expect(findUnit('e3-compuesto')!.course.id).toBe('elemental-2');
    expect(companeras(findUnit('e3-compuesto')!.unit).map((unit) => unit.id)).toEqual([
      'e2-oido-sincopa',
      'e2-leer-ritmo',
    ]);
    // El ritmo simple, en el primer curso; lo que se sale del pulso, uno más tarde.
    expect(findUnit('e1-oido-ritmo')!.course.id).toBe('elemental-1');
    expect(findUnit('e2-oido-sincopa')!.course.id).toBe('elemental-2');
    expect(findUnit('p6-oido-modos')!.course.grade).toBe('profesional');
  });

  /**
   * Como en Elda (adr/0176): las notas de adorno en 1.º del Profesional, detrás de
   * los modos; y en 2.º, las claves que faltan y el transporte, detrás de las
   * siete claves, los intervalos y las armaduras que usan.
   */
  it('los ornamentos son de 1.º del Profesional y el transporte escrito, de 2.º', () => {
    const puesto = (id: string) => UNIT_ORDER.indexOf(id);
    expect(findUnit('p2-ornamentos')!.course.id).toBe('profesional-1');
    expect(puesto('p2-ornamentos')).toBeGreaterThan(puesto('p5-modos'));
    expect(findUnit('p2-claves-y-transporte')!.course.id).toBe('profesional-2');
    for (const antes of ['e3-siete-claves', 'e2-intervalos', 'e3-rueda', 'e4-enarmonias']) {
      expect(puesto('p2-claves-y-transporte'), antes).toBeGreaterThan(puesto(antes));
    }
  });

  it('un arpegio vale lo que una escala', () => {
    const deTocar = UNIDADES.filter((unit) => unit.kind === 'play');
    expect(new Set(deTocar.map((unit) => unit.xp))).toEqual(new Set([35]));
  });

  it('el total de XP es la suma de las unidades', () => {
    expect(TOTAL_XP).toBe(UNIDADES.reduce((total, unit) => total + unit.xp, 0));
  });
});

/**
 * Lo que coló cinco unidades repetidas: dos unidades con la misma lección son la
 * misma unidad con dos títulos. Lo mismo con el oído y con lo que se toca.
 */
describe('cada unidad enseña algo que no enseña otra', () => {
  it('ninguna lección de teoría la usan dos unidades', () => {
    const lecciones = UNIDADES.flatMap((unit) => (unit.kind === 'theory' ? [unit.lesson] : []));
    expect(repetidos(lecciones)).toEqual([]);
  });

  it('ninguna práctica se repite en un curso', () => {
    for (const course of COURSES) {
      const practicas = course.units.flatMap((unit) =>
        unit.kind === 'practica' ? [unit.practica] : [],
      );
      expect(repetidos(practicas), course.id).toEqual([]);
    }
  });

  it('ningún ejercicio de oído lo usan dos unidades', () => {
    const oidos = UNIDADES.flatMap((unit) => (unit.kind === 'ear' ? [unit.ear] : []));
    expect(repetidos(oidos)).toEqual([]);
  });

  it('ninguna escala se toca en dos unidades', () => {
    const escalas = UNIDADES.flatMap((unit) =>
      unit.kind === 'play' && unit.scaleId !== undefined ? [unit.scaleId] : [],
    );
    expect(repetidos(escalas)).toEqual([]);
  });

  it('ningún arpegio se toca en dos unidades, y cada uno lo toca alguna', () => {
    const arpegios = UNIDADES.flatMap((unit) =>
      unit.kind === 'play' && unit.arpegio !== undefined ? [unit.arpegio] : [],
    );
    expect(repetidos(arpegios)).toEqual([]);
    // Un arpegio del catálogo que no toca ninguna unidad no se ve en ninguna parte.
    expect([...arpegios].sort()).toEqual([...ARPEGIO_IDS].sort());
  });

  it('cada unidad de tocar trae una escala o un arpegio, nunca las dos', () => {
    for (const unit of UNIDADES) {
      if (unit.kind === 'play') {
        expect((unit.scaleId === undefined) !== (unit.arpegio === undefined), unit.id).toBe(true);
      }
    }
  });

  it('cada lección escrita la usa alguna unidad', () => {
    // Una lección sin unidad no se ve en ninguna parte: o sobra, o falta su unidad.
    const usadas = new Set(
      UNIDADES.flatMap((unit) => (unit.kind === 'theory' ? [unit.lesson] : [])),
    );
    for (const lesson of LESSONS) {
      expect(usadas, lesson.id).toContain(lesson.id);
    }
  });

  it('cada unidad de teoría apunta a una lección que existe', () => {
    const escritas = new Set(LESSONS.map((lesson) => lesson.id));
    for (const unit of UNIDADES) {
      if (unit.kind === 'theory') {
        expect(escritas, unit.id).toContain(unit.lesson);
      }
    }
  });
});

/**
 * Lo que ya hay guardado se escribió con un temario anterior. Una unidad se puede
 * mover de curso conservando su nombre, pero no desaparecer sin decirlo.
 */
describe('lo que el avance de alguien pudo guardar', () => {
  it('cada unidad que existió sigue en el temario o está retirada a sabiendas', () => {
    const ahora = new Set(UNIT_ORDER);
    const perdidas = LAS_QUE_HABIA.filter((id) => !ahora.has(id) && !RETIRADAS.includes(id));
    expect(perdidas).toEqual([]);
  });

  it('una retirada no vuelve con el mismo nombre', () => {
    // Reaparecer daría por hecha una unidad nueva a quien hizo la vieja, que
    // enseñaba otra cosa. Una unidad nueva lleva un nombre nuevo.
    for (const id of RETIRADAS) {
      expect(findUnit(id), id).toBeNull();
    }
  });

  it('las retiradas son unidades que existieron', () => {
    for (const id of RETIRADAS) {
      expect(LAS_QUE_HABIA).toContain(id);
    }
  });

  it('el reparto por asignatura no cambió de grado ninguna unidad, y por eso tampoco de plan', () => {
    const delProfesional = UNIDADES.filter(
      (unit) => findUnit(unit.id)!.course.grade === 'profesional',
    ).map((unit) => unit.id);
    expect([...delProfesional].sort()).toEqual(
      [...DEL_PROFESIONAL_ANTES_DEL_REPARTO, ...NUEVAS_DEL_PROFESIONAL].sort(),
    );
  });

  it('los cursos por los que se pudo elegir empezar siguen existiendo', () => {
    const ahora = COURSES.map((course) => course.id);
    expect(ahora).toEqual(expect.arrayContaining(CURSOS_QUE_HABIA));
  });
});

/**
 * La asignatura de cada unidad (adr/0160): la del decreto valenciano 158/2007 en
 * el Profesional, Lenguaje Musical en el Elemental, y Guitarra para lo que se toca
 * y lo de música moderna.
 */
describe('la asignatura de cada unidad', () => {
  const asignaturasDelCurso = (courseId: string): ReadonlySet<Asignatura> =>
    new Set(COURSES.find((course) => course.id === courseId)!.units.map((u) => u.asignatura));

  it('cada unidad tiene una asignatura que existe', () => {
    for (const unit of UNIDADES) {
      expect(Object.keys(ASIGNATURAS), unit.id).toContain(unit.asignatura);
    }
  });

  it('solo Lenguaje Musical lleva destreza, y la lleva siempre', () => {
    for (const unit of UNIDADES) {
      if (unit.asignatura === 'lenguaje') {
        expect(Object.keys(DESTREZAS), unit.id).toContain(unit.destreza);
      } else {
        expect(unit.destreza, unit.id).toBeUndefined();
      }
    }
  });

  it('lo que se toca es de Guitarra', () => {
    for (const unit of UNIDADES.filter((u) => u.kind === 'play')) {
      expect(unit.asignatura, unit.id).toBe('guitarra');
    }
  });

  it('el Elemental es Lenguaje Musical, con la guitarra al lado', () => {
    for (const course of COURSES.filter((c) => c.grade === 'elemental')) {
      const asignaturas = asignaturasDelCurso(course.id);
      expect(asignaturas, course.id).toContain('lenguaje');
      for (const asignatura of asignaturas) {
        expect(['lenguaje', 'guitarra'], course.id).toContain(asignatura);
      }
    }
  });

  it('el Profesional sigue al decreto: Lenguaje en 1.º y 2.º, Armonía en 3.º y 4.º, Análisis en 5.º', () => {
    const delDecreto: Readonly<Record<string, Asignatura>> = {
      'profesional-1': 'lenguaje',
      'profesional-2': 'lenguaje',
      'profesional-3': 'armonia',
      'profesional-4': 'armonia',
      'profesional-5': 'analisis',
      'profesional-6': 'analisis',
    };
    for (const [curso, asignatura] of Object.entries(delDecreto)) {
      for (const otra of asignaturasDelCurso(curso)) {
        // Lo que no es del decreto en ese curso solo puede ser Guitarra.
        expect([asignatura, 'guitarra'], `${curso}: ${otra}`).toContain(otra);
      }
    }
    // Y cada asignatura del decreto tiene al menos una unidad en su sitio.
    for (const curso of Object.keys(delDecreto)) {
      expect(asignaturasDelCurso(curso), curso).toContain(delDecreto[curso]);
    }
  });

  it('las cuatro destrezas tienen nombre', () => {
    expect(Object.keys(DESTREZAS).sort()).toEqual(['audicion', 'entonacion', 'ritmo', 'teoria']);
  });

  /**
   * Lo que pidió el usuario y examina la prueba de acceso: en cada curso de
   * Lenguaje Musical, las cuatro destrezas (adr/0169).
   */
  it('cada curso de Lenguaje tiene las cuatro destrezas', () => {
    for (const curso of [...CURSOS_DE_LENGUAJE]) {
      const destrezas = new Set(
        COURSES.find((course) => course.id === curso)!.units.map((unit) => unit.destreza),
      );
      for (const destreza of Object.keys(DESTREZAS)) {
        expect(destrezas, `${curso}: ${destreza}`).toContain(destreza);
      }
    }
  });

  it('agrupar un curso por asignatura no pierde ni repite unidades, y respeta el orden', () => {
    for (const course of COURSES) {
      const grupos = porAsignatura(course);
      const todas = grupos.flatMap((grupo) => grupo.units.map((unit) => unit.id));
      expect([...todas].sort(), course.id).toEqual(course.units.map((u) => u.id).sort());
      for (const grupo of grupos) {
        expect(grupo.units.length).toBeGreaterThan(0);
        const puestos = grupo.units.map((unit) => UNIT_ORDER.indexOf(unit.id));
        expect(puestos).toEqual([...puestos].sort((a, b) => a - b));
        expect(grupo.units.every((unit) => unit.asignatura === grupo.asignatura)).toBe(true);
      }
      // En el orden de las asignaturas, no en el de aparición.
      const orden = Object.keys(ASIGNATURAS);
      const vistas = grupos.map((grupo) => orden.indexOf(grupo.asignatura));
      expect(vistas).toEqual([...vistas].sort((a, b) => a - b));
    }
  });
});

/**
 * Las unidades prácticas (adr/0169): una de cada cosa en cada curso de Lenguaje,
 * de Lenguaje y con la destreza de lo que hacen, y detrás de la teoría que usan.
 */
describe('las unidades prácticas', () => {
  const practicas = UNIDADES.filter((unit) => unit.kind === 'practica');

  it('cada curso de Lenguaje lleva una de cada práctica, y solo ellos', () => {
    for (const course of COURSES) {
      const suyas = course.units.flatMap((unit) =>
        unit.kind === 'practica' ? [unit.practica] : [],
      );
      const esperadas = (CURSOS_DE_LENGUAJE as readonly string[]).includes(course.id)
        ? ['cantar', 'dictado', 'leer-notas', 'leer-ritmo']
        : [];
      expect([...suyas].sort(), course.id).toEqual(esperadas);
    }
  });

  it('son de Lenguaje, con la destreza de lo que hacen, y valen más que reconocer', () => {
    for (const unit of practicas) {
      expect(unit.asignatura, unit.id).toBe('lenguaje');
      expect(unit.destreza, unit.id).toBe(DESTREZA_DE_LA_PRACTICA[unit.practica]);
      expect(unit.xp, unit.id).toBe(30);
    }
  });

  it('su id empieza por el de su curso', () => {
    for (const unit of practicas) {
      const { course } = findUnit(unit.id)!;
      const prefijo = `${course.grade === 'elemental' ? 'e' : 'p'}${course.year}-`;
      expect(unit.id.startsWith(prefijo), unit.id).toBe(true);
    }
  });

  it('cada una va detrás de la teoría que usa', () => {
    const puesto = (id: string) => UNIT_ORDER.indexOf(id);
    const detras: Readonly<Record<string, readonly string[]>> = {
      'e1-leer-notas': ['e1-claves'],
      'e1-leer-ritmo': ['e1-ritmo'],
      'e1-cantar': ['e2-escala-mayor', 'e1-claves'],
      'e1-dictado': ['e2-escala-mayor', 'e1-claves'],
      'e2-leer-ritmo': ['e2-sincopa', 'e3-compuesto'],
      // Con armadura: detrás de las armaduras.
      'e2-cantar': ['e3-rueda'],
      'e2-dictado': ['e3-rueda'],
      // En menor: detrás de las menores.
      'e3-cantar': ['e3-menores'],
      'e3-dictado': ['e3-menores'],
      'e3-leer-notas': ['e3-siete-claves'],
      'e4-leer-notas': ['e3-siete-claves'],
      'p2-leer-notas': ['p2-claves-y-transporte'],
    };
    for (const [practica, antes] of Object.entries(detras)) {
      for (const id of antes) {
        expect(puesto(practica), `${practica} detrás de ${id}`).toBeGreaterThan(puesto(id));
      }
    }
  });
});
