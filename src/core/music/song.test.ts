import { describe, expect, it } from 'vitest';

import {
  DEFAULT_ROLE,
  ROLES,
  defaultSectionName,
  degreesFromPath,
  describeSong,
  notasDeLaCancion,
  capoEnSuSitio,
  leerAfinacion,
  leerCapo,
  MAX_CAPO,
  tieneAlgo,
  nameForRole,
  nombreConPapel,
  roleInfo,
  roleOf,
  MAX_SECTION_DEGREES,
  MAX_SECTIONS,
  MAX_SONG_NAME,
  esSubida,
  parseSong,
  resolveSection,
  songLength,
  songName,
  sortSongs,
  transposeSong,
  UNNAMED_SONG,
  type Song,
} from './song';
import {
  arrangementFromSong,
  sectionsFromArrangement,
  writtenBlock,
  type Arrangement,
} from './arrangement';
import { MIN_OFFSET } from './melody';

/** Una canción mínima para no repetirla en cada prueba. */
function cancion(extra: Partial<Song> = {}): Song {
  return {
    id: 'una',
    name: 'Prueba',
    tonic: 0,
    mode: 'major',
    bpm: 120,
    sections: [{ name: 'Estrofa', degrees: ['I', 'V', 'vi', 'IV'] }],
    updatedAt: 1000,
    ...extra,
  };
}

describe('parseSong', () => {
  it('interpreta una canción entera', () => {
    const song = parseSong(
      {
        name: 'La mía',
        tonic: 7,
        mode: 'minor',
        bpm: 90,
        sections: [{ name: 'Estrofa', degrees: ['i', 'VI', 'III', 'VII'] }],
        updatedAt: 12345,
      },
      'id-1',
    );

    expect(song).toEqual({
      id: 'id-1',
      name: 'La mía',
      tonic: 7,
      mode: 'minor',
      bpm: 90,
      sections: [{ name: 'Estrofa', degrees: ['i', 'VI', 'III', 'VII'] }],
      updatedAt: 12345,
    });
  });

  it('devuelve nulo cuando no hay ni un acorde', () => {
    expect(parseSong({ name: 'Vacía', sections: [] }, 'x')).toBeNull();
    expect(
      parseSong({ name: 'Vacía', sections: [{ name: 'Estrofa', degrees: [] }] }, 'x'),
    ).toBeNull();
    expect(parseSong(null, 'x')).toBeNull();
    expect(parseSong('una canción', 'x')).toBeNull();
    expect(parseSong([1, 2, 3], 'x')).toBeNull();
  });

  it('descarta los grados que no existen en ese modo', () => {
    // «IV» es de mayor y «iv» de menor: en una canción menor solo vale el segundo.
    const song = parseSong(
      { mode: 'minor', sections: [{ name: 'A', degrees: ['i', 'IV', 'iv', 'inventado'] }] },
      'x',
    );

    expect(song?.sections[0]?.degrees).toEqual(['i', 'iv']);
  });

  it('un grado colado no revienta al resolver la sección', () => {
    // Es justo lo que evita el filtro: `resolveDegree` lanza RangeError con un
    // grado que no existe, y lo haría al pintar, no al guardar.
    const song = parseSong({ mode: 'minor', sections: [{ name: 'A', degrees: ['i', 'IV'] }] }, 'x');

    expect(() => resolveSection(song!, song!.sections[0]!)).not.toThrow();
  });

  it('pone nombre a lo que no lo tiene', () => {
    const song = parseSong({ sections: [{ degrees: ['I'] }] }, 'x');

    expect(song?.name).toBe(UNNAMED_SONG);
    expect(song?.sections[0]?.name).toBe('Parte 1');
  });

  it('recorta los nombres largos en vez de rechazarlos', () => {
    const song = parseSong({ name: 'x'.repeat(200), sections: [{ degrees: ['I'] }] }, 'x');

    expect(song?.name).toHaveLength(MAX_SONG_NAME);
  });

  it('respeta los topes de secciones y de acordes', () => {
    const song = parseSong(
      {
        sections: Array.from({ length: MAX_SECTIONS + 5 }, () => ({
          degrees: Array.from({ length: MAX_SECTION_DEGREES + 10 }, () => 'I'),
        })),
      },
      'x',
    );

    expect(song?.sections).toHaveLength(MAX_SECTIONS);
    expect(song?.sections[0]?.degrees).toHaveLength(MAX_SECTION_DEGREES);
  });

  it('el tempo ausente es nulo y el imposible se acerca al tope', () => {
    expect(parseSong({ sections: [{ degrees: ['I'] }] }, 'x')?.bpm).toBeNull();
    expect(parseSong({ bpm: 'rápido', sections: [{ degrees: ['I'] }] }, 'x')?.bpm).toBeNull();
    // 5000 es un dato roto, no una ausencia: se acerca al tope para no perder
    // la única pista de que ahí había algo.
    expect(parseSong({ bpm: 5000, sections: [{ degrees: ['I'] }] }, 'x')?.bpm).toBe(300);
  });

  it('la tonalidad fuera de rango da la vuelta en vez de romperse', () => {
    expect(parseSong({ tonic: 14, sections: [{ degrees: ['I'] }] }, 'x')?.tonic).toBe(2);
    expect(parseSong({ tonic: -1, sections: [{ degrees: ['I'] }] }, 'x')?.tonic).toBe(11);
    expect(parseSong({ tonic: 'do', sections: [{ degrees: ['I'] }] }, 'x')?.tonic).toBe(0);
  });

  it('el identificador lo pone quien llama, no lo que llega', () => {
    // Si el identificador viniera del cuerpo, cualquiera podría escribir encima
    // de la canción de otra persona mandando su id.
    const song = parseSong({ id: 'de-otro', sections: [{ degrees: ['I'] }] }, 'el-mio');

    expect(song?.id).toBe('el-mio');
  });
});

