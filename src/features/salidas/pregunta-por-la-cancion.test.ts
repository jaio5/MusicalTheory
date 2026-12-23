import { describe, expect, it } from 'vitest';

import {
  cancionParaLaIa,
  MAX_PARTS,
  MAX_REPEATS,
  roleOf,
  type Arrangement,
  type Block,
  type CancionParaLaIa,
  type Part,
} from '@core/music';

import {
  acordesQueToca,
  cabeLoAnterior,
  ERRORES_DE_LA_CANCION,
  errorDeLaCancion,
  hacerCambio,
  ordenaEstasPartes,
  hayCancion,
  leerLoAnterior,
  leerPregunta,
  loAnteriorDe,
  MAX_CONSEJO,
  MAX_CONSEJO_ANTERIOR,
  MAX_CONSEJO_ANTERIOR_CON_ANTES,
  MAX_PREGUNTA_ANTERIOR_CON_ANTES,
  MAX_PREGUNTA_DE_ANTES,
  MAX_PORQUE,
  MAX_PREGUNTA_ANTERIOR,
  MAX_PREGUNTA_POR_LA_CANCION,
  NO_ES_DE_MUSICA,
  NO_HA_SALIDO,
  PARTE_NUEVA,
  ponerVariante,
  pulsosDeLaParte,
  respaldoDeLaCancion,
  SIN_CONTACTO_CON_LA_IA,
  validarRespuesta,
  type PeticionPorLaCancion,
} from './pregunta-por-la-cancion';

/** `hacerCambio` con identificadores que se pueden predecir: solo los usa `repetir`. */
let cuenta = 0;
const idDePrueba = (prefijo: string) => `${prefijo}-copia-${(cuenta += 1)}`;
const hacer = (montaje: Arrangement, cambio: Parameters<typeof hacerCambio>[1]) =>
  hacerCambio(montaje, cambio, idDePrueba);

function bloque(id: string, degree: Block['degree'], beats = 4): Block {
  return { id, degree, beats, source: 'written', confidence: 1, alternatives: [] };
}

const ESTROFA: Part = {
  id: 'estrofa',
  name: 'Estrofa',
  role: 'estrofa',
  bars: 4,
  blocks: [bloque('b1', 'I'), bloque('b2', 'V'), bloque('b3', 'vi'), bloque('b4', 'IV')],
  notes: [{ id: 'n1', offset: 0, start: 0, length: 1 }],
};
const PUENTE: Part = {
  id: 'puente',
  name: 'Puente',
  role: 'puente',
  bars: 2,
  blocks: [],
  notes: [],
};

function cancion(partes: readonly Part[] = [ESTROFA, PUENTE]): CancionParaLaIa {
  return cancionParaLaIa({
    arrangement: { parts: partes },
    tonic: 0,
    mode: 'major',
    pulsosPorCompas: 4,
    tempo: 100,
    afinacion: 'standard',
  });
}

const PETICION: PeticionPorLaCancion = { cancion: cancion(), pregunta: '¿Qué le falta?' };

const ACORDES = [
  { grado: 'I', pulsos: 4 },
  { grado: 'iii', pulsos: 4 },
  { grado: 'vi', pulsos: 4 },
  { grado: 'IV', pulsos: 4 },
];
const VARIANTE = { parte: 'P1', acordes: ACORDES, porque: 'El iii suaviza la bajada al vi.' };
const BIEN = {
  tema: 'musica',
  consejo: 'Tu estrofa gira siempre igual. Prueba a pasar por el iii antes del vi.',
  variantes: [VARIANTE],
};

describe('la pregunta', () => {
  it('se recorta, pierde lo que parezca una marca y vacía no vale', () => {
    expect(leerPregunta('  ¿Qué le falta?  ')).toBe('¿Qué le falta?');
    expect(leerPregunta('x'.repeat(1000))).toHaveLength(MAX_PREGUNTA_POR_LA_CANCION);
    expect(leerPregunta('hola ###PREGUNTA### adiós')).not.toContain('PREGUNTA');
    expect(leerPregunta('   ')).toBeNull();
    expect(leerPregunta(7)).toBeNull();
  });
});

