/**
 * El título y el consejo que escribe el dominio: **en llano, y verdad entero**.
 *
 * La propiedad que manda: en los cinco corpus, con cada rumbo y cada inspiración,
 * ninguna frase del consejo —ni el consejo junto— dice nada falso de su canción
 * (`loQueNoEsVerdad`). Dos verdades juntas pueden dar una mentira (adr/0127), así
 * que se prueba también lo junto.
 */
import { describe, expect, it } from 'vitest';

import type { KeyMode } from '../keys';
import type { PitchClass } from '../notes';
import { conAcordes, consejoDe, tituloEnLlano, titulosEnLlano, type Nombres } from './consejo';
import type { ContextoDeSalidas } from './contexto';
import { CORPUS_CIEGO } from './corpus/corpus-ciego';
import { CORPUS } from './corpus/corpus-de-salidas';
import { CORPUS_DE_VERIFICACION } from './corpus/corpus-de-verificacion';
import { CORPUS_FINAL } from './corpus/corpus-final';
import { CORPUS_QUINTO } from './corpus/corpus-quinto';
import { INSPIRACION_IDS } from './inspiracion';
import { loQueHayEnLaSalida, loQueNoEsVerdad } from './lo-que-dice';
import { salidasPosibles } from './menu';
import { RUMBO_IDS, type Rumbo } from './rumbo';
import type { PathKind, PathStep, SalidaPosible } from './tipos';

const DO = 0 as PitchClass;

interface Cancion {
  readonly mode: KeyMode;
  readonly kind: PathKind;
  readonly pasos: readonly PathStep[];
  readonly contexto: ContextoDeSalidas;
}

/** Los cinco corpus, con un rumbo y una inspiración que van rotando. */
function lasCanciones(): Cancion[] {
  const base: Cancion[] = [
    ...[...CORPUS, ...CORPUS_DE_VERIFICACION].flatMap((caso) =>
      (['continuar', 'retocar'] as const).map((kind) => ({
        mode: caso.mode,
        kind,
        pasos: caso.compases,
        contexto: caso.contexto,
      })),
    ),
    ...[...CORPUS_CIEGO, ...CORPUS_FINAL, ...CORPUS_QUINTO].map((caso) => ({
      mode: caso.mode,
      kind: caso.kind,
      pasos: caso.compases,
      contexto: caso.contexto,
    })),
  ];
  return base.map((cancion, i) => ({
    ...cancion,
    contexto: {
      ...cancion.contexto,
      ...(i % 3 === 0 ? {} : { inspiracion: INSPIRACION_IDS[i % INSPIRACION_IDS.length]! }),
      ...(i % 4 === 0 ? {} : { rumbo: RUMBO_IDS[i % RUMBO_IDS.length]! }),
    },
  }));
}

describe('el consejo es verdad en su canción', () => {
  it('cada frase y el consejo entero, en los cinco corpus', () => {
    const falsos: string[] = [];
    let consejos = 0;
    let diagnosticos = 0;
    let unidades = 0;
    for (const { mode, kind, pasos, contexto } of lasCanciones()) {
      for (const salida of salidasPosibles(mode, kind, pasos, contexto)) {
        const consejo = consejoDe(mode, kind, pasos, contexto, salida);
        consejos += 1;
        diagnosticos += consejo.diagnostico === null ? 0 : 1;
        unidades += consejo.unidad === null ? 0 : 1;
        const lo = loQueHayEnLaSalida(mode, kind, pasos, contexto, salida);
        const frases = [consejo.diagnostico ?? '', consejo.prueba, consejo.porque];
        for (const texto of [...frases, frases.join(' ')]) {
          const falso = loQueNoEsVerdad(texto, lo);
          if (falso !== null) {
            falsos.push(`${pasos.map((p) => p.degree).join(' ')}: «${texto}» (${falso})`);
          }
        }
        // El título, leído con los acordes de la tonalidad: ni un grado.
        const titulo = conAcordes(tituloEnLlano(mode, kind, pasos, contexto, salida), DO, mode);
        expect(titulo).not.toMatch(/\b(?:I|V|IV|vi|ii|bVII)\b/u);
      }
    }
    expect(falsos.slice(0, 20)).toEqual([]);
    expect(consejos).toBeGreaterThan(1500);
    // Lo personal no es la excepción: buena parte de los consejos dice algo de lo tuyo.
    expect(diagnosticos).toBeGreaterThan(consejos / 4);
    expect(unidades).toBeGreaterThan(0);
  }, 120_000);
});

