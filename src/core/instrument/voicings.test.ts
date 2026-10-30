import { describe, expect, it } from 'vitest';

import { midiToPitchClass, pitchClassFromName } from '../music/notes';
import { STANDARD_TUNING } from './guitar';
import {
  cejillaDe,
  chordVoicings,
  describeVoicing,
  valorarForma,
  voicingToText,
  type Voicing,
} from './voicings';

const MAJOR = [0, 4, 7];
const MINOR = [0, 3, 7];
const POWER = [0, 7];
const MAJOR7 = [0, 4, 7, 11];

function best(name: string, intervals: readonly number[]): string {
  return voicingToText(chordVoicings(pitchClassFromName(name as never), intervals)[0]!);
}

/** Las notas que suenan de verdad en esa digitación. */
function soundingNotes(voicing: Voicing): Set<number> {
  const notes = new Set<number>();
  voicing.frets.forEach((fret, index) => {
    if (fret !== null) {
      notes.add(midiToPitchClass(STANDARD_TUNING[index]!.midi + fret));
    }
  });
  return notes;
}

describe('encuentra las formas que se tocan de verdad', () => {
  it('E mayor es el primer acorde que aprende todo el mundo', () => {
    expect(best('E', MAJOR)).toBe('022100');
  });

  it('A menor', () => {
    expect(best('A', MINOR)).toBe('x02210');
  });

  it('C mayor', () => {
    expect(best('C', MAJOR)).toBe('x32010');
  });

  it('G mayor', () => {
    expect(best('G', MAJOR)).toBe('320003');
  });

  it('Do con séptima mayor', () => {
    expect(best('C', MAJOR7)).toBe('x32000');
  });

  it('una quinta se toca con dos o tres cuerdas, no con seis', () => {
    const voicing = chordVoicings(pitchClassFromName('A'), POWER)[0]!;
    expect(voicing.sounding).toBeLessThanOrEqual(3);
  });
});

