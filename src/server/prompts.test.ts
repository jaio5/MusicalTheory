import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  ARMAZON_DE_LO_ANTERIOR_EN_TOKENS,
  MAX_CONSEJO_ANTERIOR,
  MAX_CONSEJO_ANTERIOR_CON_ANTES,
  MAX_PREGUNTA_ANTERIOR_CON_ANTES,
  MAX_PREGUNTA_DE_ANTES,
  MAX_PREGUNTA_ANTERIOR,
  RESERVA_DE_LO_ANTERIOR_EN_TOKENS,
  MAX_PREGUNTA_POR_LA_CANCION,
  MAX_QUESTION_LENGTH,
  TOKEN_BUDGETS,
} from '@core/billing';
import {
  COURSES,
  degreesFor,
  GLOSSARY,
  keyChordTable,
  MAX_PARTS,
  SHARP_NAMES,
  SCALE_IDS,
  theoryReference,
  TOPE_DE_LA_CANCION_EN_TOKENS,
  type KeyMode,
  type PitchClass,
} from '@core/music';

import { marcaConClave } from '@core/marca';

import {
  ANSWER_SCHEMA,
  CABECERA_DE_TEORIA,
  CANCION_SYSTEM_PROMPT,
  cancionSchema,
  AHORA_PREGUNTA,
  ANTES_DE_ESO_PREGUNTO,
  ANTES_DE_LO_ANTERIOR,
  PUSO_ALGO,
  RECORDATORIO_DE_LA_CANCION,
  cabeceraDePrompt,
  lineaDeEscala,
  lineaDeTema,
  RECORDATORIO_DE_LA_PREGUNTA,
  TEACHER_SYSTEM_PROMPT,
} from './prompts';

/**
 * El guardián del modelo de coste.
 *
 * Los cupos de todos los planes se calculan dividiendo el presupuesto del plan
 * entre el peor caso de una petición, y ese peor caso incluye una **estimación**
 * de los tokens de entrada: el prompt de sistema, los datos de la tonalidad y el
 * esquema de salida. La estimación está en `core/billing/cost.ts`.
 *
 * El día que alguien alargue un prompt de sistema, esa estimación se queda corta y
 * los cupos empiezan a prometer más de lo que hay dinero para pagar, en silencio y
 * sin que nada falle. Este test es lo que hace ruido: mide los prompts de verdad y
 * comprueba que siguen cabiendo.
 *
 * No cuenta tokens de verdad —para eso hace falta llamar a `count_tokens`, y eso
 * pide clave y red—: cuenta caracteres y divide. Es una aproximación, y por eso el
 * presupuesto lleva holgura de sobra; lo que este test detecta no es un carácter de
 * más, es un prompt que ha doblado de tamaño.
 */

/**
 * Caracteres por token en español, a la baja.
 *
 * El tokenizador saca entre 3,5 y 4 caracteres por token en texto español normal.
 * Se usa 3,2 —menos caracteres por token, o sea más tokens— porque equivocarse a
 * favor del gasto es lo que no puede pasar aquí.
 */
const CHARS_PER_TOKEN = 3.2;

function estimatedTokens(...texts: readonly string[]): number {
  const chars = texts.reduce((total, text) => total + text.length, 0);
  return Math.ceil(chars / CHARS_PER_TOKEN);
}

/** El esquema de salida también viaja como entrada, y también se paga. */
function schemaText(schema: unknown): string {
  return JSON.stringify(schema);
}

/** El más largo de varios textos. */
function elMasLargo(textos: readonly string[]): string {
  return textos.reduce((largo, texto) => (texto.length > largo.length ? texto : largo), '');
}

/** Las veinticuatro tonalidades, como las manda el cliente: tónica con sostenidos. */
const TONALIDADES = SHARP_NAMES.flatMap((tonic, indice) =>
  (['major', 'minor'] as const).map((mode: KeyMode) => ({
    nombre: { tonic, mode },
    clase: { tonic: indice as PitchClass, mode },
  })),
);

