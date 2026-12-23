import { describe, expect, it } from 'vitest';

import { pitchClassFromName, writtenBlock, type Arrangement, type Block } from '@core/music';

import { partituraEnMusicXml } from './musicxml';
import { acordeDeGrado, digitarLosBloques, formasParaElegir } from './tablatura';
import { chordVoicings, cifradoDesdeElCapo, valorarForma, voicingToText } from './voicings';

/**
 * Las inversiones en el mástil y en el fichero (adr/0281): la forma de un `C/E`
 * lleva el Mi en la cuerda más grave que suena, y el MusicXML lo dice con su
 * elemento `bass`.
 */
const DO = pitchClassFromName('C');
const MI = pitchClassFromName('E');
const SOL = pitchClassFromName('G');

function con(bloque: Block, extra: Partial<Block>): Block {
  return { ...bloque, ...extra };
}

describe('las formas de un acorde invertido', () => {
  it('la cuerda más grave que suena lleva el bajo pedido', () => {
    const formas = chordVoicings(DO, [0, 4, 7], { bajo: MI, limit: 6 });
    expect(formas.length).toBeGreaterThan(0);
    // El Do de siempre con la sexta al aire: Mi abajo.
    expect(formas.map((forma) => voicingToText(forma))).toContain('032010');
    for (const forma of formas) {
      const cuerda = forma.frets.findIndex((traste) => traste !== null);
      const midi = [40, 45, 50, 55, 59, 64][cuerda]! + forma.frets[cuerda]!;
      expect(midi % 12).toBe(MI);
    }
  });

  it('un bajo que no es del acorde va solo en la cuerda más grave, con el acorde entero encima', () => {
    // adr/0299: un C/D es Re abajo y Do, Mi y Sol encima, sin otro Re.
    const formas = chordVoicings(DO, [0, 4, 7], { bajo: 2, limit: 6 });
    expect(formas.map((forma) => voicingToText(forma))).toContain('xx0010');
    for (const forma of formas) {
      const notas = forma.frets.flatMap((traste, cuerda) =>
        traste === null ? [] : [([40, 45, 50, 55, 59, 64][cuerda]! + traste) % 12],
      );
      expect(notas[0]).toBe(2);
      expect(new Set(notas.slice(1))).toEqual(new Set([0, 4, 7]));
    }
  });

  it('sin bajo salen las de siempre', () => {
    const deSiempre = chordVoicings(DO, [0, 4, 7]).map((forma) => voicingToText(forma));
    expect(
      chordVoicings(DO, [0, 4, 7], { bajo: null }).map((forma) => voicingToText(forma)),
    ).toEqual(deSiempre);
  });

  it('una forma suelta se valora contra la fundamental', () => {
    expect(valorarForma(DO, [0, 4, 7], [null, 3, 2, 0, 1, 0])).not.toBeNull();
    expect(valorarForma(DO, [0, 4, 7], [0, 3, 2, 0, 1, 0])).toBeNull();
  });

  it('con capo, el cifrado de la forma baja también su bajo', () => {
    expect(cifradoDesdeElCapo('D/F#', 2)).toBe('C/E');
    expect(cifradoDesdeElCapo('Eb/G', 1, 'sharp')).toBe('D/F#');
    expect(cifradoDesdeElCapo('Bb', 1)).toBe('A');
  });
});

describe('la tablatura de una inversión', () => {
  const invertido = con(writtenBlock('a', 'I', 4), { bajo: 'tercera' });

  it('el acorde entra con su cifrado y su bajo', () => {
    expect(acordeDeGrado(DO, 'major', invertido)).toMatchObject({ cifrado: 'C/E', bajo: MI });
    expect('bajo' in acordeDeGrado(DO, 'major', writtenBlock('a', 'I', 4))).toBe(false);
  });

  it('se escribe con el bajo en la cuerda grave', () => {
    const [digitado] = digitarLosBloques([invertido], DO, 'major');
    expect(digitado!.cifrado).toBe('C/E');
    expect(digitado!.trastes).toEqual([0, 3, 2, 0, 1, 0]);

    const [conLaQuinta] = digitarLosBloques([con(invertido, { bajo: 'quinta' })], DO, 'major');
    expect(conLaQuinta!.cifrado).toBe('C/G');
    const primera = conLaQuinta!.trastes!.findIndex((traste) => traste !== null);
    expect(([40, 45, 50, 55, 59, 64][primera]! + conLaQuinta!.trastes![primera]!) % 12).toBe(SOL);
  });

  it('las formas que se ofrecen para elegir son las de la inversión', () => {
    const formas = formasParaElegir(invertido, DO, 'major');
    expect(formas.map((forma) => voicingToText(forma))).toContain('032010');
    expect(formas.map((forma) => voicingToText(forma))).not.toContain('x32010');
  });

  it('si ninguna forma deja ese bajo abajo, se escribe con las de siempre', () => {
    // Con el capo en el 9 quedan tres trastes: hay G7, pero ninguno con el Si
    // abajo. Mejor el acorde en estado fundamental que una columna vacía.
    const g7 = writtenBlock('a', 'V', 4, 'dominant7');
    const deSiempre = formasParaElegir(g7, DO, 'major', { capo: 9 });
    const invertidas = formasParaElegir(con(g7, { bajo: 'tercera' }), DO, 'major', { capo: 9 });

    expect(deSiempre.length).toBeGreaterThan(0);
    expect(invertidas.map((forma) => voicingToText(forma))).toEqual(
      deSiempre.map((forma) => voicingToText(forma)),
    );
  });
});

describe('el MusicXML de una inversión', () => {
  function xmlDe(...blocks: Block[]): string {
    const cancion: Arrangement = {
      parts: [{ id: 'p', name: 'Estrofa', bars: 2, blocks, notes: [] }],
    };
    return partituraEnMusicXml(cancion, {
      titulo: 'x',
      tonic: DO,
      mode: 'major',
      bpm: 90,
      beatsPerBar: 4,
    })!;
  }

  it('el bajo va en su elemento, y no en el texto de la especie', () => {
    const xml = xmlDe(con(writtenBlock('a', 'I', 4), { bajo: 'tercera' }));
    expect(xml).toContain(
      '<harmony><root><root-step>C</root-step></root><kind text="">major</kind>' +
        '<bass><bass-step>E</bass-step></bass></harmony>',
    );
  });

  it('con su alteración, y la de la fundamental', () => {
    const xml = xmlDe(
      con(writtenBlock('a', 'V/vi', 4), { bajo: 'tercera' }),
      con(writtenBlock('b', 'bVII', 4), { bajo: 'quinta' }),
    );
    expect(xml).toContain('<bass><bass-step>G</bass-step><bass-alter>1</bass-alter></bass>');
    expect(xml).toContain('<root-step>B</root-step><root-alter>-1</root-alter>');
    expect(xml).toContain('<bass><bass-step>F</bass-step></bass>');
  });

  it('un acorde sin invertir no lleva bajo', () => {
    expect(xmlDe(writtenBlock('a', 'I', 4))).not.toContain('<bass>');
  });
});