describe('songName', () => {
  it('solo espacios es lo mismo que sin nombre', () => {
    expect(songName('   ')).toBe(UNNAMED_SONG);
    expect(songName('')).toBe(UNNAMED_SONG);
    expect(songName(null)).toBe(UNNAMED_SONG);
    expect(songName('  Mi canción  ')).toBe('Mi canción');
  });
});

describe('resolveSection', () => {
  it('los grados se convierten en los acordes de esa tonalidad', () => {
    const song = cancion({ tonic: 0, mode: 'major' });
    const chords = resolveSection(song, song.sections[0]!);

    expect(chords.map((chord) => chord.symbol)).toEqual(['C', 'G', 'Am', 'F']);
  });
});

describe('transposeSong', () => {
  it('cambiar de tonalidad es cambiar un número, no traducir cifrados', () => {
    const song = cancion({ tonic: 0 });
    const sol = transposeSong(song, 7, 2000);

    expect(sol.sections).toEqual(song.sections);
    expect(resolveSection(sol, sol.sections[0]!).map((chord) => chord.symbol)).toEqual([
      'G',
      'D',
      'Em',
      'C',
    ]);
    expect(sol.updatedAt).toBe(2000);
  });
});

describe('songLength y describeSong', () => {
  it('cuenta los acordes de todas las secciones', () => {
    const song = cancion({
      sections: [
        { name: 'Estrofa', degrees: ['I', 'V'] },
        { name: 'Estribillo', degrees: ['vi', 'IV', 'I'] },
      ],
    });

    expect(songLength(song)).toBe(5);
    expect(describeSong(song)).toBe('2 secciones · 5 acordes · 120 bpm');
  });

  it('concuerda en singular y no dice el tempo que no hay', () => {
    const song = cancion({ bpm: null, sections: [{ name: 'A', degrees: ['I'] }] });

    expect(describeSong(song)).toBe('1 sección · 1 acorde');
  });

  /** Un riff decía «0 acordes», que se lee como vacía: ahora dice sus notas. */
  it('una que es solo punteo cuenta sus notas, y con las dos cosas van las dos', () => {
    const riff = cancion({
      bpm: null,
      sections: [{ name: 'Riff', degrees: [], lead: [[0, 0, 1]] }],
    });
    expect(notasDeLaCancion(riff)).toBe(1);
    expect(describeSong(riff)).toBe('1 sección · 1 nota');

    const entera = cancion({
      sections: [
        {
          name: 'A',
          degrees: ['I', 'V'],
          lead: [
            [0, 0, 1],
            [2, 1, 1],
          ],
        },
        { name: 'B', degrees: ['IV'] },
      ],
    });
    expect(describeSong(entera)).toBe('2 secciones · 3 acordes · 2 notas · 120 bpm');
  });

  it('sin nada dentro dice cero acordes, que es la verdad', () => {
    expect(describeSong(cancion({ bpm: null, sections: [{ name: 'A', degrees: [] }] }))).toBe(
      '1 sección · 0 acordes',
    );
  });
});