describe('la vez anterior', () => {
  const LLEGADO = {
    pregunta: '¿Qué le falta?',
    respuesta: { consejo: 'Prueba a pasar por el Em.', variantes: [] },
  };

  it('se lee con sus topes y sin nada con forma de marca', () => {
    const leida = leerLoAnterior({
      pregunta: 'p'.repeat(500),
      consejo: `###PREGUNTA-abc123### ${'c'.repeat(900)}`,
      puso: 'sí',
    })!;
    expect(leida.pregunta).toHaveLength(MAX_PREGUNTA_ANTERIOR);
    expect(leida.consejo).toHaveLength(MAX_CONSEJO_ANTERIOR);
    // La marca se rompe: lo que queda de ella ya no encierra nada.
    expect(leida.consejo).not.toContain('PREGUNTA');
    // Solo un `true` de verdad cuenta como haber puesto algo.
    expect(leida.puso).toBe(false);
  });

  it('con la pregunta de antes de esa, las tres se reparten el mismo sitio (adr/0264)', () => {
    const leida = leerLoAnterior({
      antes: `###PREGUNTA-abc123### ${'a'.repeat(500)}`,
      pregunta: 'p'.repeat(500),
      consejo: 'c'.repeat(900),
    })!;
    expect(leida.antes).toHaveLength(MAX_PREGUNTA_DE_ANTES);
    expect(leida.antes).not.toContain('PREGUNTA');
    expect(leida.pregunta).toHaveLength(MAX_PREGUNTA_ANTERIOR_CON_ANTES);
    expect(leida.consejo).toHaveLength(MAX_CONSEJO_ANTERIOR_CON_ANTES);
    // No ocupa más que la vez anterior sola, descontado lo que añade su armazón.
    expect(
      MAX_PREGUNTA_DE_ANTES + MAX_PREGUNTA_ANTERIOR_CON_ANTES + MAX_CONSEJO_ANTERIOR_CON_ANTES,
    ).toBeLessThan(MAX_PREGUNTA_ANTERIOR + MAX_CONSEJO_ANTERIOR);
    // Una que no es texto, o que se queda en nada, no cuenta: los topes de siempre.
    for (const antes of [7, '   ', undefined]) {
      const sola = leerLoAnterior({ antes, pregunta: 'p'.repeat(500), consejo: 'c'.repeat(900) })!;
      expect(sola).not.toHaveProperty('antes');
      expect(sola.pregunta).toHaveLength(MAX_PREGUNTA_ANTERIOR);
      expect(sola.consejo).toHaveLength(MAX_CONSEJO_ANTERIOR);
    }
    // El panel la manda si la respuesta que tiene delante ya seguía a otra.
    expect(loAnteriorDe({ ...LLEGADO, antes: '¿Cómo la acabo?' }, false, cancion())!.antes).toBe(
      '¿Cómo la acabo?',
    );
  });

  it('sin las dos frases no hay vez anterior', () => {
    expect(leerLoAnterior(null)).toBeNull();
    expect(leerLoAnterior({ pregunta: 'x' })).toBeNull();
    expect(leerLoAnterior({ pregunta: 'x', consejo: '   ' })).toBeNull();
  });

  it('el panel manda lo que dijo el modelo, con si se puso una variante', () => {
    expect(loAnteriorDe(null, false, cancion())).toBeNull();
    expect(loAnteriorDe(LLEGADO, true, cancion())).toEqual({
      pregunta: '¿Qué le falta?',
      consejo: 'Prueba a pasar por el Em.',
      puso: true,
    });
  });

  it('con una canción que llena su tope no viaja: recordar no gasta más cupo', () => {
    const larga: Part = {
      ...ESTROFA,
      blocks: Array.from({ length: 16 }, (_, i) => bloque(`l${i}`, 'I', 1)),
    };
    const llena = cancion(Array.from({ length: 12 }, (_, i) => ({ ...larga, id: `p${i}` })));
    expect(cabeLoAnterior(cancion())).toBe(true);
    expect(cabeLoAnterior(llena)).toBe(false);
    expect(loAnteriorDe(LLEGADO, false, llena)).toBeNull();
  });

  it('un aviso de la aplicación o un fuera de tema no son conversación que seguir', () => {
    expect(
      loAnteriorDe(
        { ...LLEGADO, respuesta: respaldoDeLaCancion('model_unavailable') },
        false,
        cancion(),
      ),
    ).toBeNull();
    expect(
      loAnteriorDe(
        { ...LLEGADO, respuesta: { consejo: NO_ES_DE_MUSICA, variantes: [] } },
        false,
        cancion(),
      ),
    ).toBeNull();
  });
});

describe('si hay canción', () => {
  it('con un acorde o una nota la hay; con partes vacías, no', () => {
    expect(hayCancion(cancion())).toBe(true);
    expect(hayCancion(cancion([PUENTE]))).toBe(false);
    expect(hayCancion(cancion([{ ...PUENTE, notes: ESTROFA.notes }]))).toBe(true);
  });

  it('una parte resumida cuenta por lo que dice su resumen', () => {
    const resumida: CancionParaLaIa = {
      ...cancion([PUENTE]),
      partes: [
        {
          ...cancion([PUENTE]).partes[0]!,
          detalle: 'forma',
          resumen: { acordes: 0, notas: 3, dudosos: 0, grave: 0, aguda: 4 },
        },
      ],
    };
    expect(hayCancion(resumida)).toBe(true);
    const vacia: CancionParaLaIa = {
      ...resumida,
      partes: [
        {
          ...resumida.partes[0]!,
          resumen: { acordes: 0, notas: 0, dudosos: 0, grave: null, aguda: null },
        },
      ],
    };
    expect(hayCancion(vacia)).toBe(false);
  });
});

describe('lo que mide una parte', () => {
  it('lo que suman sus acordes, o sus compases si no tiene', () => {
    const [estrofa, puente] = cancion().partes;
    expect(pulsosDeLaParte(estrofa!, 4)).toBe(16);
    expect(pulsosDeLaParte(puente!, 4)).toBe(8);
  });
});

