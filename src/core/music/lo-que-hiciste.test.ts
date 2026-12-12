import { describe, expect, it } from 'vitest';

import { findUnit } from './curriculum';
import { roleOfDegreeSymbol } from './harmonic-function';
import { keyName, type KeyMode } from './keys';
import {
  CUANTAS_SE_DICEN,
  LA_DEL_BVII,
  loQueHiciste,
  UNIDAD_DE_LO_QUE_HICISTE,
  type IdDeLoQueHiciste,
} from './lo-que-hiciste';
import { pitchClassFromName } from './notes';
import { degreesFor, resolveDegree, type DegreeSymbol } from './progressions';

const C = pitchClassFromName('C');
const A = pitchClassFromName('A');

const acordes = (...grados: DegreeSymbol[]) => grados.map((degree) => ({ degree }));
const ids = (dichas: ReturnType<typeof loQueHiciste>) => dichas.map((dicha) => dicha.id);

describe('loQueHiciste', () => {
  it('C F G C: acaba en casa, resuelve y tiene los tres papeles', () => {
    const dichas = loQueHiciste(C, 'major', acordes('I', 'IV', 'V', 'I'));
    expect(ids(dichas)).toEqual(['acaba-en-casa', 'resuelve', 'tres-papeles']);
    expect(dichas[0]!.texto).toBe(
      'Empiezas y acabas en C, la casa de C mayor: por eso suena terminado.',
    );
    expect(dichas[1]!.texto).toBe(
      'De G a C: la tensión vuelve a casa, y es el paso que más cierra.',
    );
    expect(dichas[2]!.texto).toBe(
      'Tienes reposo (C), algo que se aleja (F) y tensión (G): los tres papeles que sostienen casi cualquier canción.',
    );
  });

  it('acabar en la dominante lo deja abierto', () => {
    const [primera] = loQueHiciste(C, 'major', acordes('I', 'IV', 'V'));
    expect(primera).toMatchObject({
      id: 'queda-abierto',
      texto: 'Acabas en G, que pide volver a C: queda abierto, como una pregunta.',
    });
  });

  it('sin sensible no pide volver: queda en el aire', () => {
    const [primera] = loQueHiciste(A, 'minor', acordes('i', 'iv', 'VII'));
    expect(primera!.texto).toBe(
      'Acabas en G: no suena terminado, pero tampoco empuja hacia Am como lo haría E. Queda en el aire.',
    );
    expect(primera!.unidad.id).toBe('p6-cadencias');
    expect(loQueHiciste(C, 'major', acordes('I', 'bVII'))[0]!.unidad.id).toBe('p1-plagal-rock');
  });

  it('acabar en la relativa se parece a casa, y no es fuera', () => {
    const [primera] = loQueHiciste(C, 'major', acordes('I', 'IV', 'vi'));
    expect(primera!.texto).toBe(
      'Acabas en Am, que se parece a la casa (C) pero no lo es: suena a que la canción sigue.',
    );
  });

  it('vii° a I vuelve a casa, sin el superlativo del V–I', () => {
    expect(loQueHiciste(C, 'major', acordes('IV', 'vii°', 'I'))[1]!.texto).toBe(
      'De Bdim a C: la tensión vuelve a casa.',
    );
  });

  it('acabar en otro sitio suena a que sigue', () => {
    const [primera] = loQueHiciste(C, 'major', acordes('I', 'vi', 'IV'));
    expect(primera!.texto).toBe('Acabas en F, fuera de casa (C): suena a que la canción sigue.');
  });

  it('acabar en casa sin haber empezado en ella', () => {
    const [primera] = loQueHiciste(C, 'major', acordes('vi', 'IV', 'I'));
    expect(primera!.texto).toBe('Acabas en C, la casa de C mayor: por eso suena terminado.');
  });

  it('dos acordes que van y vienen, y todos de la tonalidad', () => {
    expect(ids(loQueHiciste(C, 'major', acordes('I', 'IV', 'I', 'IV')))).toEqual([
      'sigue-fuera',
      'vaiven',
      'de-la-tonalidad',
    ]);
    expect(loQueHiciste(C, 'major', acordes('I', 'IV', 'I', 'IV'))[1]!.texto).toBe(
      'Vas y vienes entre C y F: con dos acordes ya hay canción.',
    );
  });

  it('en menor, con los nombres de la tonalidad', () => {
    const dichas = loQueHiciste(A, 'minor', acordes('i', 'VI', 'III', 'VII', 'i'));
    expect(dichas[0]!.texto).toBe(
      'Empiezas y acabas en Am, la casa de A menor: por eso suena terminado.',
    );
    // El VII de la menor natural no tiene sensible: no se dice que resuelva.
    expect(ids(dichas)).not.toContain('resuelve');
  });

  it('un prestado no es de la tonalidad', () => {
    expect(ids(loQueHiciste(C, 'major', acordes('I', 'bVII', 'IV', 'I')))).not.toContain(
      'de-la-tonalidad',
    );
  });

  it('con la especie, el nombre que se ve en la toma', () => {
    const [, segunda] = loQueHiciste(C, 'major', [
      { degree: 'I' },
      { degree: 'V', especie: 'dominant7' },
      { degree: 'I' },
    ]);
    expect(segunda!.texto).toMatch(/^De G7 a C/);
  });

  it('los seguidos iguales cuentan como uno, y con uno solo no se dice nada', () => {
    expect(loQueHiciste(C, 'major', acordes('I', 'I', 'I'))).toEqual([]);
    expect(loQueHiciste(C, 'major', [])).toEqual([]);
    // C C F C: no es un ir y venir de cuatro, es C F C.
    expect(ids(loQueHiciste(C, 'major', acordes('I', 'I', 'IV', 'I')))).toContain('vaiven');
    expect(ids(loQueHiciste(C, 'major', acordes('I', 'I', 'IV')))).not.toContain('vaiven');
  });

  /**
   * **Ninguna frase dice algo que no está.** Se recorren todas las canciones de
   * dos y tres acordes con todos los grados de cada modo, y las de cuatro con los
   * de la tonalidad, y cada frase se comprueba contra los grados con una regla
   * escrita aparte de la que la produjo.
   */
  it('en todas las canciones cortas, cada frase es verdad', () => {
    const comprobar = (mode: KeyMode, grados: DegreeSymbol[]) => {
      const tonic = mode === 'major' ? C : A;
      const dichas = loQueHiciste(tonic, mode, acordes(...grados));
      const seguidos = grados.filter((g, i) => i === 0 || g !== grados[i - 1]);
      const ultimo = seguidos.at(-1)!;
      const casa = mode === 'major' ? 'I' : 'i';
      const nombres = new Set(
        [...grados, casa, 'V'].map((g) => resolveDegree(tonic, mode, g as DegreeSymbol).symbol),
      );
      expect(dichas.length).toBeLessThanOrEqual(CUANTAS_SE_DICEN);
      expect(new Set(ids(dichas)).size).toBe(dichas.length);
      // El bVII se explica con el rock, no con las cadencias.
      if (ultimo === 'bVII' && dichas.length > 0) {
        expect(dichas[0]!.unidad.id).toBe('p1-plagal-rock');
      }
      for (const dicha of dichas) {
        const cumple: Record<IdDeLoQueHiciste, () => boolean> = {
          'acaba-en-casa': () => ultimo === casa,
          // «Pide volver» solo con sensible.
          'queda-abierto': () => ultimo === 'V' || ultimo === 'vii°',
          'en-el-aire': () =>
            roleOfDegreeSymbol(ultimo) === 'dominant' && ultimo !== 'V' && ultimo !== 'vii°',
          'casi-en-casa': () => ultimo !== casa && roleOfDegreeSymbol(ultimo) === 'tonic',
          'sigue-fuera': () =>
            roleOfDegreeSymbol(ultimo) !== 'tonic' && roleOfDegreeSymbol(ultimo) !== 'dominant',
          resuelve: () =>
            seguidos.some(
              (g, i) => g === casa && (seguidos[i - 1] === 'V' || seguidos[i - 1] === 'vii°'),
            ),
          // El reposo, de la casa o su relativa; la tensión, con sensible.
          'tres-papeles': () =>
            seguidos.some((g) => ['I', 'i', 'vi', 'VI'].includes(g)) &&
            seguidos.some((g) => roleOfDegreeSymbol(g) === 'subdominant') &&
            seguidos.some((g) => g === 'V' || g === 'vii°'),
          vaiven: () => new Set(seguidos).size === 2 && seguidos.length >= 3,
          'de-la-tonalidad': () =>
            seguidos.every((g) =>
              (mode === 'major'
                ? ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']
                : ['i', 'ii°', 'III', 'iv', 'v', 'V', 'VI', 'VII']
              ).includes(g),
            ),
        };
        expect(cumple[dicha.id](), `${dicha.id} en ${grados.join(' ')}`).toBe(true);
        // El superlativo, solo para el V–I.
        if (dicha.texto.includes('más cierra')) {
          expect(seguidos.some((g, i) => g === casa && seguidos[i - 1] === 'V')).toBe(true);
        }
        // Y solo nombra acordes que suenan, la casa o, para comparar, la dominante.
        for (const acorde of dicha.texto
          .replace(keyName(tonic, mode), '')
          .match(/\b[A-G][#b]?(?:m|dim|7|m7|maj7)?(?=[\s,:)])/g) ?? []) {
          expect(nombres, `${acorde} en «${dicha.texto}»`).toContain(acorde);
        }
      }
      // Cómo acaba se dice siempre que haya algo que decir.
      if (new Set(seguidos).size >= 2) {
        expect(dichas[0]!.id).toMatch(
          /^(acaba-en-casa|queda-abierto|en-el-aire|casi-en-casa|sigue-fuera)$/,
        );
      }
    };
    for (const mode of ['major', 'minor'] as const) {
      const todos = degreesFor(mode);
      for (const a of todos)
        for (const b of todos) {
          comprobar(mode, [a, b]);
          for (const c of todos) comprobar(mode, [a, b, c]);
        }
      const propios = todos.filter((g) => !g.startsWith('b') && !g.includes('/'));
      for (const a of propios)
        for (const b of propios)
          for (const c of propios)
            for (const d of propios) {
              comprobar(mode, [a, b, c, d]);
            }
    }
    // Solo tarda unos dos segundos, pero con la tanda entera en paralelo rozaba los
    // cinco de serie y fallaba según cómo estuviera el equipo.
  }, 30_000);

  it('cada unidad existe y se llama como dice la tabla', () => {
    for (const unidad of [...Object.values(UNIDAD_DE_LO_QUE_HICISTE), LA_DEL_BVII]) {
      expect(findUnit(unidad.id)?.unit.title).toBe(unidad.title);
    }
  });
});