describe('sortSongs', () => {
  it('las más recientes primero, sin tocar la lista original', () => {
    const vieja = cancion({ id: 'vieja', updatedAt: 1 });
    const nueva = cancion({ id: 'nueva', updatedAt: 9 });
    const lista = [vieja, nueva];

    expect(sortSongs(lista).map((song) => song.id)).toEqual(['nueva', 'vieja']);
    expect(lista.map((song) => song.id)).toEqual(['vieja', 'nueva']);
  });
});

describe('degreesFromPath', () => {
  it('se queda con los grados y cuenta lo que se cae', () => {
    // Los préstamos modales —bIII, bVI, bVII— sí están en el catálogo de mayor,
    // así que se guardan. Lo que se cae es el dominante secundario, que se
    // escribe con barra y no es un grado.
    const { degrees, dropped } = degreesFromPath(['I', 'V7/vi', 'vi', 'bIII', 'IV'], 'major');

    expect(degrees).toEqual(['I', 'vi', 'bIII', 'IV']);
    expect(dropped).toBe(1);
  });

  it('un grado de mayor en una canción menor se cae', () => {
    // «IV» y «iv» se parecen y no son el mismo grado. Guardar el de mayor en una
    // canción menor reventaría al pintarla.
    expect(degreesFromPath(['i', 'IV', 'iv'], 'minor')).toEqual({
      degrees: ['i', 'iv'],
      dropped: 1,
    });
  });

  it('un camino entero de grados no pierde nada', () => {
    expect(degreesFromPath(['i', 'VI', 'III', 'VII'], 'minor')).toEqual({
      degrees: ['i', 'VI', 'III', 'VII'],
      dropped: 0,
    });
  });

  it('un camino vacío no es un error', () => {
    expect(degreesFromPath([], 'major')).toEqual({ degrees: [], dropped: 0 });
  });

  it('recorta por el mismo tope que una sección, y lo cuenta como caído', () => {
    const largo = Array.from({ length: MAX_SECTION_DEGREES + 4 }, () => 'I');

    expect(degreesFromPath(largo, 'major')).toEqual({
      degrees: Array.from({ length: MAX_SECTION_DEGREES }, () => 'I'),
      dropped: 4,
    });
  });
});

