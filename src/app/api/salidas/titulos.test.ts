import { describe, expect, it } from 'vitest';

import {
  INSPIRACION_IDS,
  parseChordSymbol,
  RUMBO_IDS,
  RUMBOS,
  type InspiracionId,
  type Rumbo,
} from '@core/music';
import { CORPUS_CIEGO } from '@core/music/salidas/corpus/corpus-ciego';
import { CORPUS, type CasoDelCorpus } from '@core/music/salidas/corpus/corpus-de-salidas';
import { CORPUS_DE_VERIFICACION } from '@core/music/salidas/corpus/corpus-de-verificacion';
import { CORPUS_FINAL } from '@core/music/salidas/corpus/corpus-final';
import { CORPUS_QUINTO } from '@core/music/salidas/corpus/corpus-quinto';
import { MAX_SALIDA_TITLE_LENGTH, parseSalidasRequest } from '@features/salidas/contract';
import { salidasDe } from '@features/salidas/menu';

import { respuestaDelDominio } from './salidas';

/**
 * **El título de cada idea va en llano, sin un solo grado**: lo escribe el dominio,
 * que es quien las elige (adr/0155). Quien no sabe teoría no lee «Otra frase: I IV V
 * I»; los cifrados, si hacen falta, van en el consejo y con los acordes de su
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
  it('ninguno lleva un numeral romano', () => {
    const conGrados: string[] = [];
    let titulos = 0;
    for (const peticion of lasPeticiones()) {
      for (const { title } of respuestaDelDominio(peticion, null).versions) {
        titulos += 1;
        if (NUMERAL.test(title)) {
          conGrados.push(title);
        }
      }
    }
    expect(conGrados.slice(0, 10)).toEqual([]);
    expect(titulos).toBeGreaterThan(150);
  }, 120_000);

  it('las ideas de una misma respuesta no se llaman igual', () => {
    const repetidos: string[] = [];
    let respuestas = 0;
    for (const peticion of lasPeticiones()) {
      const titulos = respuestaDelDominio(peticion, null).versions.map(({ title }) => title);
      respuestas += titulos.length > 1 ? 1 : 0;
      if (new Set(titulos).size !== titulos.length) {
        repetidos.push(titulos.join(' | '));
      }
    }
    expect(repetidos.slice(0, 10)).toEqual([]);
    expect(respuestas).toBeGreaterThan(50);
  }, 120_000);

  it('el patrón caza los grados que se colaban, y no las palabras', () => {
    expect(NUMERAL.test('Otra frase: I IV V I')).toBe(true);
    expect(NUMERAL.test('Cierre desde bVII')).toBe(true);
    expect(NUMERAL.test('Sigue y cierra en casa')).toBe(false);
    expect(NUMERAL.test('Más oscura: Em en el compás 2')).toBe(false);
  });
});

/** Los acordes que cita un texto: las palabras que se leen como un cifrado. */
function acordesCitados(texto: string): string[] {
  return texto
    .split(/[\s,.:;«»()¿?¡!]+/u)
    .filter((palabra) => /^[A-G]/u.test(palabra) && parseChordSymbol(palabra) !== null);
}

describe('el texto nombra los acordes como las fichas', () => {
  it('cada acorde del título y del consejo es el cifrado de una ficha de su idea', () => {
    const distintos: string[] = [];
    let citados = 0;
    for (const peticion of lasPeticiones()) {
      for (const version of respuestaDelDominio(peticion, null).versions) {
        const fichas = new Set(
          version.steps.flatMap((paso) => [paso.symbol, paso.fromSymbol ?? paso.symbol]),
        );
        const { diagnostico, prueba, porque } = version.consejo;
        for (const texto of [version.title, diagnostico ?? '', prueba, porque]) {
          for (const acorde of acordesCitados(texto)) {
            citados += 1;
            if (!fichas.has(acorde)) {
              distintos.push(`«${texto}»: ${acorde} no está en ${[...fichas].join(' ')}`);
            }
          }
        }
      }
    }
    expect(distintos.slice(0, 10)).toEqual([]);
    expect(citados).toBeGreaterThan(500);
  }, 120_000);

  it('«Prueba a seguir con…» son las fichas de lo nuevo, con su especie', () => {
    const distintos: string[] = [];
    let seguir = 0;
    for (const peticion of lasPeticiones()) {
      for (const version of respuestaDelDominio(peticion, null).versions) {
        const dicho = /^Prueba a seguir con (.+?)( y lo demás)?\.$/u.exec(version.consejo.prueba);
        if (dicho === null) {
          continue;
        }
        seguir += 1;
        const nueva = version.sections.find((seccion) => !seccion.yours)!;
        const fichas = nueva.steps
          .map((paso) => paso.symbol)
          .filter((acorde, i, todos) => i === 0 || acorde !== todos[i - 1])
          .slice(0, 4)
          .join(' ');
        if (dicho[1] !== fichas) {
          distintos.push(`«${version.consejo.prueba}» y las fichas ${fichas}`);
        }
      }
    }
    expect(distintos.slice(0, 10)).toEqual([]);
    expect(seguir).toBeGreaterThan(50);
  }, 120_000);

  it('el título cabe entero: nada se recorta ni se cambia por otro', () => {
    for (const peticion of lasPeticiones()) {
      for (const { title } of respuestaDelDominio(peticion, null).versions) {
        expect(title.length, title).toBeLessThanOrEqual(MAX_SALIDA_TITLE_LENGTH);
      }
    }
  }, 120_000);
});