describe('el título en llano', () => {
  const pasos = (texto: string, beats = 4): PathStep[] =>
    texto.split(' ').map((degree) => ({ degree: degree as PathStep['degree'], beats }));
  const parte = (yours: boolean, texto: string, beats = 4) => ({
    name: yours ? 'Lo tuyo' : 'Lo nuevo',
    yours,
    steps: pasos(texto, beats).map((paso) => ({ ...paso, move: null })),
  });
  const salida = (
    path: SalidaPosible['path'],
    colores: SalidaPosible['colores'],
    ...secciones: SalidaPosible['secciones']
  ): SalidaPosible => ({ path, colores, secciones, nombre: '', que: '' });
  const TUYA = pasos('I V vi IV');
  const titulo = (kind: PathKind, s: SalidaPosible) => tituloEnLlano('major', kind, TUYA, {}, s);

  it('dice lo que hace, hacia dónde tira y qué cambia', () => {
    const seguir = (colores: SalidaPosible['colores'], nuevo: string) =>
      titulo('continuar', salida('seguir', colores, parte(true, 'I V vi IV'), parte(false, nuevo)));
    expect(seguir(['cierra'], 'I IV V I')).toBe('Sigue y cierra en casa: I IV V I');
    expect(seguir(['abierto'], 'I ii V')).toBe('Sigue y se queda abierta, pasando por ii');
    // El reposo frigio no es quedarse en el aire: es como acaba una andaluza.
    expect(seguir(['reposa'], 'vi V IV V/vi')).toMatch(/^Sigue y reposa como una andaluza/u);
    expect(
      titulo(
        'continuar',
        salida('contraste', ['cierra'], parte(true, 'I V vi IV'), parte(false, 'IV V')),
      ),
    ).toBe('Una parte distinta que vuelve: IV V');
    expect(
      titulo('continuar', salida('contraste', [], parte(true, 'I V vi IV'), parte(false, 'IV V'))),
    ).toBe('Una parte distinta: IV V');

    const retoque = (path: SalidaPosible['path'], colores: SalidaPosible['colores'], t: string) =>
      titulo('retocar', salida(path, colores, parte(false, t)));
    expect(retoque('otro-final', ['cierra'], 'I V vi I')).toBe(
      'Otro final que cierra: I en el compás 4',
    );
    expect(retoque('otro-final', ['abierto'], 'I V IV vi')).toBe(
      'Otro final, más abierto: IV en el compás 3 y algo más',
    );
    expect(retoque('otro-final', ['reposa'], 'I V IV V/vi')).toMatch(
      /^Otro final, que reposa como una andaluza/u,
    );
    expect(retoque('rearmonizar', ['oscurece'], 'I iii vi IV')).toBe(
      'Más oscura: iii en el compás 2',
    );
    expect(retoque('rearmonizar', ['aclara'], 'I V IV IV')).toBe('Más luminosa: IV en el compás 3');
    expect(retoque('rearmonizar', ['tension'], 'I V vi V')).toBe(
      'Con más tensión: V en el compás 4',
    );
    expect(retoque('rearmonizar', [], 'I V ii IV')).toBe('Otros acordes: ii en el compás 3');
    // Sin nada que cambie de acorde, el título no inventa un sitio.
    expect(retoque('rearmonizar', [], 'I V vi IV')).toBe('Otros acordes');
    expect(retoque('estirar', ['cuadra'], 'I V vi IV')).toBe('Los mismos acordes, cuadrados');
    expect(retoque('estirar', ['mas-lento'], 'I V vi IV')).toBe('Los mismos acordes, más despacio');
    expect(retoque('estirar', ['mas-rapido'], 'I V vi IV')).toBe('Los mismos acordes, más deprisa');
    expect(retoque('estirar', ['cierra'], 'I V vi IV')).toBe('Los mismos acordes, otro reparto');
  });

  it('en una misma respuesta no se repite ninguno: el que se repite dice más', () => {
    const tres = titulosEnLlano('major', 'retocar', TUYA, {}, [
      salida('rearmonizar', ['oscurece'], parte(false, 'I iii vi IV')),
      salida('rearmonizar', ['oscurece'], parte(false, 'I iii vi ii')),
      salida('rearmonizar', ['oscurece'], parte(false, 'I iii ii IV')),
    ]);
    expect(tres).toEqual([
      'Más oscura: iii en el compás 2',
      // Las dos ponen el iii en el 2: cada una dice lo que solo pone ella.
      'Más oscura: ii en el compás 4',
      'Más oscura: ii en el compás 3',
    ]);

    const estirados = titulosEnLlano('major', 'retocar', TUYA, {}, [
      salida('estirar', ['mas-lento'], parte(false, 'I V vi IV', 8)),
      salida('estirar', ['mas-lento'], parte(false, 'I I V vi IV', 8)),
    ]);
    expect(estirados).toEqual([
      'Los mismos acordes, más despacio: V en el compás 3',
      'Los mismos acordes, más despacio: I en el compás 3',
    ]);

    const seguir = titulosEnLlano('major', 'continuar', TUYA, {}, [
      salida('seguir', ['cierra'], parte(true, 'I V vi IV'), parte(false, 'I vi IV V I ii V I')),
      salida('seguir', ['cierra'], parte(true, 'I V vi IV'), parte(false, 'I vi IV V I iii V I')),
    ]);
    expect(seguir).toEqual([
      'Sigue y cierra en casa, pasando por ii',
      'Sigue y cierra en casa, pasando por iii',
    ]);

    // Una que es el principio de la otra no pone nada suyo: se dice su largo.
    const prefijo = titulosEnLlano('major', 'continuar', TUYA, {}, [
      salida('seguir', ['cierra'], parte(true, 'I V vi IV'), parte(false, 'I IV V I')),
      salida('seguir', ['cierra'], parte(true, 'I V vi IV'), parte(false, 'I IV V I vi IV V I')),
    ]);
    expect(prefijo).toEqual([
      'Sigue y cierra en casa, en 8 compases',
      'Sigue y cierra en casa: vi en el compás 9',
    ]);
  });
});