describe('el punteo y la procedencia, guardados', () => {
  /**
   * Lo que hay en la base de datos lo escribió el navegador de alguien, así que
   * una nota se interpreta igual al leer que al recibir: la misma rejilla y los
   * mismos topes que si se acabara de escribir en el lienzo.
   */
  it('las notas pasan por la rejilla y por los topes', () => {
    const song = parseSong(
      {
        mode: 'major',
        sections: [{ name: 'A', degrees: ['I'], lead: [[7, 1.3, 1.9]] }],
      },
      'x',
    );
    // 1,3 cae en 1,25: la rejilla es la semicorchea.
    expect(song?.sections[0]?.lead).toEqual([[7, 1.25, 2]]);
  });

  it('una corchea de tresillo se queda en su tercio de pulso (adr/0291)', () => {
    const song = parseSong(
      {
        mode: 'major',
        sections: [{ name: 'A', degrees: ['I'], lead: [[7, 4 / 3, 1 / 3]] }],
      },
      'x',
    );
    expect(song?.sections[0]?.lead).toEqual([[7, 4 / 3, 1 / 3]]);
  });

  // Redondear un dato roto a cero pondría una nota en la tónica que nadie tocó.
  it('una nota con algo que no es un número se cae entera', () => {
    const song = parseSong(
      {
        mode: 'major',
        sections: [
          {
            name: 'A',
            degrees: ['I'],
            lead: [
              [7, 0, 1],
              ['x', 0, 1],
              [999, 0, 1],
            ],
          },
        ],
      },
      'x',
    );
    expect(song?.sections[0]?.lead).toEqual([[7, 0, 1]]);
  });

  it('la procedencia vuelve tal cual, y lo que no se reconoce es escrito a mano', () => {
    const song = parseSong(
      {
        mode: 'major',
        sections: [{ name: 'A', degrees: ['I', 'V', 'vi'], sources: ['heard', 'fixed', 'ruido'] }],
      },
      'x',
    );
    expect(song?.sections[0]?.sources).toEqual(['heard', 'fixed', 'written']);
  });

  /**
   * Leer y guardar tienen que dar lo mismo. Sin esto, una canción de antes del
   * punteo crecería sola cada vez que alguien la abre y la vuelve a guardar.
   */
  it('una canción sin punteo ni procedencia se lee sin añadirle nada', () => {
    const song = parseSong({ mode: 'major', sections: [{ name: 'A', degrees: ['I'] }] }, 'x');
    expect(song?.sections[0]).toEqual({ name: 'A', degrees: ['I'] });
  });
});

describe('el papel de cada parte', () => {
  it('una parte sin papel es una idea', () => {
    expect(roleOf({})).toBe('idea');
    expect(roleOf({ role: undefined })).toBe('idea');
    expect(DEFAULT_ROLE).toBe('idea');
  });

  it('los ocho papeles se explican, y la explicación se le manda al modelo', () => {
    // Misma regla que los caminos de `salidas/validar.ts`: el catálogo del prompt sale de
    // aquí, así que un papel sin frase es un papel que el modelo no entiende.
    for (const role of ROLES) {
      expect(role.name.length).toBeGreaterThan(0);
      expect(role.what.length).toBeGreaterThan(0);
    }
    expect(new Set(ROLES.map((role) => role.id)).size).toBe(ROLES.length);
  });

  it('un papel desconocido cae en idea en vez de reventar', () => {
    expect(roleInfo('lo-que-sea' as never).id).toBe('idea');
  });

  describe('al guardar y volver a leer', () => {
    it('el papel sobrevive', () => {
      const leida = parseSong(
        {
          name: 'Una',
          tonic: 0,
          mode: 'major',
          sections: [{ degrees: ['I'], role: 'estribillo' }],
        },
        'x',
      );

      expect(leida?.sections[0]?.role).toBe('estribillo');
    });

    it('idea no se escribe, porque es el valor por omisión', () => {
      // Leer y volver a guardar tiene que dar lo mismo, o una canción crecería
      // sola cada vez que se abre. Es la regla del resto del fichero.
      const leida = parseSong(
        { name: 'Una', tonic: 0, mode: 'major', sections: [{ degrees: ['I'], role: 'idea' }] },
        'x',
      );

      expect(leida?.sections[0]).not.toHaveProperty('role');
    });

    it('y un papel inventado se lee como idea, no tira la canción', () => {
      const leida = parseSong(
        { name: 'Una', tonic: 0, mode: 'major', sections: [{ degrees: ['I'], role: 'coda-rara' }] },
        'x',
      );

      expect(leida?.sections).toHaveLength(1);
      expect(roleOf(leida!.sections[0]!)).toBe('idea');
    });
  });

  describe('el nombre que acompaña al papel', () => {
    it('un nombre puesto por la aplicación sí se cambia', () => {
      expect(nameForRole(defaultSectionName(2), 2, 'estribillo')).toBe('Estribillo');
    });

    it('y un hueco vacío también', () => {
      expect(nameForRole('   ', 0, 'puente')).toBe('Puente');
    });

    it('pero lo que escribió una persona no se pisa nunca', () => {
      expect(nameForRole('lo del puente de Marta', 1, 'estribillo')).toBe('lo del puente de Marta');
    });

    it('cambiar de papel dos veces seguidas no deja el nombre anterior pegado', () => {
      // Sin esto, «Estribillo» contaría como nombre escrito a mano y pasar a
      // puente lo dejaría llamándose «Estribillo» para siempre.
      const primero = nameForRole(defaultSectionName(0), 0, 'estribillo');

      expect(nameForRole(primero, 0, 'puente')).toBe('Puente');
    });

    it('y volver a idea devuelve el nombre numerado', () => {
      const conPapel = nameForRole(defaultSectionName(3), 3, 'solo');

      expect(nameForRole(conPapel, 3, 'idea')).toBe('Parte 4');
    });
  });
});

