import {
  degreesFor,
  findTheory,
  keyChordTable,
  pitchClassFromName,
  theoryReference,
} from '@core/music';
import { TOKEN_BUDGETS } from '@core/billing';
import {
  piezasDelProfesor,
  preguntaEntreMarcas,
  respaldoDelProfesor,
  validarSeleccion,
  topicOf,
  validateTeacherAnswer,
  type TeacherAnswer,
  type TeacherRequest,
} from '@features/learn/teacher-contract';
import type { PreguntaAlModelo } from '@server/ai-intentos';
import { respuestaSinIA } from '@server/fake-model';
import {
  ANSWER_SCHEMA,
  CABECERA_DE_TEORIA,
  cabeceraDePrompt,
  lineaDeEscala,
  lineaDeTema,
  RECORDATORIO_DE_LA_PREGUNTA,
  seleccionSchema,
  TEACHER_SELECCION_SYSTEM_PROMPT,
  TEACHER_SYSTEM_PROMPT,
} from '@server/prompts';
import { modoDelProfesor } from '@server/ai-model';

/**
 * El prompt del profesor, fuera de la ruta.
 *
 * Estaba dentro de `route.ts`, y de ahí no se podía sacar sin arrastrar
 * `next/server`, el limitador y las puertas del cupo. Lo necesita **otro sitio que
 * no es la ruta**: `scripts/examen-del-profesor.ts`, que le pregunta al modelo de
 * casa por el mismo camino que la aplicación. Un examen con su propio prompt
 * mediría otro programa.
 *
 * Lleva siempre **los acordes de la tonalidad con su papel**, y cuando la pregunta
 * casa con algo del glosario, **esa teoría resuelta en la tonalidad**: hasta
 * entonces el modelo tenía los símbolos de grado y lo demás lo sacaba de memoria
 * (`core/music/glossary.ts`, adr/0076).
 */
export function promptDelProfesor(
  request: TeacherRequest,
  /** De dónde sale la clave de la marca: al azar, salvo en las pruebas. */
  clave?: () => string,
): string {
  const key = { tonic: pitchClassFromName(request.key.tonic), mode: request.key.mode };
  const lines = cabeceraDePrompt(request.key, degreesFor(request.key.mode));
  lines.push(keyChordTable(key));

  if (request.scale !== undefined) {
    lines.push(lineaDeEscala(request.scale));
  }
  // El título sale del temario, no de lo que mande el cliente.
  const topic = topicOf(request);
  if (topic !== undefined) {
    lines.push(lineaDeTema(topic));
  }

  // Sin nada que case no va ni la cabecera: una referencia que no viene a cuento
  // es ruido que el modelo intenta usar.
  const teoria = findTheory(request.question);
  if (teoria.length > 0) {
    lines.push(CABECERA_DE_TEORIA, ...teoria.map((entry) => `- ${theoryReference(entry, key)}`));
  }

  // La pregunta va marcada y al final: es uno de los dos textos libres que entran
  // al modelo —el otro son las directrices de una salida— y el prompt de sistema
  // dice que lo de dentro de las marcas es un dato. **La marca lleva una clave
  // nueva en cada petición**, que quien escribe no ve y no puede escribir para
  // cerrar el bloque antes de tiempo (adr/0115).
  lines.push(preguntaEntreMarcas(request.question, clave));
  // Y detrás, que es un dato: es lo último que lee antes de contestar.
  lines.push(RECORDATORIO_DE_LA_PREGUNTA);
  return lines.join('\n');
}

/**
 * Lo que el profesor le pregunta al modelo y cómo comprueba lo que vuelve.
 *
 * Aquí y no en `route.ts` por lo mismo que el prompt: el examen del profesor lo usa
 * tal cual, y la ruta lo extiende con lo que es de HTTP —el limitador, la puerta y
 * cómo se lee el cuerpo—.
 *
 * `max_tokens` sale de `TOKEN_BUDGETS`, en el dominio, y no de un número escrito
 * aquí. Es el mismo número con el que se calculan los cupos, así que el peor caso
 * que supone la aritmética **es** el tope que impone el servidor.
 */
export const PROFESOR: PreguntaAlModelo<TeacherRequest, TeacherAnswer> = {
  prompt: (peticion) => promptDelProfesor(peticion),
  system: TEACHER_SYSTEM_PROMPT,
  schema: () => ANSWER_SCHEMA,
  maxTokens: TOKEN_BUDGETS.profesor.output,
  sinClave: respuestaSinIA,
  // Con las instrucciones, para tirar la respuesta que las copie: viven aquí, en
  // el servidor, y el contrato no puede abrirlas.
  validar: (payload, peticion) => validateTeacherAnswer(payload, peticion, TEACHER_SYSTEM_PROMPT),
  respaldo: respaldoDelProfesor,
};

/**
 * El prompt del profesor verificado: la tonalidad, el menú numerado de piezas
 * comprobadas y la pregunta entre marcas (adr/0127).
 *
 * El menú lleva el texto entero de cada pieza y no solo su título: el modelo tiene
 * que saber qué dice cada una para elegir la que contesta. Es lo que va a leer
 * quien pregunta, palabra por palabra.
 */
export function promptDeSeleccion(
  request: TeacherRequest,
  /** De dónde sale la clave de la marca: al azar, salvo en las pruebas. */
  clave?: () => string,
): string {
  const lines = cabeceraDePrompt(request.key, degreesFor(request.key.mode));
  lines.push('Menú:');
  piezasDelProfesor(request).forEach((pieza, i) => lines.push(`${i + 1}. ${pieza.texto}`));
  lines.push(preguntaEntreMarcas(request.question, clave));
  lines.push(RECORDATORIO_DE_LA_PREGUNTA);
  return lines.join('\n');
}

/**
 * El profesor verificado: el modelo elige del menú y la aplicación escribe la
 * respuesta con lo elegido (adr/0127). Sin modelo, elige el dominio la primera
 * pieza —la que más casa— y lo dice (`sinIA`).
 */
export const PROFESOR_VERIFICADO: PreguntaAlModelo<TeacherRequest, TeacherAnswer> = {
  prompt: (peticion) => promptDeSeleccion(peticion),
  system: TEACHER_SELECCION_SYSTEM_PROMPT,
  schema: (peticion) =>
    seleccionSchema(piezasDelProfesor(peticion).length, degreesFor(peticion.key.mode)),
  maxTokens: TOKEN_BUDGETS.profesor.output,
  sinClave: () => ({ tema: 'musica', piezas: [1], sinIA: true }),
  validar: validarSeleccion,
  respaldo: respaldoDelProfesor,
};

/** El profesor que toca según el entorno: verificado salvo `PROFESOR_MODO=libre`. */
export function profesor(): PreguntaAlModelo<TeacherRequest, TeacherAnswer> {
  return modoDelProfesor() === 'libre' ? PROFESOR : PROFESOR_VERIFICADO;
}
