import { describe, expect, it } from 'vitest';

import { INSPIRACION_IDS, RUMBO_IDS } from '@core/music';
import { CORPUS_CIEGO } from '@core/music/salidas/corpus/corpus-ciego';
import { CORPUS, type CasoDelCorpus } from '@core/music/salidas/corpus/corpus-de-salidas';
import { CORPUS_DE_VERIFICACION } from '@core/music/salidas/corpus/corpus-de-verificacion';
import { CORPUS_FINAL } from '@core/music/salidas/corpus/corpus-final';
import { CORPUS_QUINTO } from '@core/music/salidas/corpus/corpus-quinto';
import { parseSalidasRequest } from '@features/salidas/contract';

import { SALIDAS, SALIDAS_DE_LA_RUTA } from './salidas';

/**
 * **El título de cada idea va en llano, sin un solo grado**, por los dos caminos por
 * los que llega a la pantalla: lo que contesta el dominio solo (sin modelo, sin cupo o
 * con el techo) y lo que elige el modelo. Quien no sabe teoría no lee «Otra frase: I
 * IV V I»; los cifrados, si hacen falta, van en el consejo y con los acordes de su
 * tonalidad (adr/0151).
 *
 * Recorre los cinco corpus con un rumbo y una inspiración que van rotando, como el
 * test del consejo, para que salgan todos los caminos y todos los papeles.
 */

/** Un numeral romano suelto, con su alteración o su barra: `I`, `bVII`, `vii°`, `V/V`. */
const NUMERAL = /(?<![\p{L}\d])[b#]?(?:VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)°?(?![\p{L}\d])/u;

interface Caso {
  readonly mode: CasoDelCorpus['mode'];
  readonly compases: CasoDelCorpus['compases'];
  readonly contexto: CasoDelCorpus['contexto'];
}

/** El cuerpo que mandaría la pantalla, como en el examen de las salidas. */
function cuerpoDe(caso: Caso, kind: 'continuar' | 'retocar', i: number): unknown {
  const { estilo, papel, pulsosPorCompas, especies } = caso.contexto;
  return {
    key: { tonic: caso.mode === 'major' ? 'C' : 'A', mode: caso.mode },
    kind,
    progression: caso.compases.map((paso, j) => ({
      degree: paso.degree,
      beats: paso.beats,
      ...(especies?.[j] ? { especie: especies[j] } : {}),
    })),
    ...(papel === undefined ? {} : { role: papel }),
    ...(estilo === undefined ? {} : { estilo }),
    ...(pulsosPorCompas === undefined ? {} : { pulsosPorCompas }),
    ...(i % 3 === 0 ? {} : { inspiracion: INSPIRACION_IDS[i % INSPIRACION_IDS.length] }),
    // Sin rumbo, el `kind` de la petición; con él, el del rumbo.
    ...(i % 4 === 0 ? {} : { rumbo: RUMBO_IDS[i % RUMBO_IDS.length] }),
  };
}

function lasPeticiones() {
  const cuerpos = [
    ...[...CORPUS, ...CORPUS_DE_VERIFICACION].flatMap((caso) =>
      (['continuar', 'retocar'] as const).map((kind) => ({ caso, kind })),
    ),
    ...[...CORPUS_CIEGO, ...CORPUS_FINAL, ...CORPUS_QUINTO].map((caso) => ({
      caso,
      kind: caso.kind,
    })),
  ];
  // Las que la pantalla no podría mandar —una canción de 32 compases pasa del tope
  // de la petición— se quedan fuera, como se quedarían en la ruta.
  return cuerpos
    .map(({ caso, kind }, i) => parseSalidasRequest(cuerpoDe(caso, kind, i)))
    .filter((peticion) => peticion !== null);
}

describe('el título de cada idea, en llano', () => {
  it('ninguno lleva un numeral romano, conteste el dominio o elija el modelo', () => {
    const conGrados: string[] = [];
    let titulos = 0;
    for (const peticion of lasPeticiones()) {
      const delDominio = SALIDAS_DE_LA_RUTA.sinModelo(peticion, 'sin-modelo')!;
      // El modelo, de mentira, copiando el nombre de oficio en el título y en el porqué.
      const delModelo = SALIDAS.validar(
        {
          versions: delDominio.versions.map((_, i) => ({
            opcion: i + 1,
            title: 'Otra frase: I IV V I',
            why: 'Otra frase: I IV V I',
          })),
        },
        peticion,
      );
      for (const { title } of [...delDominio.versions, ...(delModelo?.versions ?? [])]) {
        titulos += 1;
        if (NUMERAL.test(title)) {
          conGrados.push(title);
        }
      }
    }
    expect(conGrados.slice(0, 10)).toEqual([]);
    expect(titulos).toBeGreaterThan(300);
  }, 120_000);

  it('el patrón caza los grados que se colaban, y no las palabras', () => {
    expect(NUMERAL.test('Otra frase: I IV V I')).toBe(true);
    expect(NUMERAL.test('Cierre desde bVII')).toBe(true);
    expect(NUMERAL.test('Sigue y cierra en casa')).toBe(false);
    expect(NUMERAL.test('Otro color, más oscuro')).toBe(false);
  });
});
