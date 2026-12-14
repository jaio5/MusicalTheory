/**
 * El contrato de «Pregúntale por tu canción» (adr/0208): lo que se le pregunta a
 * la IA con la canción entera delante, y lo que se acepta de vuelta.
 *
 * **Es la primera respuesta de esta aplicación en la que se lee prosa del
 * modelo.** El profesor elige entre frases comprobadas (adr/0127) y las ideas las
 * elige el dominio (adr/0155), porque de teoría el modelo decía cosas falsas con
 * aplomo. Aquí lo que se le pide no es teoría sino **su opinión sobre tu canción**,
 * que el dominio no sabe dar, y se reparte así:
 *
 * - **el consejo** es suyo y se dice que es suyo. Pasa los filtros de siempre —no
 *   es un cebo, no copia sus instrucciones, no se sale de música— y nada más: la
 *   pantalla avisa de que puede equivocarse;
 * - **las variantes** son acordes, y los acordes sí se comprueban: la parte existe,
 *   los grados son de la tonalidad, miden lo mismo que lo que sustituyen y cambian
 *   algo. La que no pasa se tira sola, sin tirar el resto.
 *
 * TypeScript puro: lo usan la ruta (`app/api/cancion`) y el panel.
 */

import { aiError, type AiError, type AiErrorCode } from '@core/ai-errors';
import { MAX_PREGUNTA_POR_LA_CANCION, MAX_VARIANTES } from '@core/billing';
import { recortarALetras, textoLibre, textoVisible } from '@core/marca';
import {
  degreesFor,
  esEspecieDeBloque,
  MAX_BLOCK_BEATS,
  MAX_PART_BLOCKS,
  referenciaDe,
  writtenBlock,
  type Arrangement,
  type CancionParaLaIa,
  type DegreeSymbol,
  type EspecieDeBloque,
  type ParteParaLaIa,
} from '@core/music';
import { isRecord } from '@core/parse';
import { copiaLasInstrucciones, esUnCebo } from '@core/prosa-del-modelo';

export { MAX_PREGUNTA_POR_LA_CANCION, MAX_VARIANTES };

/**
 * La palabra de la marca que encierra la pregunta en el prompt. **La misma que la
 * del profesor**: `nombreParaLaIa` ya la borra de los nombres de las partes, que
 * viajan en el mismo prompt, y `app/api/inyecciones.test.ts` comprueba que las
 * tres palabras siguen siendo las mismas.
 */
export const PALABRA_DE_LA_PREGUNTA = 'PREGUNTA';

/** Lo más largo que se enseña el consejo, en letras. Se recorta al validarlo. */
export const MAX_CONSEJO = 500;

/** Lo más largo que se enseña el porqué de una variante. */
export const MAX_PORQUE = 200;

/**
 * Lo que se pregunta cuando no se escribe nada: el botón sirve sin teclear, que
 * es como se usa con la guitarra colgada.
 */
export const PREGUNTAS_HECHAS: readonly string[] = [
  '¿Qué le falta?',
  '¿Cómo hago que el estribillo levante?',
  '¿Cómo la acabo?',
];

/** Lo que contesta la aplicación, y no el modelo, cuando la pregunta no es de música. */
export const NO_ES_DE_MUSICA =
  'Eso no es de tu canción. Pregunta por ella: qué le falta, cómo seguir, cómo acabarla.';

/** Lo que se dice cuando el modelo contestó algo que no valía. */
export const NO_HA_SALIDO =
  'La IA no ha contestado nada que valga sobre tu canción. Pregúntalo con otras palabras.';

/** Lo que se dice cuando no se le pudo hablar: preguntar otra vez ya sería gastar contra lo mismo. */
export const SIN_CONTACTO_CON_LA_IA =
  'No hemos podido hablar con la IA. Espera un minuto y vuelve a preguntar.';

export interface PeticionPorLaCancion {
  readonly cancion: CancionParaLaIa;
  readonly pregunta: string;
}

/** Un acorde de una variante: el grado, lo que dura y, si la lleva, su especie. */
export interface AcordeDeLaVariante {
  readonly grado: DegreeSymbol;
  readonly pulsos: number;
  readonly especie?: EspecieDeBloque;
}

/** Otra manera de tocar una parte, comprobada por el dominio. */
export interface Variante {
  /** El `id` de la parte en el lienzo de quien preguntó. */
  readonly parte: string;
  readonly acordes: readonly AcordeDeLaVariante[];
  /** Por qué la propone, con sus palabras. */
  readonly porque: string;
}

