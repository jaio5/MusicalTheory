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
import { conAcordes, consejoDe, tituloEnLlano } from './consejo';
import type { ContextoDeSalidas } from './contexto';
import { CORPUS_CIEGO } from './corpus/corpus-ciego';
import { CORPUS } from './corpus/corpus-de-salidas';
import { CORPUS_DE_VERIFICACION } from './corpus/corpus-de-verificacion';
import { CORPUS_FINAL } from './corpus/corpus-final';
import { CORPUS_QUINTO } from './corpus/corpus-quinto';
import { INSPIRACION_IDS } from './inspiracion';
import { loQueHayEnLaSalida, loQueNoEsVerdad } from './lo-que-dice';
import { salidasPosibles } from './menu';
import { RUMBO_IDS } from './rumbo';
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
        // El título, en llano: ni un grado.
        expect(tituloEnLlano(salida)).not.toMatch(/\b(?:I|V|IV|vi|ii|bVII)\b/u);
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
  const con = (path: SalidaPosible['path'], ...colores: SalidaPosible['colores']) =>
    tituloEnLlano({ path, colores });

  it('dice lo que hace y hacia dónde tira', () => {
    expect(con('seguir', 'cierra')).toBe('Sigue y cierra en casa');
    expect(con('seguir', 'abierto')).toBe('Sigue y se queda abierta');
    expect(con('contraste', 'cierra')).toBe('Una parte distinta que vuelve');
    expect(con('contraste', 'abierto')).toBe('Una parte distinta');
    expect(con('otro-final', 'cierra')).toBe('Otro final que cierra');
    expect(con('otro-final', 'abierto')).toBe('Otro final, más abierto');
    expect(con('estirar', 'cuadra')).toBe('Los mismos acordes, cuadrados');
    expect(con('estirar', 'mas-lento')).toBe('Los mismos acordes, más despacio');
    expect(con('estirar', 'mas-rapido')).toBe('Los mismos acordes, más deprisa');
    expect(con('estirar', 'cierra')).toBe('Los mismos acordes, otro reparto');
    expect(con('rearmonizar', 'oscurece')).toBe('Otro color, más oscuro');
    expect(con('rearmonizar', 'aclara')).toBe('Otro color, más claro');
    expect(con('rearmonizar', 'tension')).toBe('Otro color, con más tensión');
    expect(con('rearmonizar', 'cierra')).toBe('Otros acordes para lo mismo');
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
