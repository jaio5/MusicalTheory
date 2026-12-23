import { describe, expect, it } from 'vitest';

import {
  pitchClassFromName,
  TRESILLO,
  writtenBlock,
  type Arrangement,
  type Part,
} from '@core/music';

import { figurasDe, partituraEnMusicXml } from './musicxml';

/**
 * La canción en MusicXML (adr/0197). Sin navegador ni analizador: se mira el
 * texto, que es lo que abre el programa de partituras. Lo que más se rompe en
 * un MusicXML es que un compás no sume lo que mide, y eso se comprueba en todos.
 */
const C = pitchClassFromName('C');
const F = pitchClassFromName('F');

function parte(extra: Partial<Part> = {}): Part {
  return { id: 'p', name: 'Estrofa', bars: 2, blocks: [], notes: [], ...extra };
}

function cabecera(extra = {}) {
  return {
    titulo: 'Mi canción',
    tonic: C,
    mode: 'major' as const,
    bpm: 90,
    beatsPerBar: 4,
    ...extra,
  };
}

function compases(xml: string): string[] {
  return [...xml.matchAll(/<measure number="\d+">(.*?)<\/measure>/g)].map((m) => m[1]!);
}

function suma(compas: string): number {
  return [...compas.matchAll(/<duration>(\d+)<\/duration>/g)].reduce((t, m) => t + Number(m[1]), 0);
}

describe('las figuras', () => {
  it('parte una duración en figuras que se escriben, de mayor a menor', () => {
    expect(figurasDe(48).map((f) => f.tipo)).toEqual(['whole']);
    expect(figurasDe(15).map((f) => [f.tipo, f.puntillo])).toEqual([
      ['quarter', false],
      ['16th', false],
    ]);
    expect(figurasDe(21).map((f) => [f.tipo, f.puntillo])).toEqual([
      ['quarter', true],
      ['16th', false],
    ]);
    expect(figurasDe(0)).toEqual([]);
  });

  it('lo que no cae en semicorcheas sale en corcheas de tresillo, y el pico, sin figura', () => {
    // Doce divisiones por negra: la semicorchea son tres y la de tresillo, cuatro.
    expect(figurasDe(4).map((f) => [f.tipo, f.tresillo])).toEqual([['eighth', true]]);
    // Dos tercios de pulso: dos corcheas de tresillo, que es lo que se toca.
    expect(figurasDe(8).map((f) => [f.tipo, f.tresillo])).toEqual([
      ['eighth', true],
      ['eighth', true],
    ]);
    // De un tercio a la semicorchea de al lado no hay figura: va lo que dura.
    expect(figurasDe(1)).toEqual([{ divisiones: 1, tipo: null, puntillo: false, tresillo: false }]);
    expect(figurasDe(5).map((f) => [f.divisiones, f.tipo])).toEqual([
      [4, 'eighth'],
      [1, null],
    ]);
  });
});