/**
 * La séptima sobrevive a guardar y volver a abrir.
 *
 * No sobrevivía: un `Fmaj7` se guardaba como `IV` y volvía como un `F`.
 * Escribías un acorde, lo guardabas y te devolvían otro, sin decir nada. Un
 * bloque sabe guardar su séptima desde que se puede escribir «Am7» en el
 * buscador; lo que faltaba era que saliera de la aplicación con ella.
 */
describe('las especies al guardar una cancion', () => {
  function conSeptima(): Arrangement {
    return {
      parts: [
        {
          id: 'e',
          name: 'Estrofa',
          blocks: [
            writtenBlock('a', 'I', 4),
            writtenBlock('b', 'IV', 4, 'major7'),
            writtenBlock('c', 'V', 4, 'dominant7'),
          ],
          notes: [],
          bars: 4,
        },
      ],
    };
  }

  it('se guardan en paralelo a los grados', () => {
    const [seccion] = sectionsFromArrangement(conSeptima(), 4);

    expect(seccion?.degrees).toEqual(['I', 'IV', 'V']);
    expect(seccion?.especies).toEqual([null, 'major7', 'dominant7']);
  });

  it('y vuelven al abrir la cancion', () => {
    const song: Song = {
      id: 's',
      name: 'x',
      tonic: 0,
      mode: 'major',
      bpm: 100,
      sections: sectionsFromArrangement(conSeptima(), 4),
      updatedAt: 0,
    };

    const vuelta = arrangementFromSong(song, 4);

    expect(vuelta.parts[0]?.blocks.map((b) => b.especie)).toEqual([
      undefined,
      'major7',
      'dominant7',
    ]);
  });

  /** La sexta y la novena añadida van y vuelven como las séptimas (adr/0238). */
  it('la sexta y la novena añadida se guardan y vuelven', () => {
    const arreglo: Arrangement = {
      parts: [
        {
          id: 'e',
          name: 'Estrofa',
          blocks: [
            writtenBlock('a', 'I', 4, 'sexta'),
            writtenBlock('b', 'ii', 4, 'sextaMenor'),
            writtenBlock('c', 'IV', 4, 'add9'),
          ],
          notes: [],
          bars: 4,
        },
      ],
    };
    const sections = sectionsFromArrangement(arreglo, 4);
    expect(sections[0]?.especies).toEqual(['sexta', 'sextaMenor', 'add9']);

    const song: Song = {
      id: 's',
      name: 'x',
      tonic: 0,
      mode: 'major',
      bpm: 100,
      sections,
      updatedAt: 0,
    };
    const leida = parseSong(JSON.parse(JSON.stringify(song)), 's');
    expect(arrangementFromSong(leida!, 4).parts[0]?.blocks.map((b) => b.especie)).toEqual([
      'sexta',
      'sextaMenor',
      'add9',
    ]);
  });

  /**
   * Una canción toda de tríadas se guarda **exactamente igual que antes** de que
   * existiera este campo: leer y volver a guardar sin tocar nada tiene que dar
   * lo mismo, o una canción crecería sola cada vez que se abre.
   */
  it('sin ninguna septima, no se escribe el campo', () => {
    const llano: Arrangement = {
      parts: [
        { id: 'e', name: 'Estrofa', blocks: [writtenBlock('a', 'I', 4)], notes: [], bars: 4 },
      ],
    };

    expect(sectionsFromArrangement(llano, 4)[0]).not.toHaveProperty('especies');
  });

  // Y una canción vieja, sin el campo, se abre como lo que era: tríadas.
  it('una cancion de antes se abre sin septimas, no rota', () => {
    const vieja = parseSong(
      {
        id: 's',
        name: 'De antes',
        tonic: 0,
        mode: 'major',
        bpm: 100,
        sections: [{ name: 'Estrofa', degrees: ['I', 'IV'] }],
        updatedAt: 0,
      },
      's',
    );

    expect(vieja?.sections[0]).not.toHaveProperty('especies');
    expect(arrangementFromSong(vieja!, 4).parts[0]?.blocks.map((b) => b.especie)).toEqual([
      undefined,
      undefined,
    ]);
  });

  // Lo que llegue de fuera y no sea una especie conocida, no es una séptima.
  it('una septima inventada se lee como ninguna', () => {
    const raro = parseSong(
      {
        id: 's',
        name: 'Raro',
        tonic: 0,
        mode: 'major',
        bpm: 100,
        sections: [{ name: 'Estrofa', degrees: ['I'], especies: ['noExiste'] }],
        updatedAt: 0,
      },
      's',
    );

    expect(raro?.sections[0]).not.toHaveProperty('especies');
  });
});

