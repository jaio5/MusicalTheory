import { describe, expect, it } from 'vitest';

import { writtenBlock, type Arrangement } from './arrangement';
import {
  cancionParaElProfesor,
  leerCancionParaElProfesor,
  MAX_ACORDES_PARA_EL_PROFESOR,
  MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR,
  piezaDeLaCancion,
  type CancionParaElProfesor,
} from './cancion-para-el-profesor';
import { pitchClassFromName } from './notes';
import { degreesFor } from './progressions';

const C = { tonic: pitchClassFromName('C'), mode: 'major' as const };

const CANCION: CancionParaElProfesor = [
  { papel: 'estrofa', acordes: [{ grado: 'I' }, { grado: 'V' }, { grado: 'vi' }, { grado: 'IV' }] },
  { papel: 'estribillo', acordes: [{ grado: 'IV' }, { grado: 'V' }, { grado: 'I' }] },
  { papel: 'idea', acordes: [{ grado: 'ii' }, { grado: 'V' }] },
];

describe('lo que viaja de la canción al profesor (adr/0271)', () => {
  const montaje: Arrangement = {
    parts: [
      {
        id: 'a',
        name: 'La de la playa',
        role: 'estribillo',
        sube: 2,
        bars: 4,
        notes: [],
        blocks: [
          writtenBlock('1', 'I', 4),
          writtenBlock('2', 'I', 4),
          writtenBlock('3', 'IV', 4, 'major7'),
          writtenBlock('4', 'IV', 4),
        ],
      },
      { id: 'b', name: 'Vacía', bars: 2, notes: [], blocks: [] },
      {
        id: 'c',
        name: 'Larga',
        bars: 8,
        notes: [],
        blocks: Array.from({ length: 20 }, (_, i) =>
          writtenBlock(`l${i}`, i % 2 === 0 ? 'I' : 'V', 2),
        ),
      },
    ],
  };

  it('las partes con acordes, por su papel, sin nombres y sin repetir el acorde seguido', () => {
    const cancion = cancionParaElProfesor(montaje);

    expect(cancion).toEqual([
      {
        papel: 'estribillo',
        sube: 2,
        acordes: [{ grado: 'I' }, { grado: 'IV', especie: 'major7' }, { grado: 'IV' }],
      },
      { papel: 'idea', acordes: expect.any(Array) },
    ]);
    expect(cancion[1]!.acordes).toHaveLength(MAX_ACORDES_PARA_EL_PROFESOR);
    expect(JSON.stringify(cancion)).not.toContain('playa');
  });

  it('lo que sale se lee de vuelta tal cual', () => {
    const cancion = cancionParaElProfesor(montaje);
    expect(leerCancionParaElProfesor(JSON.parse(JSON.stringify(cancion)), 'major')).toEqual(
      cancion,
    );
  });

  it.each([
    ['no es una lista', 'la estrofa'],
    ['está vacía', []],
    ['tiene demasiadas partes', Array.from({ length: 40 }, () => CANCION[0])],
    ['una parte no es un objeto', ['estrofa']],
    ['un papel que no existe', [{ papel: 'coda', acordes: [{ grado: 'I' }] }]],
    ['una parte sin acordes', [{ papel: 'estrofa', acordes: [] }]],
    ['los acordes no son una lista', [{ papel: 'estrofa', acordes: 'I V' }]],
    [
      'demasiados acordes',
      [{ papel: 'estrofa', acordes: Array.from({ length: 17 }, () => ({ grado: 'I' })) }],
    ],
    ['un acorde que no es un objeto', [{ papel: 'estrofa', acordes: ['I'] }]],
    ['un grado que no es texto', [{ papel: 'estrofa', acordes: [{ grado: 1 }] }]],
    ['un grado que no existe', [{ papel: 'estrofa', acordes: [{ grado: 'IX' }] }]],
    ['una especie inventada', [{ papel: 'estrofa', acordes: [{ grado: 'I', especie: 'gorda' }] }]],
    ['una subida que no existe', [{ papel: 'estrofa', sube: 3, acordes: [{ grado: 'I' }] }]],
  ])('si %s, no hay canción', (_caso, crudo) => {
    expect(leerCancionParaElProfesor(crudo, 'major')).toBeNull();
  });
});