describe('la partitura en MusicXML', () => {
  it('sin partes no hay partitura', () => {
    expect(partituraEnMusicXml({ parts: [] }, cabecera())).toBeNull();
  });

  const conPunteo: Arrangement = {
    parts: [
      parte({
        blocks: [writtenBlock('a', 'I', 4), writtenBlock('b', 'V', 4, 'dominant7')],
        notes: [
          { id: 'n1', offset: 0, start: 0, length: 1 },
          { id: 'n2', offset: 4, start: 1, length: 2.5 },
          // Cruza la barra: se escribe en dos compases, ligada.
          { id: 'n3', offset: 7, start: 3.5, length: 1 },
        ],
      }),
    ],
  };

  it('es un MusicXML de una guitarra, con título, armadura, compás, clave y tempo', () => {
    const xml = partituraEnMusicXml(conPunteo, cabecera({ titulo: 'Rock & <roll>' }))!;
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<score-partwise version="4.0">');
    expect(xml).toContain('<work-title>Rock &amp; &lt;roll&gt;</work-title>');
    expect(xml).toContain('<part-name>Guitarra</part-name>');
    expect(xml).toContain('<key><fifths>0</fifths><mode>major</mode></key>');
    expect(xml).toContain('<time><beats>4</beats><beat-type>4</beat-type></time>');
    expect(xml).toContain('<clef-octave-change>-1</clef-octave-change>');
    expect(xml).toContain('<per-minute>90</per-minute>');
    expect(xml).toContain('<rehearsal>Estrofa</rehearsal>');
    expect(xml).not.toContain('Capo');
    expect(xml).not.toContain('<capo>');
  });

  it('cada compás suma lo que mide, y la nota que cruza la barra va ligada', () => {
    const [uno, dos] = compases(partituraEnMusicXml(conPunteo, cabecera())!);
    expect(suma(uno!)).toBe(48);
    expect(suma(dos!)).toBe(48);
    expect(uno).toContain('<tie type="start"/>');
    expect(dos).toContain('<tie type="stop"/>');
    // La E dura dos pulsos y medio: blanca ligada a corchea.
    expect(uno).toMatch(
      /<step>E<\/step><octave>4<\/octave><\/pitch><duration>24<\/duration><tie type="start"\/>/,
    );
  });

  it('los cifrados van encima, con su fundamental y su especie', () => {
    const [uno, dos] = compases(partituraEnMusicXml(conPunteo, cabecera())!);
    expect(uno).toContain('<root-step>C</root-step></root><kind text="">major</kind>');
    expect(dos).toContain('<root-step>G</root-step></root><kind text="7">dominant</kind>');
  });

  /**
   * La sexta tiene su `kind`, mayor y menor; la novena añadida no, y se escribe
   * como la tríada mayor con un `degree` que la suma (adr/0238).
   */
  it('la sexta y la novena añadida salen con su especie', () => {
    const [uno, dos] = compases(
      partituraEnMusicXml(
        {
          parts: [
            parte({
              blocks: [
                writtenBlock('a', 'I', 2, 'sexta'),
                writtenBlock('b', 'ii', 2, 'sextaMenor'),
                writtenBlock('c', 'IV', 4, 'add9'),
              ],
            }),
          ],
        },
        cabecera(),
      )!,
    );
    expect(uno).toContain('<root-step>C</root-step></root><kind text="6">major-sixth</kind>');
    expect(uno).toContain('<root-step>D</root-step></root><kind text="m6">minor-sixth</kind>');
    expect(dos).toContain(
      '<root-step>F</root-step></root><kind text="add9">major</kind><degree>' +
        '<degree-value>9</degree-value><degree-alter>0</degree-alter>' +
        '<degree-type>add</degree-type></degree>',
    );
  });

  /** La novena sobre la séptima mayor tiene su `kind`; sobre la sexta, se suma (adr/0294). */
  it('la novena sobre la sexta o la séptima sale con su especie', () => {
    const [uno] = compases(
      partituraEnMusicXml(
        {
          parts: [
            parte({
              bars: 1,
              blocks: [writtenBlock('a', 'I', 2, 'major9'), writtenBlock('b', 'I', 2, 'seisNueve')],
            }),
          ],
        },
        cabecera(),
      )!,
    );
    expect(uno).toContain('<kind text="maj9">major-ninth</kind></harmony>');
    expect(uno).toContain(
      '<kind text="69">major-sixth</kind><degree><degree-value>9</degree-value>',
    );
  });

  it('la especie del cifrado es la del bloque, no la de la tríada del grado', () => {
    const [uno, dos] = compases(
      partituraEnMusicXml(
        {
          parts: [
            parte({
              blocks: [
                writtenBlock('a', 'I', 2, 'menor'),
                writtenBlock('b', 'I', 2, 'quinta'),
                writtenBlock('c', 'IV', 2, 'sus4'),
                writtenBlock('d', 'I', 2, 'augmentedMajor7'),
              ],
            }),
          ],
        },
        cabecera(),
      )!,
    );
    expect(uno).toContain('<kind text="m">minor</kind>');
    expect(uno).toContain('<kind text="5">power</kind>');
    expect(dos).toContain('<kind text="sus4">suspended-fourth</kind>');
    expect(dos).toContain(
      '<kind text="maj7#5">major-seventh</kind><degree><degree-value>5</degree-value>' +
        '<degree-alter>1</degree-alter><degree-type>alter</degree-type></degree>',
    );
  });

  it('cada nota lleva la cuerda y el traste de la tab', () => {
    const xml = partituraEnMusicXml(conPunteo, cabecera())!;
    expect(xml).toMatch(/<technical><string>\d<\/string><fret>\d+<\/fret><\/technical>/);
  });

  it('en bemoles se escribe con bemoles, y en menor dice menor', () => {
    const xml = partituraEnMusicXml(
      {
        parts: [
          parte({
            bars: 1,
            blocks: [writtenBlock('a', 'IV', 4)],
            notes: [{ id: 'n', offset: 5, start: 0, length: 4 }],
          }),
        ],
      },
      cabecera({ tonic: F }),
    )!;
    expect(xml).toContain('<key><fifths>-1</fifths><mode>major</mode></key>');
    expect(xml).toContain('<step>B</step><alter>-1</alter>');
    expect(xml).toContain('<root-step>B</root-step><root-alter>-1</root-alter>');
    expect(xml).toContain('<type>whole</type>');

    const menor = partituraEnMusicXml(
      { parts: [parte({ bars: 1, blocks: [writtenBlock('a', 'i', 4)] })] },
      cabecera({ mode: 'minor', tonic: pitchClassFromName('E') }),
    )!;
    expect(menor).toContain('<key><fifths>1</fifths><mode>minor</mode></key>');
    expect(menor).toContain('<kind text="m">minor</kind>');
    // Sin punteo, el compás es un silencio.
    expect(menor).toContain('<note><rest/><duration>48</duration><type>whole</type></note>');
  });

  it('las vueltas se escriben enteras, con el nombre en cada pasada', () => {
    const xml = partituraEnMusicXml(
      { parts: [parte({ bars: 1, repeats: 2 }), { ...parte({ bars: 1 }), id: 'q', name: 'Coro' }] },
      cabecera(),
    )!;
    expect(compases(xml)).toHaveLength(3);
    expect(xml.match(/<rehearsal>Estrofa<\/rehearsal>/g)).toHaveLength(2);
    expect(xml).toContain('<rehearsal>Coro</rehearsal>');
  });

  it('lo que pasa de su parte la alarga hasta el compás entero', () => {
    const xml = partituraEnMusicXml(
      { parts: [parte({ bars: 1, blocks: [writtenBlock('a', 'I', 6)] })] },
      cabecera(),
    )!;
    const todos = compases(xml);
    expect(todos).toHaveLength(2);
    expect(todos.map(suma)).toEqual([48, 48]);
  });

  it('dos notas que se pisan: la primera se corta, y una que queda en nada no se escribe', () => {
    const xml = partituraEnMusicXml(
      {
        parts: [
          parte({
            bars: 1,
            notes: [
              { id: 'a', offset: 0, start: 0, length: 3 },
              { id: 'b', offset: 2, start: 1, length: 1 },
              { id: 'c', offset: 4, start: 1, length: 1 },
            ],
          }),
        ],
      },
      cabecera(),
    )!;
    const [uno] = compases(xml);
    expect(suma(uno!)).toBe(48);
    // La C dura un pulso; la D se corta a nada; la E suena.
    expect(uno).toMatch(/<step>C<\/step><octave>4<\/octave><\/pitch><duration>12<\/duration>/);
    expect(uno).not.toContain('<step>D</step>');
    expect(uno).toContain('<step>E</step>');
  });

  it('con capo lo dice, y lo que no cabe en la guitarra va sin cuerda ni traste', () => {
    const xml = partituraEnMusicXml(
      {
        capo: 3,
        parts: [parte({ bars: 1, notes: [{ id: 'grave', offset: -30, start: 0, length: 4 }] })],
      },
      cabecera(),
    )!;
    expect(xml).toContain('<words>Capo 3</words>');
    expect(xml).toContain('<staff-details><capo>3</capo></staff-details></attributes>');
    expect(xml).not.toContain('<technical>');
    expect(xml).not.toContain('<notations>');
  });

  it('con otra afinación la declara cuerda a cuerda, y la nota grave va donde cae en ella', () => {
    // Un Re2 en Do mayor: por debajo de la sexta al aire de la estándar.
    const partes = [parte({ bars: 1, notes: [{ id: 're', offset: -22, start: 0, length: 4 }] })];
    const estandar = partituraEnMusicXml({ parts: partes }, cabecera())!;
    expect(estandar).not.toContain('staff-tuning');
    expect(estandar).not.toContain('Afinación');
    expect(estandar).not.toContain('<technical>');

    const dropD = partituraEnMusicXml({ parts: partes, afinacion: 'dropD' }, cabecera())!;
    expect(dropD).toContain('<words>Afinación Drop D</words>');
    expect(dropD).toContain(
      '<staff-details><staff-tuning line="1"><tuning-step>D</tuning-step><tuning-octave>2</tuning-octave></staff-tuning>',
    );
    expect(dropD.match(/<staff-tuning /g)).toHaveLength(6);
    expect(dropD).toContain('<string>6</string><fret>0</fret>');

    // Con alteraciones y con capo: las dos cosas en el mismo `staff-details`.
    const medioTono = partituraEnMusicXml(
      { parts: partes, afinacion: 'halfStepDown', capo: 2 },
      cabecera(),
    )!;
    expect(medioTono).toContain(
      '<staff-tuning line="1"><tuning-step>E</tuning-step><tuning-alter>-1</tuning-alter><tuning-octave>2</tuning-octave></staff-tuning>',
    );
    expect(medioTono).toContain('</staff-tuning><capo>2</capo></staff-details>');
    const abierta = partituraEnMusicXml({ parts: partes, afinacion: 'openD' }, cabecera())!;
    expect(abierta).toContain('<tuning-step>F</tuning-step><tuning-alter>1</tuning-alter>');
  });

  it('en sostenidos, dos acordes en un compás y una negra con puntillo', () => {
    const [uno] = compases(
      partituraEnMusicXml(
        {
          parts: [
            parte({
              bars: 1,
              blocks: [writtenBlock('a', 'iii', 2), writtenBlock('b', 'vi', 2)],
              notes: [{ id: 'n', offset: 4, start: 0, length: 1.5 }],
            }),
          ],
        },
        cabecera({ tonic: pitchClassFromName('D') }),
      )!,
    );
    expect(suma(uno!)).toBe(48);
    expect(uno).toContain('<root-step>F</root-step><root-alter>1</root-alter>');
    expect(uno!.match(/<harmony>/g)).toHaveLength(2);
    expect(uno).toMatch(
      /<step>F<\/step><alter>1<\/alter><octave>\d<\/octave><\/pitch><duration>18<\/duration><type>quarter<\/type><dot\/>/,
    );
  });
});