/**
 * Lo que llega de fuera puede venir de cualquier manera: de un fichero que
 * alguien editó a mano, de una versión vieja de la aplicación o de un guardado
 * a medias. Leerlo no puede reventar; lo que no se entiende se tira.
 */
describe('una cancion guardada con la forma cambiada', () => {
  function seccion(extra: Record<string, unknown>) {
    return parseSong(
      {
        name: 'Rara',
        tonic: 0,
        mode: 'major',
        sections: [{ name: 'Estrofa', degrees: ['I', 'V'], ...extra }],
        updatedAt: 1,
      },
      'x',
    );
  }

  it('sin lista de partes, se lee como si no tuviera ninguna', () => {
    expect(parseSong({ name: 'Rara', sections: 'unas cuantas' }, 'x')).toBeNull();
  });

  it('una parte que no es un objeto se lee con lo de fabrica, y se tira por vacia', () => {
    expect(parseSong({ name: 'Rara', sections: ['Estrofa', 42, null] }, 'x')).toBeNull();
  });

  it('unos grados que no son una lista se leen como ninguno', () => {
    expect(
      parseSong({ name: 'Rara', sections: [{ name: 'Estrofa', degrees: 'I V' }] }, 'x'),
    ).toBeNull();
  });

  it('un punteo que no es una lista, o con notas a medias, se tira', () => {
    expect(seccion({ lead: 'do re mi' })?.sections[0]?.lead).toBeUndefined();
    // Una nota es tres números; lo que no llegue a tres no es una nota.
    expect(seccion({ lead: [[0, 0], 'nota', null, [0, 0, 1]] })?.sections[0]?.lead).toEqual([
      [0, 0, 1],
    ]);
  });

  it('unos compases que no son un numero util se omiten', () => {
    expect(seccion({ bars: 'cuatro' })?.sections[0]?.bars).toBeUndefined();
    expect(seccion({ bars: 0 })?.sections[0]?.bars).toBeUndefined();
    expect(seccion({ bars: Number.POSITIVE_INFINITY })?.sections[0]?.bars).toBeUndefined();
    expect(seccion({ bars: 3.4 })?.sections[0]?.bars).toBe(3);
  });

  it('las vueltas se leen de dos a cuatro, y una o un disparate no se escriben', () => {
    expect(seccion({ vueltas: 2 })?.sections[0]?.vueltas).toBe(2);
    expect(seccion({ vueltas: 9 })?.sections[0]?.vueltas).toBe(4);
    expect(seccion({ vueltas: 2.6 })?.sections[0]?.vueltas).toBe(3);
    for (const vueltas of [1, 0, 1.2, 'dos', Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(seccion({ vueltas })?.sections[0]).not.toHaveProperty('vueltas');
    }
  });

  it('una parte sube medio tono o un tono, y nada más', () => {
    expect(seccion({ sube: 1 })?.sections[0]?.sube).toBe(1);
    expect(seccion({ sube: 2 })?.sections[0]?.sube).toBe(2);
    for (const sube of [0, 3, 1.5, -1, '2', null]) {
      expect(seccion({ sube })?.sections[0]).not.toHaveProperty('sube');
    }
    expect(esSubida(2)).toBe(true);
    expect(esSubida(12)).toBe(false);
  });

  /**
   * Y las especies: un bloque guarda un grado y una especie, y una especie que
   * no se reconoce no puede quedarse a medias
   * ([adr/0035](../../../docs/adr/0035-un-bloque-sabe-que-no-lleva-tercera.md)).
   */
  it('una especie que no se reconoce se lee como ninguna', () => {
    expect(seccion({ especies: ['novena', 'quinta'] })?.sections[0]?.especies).toEqual([
      null,
      'quinta',
    ]);
    // Y si ninguna se reconoce, no se guarda la lista: leer y volver a guardar
    // tiene que dar lo mismo.
    expect(seccion({ especies: ['novena', 'onceava'] })?.sections[0]?.especies).toBeUndefined();
    // La sexta y la novena añadida sí se reconocen (adr/0238).
    expect(seccion({ especies: ['sexta', 'add9'] })?.sections[0]?.especies).toEqual([
      'sexta',
      'add9',
    ]);
    expect(seccion({ especies: ['sextaMenor', '6'] })?.sections[0]?.especies).toEqual([
      'sextaMenor',
      null,
    ]);
    expect(seccion({ especies: 'ninguna' })?.sections[0]?.especies).toBeUndefined();
  });
});

describe('capoEnSuSitio', () => {
  it('redondea y lleva el capo a su rango en vez de fallar', () => {
    expect(capoEnSuSitio(undefined)).toBe(0);
    expect(capoEnSuSitio(2.4)).toBe(2);
    expect(capoEnSuSitio(-3)).toBe(0);
    expect(capoEnSuSitio(40)).toBe(MAX_CAPO);
    expect(capoEnSuSitio(Number.NaN)).toBe(0);
  });
});

describe('lo que la canción guarda para la tablatura', () => {
  function con(seccion: Record<string, unknown>, extra: Record<string, unknown> = {}) {
    return parseSong({ mode: 'major', sections: [{ name: 'A', ...seccion }], ...extra }, 'x');
  }

  it('el capo se lee si es un traste, y si no es uno no hay capo', () => {
    expect(con({ degrees: ['I'] }, { capo: 3 })?.capo).toBe(3);
    expect(con({ degrees: ['I'] }, { capo: MAX_CAPO })?.capo).toBe(MAX_CAPO);
    for (const capo of [0, MAX_CAPO + 1, -1, 2.5, '2', null]) {
      // Sin campo y no con un cero: leer y volver a guardar tiene que dar lo mismo.
      expect(con({ degrees: ['I'] }, { capo })).not.toHaveProperty('capo');
    }
    expect(leerCapo(Number.NaN)).toBe(0);
  });

  it('la afinación se lee si es una de las que hay, y la estándar no se guarda', () => {
    expect(con({ degrees: ['I'] }, { afinacion: 'dropD' })?.afinacion).toBe('dropD');
    expect(con({ degrees: ['I'] }, { afinacion: 'dadgad' })?.afinacion).toBe('dadgad');
    for (const afinacion of ['standard', 'drop-z', 3, null, undefined]) {
      expect(con({ degrees: ['I'] }, { afinacion })).not.toHaveProperty('afinacion');
    }
    expect(leerAfinacion('toString')).toBe('standard');
  });

  it('la cuerda va de cuarta en la nota, y una que no es cuerda se olvida', () => {
    const song = con({
      degrees: ['I'],
      lead: [
        [7, 0, 1, 2],
        [5, 1, 1, 0],
        [4, 2, 1, 'sexta'],
        [2, 3, 1],
      ],
    });
    expect(song?.sections[0]?.lead).toEqual([
      [7, 0, 1, 2],
      [5, 1, 1],
      [4, 2, 1],
      [2, 3, 1],
    ]);
  });

  // Era el fallo: una parte con solo punteo desaparecía al guardar en la cuenta.
  it('una sección con punteo y sin acordes es una sección', () => {
    const song = con({ degrees: [], lead: [[-20, 0, 1, 6]] });
    expect(song?.sections).toEqual([{ name: 'A', degrees: [], lead: [[-20, 0, 1, 6]] }]);
    expect(tieneAlgo({ name: 'A', degrees: [] })).toBe(false);
    expect(tieneAlgo({ name: 'A', degrees: [], lead: [] })).toBe(false);
    expect(tieneAlgo({ name: 'A', degrees: ['I'] })).toBe(true);
  });

  it('el Mi2 se guarda en cualquier tonalidad, y lo de más abajo no', () => {
    // En Si la sexta al aire está a treinta y un semitonos bajo la tónica.
    expect(con({ degrees: ['I'], lead: [[MIN_OFFSET, 0, 1]] })?.sections[0]?.lead).toEqual([
      [MIN_OFFSET, 0, 1],
    ]);
    expect(con({ degrees: ['I'], lead: [[MIN_OFFSET - 1, 0, 1]] })?.sections[0]).not.toHaveProperty(
      'lead',
    );
  });
});

describe('el nombre de una parte con su papel (adr/0269)', () => {
  it('pone el papel delante cuando el nombre no lo dice', () => {
    expect(nombreConPapel({ name: 'La de la playa', role: 'estribillo' })).toBe(
      'Estribillo: La de la playa',
    );
  });

  it('no lo repite si el nombre ya lo dice, con tildes o sin ellas', () => {
    expect(nombreConPapel({ name: 'Estribillo', role: 'estribillo' })).toBe('Estribillo');
    expect(nombreConPapel({ name: 'ESTRIBILLO final', role: 'estribillo' })).toBe(
      'ESTRIBILLO final',
    );
    expect(nombreConPapel({ name: 'el pre-estribillo', role: 'pre' })).toBe('el pre-estribillo');
  });

  it('una idea se queda con su nombre, y un nombre vacío con su papel', () => {
    expect(nombreConPapel({ name: ' Parte 2 ' })).toBe('Parte 2');
    expect(nombreConPapel({ name: 'Parte 2', role: 'idea' })).toBe('Parte 2');
    expect(nombreConPapel({ name: '  ', role: 'puente' })).toBe('Puente');
  });
});