describe('lo que hace válida una digitación', () => {
  const voicings = chordVoicings(pitchClassFromName('D'), MAJOR, { limit: 6 });

  it('siempre están todas las notas del acorde', () => {
    for (const voicing of voicings) {
      expect(soundingNotes(voicing).size).toBe(3);
    }
  });

  it('el bajo es siempre la fundamental', () => {
    for (const voicing of voicings) {
      const first = voicing.frets.findIndex((fret) => fret !== null);
      const bass = midiToPitchClass(STANDARD_TUNING[first]!.midi + voicing.frets[first]!);
      expect(bass).toBe(pitchClassFromName('D'));
    }
  });

  it('la mano nunca abarca más de cuatro trastes', () => {
    for (const voicing of voicings) {
      const pressed = voicing.frets.filter((fret): fret is number => fret !== null && fret > 0);
      if (pressed.length > 0) {
        expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThan(4);
      }
    }
  });

  it('no repite nombre: son maneras distintas de cogerlo', () => {
    const nombres = voicings.map((voicing) => voicing.name);
    expect(new Set(nombres).size).toBe(nombres.length);
  });

  it('nunca pide más de cuatro dedos', () => {
    for (const voicing of [
      ...voicings,
      ...chordVoicings(pitchClassFromName('F'), MAJOR, { limit: 12 }),
      ...chordVoicings(pitchClassFromName('B'), MINOR, { limit: 12 }),
    ]) {
      const pisadas = voicing.frets.filter((fret): fret is number => fret !== null && fret > 0);
      const dedos = voicing.barre
        ? 1 + pisadas.filter((fret) => fret > voicing.position).length
        : pisadas.length;
      expect(dedos, voicingToText(voicing)).toBeLessThanOrEqual(4);
    }
  });

  it('vienen de más a menos cómoda', () => {
    const scores = voicings.map((voicing) => voicing.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });
});

describe('funciona con acordes que no salen en los libros', () => {
  it('encuentra el 7#9', () => {
    const voicings = chordVoicings(pitchClassFromName('E'), [0, 3, 4, 7, 10]);
    expect(voicings.length).toBeGreaterThan(0);
    expect(soundingNotes(voicings[0]!).size).toBe(5);
  });

  it('encuentra un suspendido', () => {
    expect(best('D', [0, 5, 7])).toBe('xx0233');
  });

  it('devuelve lista vacía si el acorde no cabe en el mástil', () => {
    // Un acorde de seis notas distintas con la fundamental al bajo no siempre
    // tiene solución dentro de cuatro trastes.
    const voicings = chordVoicings(pitchClassFromName('C'), [0, 1, 2, 3, 4, 5], { maxSpan: 2 });
    expect(voicings).toEqual([]);
  });
});

describe('nombre de la posición', () => {
  it('llama al aire a lo que se toca al aire', () => {
    expect(chordVoicings(pitchClassFromName('E'), MAJOR)[0]!.name).toBe('Al aire');
    expect(chordVoicings(pitchClassFromName('A'), POWER).some((v) => v.name === 'Al aire')).toBe(
      true,
    );
  });

  it('avisa de la cejilla', () => {
    const voicings = chordVoicings(pitchClassFromName('F'), MAJOR, { limit: 6 });
    expect(voicings.some((voicing) => voicing.barre)).toBe(true);
    expect(voicings.find((voicing) => voicing.barre)!.name).toContain('cejilla');
  });
});

/**
 * Las formas que enseña cualquier cancionero, con el nombre con el que se
 * conocen.
 *
 * Salían mal nombradas: G 320003 era «2.ª posición», C x32010 «1.ª posición»,
 * Em 022000 y D xx0232 llevaban «cejilla» sin llevarla, y la primera F que se
 * ofrecía, 103211, pedía cejilla en el 1 con la quinta al aire debajo —el índice
 * tumbado la pisa—: no se puede tocar. Bm con cejilla ni siquiera salía, porque
 * se guardaba una forma por traste y la del 2 era otra.
 */
describe('las formas reales, con su nombre', () => {
  function formas(nombre: string, intervalos: readonly number[]) {
    return chordVoicings(pitchClassFromName(nombre as never), intervalos, { limit: 6 }).map(
      (voicing) => ({ forma: voicingToText(voicing), nombre: voicing.name }),
    );
  }

  it.each([
    ['C', MAJOR, 'x32010'],
    ['G', MAJOR, '320003'],
    ['D', MAJOR, 'xx0232'],
    ['E', MINOR, '022000'],
    ['A', MAJOR, 'x02220'],
  ])('%s se coge al aire, y se llama así', (nombre, intervalos, forma) => {
    expect(formas(nombre, intervalos)[0]).toEqual({ forma, nombre: 'Al aire' });
  });

  it('F es la cejilla del 1, y la pequeña sin cejilla va justo detrás', () => {
    const f = formas('F', MAJOR);

    expect(f[0]).toEqual({ forma: '133211', nombre: '1.ª posición con cejilla' });
    expect(f[1]).toEqual({ forma: 'xx3211', nombre: '1.ª posición' });
  });

  it('la F con la quinta al aire debajo de la cejilla no se ofrece', () => {
    const todas = chordVoicings(pitchClassFromName('F'), MAJOR, { limit: 50 });
    expect(todas.map(voicingToText)).not.toContain('103211');
  });

  /**
   * Salía primero x2443x, sin la primera cuerda: una cuerda menos que la
   * cejilla y nada más. Rasgueando, la primera suena si no se apaga, y las
   * formas de manual suenan del bajo a la primera.
   */
  it('Bm es la cejilla del 2 entera, hasta la primera cuerda', () => {
    expect(formas('B', MINOR)[0]).toEqual({ forma: 'x24432', nombre: '2.ª posición con cejilla' });
  });

  /**
   * Dos dedos en el traste más bajo con una cuerda al aire en medio se pueden
   * poner si están cerca —A7 x02020—; separados, la mano se tumba y apaga las del
   * medio. No se descartan, pero no salen primero.
   */
  it('A7 se coge al aire aunque lleve una cuerda suelta entre dos dedos del mismo traste', () => {
    expect(formas('A', [0, 4, 7, 10])[0]).toEqual({ forma: 'x02020', nombre: 'Al aire' });
  });

  it('lo que obliga a tumbar la mano sobre cuerdas al aire no sale primero', () => {
    expect(formas('F', MAJOR)[0]!.forma).not.toBe('10321x');
    expect(formas('B', MINOR)[0]!.forma).not.toBe('x20402');
  });

  it('D no lleva cejilla: se coge con tres dedos', () => {
    const d = chordVoicings(pitchClassFromName('D'), MAJOR)[0]!;
    expect(d.barre).toBe(false);
  });

  /**
   * El nombre decía «con cejilla» y el diagrama pintaba un dedo por cuerda. La
   * barra va de la primera a la última cuerda pisada en el traste de la cejilla.
   */
  it('dice dónde va la cejilla para dibujarla, y nada si no la lleva', () => {
    const forma = (nombre: string, intervalos: readonly number[], texto: string) =>
      chordVoicings(pitchClassFromName(nombre as never), intervalos, { limit: 50 }).find(
        (voicing) => voicingToText(voicing) === texto,
      )!;

    expect(cejillaDe(forma('F', MAJOR, '133211'))).toEqual({ traste: 1, desde: 0, hasta: 5 });
    expect(cejillaDe(forma('B', MINOR, 'x24432'))).toEqual({ traste: 2, desde: 1, hasta: 5 });
    // La de la queja: Em en el 2, con la sexta al aire fuera de la barra.
    expect(cejillaDe(forma('E', MINOR, '022453'))).toEqual({ traste: 2, desde: 1, hasta: 2 });
    expect(cejillaDe(chordVoicings(pitchClassFromName('D'), MAJOR)[0]!)).toBeNull();
  });
});

describe('lo que no cabe en la mano', () => {
  /**
   * La distancia máxima entre el traste más bajo y el más alto es lo que separa
   * una digitación de un ejercicio de estiramiento. Con uno, solo salen las que
   * caben en un solo traste.
   */
  it('con un solo traste de alcance, solo salen las que caben ahi', () => {
    const anchas = chordVoicings(pitchClassFromName('C'), MAJOR, { maxSpan: 4 });
    const estrechas = chordVoicings(pitchClassFromName('C'), MAJOR, { maxSpan: 1 });

    expect(anchas.length).toBeGreaterThan(estrechas.length);
    for (const voicing of estrechas) {
      const pisados = voicing.frets.filter((traste): traste is number => (traste ?? 0) > 0);
      if (pisados.length > 0) {
        expect(Math.max(...pisados) - Math.min(...pisados)).toBeLessThan(1);
      }
    }
  });
});

describe('como se llama una posicion', () => {
  it('al aire es lo que suena con cuerdas sueltas en la primera posición de la mano', () => {
    expect(describeVoicing({ position: 0, open: 2, top: 0, barre: false })).toBe('Al aire');
    // G 320003: se pisa del 2 al 3, y suenan tres al aire.
    expect(describeVoicing({ position: 2, open: 3, top: 3, barre: false })).toBe('Al aire');
  });

  /**
   * Era el cuarto, y B x21402 o C#m x42120 se llamaban «al aire»: el meñique
   * estirado al 4 con una cuerda suelta. Ninguna forma al aire de manual pasa
   * del tercero.
   */
  it('al aire no pasa del tercer traste', () => {
    expect(describeVoicing({ position: 1, open: 1, top: 4, barre: false })).toBe('1.ª posición');
  });

  it('más arriba, una cuerda al aire no lo convierte en acorde al aire', () => {
    expect(describeVoicing({ position: 3, open: 1, top: 5, barre: false })).toBe('3.ª posición');
  });

  it('sin cuerdas al aire es una posición, con su cejilla si la lleva', () => {
    expect(describeVoicing({ position: 1, open: 0, top: 3, barre: false })).toBe('1.ª posición');
    expect(describeVoicing({ position: 5, open: 0, top: 7, barre: true })).toBe(
      '5.ª posición con cejilla',
    );
    expect(describeVoicing({ position: 5, open: 0, top: 7, barre: false })).toBe('5.ª posición');
  });
});

describe('cómo se escribe una forma', () => {
  const forma = (frets: (number | null)[]): Voicing => ({
    frets,
    position: 0,
    sounding: 0,
    barre: false,
    name: '',
    score: 0,
  });

  it('pegada mientras todos los trastes son de una cifra', () => {
    expect(voicingToText(forma([null, 3, 2, 0, 1, 0]))).toBe('x32010');
  });

  /** «x8710108» no se sabe si es 10-10-8 o 1-0-1-0-8. */
  it('separada en cuanto hay un traste de dos cifras', () => {
    expect(voicingToText(forma([null, 8, 7, 10, 10, 8]))).toBe('x-8-7-10-10-8');
  });
});

/**
 * La primera forma de cada acorde común, la que enseñaría un profesor.
 *
 * Es lo que ven el mástil, los diagramas del acorde y la tablatura de las ideas,
 * y salían formas que se pueden tocar pero que no enseña nadie: B x21402, C#m
 * x42120, C7 x35350, Bm x2443x. Las de manual son dos familias: **las formas al
 * aire** de la primera posición, y donde no las hay, **las cejillas en forma de E
 * y de A**, la más baja de las dos.
 *
 * La lista está escrita a mano, como la escribiría un profesor, y no sale del
 * código: la puntuación no tiene tabla de excepciones, así que esto es lo que la
 * vigila. Donde dos formas son igual de de manual se aceptan las dos, y se dice
 * por qué:
 *
 * - **Eb** no tiene forma al aire: unos libros dan la de D subida al 1
 *   (xx1343) y otros la cejilla de A en el 6 (x68886).
 * - **Bmaj7** al aire, x21302, es B7 x21202 con la séptima subida un traste;
 *   tan de manual como la cejilla de A en el 2.
 * - **Em7** se enseña de las dos maneras, 020000 y 022030; **Bm7** al aire,
 *   x20202, o con la cejilla de A, x24232.
 * - **Gsus4** y **Csus4** llevan dos formas al aire que dan casi todos los libros.
 * - **sus2** solo en las fundamentales que tienen forma de manual: las de F# y Ab
 *   no salen en ningún método igual, y cualquiera que se pusiera aquí sería una
 *   opinión. La de E sí: 024400, la mano en la segunda posición y el resto al aire.
 */
describe('la primera forma es la de manual', () => {
  const ESPECIES = {
    '': [0, 4, 7],
    m: [0, 3, 7],
    '7': [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    sus4: [0, 5, 7],
    sus2: [0, 2, 7],
  } as const;

  const DE_MANUAL: Record<keyof typeof ESPECIES, Record<string, string>> = {
    '': {
      C: 'x32010',
      'C#': 'x46664',
      D: 'xx0232',
      Eb: 'x68886 xx1343',
      E: '022100',
      F: '133211',
      'F#': '244322',
      G: '320003',
      Ab: '466544',
      A: 'x02220',
      Bb: 'x13331',
      B: 'x24442',
    },
    m: {
      C: 'x35543',
      'C#': 'x46654',
      D: 'xx0231',
      Eb: 'x68876 xx1342',
      E: '022000',
      F: '133111',
      'F#': '244222',
      G: '355333',
      Ab: '466444',
      A: 'x02210',
      Bb: 'x13321',
      B: 'x24432',
    },
    '7': {
      C: 'x32310',
      'C#': 'x46464',
      D: 'xx0212',
      Eb: 'x68686 xx1323',
      E: '020100',
      F: '131211',
      'F#': '242322',
      G: '320001',
      Ab: '464544',
      A: 'x02020',
      Bb: 'x13131',
      B: 'x21202',
    },
    maj7: {
      C: 'x32000',
      'C#': 'x46564',
      D: 'xx0222',
      Eb: 'x68786 xx1333',
      E: '021100',
      F: 'xx3210',
      'F#': '243322',
      G: '320002',
      Ab: '465544',
      A: 'x02120',
      Bb: 'x13231',
      B: 'x24342 x21302',
    },
    m7: {
      C: 'x35343',
      'C#': 'x46454',
      D: 'xx0211',
      Eb: 'x68676 xx1322',
      E: '020000 022030',
      F: '131111',
      'F#': '242222',
      G: '353333',
      Ab: '464444',
      A: 'x02010',
      Bb: 'x13121',
      B: 'x20202 x24232',
    },
    sus4: {
      C: 'x33011 x33013',
      'C#': 'x46674',
      D: 'xx0233',
      Eb: 'x68896 xx1344',
      E: '022200',
      F: '133311',
      'F#': '244422',
      G: '330033 330013',
      Ab: '466644',
      A: 'x02230',
      Bb: 'x13341',
      B: 'x24452',
    },
    sus2: {
      C: 'x30013 x30033',
      'C#': 'x46644',
      D: 'xx0230',
      Eb: 'x68866',
      E: '024400',
      F: 'xx3011',
      G: '300033 300233',
      A: 'x02200',
      Bb: 'x13311',
      B: 'x24422',
    },
  };

  const casos = Object.entries(DE_MANUAL).flatMap(([especie, porFundamental]) =>
    Object.entries(porFundamental).map(([fundamental, formas]) => ({
      acorde: `${fundamental}${especie}`,
      fundamental,
      intervalos: ESPECIES[especie as keyof typeof ESPECIES],
      formas: formas.split(' '),
    })),
  );

  it.each(casos)('$acorde: $formas', ({ fundamental, intervalos, formas }) => {
    expect(formas).toContain(best(fundamental, intervalos));
  });
});

/**
 * Lo que hace raras a las formas que salían primero, cada cosa con su caso.
 * Cada regla se defiende sola: la lista de arriba dice que juntas aciertan, y
 * esto, que cada una mira lo que dice.
 */
describe('por qué una forma no es de manual', () => {
  const puntos = (nombre: string, intervalos: readonly number[], texto: string): number => {
    const frets = [...texto].map((marca) => (marca === 'x' ? null : Number(marca)));
    return valorarForma(pitchClassFromName(nombre as never), intervalos, frets)!.score;
  };
  const SEPTIMA = [0, 4, 7, 10];

  it('en una cuatríada se puede quitar la quinta, que cuesta poco', () => {
    const c7 = chordVoicings(pitchClassFromName('C'), SEPTIMA)[0]!;
    expect(voicingToText(c7)).toBe('x32310');
    expect(soundingNotes(c7)).toEqual(new Set([0, 4, 10]));
  });

  it('en una tríada no se quita nada', () => {
    for (const voicing of chordVoicings(pitchClassFromName('C'), MAJOR, { limit: 50 })) {
      expect(soundingNotes(voicing).size, voicingToText(voicing)).toBe(3);
    }
  });

  it('una cuerda al aire con la mano lejos de la cejuela estorba', () => {
    // La de antes: C7 con el Mi al aire y la mano en el 3.
    expect(puntos('C', SEPTIMA, 'x35350')).toBeLessThan(puntos('C', SEPTIMA, 'x35353'));
  });

  it('una cuerda pisada dos trastes lejos de las de ambos lados retuerce la mano', () => {
    // B con el Si del 4 entre el Re# del 1 y el Fa# del 2; Cm con el índice en
    // medio de dos dedos en el 3.
    expect(puntos('B', MAJOR, 'x21402')).toBeLessThan(puntos('B', MAJOR, 'x24442'));
    expect(puntos('C', MINOR, 'x31013')).toBeLessThan(puntos('C', MINOR, 'x35543'));
  });

  it('una cejilla que no va del bajo a la primera cuerda es a medias', () => {
    expect(puntos('C#', [0, 3, 7, 10], 'x42424')).toBeLessThan(
      puntos('C#', [0, 3, 7, 10], 'x46454'),
    );
  });

  it('dos notas graves demasiado juntas suenan a barro', () => {
    // La cuarta pegada al bajo, en Mi 2.
    expect(puntos('E', [0, 5, 7], '002200')).toBeLessThan(puntos('E', [0, 5, 7], '022200'));
    expect(puntos('A', [0, 5, 7], 'x00230')).toBeLessThan(puntos('A', [0, 5, 7], 'x02230'));
  });

  it('doblar el color pesa más que doblar la fundamental o la quinta', () => {
    expect(puntos('Bb', [0, 5, 7], 'x11341')).toBeLessThan(puntos('Bb', [0, 5, 7], 'x13341'));
  });

  it('en una quinta no cuentan las agudas mudas: se toca con dos o tres cuerdas', () => {
    expect(best('A', POWER)).toBe('x022xx');
  });
});

describe('valorar una forma suelta', () => {
  const C = pitchClassFromName('C');
  const vale = (frets: (number | null)[], opciones = {}) =>
    valorarForma(C, MAJOR, frets, opciones) === null ? 'no' : 'sí';

  it('vale lo mismo que en la lista', () => {
    const primera = chordVoicings(C, MAJOR)[0]!;
    expect(valorarForma(C, MAJOR, primera.frets)).toEqual(primera);
  });

  it('no sirve si no es el acorde, si el bajo no es la fundamental o si no cabe en la mano', () => {
    expect(vale([null, 3, 2, 0, 1, 0])).toBe('sí');
    // Un Re en la segunda: no es del acorde.
    expect(vale([null, 3, 2, 0, 3, 0])).toBe('no');
    // Sin el Sol: en una tríada no se quita la quinta.
    expect(vale([null, 3, 2, null, 1, 0])).toBe('no');
    // Con el Mi abajo es una inversión.
    expect(vale([0, 3, 2, 0, 1, 0])).toBe('no');
    // Dos cuerdas no hacen una tríada.
    expect(vale([null, 3, 2, null, null, null])).toBe('no');
    // Del 3 al 8 no llega la mano.
    expect(vale([null, 3, 5, 5, 5, 8])).toBe('no');
    expect(vale([null, 3, 2, 0, 1, 0], { maxSpan: 2 })).toBe('no');
    // Cinco dedos sin cejilla posible: la quinta al aire debajo del índice.
    expect(valorarForma(pitchClassFromName('F'), MAJOR, [1, 0, 3, 2, 1, 1])).toBeNull();
  });
});