describe('el tresillo de corcheas, en MusicXML (adr/0292)', () => {
  const T = TRESILLO;
  const notas = (xml: string) => [...xml.matchAll(/<note>.*?<\/note>/g)].map((m) => m[0]);
  const escrita = (notes: Part['notes']) =>
    compases(partituraEnMusicXml({ parts: [parte({ bars: 1, notes })] }, cabecera())!)[0]!;
  const TRES_EN_DOS =
    '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>';

  it('la negra son doce divisiones, que hacen enteras la semicorchea y la de tresillo', () => {
    const xml = partituraEnMusicXml({ parts: [parte()] }, cabecera())!;
    expect(xml).toContain('<divisions>12</divisions>');
  });

  it('las tres del pulso van con su tres en dos, y el corchete abre en la primera y cierra en la última', () => {
    const compas = escrita([
      { id: 'a', offset: 0, start: 0, length: T },
      { id: 'b', offset: 2, start: T, length: T },
      { id: 'c', offset: 4, start: 2 * T, length: T },
    ]);
    expect(suma(compas)).toBe(48);
    const [a, b, c, resto] = notas(compas);
    for (const una of [a, b, c]) {
      expect(una).toContain(`<duration>4</duration><type>eighth</type>${TRES_EN_DOS}`);
    }
    expect(a).toContain('<tuplet type="start"/>');
    expect(a).not.toContain('<tuplet type="stop"/>');
    expect(b).not.toContain('<tuplet');
    expect(c).toContain('<tuplet type="stop"/>');
    // Lo que sigue al pulso vuelve a las figuras de siempre.
    expect(resto).toBe('<note><rest/><duration>36</duration><type>half</type><dot/></note>');
  });

  it('una sola en el pulso se completa con silencios de tresillo, dentro del mismo corchete', () => {
    const compas = escrita([{ id: 'a', offset: 0, start: 1 + T, length: T }]);
    expect(suma(compas)).toBe(48);
    const delTresillo = notas(compas).filter((una) => una.includes(TRES_EN_DOS));
    expect(delTresillo).toHaveLength(3);
    expect(delTresillo[0]).toBe(
      `<note><rest/><duration>4</duration><type>eighth</type>${TRES_EN_DOS}` +
        '<notations><tuplet type="start"/></notations></note>',
    );
    expect(delTresillo[1]).toContain('<pitch>');
    expect(delTresillo[2]).toContain('<rest/>');
    expect(delTresillo[2]).toContain('<tuplet type="stop"/>');
  });

  it('dos pulsos seguidos de tresillo llevan cada uno su corchete', () => {
    const compas = escrita(
      [0, 1, 2, 3, 4, 5].map((i) => ({ id: `n${i}`, offset: 0, start: i * T, length: T })),
    );
    expect(suma(compas)).toBe(48);
    expect(compas.match(/<tuplet type="start"\/>/g)).toHaveLength(2);
    expect(compas.match(/<tuplet type="stop"\/>/g)).toHaveLength(2);
  });

  it('entre una de tresillo y una corchea de las de siempre queda un pico sin figura, y el compás suma', () => {
    const compas = escrita([
      { id: 'a', offset: 0, start: 0, length: T },
      { id: 'b', offset: 2, start: 0.5, length: 0.5 },
    ]);
    expect(suma(compas)).toBe(48);
    // De un tercio (4) a la mitad (6): dos divisiones que ninguna figura mide.
    expect(compas).toContain('<note><rest/><duration>2</duration></note>');
    // Y la de tresillo, sola en su pulso, abre y cierra su corchete.
    expect(compas).toContain('<tuplet type="start"/><tuplet type="stop"/>');
  });

  it('la de tresillo se corta donde entra la siguiente, aunque esa no lo sea', () => {
    const compas = escrita([
      { id: 'a', offset: 0, start: 0, length: T },
      { id: 'b', offset: 2, start: 0.25, length: 0.25 },
    ]);
    expect(suma(compas)).toBe(48);
    expect(notas(compas)[0]).toContain('<duration>3</duration><type>16th</type>');
  });
});