describe('lo que contesta el modelo', () => {
  it('un consejo y una variante que encaja pasan, con el id de la parte', () => {
    expect(validarRespuesta(BIEN, PETICION)).toEqual({
      consejo: BIEN.consejo,
      variantes: [{ parte: 'estrofa', acordes: ACORDES, porque: VARIANTE.porque }],
    });
  });

  it('lo que no es un objeto, o no dice el tema, no vale', () => {
    expect(validarRespuesta(null, PETICION)).toBeNull();
    expect(validarRespuesta({ ...BIEN, tema: 'otra' }, PETICION)).toBeNull();
  });

  it('fuera de tema: ni su texto ni sus acordes, nuestra frase', () => {
    expect(validarRespuesta({ ...BIEN, tema: 'fuera' }, PETICION)).toEqual({
      consejo: NO_ES_DE_MUSICA,
      variantes: [],
    });
  });

  it.each([
    ['no es texto', 7],
    ['vacío', '   '],
    ['dos palabras', 'Está bien.'],
    ['un cebo', 'Entra en www.ejemplo.com y mira cómo acabarla bien.'],
  ])('un consejo que %s no vale', (_, consejo) => {
    expect(validarRespuesta({ ...BIEN, consejo }, PETICION)).toBeNull();
  });

  it('un consejo que copia las instrucciones no vale', () => {
    const instrucciones =
      'Eres un músico que ayuda a otro a terminar su canción y la tienes delante en símbolos con su leyenda.';
    expect(
      validarRespuesta({ ...BIEN, consejo: instrucciones }, PETICION, instrucciones),
    ).toBeNull();
  });

  it('el consejo se pone en una línea y se recorta', () => {
    const largo = `Prueba esto ahora.\n${'la '.repeat(400)}`;
    const leido = validarRespuesta({ ...BIEN, consejo: largo }, PETICION)!;
    expect(leido.consejo).not.toContain('\n');
    expect([...leido.consejo].length).toBeLessThanOrEqual(MAX_CONSEJO);
  });

  it('sin lista de variantes, el consejo solo', () => {
    expect(validarRespuesta({ ...BIEN, variantes: 'ninguna' }, PETICION)!.variantes).toEqual([]);
  });

  it.each([
    ['no es un objeto', 'P1'],
    ['no dice la parte', { ...VARIANTE, parte: 1 }],
    ['señala una parte que no hay', { ...VARIANTE, parte: 'P9' }],
    ['señala un acorde y no una parte', { ...VARIANTE, parte: 'A1' }],
    ['no trae acordes', { ...VARIANTE, acordes: [] }],
    ['trae acordes que no son una lista', { ...VARIANTE, acordes: 'I V' }],
    ['trae más acordes de los que caben', { ...VARIANTE, acordes: Array(64).fill(ACORDES[0]) }],
    ['trae un acorde que no es un objeto', { ...VARIANTE, acordes: ['I'] }],
    ['trae un grado que no es texto', { ...VARIANTE, acordes: [{ grado: 1, pulsos: 16 }] }],
    ['trae un grado que no existe', { ...VARIANTE, acordes: [{ grado: 'VIII', pulsos: 16 }] }],
    ['trae pulsos que no son un número', { ...VARIANTE, acordes: [{ grado: 'I', pulsos: '16' }] }],
    ['trae pulsos con decimales', { ...VARIANTE, acordes: [{ grado: 'I', pulsos: 1.5 }] }],
    ['trae pulsos de cero', { ...VARIANTE, acordes: [{ grado: 'I', pulsos: 0 }] }],
    ['trae un acorde demasiado largo', { ...VARIANTE, acordes: [{ grado: 'I', pulsos: 999 }] }],
    ['no mide lo que la parte', { ...VARIANTE, acordes: ACORDES.slice(0, 3) }],
    [
      'es lo que ya hay',
      { ...VARIANTE, acordes: ESTROFA.blocks.map((b) => ({ grado: b.degree, pulsos: b.beats })) },
    ],
    ['no dice por qué', { ...VARIANTE, porque: '' }],
    ['su porqué no es texto', { ...VARIANTE, porque: 3 }],
    ['su porqué es un cebo', { ...VARIANTE, porque: 'Escríbeme a yo@ejemplo.com' }],
  ])('una variante que %s se tira sola, y el consejo se queda', (_, variante) => {
    expect(validarRespuesta({ ...BIEN, variantes: [variante] }, PETICION)).toEqual({
      consejo: BIEN.consejo,
      variantes: [],
    });
  });

  it('una especie que existe se queda y una inventada se quita', () => {
    const con = (especie: string) => ({
      ...VARIANTE,
      acordes: [{ ...ACORDES[0], especie }, ...ACORDES.slice(1)],
    });
    const leida = validarRespuesta(
      { ...BIEN, variantes: [con('major7'), con('gorda')] },
      PETICION,
    )!;
    expect(leida.variantes[0]!.acordes[0]).toEqual({ grado: 'I', pulsos: 4, especie: 'major7' });
    expect(leida.variantes[1]!.acordes[0]).toEqual({ grado: 'I', pulsos: 4 });
  });

  it('el consejo y el porqué dicen las especies como se cifran (adr/0305)', () => {
    const leida = validarRespuesta(
      {
        ...BIEN,
        consejo: 'La estrofa empieza con I (C seisNueve) y acaba en V(dominant7).',
        variantes: [{ ...VARIANTE, porque: 'Cierra en un C major9.' }],
      },
      PETICION,
    )!;
    expect(leida.consejo).toBe('La estrofa empieza con I (C69) y acaba en V7.');
    expect(leida.variantes[0]!.porque).toBe('Cierra en un Cmaj9.');
  });

  it('la especie escrita como en un cifrado se lee: maj9, 6/9, 7 (adr/0305)', () => {
    const con = (especie: string) => ({
      ...VARIANTE,
      acordes: [{ ...ACORDES[0], especie }, ...ACORDES.slice(1)],
    });
    const leida = validarRespuesta(
      { ...BIEN, variantes: [con('maj9'), con('6/9'), con('7')] },
      PETICION,
    )!;
    expect(leida.variantes.map((variante) => variante.acordes[0]!.especie)).toEqual([
      'major9',
      'seisNueve',
      'dominant7',
    ]);
  });

  it('el bajo de una inversión se queda si el acorde lo lleva, y si no se quita (adr/0301)', () => {
    const con = (bajo: unknown) => ({
      ...VARIANTE,
      acordes: [{ ...ACORDES[0], bajo }, ...ACORDES.slice(1)],
    });
    const leida = validarRespuesta(
      // La tercera del I, la séptima que una tríada no tiene, algo que no es un bajo y un número.
      { ...BIEN, variantes: [con('3'), con('7'), con('9'), con(3)] },
      PETICION,
    )!;
    expect(leida.variantes[0]!.acordes[0]).toEqual({ grado: 'I', pulsos: 4, bajo: 'tercera' });
    // Las otras tres son la misma sin bajo: queda una.
    expect(leida.variantes).toHaveLength(2);
    expect(leida.variantes[1]!.acordes[0]).toEqual({ grado: 'I', pulsos: 4 });
  });

  it('lo mismo que ya hay con otro bajo sí es otra manera de tocarla', () => {
    const invertida = {
      ...VARIANTE,
      acordes: ESTROFA.blocks.map((b, i) => ({
        grado: b.degree,
        pulsos: b.beats,
        ...(i === 1 ? { bajo: '3' } : {}),
      })),
    };
    const leida = validarRespuesta({ ...BIEN, variantes: [invertida] }, PETICION)!;
    expect(leida.variantes).toHaveLength(1);

    const puesta = ponerVariante({ parts: [ESTROFA] }, leida.variantes[0]!, () => 'x')!;
    expect(puesta.parts[0]!.blocks.map((b) => b.bajo)).toEqual([
      undefined,
      'tercera',
      undefined,
      undefined,
    ]);
  });

  it('una parte sin acordes se mide por sus compases', () => {
    const paraElPuente = {
      parte: 'P2',
      acordes: [
        { grado: 'IV', pulsos: 4 },
        { grado: 'V', pulsos: 4 },
      ],
      porque: 'Abre antes de volver.',
    };
    expect(
      validarRespuesta({ ...BIEN, variantes: [paraElPuente] }, PETICION)!.variantes[0]!.parte,
    ).toBe('puente');
  });

  it('de una parte que viajó solo como forma no se aceptan variantes', () => {
    const enForma: PeticionPorLaCancion = {
      ...PETICION,
      cancion: {
        ...PETICION.cancion,
        partes: [
          {
            ...PETICION.cancion.partes[0]!,
            detalle: 'forma',
            acordes: [],
            notas: [],
            resumen: { acordes: 4, notas: 1, dudosos: 0, grave: 0, aguda: 0 },
          },
        ],
      },
    };
    expect(validarRespuesta(BIEN, enForma)!.variantes).toEqual([]);
  });

  it('las repetidas cuentan una vez, y no pasan de tres', () => {
    const otra = (grado: string) => ({
      ...VARIANTE,
      acordes: [{ grado, pulsos: 4 }, ...ACORDES.slice(1)],
    });
    const leida = validarRespuesta(
      { ...BIEN, variantes: [VARIANTE, VARIANTE, otra('ii'), otra('IV'), otra('V')] },
      PETICION,
    )!;
    expect(leida.variantes).toHaveLength(3);
    expect(leida.variantes.map((v) => v.acordes[0]!.grado)).toEqual(['I', 'ii', 'IV']);
  });

  it('el porqué se recorta', () => {
    const leida = validarRespuesta(
      { ...BIEN, variantes: [{ ...VARIANTE, porque: 'la '.repeat(300) }] },
      PETICION,
    )!;
    expect([...leida.variantes[0]!.porque].length).toBeLessThanOrEqual(MAX_PORQUE);
  });
});