/**
 * El prompt del profesor más largo que se puede mandar, **medido y no supuesto**.
 *
 * Reservaba trescientos caracteres a ojo para los datos de la tonalidad. Desde que
 * el prompt lleva la tabla de acordes y hasta dos entradas del glosario
 * (adr/0076), eso son más de seiscientos, y el número a ojo habría dejado pasar
 * un prompt que se come el presupuesto entero. Así que se construye con cada pieza
 * en su peor caso: la cabecera y la tabla de la tonalidad más larga de las
 * veinticuatro, la escala de nombre más largo, la unidad de título más largo, las
 * **dos** entradas más largas del glosario —cada una en su peor tonalidad— y la
 * pregunta hasta su tope, con sus dos marcas y el recordatorio que va detrás.
 */
function peorPromptDelProfesor(): string {
  const referencias = GLOSSARY.map((entrada) =>
    elMasLargo(TONALIDADES.map(({ clase }) => theoryReference(entrada, clase))),
  )
    .sort((a, b) => b.length - a.length)
    .slice(0, 2)
    .map((referencia) => `- ${referencia}`);
  // Con su clave, que mide siempre lo mismo (adr/0115).
  const marca = marcaConClave('PREGUNTA', 'ffffff');

  return [
    elMasLargo(
      TONALIDADES.map(({ nombre }) => cabeceraDePrompt(nombre, degreesFor(nombre.mode)).join('\n')),
    ),
    elMasLargo(TONALIDADES.map(({ clase }) => keyChordTable(clase))),
    elMasLargo(SCALE_IDS.map(lineaDeEscala)),
    elMasLargo(COURSES.flatMap((curso) => curso.units.map((unidad) => lineaDeTema(unidad.title)))),
    CABECERA_DE_TEORIA,
    ...referencias,
    `${marca}\n${'x'.repeat(MAX_QUESTION_LENGTH)}\n${marca}`,
    RECORDATORIO_DE_LA_PREGUNTA,
  ].join('\n');
}

describe('el presupuesto de tokens del profesor', () => {
  it('el prompt de sistema, el esquema y el peor prompt de verdad caben', () => {
    const estimado = estimatedTokens(
      TEACHER_SYSTEM_PROMPT,
      schemaText(ANSWER_SCHEMA),
      peorPromptDelProfesor(),
    );

    console.log(`peor prompt del profesor: ${estimado} tokens de ${TOKEN_BUDGETS.profesor.input}`);
    expect(estimado).toBeLessThanOrEqual(TOKEN_BUDGETS.profesor.input);
  });

  // Si esto falla, no es que el test esté mal: es que el prompt ha crecido tanto
  // que el modelo de coste está mintiendo y hay que recalcular los cupos.
  it('queda holgura, para que un retoque del prompt no descuadre los cupos', () => {
    const estimado = estimatedTokens(TEACHER_SYSTEM_PROMPT, schemaText(ANSWER_SCHEMA));

    expect(estimado).toBeLessThan(TOKEN_BUDGETS.profesor.input * 0.7);
  });
});