describe('una parte que sube de tono, en MusicXML (adr/0253)', () => {
  it('cambia la armadura en su primer compás y la siguiente la devuelve', () => {
    const xml = partituraEnMusicXml(
      {
        parts: [
          parte({ id: 'a', bars: 1, blocks: [writtenBlock('a1', 'I', 4)] }),
          parte({
            id: 'b',
            name: 'Estribillo',
            bars: 2,
            sube: 2,
            blocks: [writtenBlock('b1', 'I', 4)],
            notes: [{ id: 'n', offset: 0, start: 0, length: 1 }],
          }),
          parte({ id: 'c', name: 'Final', bars: 1, blocks: [writtenBlock('c1', 'I', 4)] }),
        ],
      },
      cabecera(),
    )!;
    const [primero, segundo, tercero, cuarto] = compases(xml);

    // Do mayor, sin alteraciones; el estribillo, en Re, con dos sostenidos.
    expect(primero).toContain('<fifths>0</fifths>');
    expect(primero).toContain('<root-step>C</root-step>');
    expect(segundo).toContain(
      '<attributes><key><fifths>2</fifths><mode>major</mode></key></attributes>',
    );
    expect(segundo).toContain('<root-step>D</root-step>');
    // La nota de la tónica suena un tono arriba: un Re.
    expect(segundo).toContain('<step>D</step>');
    // El segundo compás del estribillo no repite la armadura, y el final vuelve a Do.
    expect(tercero).not.toContain('<key>');
    expect(cuarto).toContain('<fifths>0</fifths>');
    expect(cuarto).toContain('<root-step>C</root-step>');
  });
});

describe('el papel de una parte, en MusicXML (adr/0269)', () => {
  it('la marca de ensayo lleva el papel delante del nombre', () => {
    const xml = partituraEnMusicXml(
      {
        parts: [
          parte({
            name: 'La de la playa',
            role: 'estribillo',
            blocks: [writtenBlock('a', 'I', 4)],
          }),
        ],
      } satisfies Arrangement,
      cabecera(),
    );

    expect(xml).toContain('<rehearsal>Estribillo: La de la playa</rehearsal>');
  });
});