describe('la pieza de la canción en el menú del profesor (adr/0271)', () => {
  it('una pregunta que no va de la canción no la trae', () => {
    expect(piezaDeLaCancion(CANCION, C, '¿Qué es una cadencia?')).toBeNull();
    // Un papel que la canción no tiene, dicho sin más, tampoco.
    expect(piezaDeLaCancion(CANCION, C, '¿Qué escala va bien en el solo?')).toBeNull();
  });

  it('por la canción entera: cada parte por su papel, con cifrado y grado', () => {
    for (const pregunta of [
      '¿Qué acordes llevo en mi canción?',
      '¿Está bien lo que llevo?',
      '¿Qué le falta a MIS ACORDES?',
      // Un papel suyo que no tiene: se le cuenta lo que sí hay.
      '¿Cómo hago mi puente?',
    ]) {
      expect(piezaDeLaCancion(CANCION, C, pregunta)).toEqual({
        titulo: 'Tu canción',
        texto:
          'Tu canción, en C mayor. Estrofa: C (I), G (V), Am (vi), F (IV). ' +
          'Estribillo: F (IV), G (V), C (I). Parte 3: Dm (ii), G (V).',
      });
    }
  });

  it('por una parte: sus acordes y en qué acaba, con el papel de ese acorde', () => {
    expect(piezaDeLaCancion(CANCION, C, '¿Cómo acaba mi estribillo?')).toEqual({
      titulo: 'Tu estribillo',
      texto:
        'Tu estribillo lleva F (IV), G (V), C (I). Acaba con G (V) → C (I), una cadencia auténtica: cierra la frase.',
    });
    expect(piezaDeLaCancion(CANCION, C, '¿Por qué la estrofa queda en el aire?')!.texto).toBe(
      'Tu estrofa lleva C (I), G (V), Am (vi), F (IV). Acaba en F (IV), que hace de subdominante: se aleja.',
    );
  });

  it('una parte que sube se lee en su tono, y se dice', () => {
    const pieza = piezaDeLaCancion(
      [CANCION[0]!, { ...CANCION[1]!, sube: 2 }],
      C,
      '¿Qué lleva el estribillo?',
    )!;
    expect(pieza.texto).toBe(
      'Tu estribillo, un tono arriba (D mayor), lleva G (IV), A (V), D (I). Acaba con A (V) → D (I), una cadencia auténtica: cierra la frase.',
    );
    // Y en la canción entera, igual.
    expect(piezaDeLaCancion([{ ...CANCION[1]!, sube: 2 }], C, 'mi canción')!.texto).toBe(
      'Tu canción, en C mayor. Estribillo, un tono arriba: G (IV), A (V), D (I).',
    );
  });

  it('un final con especie no dice papel, y un dominante secundario dice a quién prepara', () => {
    const con = (ultimo: CancionParaElProfesor[number]['acordes'][number]) =>
      piezaDeLaCancion(
        [{ papel: 'puente', acordes: [{ grado: 'vi' }, ultimo] }],
        C,
        '¿y el puente?',
      )!.texto;

    expect(con({ grado: 'I', especie: 'dominant7' })).toBe(
      'Tu puente lleva Am (vi), C7 (I). Acaba en C7 (I).',
    );
    expect(con({ grado: 'V/vi' })).toBe(
      'Tu puente lleva Am (vi), E (V/vi). Acaba en E (V/vi), el V del vi: lo prepara.',
    );
  });

  it('dos partes con el mismo papel van numeradas, y se cuentan las dos', () => {
    const dos: CancionParaElProfesor = [
      CANCION[0]!,
      CANCION[1]!,
      { papel: 'estrofa', acordes: [{ grado: 'vi' }, { grado: 'IV' }] },
      { papel: 'final', acordes: [{ grado: 'I' }] },
      { papel: 'final', acordes: [{ grado: 'IV' }, { grado: 'I' }] },
    ];
    expect(piezaDeLaCancion(dos, C, '¿Se parecen mis estrofas?')).toEqual({
      titulo: 'Tus estrofas',
      texto:
        'Tus estrofas, en C mayor. Estrofa 1: C (I), G (V), Am (vi), F (IV). Estrofa 2: Am (vi), F (IV).',
    });
    expect(piezaDeLaCancion(dos, C, '¿Cuál es mejor para el final?')!.titulo).toBe('Tus finales');
  });

  /** El tope es lo que deja al prompt del profesor dentro de su presupuesto. */
  it('nunca pasa de su tope, y dice lo que se queda fuera', () => {
    const larga = (papel: CancionParaElProfesor[number]['papel']) => ({
      papel,
      acordes: Array.from({ length: MAX_ACORDES_PARA_EL_PROFESOR }, (_, i) => ({
        grado: degreesFor('major')[i % degreesFor('major').length]!,
        especie: 'augmentedMajor7' as const,
      })),
    });
    const enorme: CancionParaElProfesor = [
      larga('intro'),
      larga('estrofa'),
      larga('estribillo'),
      { papel: 'final', acordes: [{ grado: 'I' }] },
    ];
    const Fs = { tonic: pitchClassFromName('F#'), mode: 'major' as const };

    const entera = piezaDeLaCancion(enorme, Fs, '¿qué tal mi canción?')!.texto;
    expect(entera.length).toBeLessThanOrEqual(MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR);
    expect(entera).toMatch(/^Tu canción, en F# mayor\. Intro: .*, …\. Y 3 partes más\.$/u);

    const una = piezaDeLaCancion(enorme, Fs, '¿y mi estrofa?')!.texto;
    expect(una.length).toBeLessThanOrEqual(MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR);
    expect(una).toContain(', …. Acaba en ');

    // Cabe la primera y no la segunda: se dice que falta una.
    const dos = piezaDeLaCancion(
      [CANCION[0]!, larga('estribillo'), larga('puente')].slice(0, 2),
      Fs,
      'mi canción',
    )!.texto;
    expect(dos).toMatch(/Estrofa: [^.]*\. Y 1 parte más\.$/u);
  });
});

describe('la cadencia con la que acaba una parte (adr/0272)', () => {
  const acaba = (
    mode: 'major' | 'minor',
    ...acordes: CancionParaElProfesor[number]['acordes']
  ): string =>
    piezaDeLaCancion(
      [{ papel: 'puente', acordes }],
      { tonic: pitchClassFromName(mode === 'major' ? 'C' : 'A'), mode },
      '¿cómo acaba mi puente?',
    )!.texto.replace(/^.*?\. /u, '');

  it('dice su nombre y lo que hace, con los dos acordes', () => {
    expect(acaba('major', { grado: 'IV' }, { grado: 'I' })).toBe(
      'Acaba con F (IV) → C (I), una cadencia plagal: un cierre suave, sin tensión.',
    );
    expect(acaba('major', { grado: 'V' }, { grado: 'vi' })).toBe(
      'Acaba con G (V) → Am (vi), una cadencia rota: la dominante cae en el sexto grado en vez de en la tónica.',
    );
    expect(acaba('major', { grado: 'IV' }, { grado: 'V' })).toBe(
      'Acaba con F (IV) → G (V), una semicadencia: deja la frase abierta, pidiendo seguir.',
    );
    // El V con su séptima sigue siendo el V.
    expect(acaba('minor', { grado: 'V', especie: 'dominant7' }, { grado: 'i' })).toBe(
      'Acaba con E7 (V) → Am (i), una cadencia auténtica: cierra la frase.',
    );
    expect(acaba('minor', { grado: 'iv' }, { grado: 'i' })).toMatch(/una cadencia plagal/u);
    expect(acaba('minor', { grado: 'V' }, { grado: 'VI' })).toMatch(/una cadencia rota/u);
    expect(acaba('minor', { grado: 'i' }, { grado: 'v' })).toMatch(/una semicadencia/u);
  });

  it('sin cadencia, o con una especie escrita encima, se queda en el último acorde', () => {
    // Dos acordes que no hacen ninguna.
    expect(acaba('major', { grado: 'I' }, { grado: 'IV' })).toMatch(
      /^Acaba en F \(IV\), que hace/u,
    );
    // Un solo acorde no es una cadencia.
    expect(acaba('major', { grado: 'V' })).toMatch(/^Acaba en G \(V\), que hace de dominante/u);
    // De una dominante a la otra no se llega a ningún sitio.
    expect(acaba('minor', { grado: 'v' }, { grado: 'V' })).toMatch(/^Acaba en E \(V\)/u);
    // Con especie en el último, o en el penúltimo que no sea la séptima del V.
    expect(acaba('major', { grado: 'V' }, { grado: 'I', especie: 'major7' })).toBe(
      'Acaba en Cmaj7 (I).',
    );
    expect(acaba('major', { grado: 'IV', especie: 'major7' }, { grado: 'I' })).toMatch(
      /^Acaba en C \(I\), que hace de tónica/u,
    );
    expect(acaba('major', { grado: 'IV', especie: 'dominant7' }, { grado: 'I' })).toMatch(
      /^Acaba en C \(I\)/u,
    );
  });
});

describe('dos partes a la vez (adr/0272)', () => {
  it('lo que lleva cada una y los acordes que comparten', () => {
    expect(piezaDeLaCancion(CANCION, C, '¿En qué se parecen mi estrofa y el estribillo?')).toEqual({
      titulo: 'Tu estrofa y tu estribillo',
      texto:
        'Tu estrofa lleva C (I), G (V), Am (vi), F (IV) y tu estribillo, F (IV), G (V), C (I). Comparten C, G y F.',
    });
  });

  it('uno solo, ninguno, y por lo que suena cuando una sube de tono', () => {
    const con = (otra: CancionParaElProfesor[number]) =>
      piezaDeLaCancion([CANCION[0]!, otra], C, 'mi estrofa y mi puente')!.texto.replace(
        /^.*\. /u,
        '',
      );

    expect(con({ papel: 'puente', acordes: [{ grado: 'ii' }, { grado: 'IV' }] })).toBe(
      'Comparten F.',
    );
    expect(con({ papel: 'puente', acordes: [{ grado: 'ii' }, { grado: 'iii' }] })).toBe(
      'No comparten ningún acorde.',
    );
    // Un tono arriba, el I del puente es D y el IV es G: G sí está en la estrofa.
    expect(con({ papel: 'puente', sube: 2, acordes: [{ grado: 'I' }, { grado: 'IV' }] })).toBe(
      'Comparten G.',
    );
    // Con especie, Fmaj7 no es F.
    expect(con({ papel: 'puente', acordes: [{ grado: 'IV', especie: 'major7' }] })).toBe(
      'No comparten ningún acorde.',
    );
  });

  it('un papel que la canción no tiene no cuenta, y dos partes largas caben', () => {
    // «el solo» no está: se contesta por el estribillo, como si no se hubiera dicho.
    expect(piezaDeLaCancion(CANCION, C, '¿el estribillo o el solo?')!.titulo).toBe('Tu estribillo');
    const larga = (papel: 'estrofa' | 'estribillo') => ({
      papel,
      acordes: Array.from({ length: MAX_ACORDES_PARA_EL_PROFESOR }, (_, i) => ({
        grado: degreesFor('major')[i % degreesFor('major').length]!,
        especie: 'augmentedMajor7' as const,
      })),
    });
    const texto = piezaDeLaCancion(
      [larga('estrofa'), larga('estribillo')],
      { tonic: pitchClassFromName('F#'), mode: 'major' },
      'mi estrofa y mi estribillo',
    )!.texto;
    expect(texto.length).toBeLessThanOrEqual(MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR);
    expect(texto).toContain(', … y tu estribillo, ');
    expect(texto).toMatch(/, …\. Comparten /u);
  });
});
