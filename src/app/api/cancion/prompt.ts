import { TOKEN_BUDGETS } from '@core/billing';
import { entreMarcas } from '@core/marca';
import { cancionEnTexto, degreesFor, keyChordTable } from '@core/music';
import { isRecord } from '@core/parse';
import {
  cabeLoAnterior,
  hayCancion,
  leerLoAnterior,
  leerPregunta,
  PALABRA_DE_LA_PREGUNTA,
  respaldoDeLaCancion,
  validarRespuesta,
  type PeticionPorLaCancion,
  type RespuestaPorLaCancion,
} from '@features/salidas/pregunta-por-la-cancion';
import type { PreguntaAlModelo } from '@server/ai-intentos';
import { leerCancionParaLaIa } from '@server/cancion-para-la-ia';
import { SIN_IA } from '@server/fake-model';
import {
  AHORA_PREGUNTA,
  ANTES_DE_ESO_PREGUNTO,
  ANTES_DE_LO_ANTERIOR,
  CANCION_SYSTEM_PROMPT,
  cancionSchema,
  PUSO_ALGO,
  RECORDATORIO_DE_LA_CANCION,
} from '@server/prompts';

/**
 * Lo que «Pregúntale por tu canción» le pregunta al modelo, fuera de la ruta por
 * lo mismo que el del profesor: para poder medirlo y examinarlo sin arrastrar
 * `next/server`, la sesión y las puertas del cupo (adr/0208).
 */

/**
 * La petición, leída sin creerse nada: la canción pasa por el lector estricto del
 * servidor (`leerCancionParaLaIa`) y la pregunta por el del contrato. Nula si falta
 * cualquiera de las dos o la canción está vacía: no hay nada sobre lo que opinar.
 */
export function leerPeticion(body: unknown): PeticionPorLaCancion | null {
  if (!isRecord(body)) {
    return null;
  }
  const cancion = leerCancionParaLaIa(body['cancion']);
  const pregunta = leerPregunta(body['pregunta']);
  if (cancion === null || pregunta === null || !hayCancion(cancion)) {
    return null;
  }
  // Lo anterior que no vale, o que no cabe con esa canción, se deja fuera y la
  // pregunta sigue: es contexto, no la petición. El navegador ya no lo manda si no
  // cabe; aquí se vuelve a mirar porque el gasto no se fía de él.
  const anterior = cabeLoAnterior(cancion) ? leerLoAnterior(body['anterior']) : null;
  return { cancion, pregunta, ...(anterior === null ? {} : { anterior }) };
}

/** La vez anterior, entre las marcas de la pregunta: es texto que vuelve del navegador. */
function loAnteriorEnTexto(
  anterior: NonNullable<PeticionPorLaCancion['anterior']>,
  clave?: () => string,
): string[] {
  return [
    ANTES_DE_LO_ANTERIOR,
    entreMarcas(
      // Lo de dos veces atrás, solo la pregunta (adr/0264): da el hilo.
      `${anterior.antes === undefined ? '' : `${ANTES_DE_ESO_PREGUNTO} ${anterior.antes}\n`}Preguntó: ${anterior.pregunta}\nLe contestaste: ${anterior.consejo}`,
      PALABRA_DE_LA_PREGUNTA,
      clave,
    ),
    ...(anterior.puso ? [PUSO_ALGO] : []),
    AHORA_PREGUNTA,
  ];
}

/**
 * El prompt: los grados válidos y la tabla de acordes de la tonalidad —para que
 * nombre los acordes como los pinta la aplicación—, la canción en símbolos con su
 * leyenda y sus nombres entre marcas, y la pregunta entre las suyas, al final. Si
 * la conversación viene de antes, la vez anterior va justo delante (adr/0213).
 */
export function promptDeLaCancion(
  peticion: PeticionPorLaCancion,
  /** De dónde sale la clave de las marcas: al azar, salvo en las pruebas. */
  clave?: () => string,
): string {
  const { cancion, pregunta, anterior } = peticion;
  return [
    `Grados válidos: ${degreesFor(cancion.modo).join(', ')}.`,
    keyChordTable({ tonic: cancion.tonica, mode: cancion.modo }),
    cancionEnTexto(cancion, clave),
    ...(anterior === undefined ? [] : loAnteriorEnTexto(anterior, clave)),
    entreMarcas(pregunta, PALABRA_DE_LA_PREGUNTA, clave),
    RECORDATORIO_DE_LA_CANCION,
  ].join('\n');
}

/** Lo que se contesta sin clave: dice que no hay modelo, con la marca de siempre delante. */
export function sinClave(): unknown {
  return {
    tema: 'musica',
    consejo: `${SIN_IA}: aquí no hay modelo conectado, así que nadie ha leído tu canción. Pon ANTHROPIC_API_KEY u OPENAI_API_KEY y vuelve a preguntar.`,
    variantes: [],
    cambios: [],
  };
}

export const CANCION: PreguntaAlModelo<PeticionPorLaCancion, RespuestaPorLaCancion> = {
  prompt: (peticion) => promptDeLaCancion(peticion),
  system: CANCION_SYSTEM_PROMPT,
  schema: (peticion) =>
    cancionSchema(peticion.cancion.partes.length, degreesFor(peticion.cancion.modo)),
  maxTokens: TOKEN_BUDGETS.cancion.output,
  sinClave,
  validar: (payload, peticion) => validarRespuesta(payload, peticion, CANCION_SYSTEM_PROMPT),
  respaldo: (_, fallo) => respaldoDeLaCancion(fallo),
};