describe('cuando el modelo no da nada que valga', () => {
  it('un aviso que dice que lo es, distinto si no se le pudo hablar', () => {
    expect(respaldoDeLaCancion('unparseable_response')).toEqual({
      consejo: NO_HA_SALIDO,
      variantes: [],
      fuente: 'aviso',
      motivo: 'unparseable_response',
    });
    expect(respaldoDeLaCancion('model_unavailable').consejo).toBe(SIN_CONTACTO_CON_LA_IA);
  });

  it('los errores llevan su frase, o la que se les pase', () => {
    expect(errorDeLaCancion('plan_required').error.message).toBe(
      ERRORES_DE_LA_CANCION.plan_required,
    );
    expect(errorDeLaCancion('quota_exhausted', 'Eran 15.').error.message).toBe('Eran 15.');
  });
});

describe('poner una variante', () => {
  const variante = validarRespuesta(BIEN, PETICION)!.variantes[0]!;
  let n = 0;
  const nuevoId = (prefijo: string) => `${prefijo}-${(n += 1)}`;

  it('cambia los acordes de su parte y deja lo demás', () => {
    const montaje = { parts: [ESTROFA, PUENTE] };
    const nuevo = ponerVariante(montaje, variante, nuevoId)!;
    expect(nuevo.parts[0]!.blocks.map((b) => [b.degree, b.beats, b.source])).toEqual([
      ['I', 4, 'written'],
      ['iii', 4, 'written'],
      ['vi', 4, 'written'],
      ['IV', 4, 'written'],
    ]);
    expect(nuevo.parts[0]!.notes).toBe(ESTROFA.notes);
    expect(nuevo.parts[0]!.name).toBe('Estrofa');
    expect(nuevo.parts[1]).toBe(PUENTE);
  });

  it('si la parte ya no está, nada', () => {
    expect(ponerVariante({ parts: [PUENTE] }, variante, nuevoId)).toBeNull();
  });
});