describe('el presupuesto de tokens de preguntar por la canción', () => {
  /**
   * La canción ya viene contada en el peor caso —`TOPE_DE_LA_CANCION_EN_TOKENS`, que
   * `ajustarAlTope` impone en el cliente y otra vez en el servidor—, así que aquí se
   * suma tal cual a lo demás: el prompt de sistema, el esquema con todas las partes
   * que caben, los grados y la tabla de la tonalidad más larga y la pregunta entera.
   */
  it('el prompt de sistema, el esquema, la cabecera, la canción más cara y la pregunta caben', () => {
    const marca = marcaConClave('PREGUNTA', 'ffffff');
    const fijo = estimatedTokens(
      CANCION_SYSTEM_PROMPT,
      schemaText(cancionSchema(MAX_PARTS, degreesFor('minor'))),
      elMasLargo(
        (['major', 'minor'] as const).map(
          (modo) => `Grados válidos: ${degreesFor(modo).join(', ')}.`,
        ),
      ),
      elMasLargo(TONALIDADES.map(({ clase }) => keyChordTable(clase))),
      `${marca}\n${'x'.repeat(MAX_PREGUNTA_POR_LA_CANCION)}\n${marca}`,
      RECORDATORIO_DE_LA_CANCION,
    );

    const estimado = fijo + TOPE_DE_LA_CANCION_EN_TOKENS;
    console.log(`peor prompt de la canción: ${estimado} tokens de ${TOKEN_BUDGETS.cancion.input}`);
    expect(estimado).toBeLessThanOrEqual(TOKEN_BUDGETS.cancion.input);
  });

  /**
   * La vez anterior (adr/0213) no está en la cuenta de arriba **porque no suma**:
   * solo viaja cuando la canción deja libre su reserva. Aquí se comprueba que la
   * reserva cubre de verdad lo que ocupa: el armazón que pone la aplicación, medido,
   * y las letras a dos tokens.
   */
  it('lo que la aplicación pone alrededor de la vez anterior cabe en su armazón', () => {
    const marca = marcaConClave('PREGUNTA', 'ffffff');
    const armazon = estimatedTokens(
      ANTES_DE_LO_ANTERIOR,
      `${marca}\nPreguntó: \nLe contestaste: \n${marca}`,
      PUSO_ALGO,
      AHORA_PREGUNTA,
      '\n\n\n',
    );
    expect(armazon).toBeLessThanOrEqual(ARMAZON_DE_LO_ANTERIOR_EN_TOKENS);
    expect(RESERVA_DE_LO_ANTERIOR_EN_TOKENS).toBe(
      (MAX_PREGUNTA_ANTERIOR + MAX_CONSEJO_ANTERIOR) * 2 + ARMAZON_DE_LO_ANTERIOR_EN_TOKENS,
    );
    expect(RESERVA_DE_LO_ANTERIOR_EN_TOKENS).toBeLessThan(TOPE_DE_LA_CANCION_EN_TOKENS / 2);
  });

  /**
   * Con la pregunta de dos veces atrás (adr/0264) el armazón gana una línea y las
   * letras bajan: juntas siguen dentro de la misma reserva, que es la que se guarda.
   */
  it('con la pregunta de antes de esa, todo cabe en la misma reserva', () => {
    const marca = marcaConClave('PREGUNTA', 'ffffff');
    const armazon = estimatedTokens(
      ANTES_DE_LO_ANTERIOR,
      `${marca}\n${ANTES_DE_ESO_PREGUNTO} \nPreguntó: \nLe contestaste: \n${marca}`,
      PUSO_ALGO,
      AHORA_PREGUNTA,
      '\n\n\n',
    );
    const letras =
      MAX_PREGUNTA_DE_ANTES + MAX_PREGUNTA_ANTERIOR_CON_ANTES + MAX_CONSEJO_ANTERIOR_CON_ANTES;
    expect(armazon + letras * 2).toBeLessThanOrEqual(RESERVA_DE_LO_ANTERIOR_EN_TOKENS);
  });

  it('la salida tiene sitio para el consejo y tres variantes', () => {
    expect(TOKEN_BUDGETS.cancion.output).toBeGreaterThanOrEqual(600);
  });
});

describe('los topes de salida', () => {
  /**
   * El tope de salida no es una estimación: es el `max_tokens` que la ruta impone,
   * así que el peor caso del modelo de coste es exacto por construcción. Lo único
   * que hay que comprobar es que sigue habiendo sitio para lo que se promete.
   */
  it('el profesor tiene sitio para una respuesta de tres frases con ejemplo', () => {
    // Tres frases largas en español son unas 90 palabras; con el JSON y el ejemplo
    // en grados, unos 200 tokens. El tope deja margen para el doble.
    expect(TOKEN_BUDGETS.profesor.output).toBeGreaterThanOrEqual(400);
  });
});