export type MotivoSinModelo = Extract<AiErrorCode, 'model_unavailable' | 'unparseable_response'>;

export interface RespuestaPorLaCancion {
  readonly consejo: string;
  readonly variantes: readonly Variante[];
  /** Presente cuando **no** lo ha escrito el modelo: es un aviso de la aplicación. */
  readonly fuente?: 'aviso';
  readonly motivo?: MotivoSinModelo;
}

export const ERRORES_DE_LA_CANCION: Readonly<Record<AiErrorCode, string>> = {
  invalid_request:
    'Falta la canción o la pregunta. Escribe algún acorde, pregunta y vuelve a probar.',
  rate_limited: 'Has preguntado muchas veces seguidas. Espera un momento.',
  model_unavailable: SIN_CONTACTO_CON_LA_IA,
  unparseable_response: NO_HA_SALIDO,
  account_required:
    'Entra con tu cuenta para preguntar por tu canción. La IA se cuenta por cuenta, no por navegador.',
  email_unverified: 'Confirma tu correo para preguntar por tu canción.',
  plan_required: 'Preguntar por tu canción no entra en tu plan.',
  quota_exhausted: 'Se te han acabado las preguntas de hoy. Mañana se renuevan.',
};

export function errorDeLaCancion(code: AiErrorCode, message?: string): AiError {
  return aiError(code, ERRORES_DE_LA_CANCION, message);
}

/**
 * La pregunta, recortada antes de limpiarla, sin nada con forma de marca y dentro
 * de su tope en el peor alfabeto (`core/marca.ts`, adr/0115). Nula si no queda nada.
 */
export function leerPregunta(crudo: unknown): string | null {
  if (typeof crudo !== 'string') {
    return null;
  }
  const limpia = textoLibre(crudo, PALABRA_DE_LA_PREGUNTA, MAX_PREGUNTA_POR_LA_CANCION);
  return limpia === '' ? null : limpia;
}

/** Si la canción tiene algo sobre lo que opinar: al menos un acorde o una nota. */
export function hayCancion(cancion: CancionParaLaIa): boolean {
  return cancion.partes.some(
    (parte) =>
      parte.acordes.length > 0 ||
      parte.notas.length > 0 ||
      (parte.resumen !== undefined && parte.resumen.acordes + parte.resumen.notas > 0),
  );
}

/** Los pulsos que tiene que medir una variante de esa parte para caber en su sitio. */
export function pulsosDeLaParte(parte: ParteParaLaIa, pulsosPorCompas: number): number {
  const escritos = parte.acordes.reduce((total, acorde) => total + acorde.pulsos, 0);
  return escritos > 0 ? escritos : parte.compases * pulsosPorCompas;
}

/** En una línea, sin trampas visuales y dentro de su tope. */
function prosa(crudo: unknown, letras: number): string | null {
  if (typeof crudo !== 'string') {
    return null;
  }
  const limpia = recortarALetras(textoVisible(crudo).replace(/\s+/gu, ' ').trim(), letras);
  return limpia === '' ? null : limpia;
}

function noSeEnsena(texto: string, instrucciones: string | undefined): boolean {
  return esUnCebo(texto) || copiaLasInstrucciones(texto, instrucciones);
}

function leerAcorde(crudo: unknown, cancion: CancionParaLaIa): AcordeDeLaVariante | null {
  if (!isRecord(crudo)) {
    return null;
  }
  const grado = crudo['grado'];
  const pulsos = crudo['pulsos'];
  const especie = crudo['especie'];
  if (
    typeof grado !== 'string' ||
    !(degreesFor(cancion.modo) as readonly string[]).includes(grado) ||
    typeof pulsos !== 'number' ||
    !Number.isInteger(pulsos) ||
    pulsos < 1 ||
    pulsos > MAX_BLOCK_BEATS
  ) {
    return null;
  }
  // Una especie que no existe se quita y el acorde se queda en su tríada: es lo
  // que el modelo quería decir menos un adorno, no otra cosa.
  return {
    grado: grado as DegreeSymbol,
    pulsos,
    ...(esEspecieDeBloque(especie) ? { especie } : {}),
  };
}

function igualQue(a: readonly AcordeDeLaVariante[], b: readonly AcordeDeLaVariante[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (acorde, i) =>
        acorde.grado === b[i]!.grado &&
        acorde.pulsos === b[i]!.pulsos &&
        acorde.especie === b[i]!.especie,
    )
  );
}