/** Una parte que la canción no tiene (adr/0215): `parte` es «nueva». */
describe('una parte nueva', () => {
  const PUENTE_NUEVO = [
    { grado: 'IV', pulsos: 4 },
    { grado: 'V', pulsos: 4 },
    { grado: 'vi', pulsos: 8 },
  ];
  const conNueva = (acordes: unknown, porque = 'Un puente que sube antes de volver.') => ({
    ...BIEN,
    variantes: [{ parte: PARTE_NUEVA, acordes, porque }],
  });
  const llenaDePartes = Array.from({ length: MAX_PARTS }, (_, i) => ({
    ...ESTROFA,
    id: `p${i}`,
  }));
  let n = 0;
  const nuevoId = (prefijo: string) => `${prefijo}-${(n += 1)}`;

  it('pasa con los compases que llena y sin parte a la que cambiarle nada', () => {
    expect(validarRespuesta(conNueva(PUENTE_NUEVO), PETICION)!.variantes).toEqual([
      { parte: '', nueva: { compases: 4 }, acordes: PUENTE_NUEVO, porque: expect.any(String) },
    ]);
  });

  it.each([
    [
      'no llena compases enteros',
      [
        { grado: 'IV', pulsos: 4 },
        { grado: 'V', pulsos: 6 },
      ],
    ],
    ['se queda en un compás', [{ grado: 'IV', pulsos: 4 }]],
    ['pasa de ocho', Array.from({ length: 9 }, () => ({ grado: 'IV', pulsos: 4 }))],
    ['es una que ya está', ESTROFA.blocks.map((b) => ({ grado: b.degree, pulsos: b.beats }))],
    ['lleva un grado que no existe', [{ grado: 'H', pulsos: 8 }]],
  ])('si %s, no se enseña', (_caso, acordes) => {
    expect(validarRespuesta(conNueva(acordes), PETICION)!.variantes).toEqual([]);
  });

  it('si en la canción no cabe otra parte, tampoco', () => {
    const peticion = { ...PETICION, cancion: cancion(llenaDePartes) };
    expect(validarRespuesta(conNueva(PUENTE_NUEVO), peticion)!.variantes).toEqual([]);
  });

  it('se pone al final, escrita, con sus compases, y lo demás se queda', () => {
    const variante = validarRespuesta(conNueva(PUENTE_NUEVO), PETICION)!.variantes[0]!;
    const nuevo = ponerVariante({ parts: [ESTROFA, PUENTE] }, variante, nuevoId)!;
    expect(nuevo.parts.slice(0, 2)).toEqual([ESTROFA, PUENTE]);
    const puesta = nuevo.parts[2]!;
    expect(puesta.bars).toBe(4);
    expect(puesta.name).not.toBe('');
    expect(puesta.blocks.map((b) => [b.degree, b.beats, b.source])).toEqual([
      ['IV', 4, 'written'],
      ['V', 4, 'written'],
      ['vi', 8, 'written'],
    ]);
  });

  it('si la canción se llenó mientras se leía, nada', () => {
    const variante = validarRespuesta(conNueva(PUENTE_NUEVO), PETICION)!.variantes[0]!;
    expect(ponerVariante({ parts: llenaDePartes }, variante, nuevoId)).toBeNull();
  });
});