describe('el título con el rumbo que pediste', () => {
  const pasos = (texto: string, beats = 4): PathStep[] =>
    texto.split(' ').map((degree) => ({ degree: degree as PathStep['degree'], beats }));
  const parte = (yours: boolean, texto: string, beats = 4) => ({
    name: yours ? 'Lo tuyo' : 'Lo nuevo',
    yours,
    steps: pasos(texto, beats).map((paso) => ({ ...paso, move: null })),
  });
  const salida = (
    path: SalidaPosible['path'],
    colores: SalidaPosible['colores'],
    ...secciones: SalidaPosible['secciones']
  ): SalidaPosible => ({ path, colores, secciones, nombre: '', que: '' });
  const TUYA = pasos('I V vi IV');
  const titulo = (kind: PathKind, rumbo: Rumbo, s: SalidaPosible) =>
    tituloEnLlano('major', kind, TUYA, { rumbo }, s);
  const sigue = (path: SalidaPosible['path'], colores: SalidaPosible['colores'], nuevo: string) =>
    salida(path, colores, parte(true, 'I V vi IV'), parte(false, nuevo));

  it('si la idea lo cumple, dice lo que se pidió', () => {
    expect(titulo('continuar', 'abierto', sigue('contraste', ['abierto'], 'IV V IV V'))).toBe(
      'Abierta: termina en V',
    );
    expect(titulo('continuar', 'abierto', sigue('contraste', ['abierto'], 'IV ii IV V'))).toBe(
      'Abierta: termina en V, pasando por ii',
    );
    // Lo que termina no se dice dos veces.
    expect(titulo('continuar', 'abierto', sigue('contraste', ['abierto'], 'IV V IV ii'))).toBe(
      'Abierta: termina en ii',
    );
    expect(titulo('continuar', 'mas-largo', sigue('seguir', ['cierra'], 'I IV V I'))).toBe(
      'Más larga: de 4 a 8 compases',
    );
    expect(
      titulo('continuar', 'estribillo-que-levante', sigue('contraste', ['aclara'], 'IV V IV V')),
    ).toBe('Un estribillo que levanta: IV V IV V');
    expect(titulo('continuar', 'que-cierre', sigue('contraste', ['cierra'], 'IV V I'))).toBe(
      'Una parte distinta que cierra: IV V I',
    );
    expect(titulo('continuar', 'que-cierre', sigue('seguir', ['cierra'], 'IV V I'))).toBe(
      'Sigue y cierra en casa: IV V I',
    );
    expect(
      titulo('retocar', 'que-cierre', salida('rearmonizar', ['cierra'], parte(false, 'I V IV I'))),
    ).toBe('Cierra en casa: IV en el compás 3 y algo más');
    expect(
      titulo(
        'retocar',
        'mas-lenta',
        salida('rearmonizar', ['mas-lento'], parte(false, 'I V ii IV')),
      ),
    ).toBe('Más lenta: ii en el compás 3');
    expect(
      titulo(
        'retocar',
        'mas-lenta',
        salida('estirar', ['mas-lento'], parte(false, 'I V vi IV', 8)),
      ),
    ).toBe('Los mismos acordes, más despacio');
    expect(
      titulo(
        'retocar',
        'mas-movida',
        salida('rearmonizar', ['mas-rapido'], parte(false, 'I V ii IV')),
      ),
    ).toBe('Más movida: ii en el compás 3');
    expect(
      titulo(
        'retocar',
        'mas-movida',
        salida('estirar', ['mas-rapido'], parte(false, 'I V vi IV', 2)),
      ),
    ).toBe('Los mismos acordes, más deprisa');
    // Seguir, otra parte, otro final y otro color ya lo dicen con lo que hacen.
    expect(titulo('continuar', 'contraste', sigue('contraste', [], 'IV V'))).toBe(
      'Una parte distinta: IV V',
    );
  });

  it('si no lo cumple, dice lo que hace', () => {
    expect(titulo('continuar', 'abierto', sigue('contraste', ['cierra'], 'IV V I'))).toBe(
      'Una parte distinta que vuelve: IV V I',
    );
  });

  it('las que se llaman igual se distinguen detrás de una coma, y el largo ya dicho no se repite', () => {
    const abiertas = titulosEnLlano('major', 'continuar', TUYA, { rumbo: 'abierto' }, [
      sigue('contraste', ['abierto'], 'IV V IV V'),
      sigue('contraste', ['abierto'], 'IV IV IV V'),
    ]);
    expect(abiertas).toEqual([
      'Abierta: termina en V, con V en el compás 6',
      'Abierta: termina en V, con IV en el compás 6',
    ]);
    const largas = titulosEnLlano('major', 'continuar', TUYA, { rumbo: 'mas-largo' }, [
      sigue('seguir', ['cierra'], 'I IV V I'),
      sigue('seguir', ['cierra'], 'I IV V I'),
    ]);
    expect(largas).toEqual(['Más larga: de 4 a 8 compases', 'Más larga: de 4 a 8 compases']);
  });
});