describe('la puerta del modelo', () => {
  /**
   * `hasModelKey` estuvo escrita y sin llamar desde la fase 5, y su ausencia
   * costaba dinero de verdad: `spendAi` gasta la petición **antes** de hablar con
   * el modelo, así que sin proveedor configurado alguien se quedaba sin
   * peticiones del mes por una variable de entorno que faltaba.
   *
   * Esto lo vigilaba leyendo las rutas y comparando en qué línea aparecía
   * cada llamada. Funcionaba, pero era un test de texto sobre tres ficheros, y
   * bastaba mover una línea al refactorizar para perderlo. **Ahora la garantía es
   * estructural**: las rutas no gastan cupo por su cuenta, y quien lo gasta
   * comprueba el proveedor primero porque es la misma función.
   *
   * Y desde que el cuerpo de las rutas vive también en un solo sitio
   * —`ai-route.ts`—, lo que hay que comprobar es aún menos: que ninguna ruta se
   * escriba su propio cuerpo, y que el que hay pasa por la puerta.
   */
  it('ninguna ruta gasta cupo por su cuenta ni habla con el modelo a solas', () => {
    for (const ruta of ['teacher', 'salidas', 'cancion']) {
      const codigo = readFileSync(
        fileURLToPath(new URL(`../app/api/${ruta}/route.ts`, import.meta.url)),
        'utf8',
      );

      expect(codigo, `${ruta} llama a spendAi sin pasar por la puerta`).not.toContain('spendAi');
      expect(codigo, `${ruta} llama al modelo por su cuenta`).not.toContain('askModel(');
      expect(codigo, `${ruta} no usa el cuerpo común`).toMatch(
        /responderConModelo|responderConElDominio/u,
      );
    }
  });

  it('el cuerpo común pasa por la puerta antes de hablar con el modelo', () => {
    const codigo = readFileSync(fileURLToPath(new URL('./ai-route.ts', import.meta.url)), 'utf8');
    const puerta = codigo.indexOf('await abrirPuertaDeIa(');
    const modelo = codigo.indexOf('await preguntarAlModelo(');

    expect(puerta).toBeGreaterThan(-1);
    expect(modelo).toBeGreaterThan(-1);
    expect(puerta, 'habla con el modelo antes de abrir la puerta').toBeLessThan(modelo);
    // Y el cuerpo no llama al modelo por otro sitio que por el bucle de los intentos.
    expect(codigo).not.toContain('askModel(');
  });

  // La ruta que contesta el dominio (adr/0155) solo llama al modelo para leer, y
  // también después de su puerta.
  it('el cuerpo del dominio pasa por la puerta antes de leer con el modelo', () => {
    const codigo = readFileSync(fileURLToPath(new URL('./ai-route.ts', import.meta.url)), 'utf8');
    const delDominio = codigo.slice(codigo.indexOf('export async function responderConElDominio'));
    const puerta = delDominio.indexOf('await abrirPuertaDeIa(');
    const lectura = delDominio.indexOf('await ruta.preparar(');

    expect(puerta).toBeGreaterThan(-1);
    expect(lectura).toBeGreaterThan(puerta);
  });

  it('el bucle de los intentos es el único que llama al modelo', () => {
    const codigo = readFileSync(
      fileURLToPath(new URL('./ai-intentos.ts', import.meta.url)),
      'utf8',
    );

    expect(codigo).toContain('await askModel(');
  });

  it('la puerta mira el proveedor antes de gastar', () => {
    const codigo = readFileSync(fileURLToPath(new URL('./ai-gate.ts', import.meta.url)), 'utf8');
    const proveedor = codigo.indexOf('modelAvailable()');
    const cupo = codigo.indexOf('await spendAi(');

    expect(proveedor).toBeGreaterThan(-1);
    expect(cupo).toBeGreaterThan(-1);
    expect(proveedor, 'la puerta gasta cupo antes de mirar si hay quien conteste').toBeLessThan(
      cupo,
    );
  });
});

describe('la escala en el prompt del profesor', () => {
  it('va con su nombre y no con su identificador, que el modelo copiaba tal cual', () => {
    expect(lineaDeEscala('minorPentatonic')).toBe('Escala que está usando: pentatónica menor.');
  });
});