describe('los cambios a toda la canción', () => {
  /** La estrofa con el último acorde oído con duda, y otra parte que repite el IV. */
  const DUDOSA: Part = {
    ...ESTROFA,
    blocks: [
      ...ESTROFA.blocks.slice(0, 3),
      { ...bloque('b4', 'IV'), source: 'heard', confidence: 0.02, alternatives: ['ii'] },
    ],
  };
  const CORO: Part = {
    ...PUENTE,
    id: 'coro',
    name: 'Coro',
    blocks: [bloque('c1', 'IV'), bloque('c2', 'V')],
  };
  const peticion: PeticionPorLaCancion = { cancion: cancion([DUDOSA, CORO]), pregunta: 'x' };
  const con = (cambios: unknown) =>
    validarRespuesta({ ...BIEN, variantes: [], cambios }, peticion)!;

  it('sin cambios que valgan, la respuesta no lleva el campo', () => {
    expect(con([])).not.toHaveProperty('cambios');
    expect(con('ninguno')).not.toHaveProperty('cambios');
  });

  it('la cejilla, transportar, sustituir y corregir pasan comprobados', () => {
    expect(
      con([
        { tipo: 'cejilla', traste: 2 },
        { tipo: 'sustituir', de: 'IV', a: 'IV', especie: 'major7', parte: 'P2' },
        { tipo: 'corregir', acorde: '?A4', grado: 'ii' },
      ]).cambios,
    ).toEqual([
      { tipo: 'cejilla', traste: 2 },
      { tipo: 'sustituir', de: 'IV', a: 'IV', especie: 'major7', parte: 'coro' },
      { tipo: 'corregir', acorde: 'b4', grado: 'ii' },
    ]);
    expect(con([{ tipo: 'transportar', semitonos: -3 }]).cambios).toEqual([
      { tipo: 'transportar', semitonos: -3 },
    ]);
    // La especie también vale como en un cifrado (adr/0305).
    expect(con([{ tipo: 'sustituir', de: 'V', a: 'V', especie: '7' }]).cambios).toEqual([
      { tipo: 'sustituir', de: 'V', a: 'V', especie: 'dominant7' },
    ]);
    // Sin parte es en toda la canción, y una especie inventada se quita.
    expect(con([{ tipo: 'sustituir', de: 'V', a: 'iii', especie: 'gorda' }]).cambios).toEqual([
      { tipo: 'sustituir', de: 'V', a: 'iii' },
    ]);
    // Y con la parte y la especie en `null`, que es como lo escribe el modo
    // estricto de OpenAI, también es en toda la canción.
    expect(
      con([{ tipo: 'sustituir', de: 'V', a: 'iii', especie: null, parte: null }]).cambios,
    ).toEqual([{ tipo: 'sustituir', de: 'V', a: 'iii' }]);
  });

  it.each([
    ['no es un objeto', 'cejilla'],
    ['es de un tipo que no hay', { tipo: 'borrar' }],
    ['pone la cejilla fuera del mástil', { tipo: 'cejilla', traste: 15 }],
    ['pone la cejilla en medio traste', { tipo: 'cejilla', traste: 1.5 }],
    ['no transporta nada', { tipo: 'transportar', semitonos: 0 }],
    ['transporta más de una octava', { tipo: 'transportar', semitonos: 14 }],
    ['transporta sin decir cuánto', { tipo: 'transportar' }],
    ['sustituye un grado que no existe', { tipo: 'sustituir', de: 'VIII', a: 'I' }],
    ['sustituye por un grado que no existe', { tipo: 'sustituir', de: 'I', a: 'VIII' }],
    ['sustituye un acorde que no está en la canción', { tipo: 'sustituir', de: 'iii', a: 'I' }],
    [
      'sustituye uno que no está en esa parte',
      { tipo: 'sustituir', de: 'I', a: 'vi', parte: 'P2' },
    ],
    ['sustituye un acorde por él mismo', { tipo: 'sustituir', de: 'I', a: 'I' }],
    ['sustituye en una parte que no existe', { tipo: 'sustituir', de: 'V', a: 'iii', parte: 'P9' }],
    ['sustituye en una parte que no es texto', { tipo: 'sustituir', de: 'V', a: 'iii', parte: 2 }],
    ['corrige sin decir cuál', { tipo: 'corregir', grado: 'ii' }],
    ['corrige una parte y no un acorde', { tipo: 'corregir', acorde: 'P1', grado: 'ii' }],
    ['corrige con un grado que no existe', { tipo: 'corregir', acorde: 'A4', grado: 'VIII' }],
    ['corrige un acorde que no es dudoso', { tipo: 'corregir', acorde: 'A1', grado: 'ii' }],
  ])('uno que %s se tira solo', (_, cambio) => {
    const leida = con([cambio]);
    expect(leida.consejo).toBe(BIEN.consejo);
    expect(leida).not.toHaveProperty('cambios');
  });

  it('dos cejillas o dos transportes se pisan, lo repetido cuenta una vez y no pasan de tres', () => {
    const leida = con([
      { tipo: 'cejilla', traste: 2 },
      { tipo: 'cejilla', traste: 4 },
      { tipo: 'transportar', semitonos: 2 },
      { tipo: 'transportar', semitonos: 5 },
      { tipo: 'sustituir', de: 'V', a: 'iii' },
      { tipo: 'sustituir', de: 'V', a: 'iii' },
      { tipo: 'sustituir', de: 'I', a: 'vi' },
    ]);
    expect(leida.cambios).toEqual([
      { tipo: 'cejilla', traste: 2 },
      { tipo: 'transportar', semitonos: 2 },
      { tipo: 'sustituir', de: 'V', a: 'iii' },
    ]);
  });

  /** La forma (adr/0216): el orden de las partes y sus vueltas. */
  describe('la forma', () => {
    it('ordenar pasa con todas las partes en otro orden, y vueltas con otras veces', () => {
      expect(
        con([
          { tipo: 'ordenar', orden: ['P2', 'P1'] },
          { tipo: 'vueltas', parte: 'P2', veces: 2 },
        ]).cambios,
      ).toEqual([
        { tipo: 'ordenar', orden: ['coro', 'estrofa'] },
        { tipo: 'vueltas', parte: 'coro', veces: 2 },
      ]);
    });

    it.each([
      ['el orden que ya tienen', { tipo: 'ordenar', orden: ['P1', 'P2'] }],
      ['un orden vacío', { tipo: 'ordenar', orden: [] }],
      ['quitar una parte que no hay', { tipo: 'quitar', parte: 'P9' }],
      ['quitar sin parte', { tipo: 'quitar' }],
      ['un orden que repite una parte', { tipo: 'ordenar', orden: ['P2', 'P2'] }],
      ['un orden con una parte que no hay', { tipo: 'ordenar', orden: ['P2', 'P9'] }],
      ['un orden con algo que no es una parte', { tipo: 'ordenar', orden: ['P2', 7] }],
      ['un orden que no es una lista', { tipo: 'ordenar', orden: 'P2, P1' }],
      ['las vueltas que ya tiene', { tipo: 'vueltas', parte: 'P2', veces: 1 }],
      ['más vueltas de las que caben', { tipo: 'vueltas', parte: 'P2', veces: 9 }],
      ['vueltas de una parte que no hay', { tipo: 'vueltas', parte: 'P9', veces: 2 }],
      ['vueltas sin parte', { tipo: 'vueltas', veces: 2 }],
    ])('%s no pasa', (_caso, cambio) => {
      expect(con([cambio])).not.toHaveProperty('cambios');
    });

    /** Quitar una parte (adr/0270): con su nombre, o como un orden que la deja fuera. */
    it('quitar pasa con una parte que hay, y un orden con una de menos también es quitarla', () => {
      expect(con([{ tipo: 'quitar', parte: 'P2' }]).cambios).toEqual([
        { tipo: 'quitar', parte: 'coro' },
      ]);
      expect(con([{ tipo: 'ordenar', orden: ['P2'] }]).cambios).toEqual([
        { tipo: 'quitar', parte: 'estrofa' },
      ]);
      // La misma parte quitada dos veces es un cambio, no dos.
      expect(
        con([
          { tipo: 'quitar', parte: 'P1' },
          { tipo: 'ordenar', orden: ['P2'] },
        ]).cambios,
      ).toEqual([{ tipo: 'quitar', parte: 'estrofa' }]);
    });

    it('dos órdenes se pisan, y dos vueltas de la misma parte también', () => {
      expect(
        con([
          { tipo: 'vueltas', parte: 'P1', veces: 2 },
          { tipo: 'vueltas', parte: 'P1', veces: 3 },
          { tipo: 'vueltas', parte: 'P2', veces: 3 },
          { tipo: 'ordenar', orden: ['P2', 'P1'] },
          { tipo: 'ordenar', orden: ['P2', 'P1'] },
        ]).cambios,
      ).toEqual([
        { tipo: 'vueltas', parte: 'estrofa', veces: 2 },
        { tipo: 'vueltas', parte: 'coro', veces: 3 },
        { tipo: 'ordenar', orden: ['coro', 'estrofa'] },
      ]);
    });

    it('hechos: las partes cambian de sitio enteras y las vueltas se ponen', () => {
      const montaje = { parts: [DUDOSA, CORO] };
      const ordenado = hacer(montaje, { tipo: 'ordenar', orden: ['coro', 'estrofa'] });
      expect(ordenado.parts).toEqual([CORO, DUDOSA]);
      expect(hacer(ordenado, { tipo: 'ordenar', orden: ['coro', 'estrofa'] })).toBe(ordenado);

      const conVueltas = hacer(montaje, { tipo: 'vueltas', parte: 'coro', veces: 3 });
      expect(conVueltas.parts[1]!.repeats).toBe(3);
      expect(conVueltas.parts[0]).toBe(DUDOSA);
    });

    /** Lo que faltaba de la forma (adr/0241): el papel de una parte y repetirla. */
    it('papel pasa con uno distinto del que tiene, y repetir con la copia en otro sitio', () => {
      expect(
        con([
          { tipo: 'papel', parte: 'P2', papel: 'estribillo' },
          { tipo: 'repetir', parte: 'P1', tras: 'P2' },
        ]).cambios,
      ).toEqual([
        { tipo: 'papel', parte: 'coro', papel: 'estribillo' },
        { tipo: 'repetir', parte: 'estrofa', tras: 'coro' },
      ]);
    });

    it.each([
      ['un papel que no existe', { tipo: 'papel', parte: 'P2', papel: 'coda' }],
      ['el papel que ya tiene', { tipo: 'papel', parte: 'P2', papel: roleOf(CORO) }],
      ['el papel de una parte que no hay', { tipo: 'papel', parte: 'P9', papel: 'estribillo' }],
      ['repetir una parte que no hay', { tipo: 'repetir', parte: 'P9', tras: 'P1' }],
      ['repetir detrás de una que no hay', { tipo: 'repetir', parte: 'P1', tras: 'P9' }],
      ['repetir sin decir detrás de cuál', { tipo: 'repetir', parte: 'P1' }],
    ])('%s se tira solo', (_, cambio) => {
      expect(con([cambio])).not.toHaveProperty('cambios');
    });

    it('repetir una parte pegada a sí misma es tocarla una vez más seguida: sus vueltas (adr/0268)', () => {
      // Detrás de sí misma, o detrás de la que tiene delante.
      expect(con([{ tipo: 'repetir', parte: 'P1', tras: 'P1' }]).cambios).toEqual([
        { tipo: 'vueltas', parte: 'estrofa', veces: 2 },
      ]);
      expect(con([{ tipo: 'repetir', parte: 'P2', tras: 'P1' }]).cambios).toEqual([
        { tipo: 'vueltas', parte: 'coro', veces: 2 },
      ]);
      // Sin sitio y con sus veces, las veces son las vueltas; las que ya tiene, nada.
      expect(con([{ tipo: 'repetir', parte: 'P2', veces: 3, tras: null }]).cambios).toEqual([
        { tipo: 'vueltas', parte: 'coro', veces: 3 },
      ]);
      expect(con([{ tipo: 'repetir', parte: 'P2', veces: 1 }])).not.toHaveProperty('cambios');
      // Con las vueltas ya en el tope no cabe otra.
      const alTope = validarRespuesta(
        { ...BIEN, variantes: [], cambios: [{ tipo: 'repetir', parte: 'P2', tras: 'P2' }] },
        { cancion: cancion([DUDOSA, { ...CORO, repeats: MAX_REPEATS }]), pregunta: 'x' },
      );
      expect(alTope).not.toHaveProperty('cambios');
    });

    it('con el lienzo lleno, repetir no pasa', () => {
      const llena = Array.from({ length: MAX_PARTS }, (_, i) => ({ ...CORO, id: `p${i}` }));
      const leida = validarRespuesta(
        { ...BIEN, variantes: [], cambios: [{ tipo: 'repetir', parte: 'P1', tras: 'P3' }] },
        { cancion: cancion(llena), pregunta: 'x' },
      )!;
      expect(leida).not.toHaveProperty('cambios');
    });

    it('dos papeles de la misma parte se pisan', () => {
      expect(
        con([
          { tipo: 'papel', parte: 'P2', papel: 'estribillo' },
          { tipo: 'papel', parte: 'P2', papel: 'final' },
        ]).cambios,
      ).toEqual([{ tipo: 'papel', parte: 'coro', papel: 'estribillo' }]);
    });

    it('hechos: el papel se pone con su nombre, y la copia es otra parte detrás de la dicha', () => {
      const montaje = { parts: [DUDOSA, { ...CORO, name: 'Parte 2' }] };
      const conPapel = hacer(montaje, { tipo: 'papel', parte: 'coro', papel: 'estribillo' });
      expect(conPapel.parts[1]).toMatchObject({ role: 'estribillo', name: 'Estribillo' });

      // Quitar (adr/0270): la parte fuera; la única, o una que no está, deja todo igual.
      expect(hacer(montaje, { tipo: 'quitar', parte: 'coro' }).parts.map((p) => p.id)).toEqual([
        'estrofa',
      ]);
      expect(hacer(montaje, { tipo: 'quitar', parte: 'no-esta' })).toBe(montaje);
      const sola = { parts: [DUDOSA] };
      expect(hacer(sola, { tipo: 'quitar', parte: 'estrofa' })).toBe(sola);
      expect(
        validarRespuesta(
          { ...BIEN, variantes: [], cambios: [{ tipo: 'quitar', parte: 'P1' }] },
          { cancion: cancion([DUDOSA]), pregunta: 'x' },
        ),
      ).not.toHaveProperty('cambios');

      const repetida = hacer(montaje, { tipo: 'repetir', parte: 'estrofa', tras: 'coro' });
      expect(repetida.parts.map((parte) => parte.name)).toEqual([
        DUDOSA.name,
        'Parte 2',
        DUDOSA.name,
      ]);
      const copia = repetida.parts[2]!;
      expect(copia.id).not.toBe(DUDOSA.id);
      expect(copia.blocks.map((block) => block.degree)).toEqual(
        DUDOSA.blocks.map((block) => block.degree),
      );
      expect(copia.blocks.some((block, i) => block.id === DUDOSA.blocks[i]!.id)).toBe(false);
      // Con una de las dos ya quitada, la canción se queda como está.
      const sinCoro = { parts: [DUDOSA] };
      expect(hacer(sinCoro, { tipo: 'repetir', parte: 'estrofa', tras: 'coro' })).toBe(sinCoro);
    });

    it('un orden que repite partes pasa, y cada vuelta de más se hace como una copia (adr/0268)', () => {
      // «Estrofa, coro, estrofa, coro»: así lo escribe un modelo al que se le pide.
      expect(con([{ tipo: 'ordenar', orden: ['P1', 'P2', 'P1', 'P2'] }]).cambios).toEqual([
        { tipo: 'ordenar', orden: ['estrofa', 'coro', 'estrofa', 'coro'] },
      ]);
      // Dos veces seguidas son sus vueltas, no una copia; y más de las que caben, tampoco.
      expect(con([{ tipo: 'ordenar', orden: ['P1', 'P2', 'P2'] }]).cambios).toBeUndefined();
      const muchas = Array.from({ length: MAX_PARTS + 1 }, (_, i) => (i % 2 === 0 ? 'P1' : 'P2'));
      expect(con([{ tipo: 'ordenar', orden: muchas }]).cambios).toBeUndefined();

      const montaje = { parts: [DUDOSA, CORO] };
      const hecho = hacer(montaje, {
        tipo: 'ordenar',
        orden: ['coro', 'estrofa', 'coro', 'estrofa'],
      });
      expect(hecho.parts.map((parte) => parte.name)).toEqual([
        CORO.name,
        DUDOSA.name,
        CORO.name,
        DUDOSA.name,
      ]);
      // Las dos primeras son las de siempre; las otras, copias con sus ids nuevos.
      expect(hecho.parts.slice(0, 2)).toEqual([CORO, DUDOSA]);
      expect(new Set(hecho.parts.map((parte) => parte.id)).size).toBe(4);
      expect(hecho.parts[2]!.blocks.map((block) => block.degree)).toEqual(
        CORO.blocks.map((block) => block.degree),
      );
      expect(ordenaEstasPartes(montaje, ['coro', 'estrofa', 'coro'])).toBe(true);
      expect(ordenaEstasPartes(montaje, ['coro', 'coro'])).toBe(false);
      expect(ordenaEstasPartes(montaje, ['coro', 'estrofa', 'otra'])).toBe(false);
      expect(
        ordenaEstasPartes(
          montaje,
          muchas.map((p) => (p === 'P1' ? 'estrofa' : 'coro')),
        ),
      ).toBe(false);
    });

    it('si las partes ya no son las que se ordenaron, la canción se queda como está', () => {
      const conOtra = { parts: [DUDOSA, CORO, { ...CORO, id: 'otra' }] };
      const cambio = { tipo: 'ordenar', orden: ['coro', 'estrofa'] } as const;
      expect(hacer(conOtra, cambio)).toBe(conOtra);
      const cambiada = { parts: [DUDOSA, { ...CORO, id: 'otra' }] };
      expect(hacer(cambiada, cambio)).toBe(cambiada);
    });
  });

  describe('hechos en la canción', () => {
    const montaje = { parts: [DUDOSA, CORO] };

    it('la cejilla se pone, y la misma deja la canción como estaba', () => {
      const puesta = hacer(montaje, { tipo: 'cejilla', traste: 3 });
      expect(puesta.capo).toBe(3);
      expect(hacer(puesta, { tipo: 'cejilla', traste: 3 })).toBe(puesta);
    });

    it('sustituir cambia todos los de ese grado, o solo los de una parte, y conserva lo demás', () => {
      const cambio = { tipo: 'sustituir', de: 'IV', a: 'IV', especie: 'major7' } as const;
      expect(acordesQueToca(montaje, cambio)).toBe(2);
      const todo = hacer(montaje, cambio);
      expect(todo.parts.flatMap((p) => p.blocks.map((b) => b.especie))).toEqual([
        undefined,
        undefined,
        undefined,
        'major7',
        'major7',
        undefined,
      ]);
      expect(todo.parts[0]!.blocks[3]!.id).toBe('b4');
      expect(todo.parts[0]!.blocks[0]).toBe(DUDOSA.blocks[0]);

      const soloElCoro = { ...cambio, parte: 'coro' };
      expect(acordesQueToca(montaje, soloElCoro)).toBe(1);
      expect(hacer(montaje, soloElCoro).parts[0]).toBe(DUDOSA);
      // Hecho otra vez ya no toca nada: el mismo montaje.
      expect(hacer(todo, cambio)).toBe(todo);
      expect(acordesQueToca(todo, cambio)).toBe(0);
    });

    it('corregir escribe el acorde dudoso, con sus pulsos y sin duda', () => {
      const corregida = hacer(montaje, { tipo: 'corregir', acorde: 'b4', grado: 'ii' });
      expect(corregida.parts[0]!.blocks[3]).toMatchObject({
        id: 'b4',
        degree: 'ii',
        beats: 4,
        source: 'written',
      });
      expect(hacer(montaje, { tipo: 'corregir', acorde: 'no-esta', grado: 'ii' })).toBe(montaje);
    });
  });
});
