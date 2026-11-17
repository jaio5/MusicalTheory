import { describe, expect, it } from 'vitest';

import { compasesEscritos } from '../music/acorde-escrito';
import { STYLE_IDS } from '../music/styles';
import { golpesDeLaTablatura, patronDelEstilo } from './rasgueo';
import {
  acordeDeCifrado,
  describirTablatura,
  digitarAcordes,
  type AcordeATocar,
} from './tablatura';

/**
 * La tablatura de las ideas con capo: los trastes desde el capo, el cifrado el
 * que suena y la forma aparte, y lo que se escribe en el pentagrama, lo que suena.
 */

function acordes(...cifrados: string[]): AcordeATocar[] {
  return cifrados.map((cifrado) => acordeDeCifrado(cifrado, 4)!);
}

describe('digitarAcordes con capo', () => {
  it('digita desde el capo y dice la forma de cada acorde', () => {
    const tab = digitarAcordes(acordes('D', 'A', 'Bm', 'G'), { capo: 2 });
    expect(tab.capo).toBe(2);
    expect(tab.acordes.map((acorde) => acorde.cifrado)).toEqual(['D', 'A', 'Bm', 'G']);
    expect(tab.acordes.map((acorde) => acorde.cifradoDeLaForma)).toEqual(['C', 'G', 'Am', 'F']);
    expect(tab.acordes[0]!.trastes).toEqual([null, 3, 2, 0, 1, 0]);
  });

  it('nombra las formas con la alteración que se le pide', () => {
    const tab = digitarAcordes(acordes('E'), { capo: 1, alteracionDeLasFormas: 'flat' });
    expect(tab.acordes[0]!.cifradoDeLaForma).toBe('Eb');
  });

  it('sin capo no hay forma aparte', () => {
    const tab = digitarAcordes(acordes('D'));
    expect(tab.capo).toBe(0);
    expect(tab.acordes[0]!.cifradoDeLaForma).toBeNull();
  });

  it('lo dice en el texto: el capo primero y la forma de cada acorde', () => {
    const tab = digitarAcordes(acordes('D'), { capo: 2 });
    expect(describirTablatura(tab)).toBe(
      'Tablatura de 1 compás, con el capo en el 2. Compás 1: D, forma de C, x32010.',
    );
  });
});

describe('el capo en el rasgueo y en el pentagrama', () => {
  it('el rasgueo de la D con capo en el 2 es el de la C sin capo, en todos los estilos', () => {
    const conCapo = digitarAcordes(acordes('D', 'Em'), { capo: 2 });
    const sinCapo = digitarAcordes(acordes('C', 'Dm'));
    expect(conCapo.acordes.map((a) => a.trastes)).toEqual(sinCapo.acordes.map((a) => a.trastes));
    for (const estilo of STYLE_IDS) {
      const patron = patronDelEstilo(estilo);
      expect(golpesDeLaTablatura(conCapo, patron)).toEqual(golpesDeLaTablatura(sinCapo, patron));
    }
  });

  it('el pentagrama escribe lo que suena, no lo que dibuja la mano', () => {
    const tab = digitarAcordes(acordes('D'), { capo: 2 });
    const notas = compasesEscritos(tab, null)[0]!.figuras[0]!.notas;
    // x32010 desde el capo en el 2: D3 F#3 A3 D4 F#4, escrito una octava arriba.
    expect(
      notas.map((nota) => `${nota.letter}${nota.alter === 1 ? '#' : ''}${nota.octave}`),
    ).toEqual(['D4', 'F#4', 'A4', 'D5', 'F#5']);
  });
});