describe('los acordes con el nombre de su ficha', () => {
  const pasos = (texto: string): PathStep[] =>
    texto.split(' ').map((degree) => ({ degree: degree as PathStep['degree'], beats: 4 }));
  /** Los nombres de una pantalla que pinta séptimas en lo nuevo: «V» es «V7». */
  const conSeptimas = (cancion: readonly PathStep[], tuyos: readonly PathStep[]): Nombres => ({
    deLaIdea: (i) => `${cancion[i]!.degree}7`,
    deLoTuyo: (i) => `${tuyos[i]!.degree}(tuyo)`,
  });

  it('lo que sigue, lo que cambia y lo tuyo, cada uno con el suyo', () => {
    const tuyos = pasos('ii V ii V');
    const salida = salidasPosibles('major', 'continuar', tuyos)[0]!;
    const cancion = salida.secciones.flatMap((seccion) => seccion.steps);
    const consejo = consejoDe('major', 'continuar', tuyos, {}, salida, conSeptimas(cancion, tuyos));
    expect(consejo.diagnostico).toBe('Tu idea va y viene entre ii(tuyo) y V(tuyo).');
    expect(consejo.prueba).toMatch(/^Prueba a seguir con (?:\S+7 ?)+/u);

    const retocar = pasos('I IV V I');
    const retoque = salidasPosibles('major', 'retocar', retocar).find(
      (s) => s.path === 'rearmonizar' && s.secciones[0]!.steps.length === 4,
    )!;
    const suyos = conSeptimas(retoque.secciones[0]!.steps, retocar);
    expect(consejoDe('major', 'retocar', retocar, {}, retoque, suyos).prueba).toMatch(
      /^Prueba \S+\(tuyo\) por \S+7 en el \d\.$/u,
    );
  });

  it('lo que escribió quien la construyó, con el primer acorde de la idea o de lo tuyo que lo lleva', () => {
    const tuyos = pasos('I IV');
    const salida: SalidaPosible = {
      path: 'rearmonizar',
      secciones: [
        { name: 'x', yours: false, steps: pasos('I IV').map((p) => ({ ...p, move: null })) },
      ],
      nombre: 'x',
      que: 'Lleva I y IV, y no V.',
      colores: [],
    };
    const nombres: Nombres = { deLaIdea: () => 'idea', deLoTuyo: () => 'tuyo' };
    expect(consejoDe('major', 'retocar', tuyos, {}, salida, nombres).prueba).toBe(
      'Lleva idea y idea, y no V.',
    );
    // Con otro número de acordes no hay cambio en su sitio: va lo que escribió, que
    // puede contar lo que tenías.
    const otra: SalidaPosible = {
      ...salida,
      secciones: [
        { name: 'x', yours: false, steps: pasos('I I I').map((p) => ({ ...p, move: null })) },
      ],
      que: 'Quita el IV.',
    };
    expect(consejoDe('major', 'retocar', tuyos, {}, otra, nombres).prueba).toBe('Quita el tuyo.');
  });
});