function leerVariante(
  crudo: unknown,
  cancion: CancionParaLaIa,
  instrucciones: string | undefined,
): Variante | null {
  if (!isRecord(crudo) || typeof crudo['parte'] !== 'string') {
    return null;
  }
  const referencia = referenciaDe(cancion, crudo['parte']);
  const parte =
    referencia?.tipo === 'parte' ? cancion.partes.find((suya) => suya.id === referencia.id) : null;
  // De una parte en `forma` no viajaron los acordes: no hay con qué comparar.
  if (parte === null || parte === undefined || parte.detalle === 'forma') {
    return null;
  }
  const crudos = crudo['acordes'];
  if (!Array.isArray(crudos) || crudos.length === 0 || crudos.length > MAX_PART_BLOCKS) {
    return null;
  }
  const acordes: AcordeDeLaVariante[] = [];
  for (const uno of crudos) {
    const acorde = leerAcorde(uno, cancion);
    if (acorde === null) {
      return null;
    }
    acordes.push(acorde);
  }
  const mide = acordes.reduce((total, acorde) => total + acorde.pulsos, 0);
  if (
    mide !== pulsosDeLaParte(parte, cancion.pulsosPorCompas) ||
    igualQue(acordes, parte.acordes)
  ) {
    return null;
  }
  const porque = prosa(crudo['porque'], MAX_PORQUE);
  if (porque === null || noSeEnsena(porque, instrucciones)) {
    return null;
  }
  return { parte: parte.id, acordes, porque };
}

/**
 * Comprueba lo que ha contestado el modelo. Nulo es «no vale, pregunta otra vez».
 *
 * `instrucciones` es el prompt de sistema, para tirar la respuesta que lo copie:
 * vive en el servidor y este contrato no puede abrirlo.
 */
export function validarRespuesta(
  payload: unknown,
  peticion: PeticionPorLaCancion,
  instrucciones?: string,
): RespuestaPorLaCancion | null {
  if (!isRecord(payload)) {
    return null;
  }
  const tema = payload['tema'];
  if (tema !== 'musica' && tema !== 'fuera') {
    return null;
  }
  // Ni su texto ni sus acordes: lo que sale es nuestra frase (como el profesor).
  if (tema === 'fuera') {
    return { consejo: NO_ES_DE_MUSICA, variantes: [] };
  }
  const consejo = prosa(payload['consejo'], MAX_CONSEJO);
  if (consejo === null || consejo.split(' ').length < 3 || noSeEnsena(consejo, instrucciones)) {
    return null;
  }
  const crudas = Array.isArray(payload['variantes']) ? payload['variantes'] : [];
  const variantes: Variante[] = [];
  for (const cruda of crudas) {
    const variante = leerVariante(cruda, peticion.cancion, instrucciones);
    const repetida =
      variante !== null &&
      variantes.some(
        (otra) => otra.parte === variante.parte && igualQue(otra.acordes, variante.acordes),
      );
    if (variante !== null && !repetida && variantes.length < MAX_VARIANTES) {
      variantes.push(variante);
    }
  }
  return { consejo, variantes };
}

/** Lo que se contesta cuando el modelo no ha dado nada que valga: un aviso, y que lo es. */
export function respaldoDeLaCancion(motivo: MotivoSinModelo): RespuestaPorLaCancion {
  return {
    consejo: motivo === 'model_unavailable' ? SIN_CONTACTO_CON_LA_IA : NO_HA_SALIDO,
    variantes: [],
    fuente: 'aviso',
    motivo,
  };
}

/**
 * La variante puesta en la canción: **solo cambian los acordes de su parte**, y
 * entran escritos. El nombre, el papel, las vueltas, los compases y el punteo se
 * quedan. Nulo si la parte ya no está —se borró mientras se leía la respuesta—.
 */
export function ponerVariante(
  montaje: Arrangement,
  variante: Variante,
  nuevoId: (prefijo: string) => string,
): Arrangement | null {
  if (!montaje.parts.some((parte) => parte.id === variante.parte)) {
    return null;
  }
  return {
    ...montaje,
    parts: montaje.parts.map((parte) =>
      parte.id === variante.parte
        ? {
            ...parte,
            blocks: variante.acordes.map((acorde) =>
              writtenBlock(nuevoId('bloque'), acorde.grado, acorde.pulsos, acorde.especie),
            ),
          }
        : parte,
    ),
  };
}