/**
 * Lo que el título dice cuando la idea cumple el rumbo: **lo que se pidió**, y no
 * solo lo que hace. «Que se quede abierta» contestaba «Una parte distinta…».
 */
const DICE_EL_RUMBO: Readonly<Record<Rumbo, RegExp>> = {
  seguir: /^Sigue/u,
  'que-cierre': /^(?:Sigue y cierra en casa|Una parte distinta que cierra)/u,
  abierto: /^Abierta: termina en [A-G]/u,
  'mas-largo': /^Más larga: de \d+ a \d+ compases/u,
  contraste: /^Una parte distinta/u,
  'estribillo-que-levante': /^Un estribillo que levanta/u,
  'otro-final': /^Otro final/u,
  rearmonizar: /^(?:Más oscura|Más luminosa|Con más tensión|Otros acordes)/u,
  'mas-lenta': /^(?:Los mismos acordes, más despacio|Más lenta)/u,
  'mas-movida': /^(?:Los mismos acordes, más deprisa|Más movida)/u,
};

describe('el título dice el rumbo que pediste', () => {
  /** Las 120 de `titulos.txt`: cada rumbo con cada inspiración, en Do mayor y en La menor. */
  function lasCientoVeinte() {
    const inspiraciones: (InspiracionId | undefined)[] = [
      undefined,
      'mas-alegre',
      'flamenco',
      'jazz',
      'blues',
      'que-respire',
    ];
    const canciones = [
      { key: { tonic: 'C', mode: 'major' }, grados: ['I', 'V', 'vi', 'IV'] },
      { key: { tonic: 'A', mode: 'minor' }, grados: ['i', 'VI', 'III', 'VII'] },
    ];
    return canciones.flatMap(({ key, grados }) =>
      RUMBO_IDS.flatMap((rumbo) =>
        inspiraciones.map((inspiracion) => ({
          rumbo,
          peticion: parseSalidasRequest({
            key,
            progression: grados.map((degree) => ({ degree, beats: 4 })),
            role: 'idea',
            estilo: 'pop',
            pulsosPorCompas: 4,
            kind: 'continuar',
            rumbo,
            ...(inspiracion === undefined ? {} : { inspiracion }),
          })!,
        })),
      ),
    );
  }

  it('en las 120 combinaciones: la idea que lo cumple lo dice, y si no lo cumple ninguna, se avisa', () => {
    const casos = lasCientoVeinte();
    expect(casos).toHaveLength(120);
    const callados: string[] = [];
    let dicen = 0;
    for (const { rumbo, peticion } of casos) {
      const respuesta = respuestaDelDominio(peticion, null);
      const salidas = salidasDe(peticion);
      expect(respuesta.versions).toHaveLength(salidas.length);
      const cumplen = salidas.map((salida) => RUMBOS[rumbo].cumple(salida, peticion.progression));
      respuesta.versions.forEach(({ title }, i) => {
        if (cumplen[i]) {
          dicen += 1;
          if (!DICE_EL_RUMBO[rumbo].test(title)) {
            callados.push(`${peticion.key.tonic} ${rumbo}: «${title}»`);
          }
        }
      });
      if (!cumplen.some(Boolean)) {
        expect(respuesta.aviso, `${peticion.key.tonic} ${rumbo}`).toMatch(
          new RegExp(`«${RUMBOS[rumbo].nombre.toLowerCase()}»`, 'u'),
        );
      }
    }
    expect(callados.slice(0, 10)).toEqual([]);
    expect(dicen).toBeGreaterThan(200);
  }, 120_000);
});