describe('el consejo, caso a caso', () => {
  const pasos = (texto: string): PathStep[] =>
    texto.split(' ').map((degree) => ({ degree: degree as PathStep['degree'], beats: 4 }));

  it('una estrofa que no llega: lo dice, y lo que sigue la cierra', () => {
    const tuyos = pasos('vi IV I V');
    const contexto: ContextoDeSalidas = { papel: 'estrofa' };
    const cierra = salidasPosibles('major', 'continuar', tuyos, contexto).find((s) =>
      s.colores.includes('cierra'),
    )!;
    const consejo = consejoDe('major', 'continuar', tuyos, contexto, cierra);
    expect(consejo.diagnostico).toBe('Tu estrofa se queda sin llegar a casa.');
    expect(consejo.prueba).toMatch(/^Prueba a seguir con /u);
    expect(consejo.porque).toBe('Así termina en casa y se oye que acaba.');
  });

  it('al retocar, el primer cambio con su compás', () => {
    const tuyos = pasos('I IV V I');
    const retoque = salidasPosibles('major', 'retocar', tuyos).find(
      (s) => s.path === 'rearmonizar' && s.secciones[0]!.steps.length === 4,
    )!;
    expect(consejoDe('major', 'retocar', tuyos, {}, retoque).prueba).toMatch(
      /^Prueba \S+ por \S+ en el \d\.$/u,
    );
  });

  it('un vaivén se nombra con sus dos acordes', () => {
    const tuyos = pasos('ii V ii V');
    const salida = salidasPosibles('major', 'continuar', tuyos)[0]!;
    expect(consejoDe('major', 'continuar', tuyos, {}, salida).diagnostico).toBe(
      'Tu idea va y viene entre ii y V.',
    );
  });

  it('lo que va hacia lo pedido, lo dice', () => {
    const tuyos = pasos('I V vi IV');
    const contexto: ContextoDeSalidas = { inspiracion: 'mas-triste' };
    const oscura = salidasPosibles('major', 'retocar', tuyos, contexto).find((s) =>
      s.colores.includes('oscurece'),
    )!;
    expect(consejoDe('major', 'retocar', tuyos, contexto, oscura).porque).toMatch(
      /Va hacia lo que pediste: más triste\.$/u,
    );
  });

  it('sin color que contar, que sigue sonando a lo tuyo', () => {
    const tuyos = pasos('I IV');
    const salida: SalidaPosible = {
      path: 'rearmonizar',
      secciones: [
        { name: 'x', yours: false, steps: [...tuyos].map((p) => ({ ...p, move: null })) },
      ],
      nombre: 'x',
      que: 'Lo mismo.',
      colores: [],
    };
    const consejo = consejoDe('major', 'retocar', tuyos, {}, salida);
    expect(consejo.porque).toBe('Cambia lo justo y sigue sonando a lo tuyo.');
    // Sin cambio de grado ni reparto, lo que hace, que escribió quien la construyó.
    expect(consejo.prueba).toBe('Lo mismo.');
  });

  it('estirar, con lo que cambia de los pulsos', () => {
    const tuyos = pasos('I IV V');
    const base = { secciones: [{ name: 'x', yours: false, steps: [] }], nombre: 'x', que: 'x' };
    const rapido: SalidaPosible = { ...base, path: 'estirar', colores: ['mas-rapido'] };
    const lento: SalidaPosible = { ...base, path: 'estirar', colores: ['mas-lento'] };
    expect(consejoDe('major', 'retocar', tuyos, {}, rapido).prueba).toBe(
      'Prueba los mismos acordes, cambiando antes.',
    );
    expect(consejoDe('major', 'retocar', tuyos, {}, lento).prueba).toBe(
      'Prueba los mismos acordes con otro reparto de los pulsos.',
    );
    expect(consejoDe('major', 'retocar', tuyos, {}, lento).diagnostico).toBe(
      'Todos tus acordes duran lo mismo.',
    );
  });
});

describe('los acordes de tu tonalidad', () => {
  it('cambia los grados por sus acordes y deja lo demás', () => {
    expect(conAcordes('Prueba V por vi en el 3.', DO, 'major')).toBe('Prueba G por Am en el 3.');
    expect(conAcordes('Prueba a seguir con iv VII i.', 9 as PitchClass, 'minor')).toBe(
      'Prueba a seguir con Dm G Am.',
    );
    // Lo que no es un grado de este modo se queda como está.
    expect(conAcordes('Un II suelto.', DO, 'major')).toBe('Un II suelto.');
  });
});
