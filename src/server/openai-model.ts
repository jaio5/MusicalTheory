/**
 * La API de OpenAI, para cuando la clave puesta es la suya (adr/0126).
 *
 * **Sin SDK**, como el modelo de casa: la API habla JSON por HTTP y `fetch` está
 * en el runtime. Meter el SDK sería una versión más que mantener y un segundo
 * fichero que importa un cliente con clave; así el de Anthropic sigue siendo el
 * único SDK de IA del proyecto (`ask-model.ts`).
 *
 * Traduce lo que `ask-model.ts` decidió para Anthropic, y por los mismos motivos:
 * pensar lo mínimo que acepte el modelo, el tope que sale de los cupos más la
 * reserva para pensar, la salida atada a un esquema, treinta segundos de espera,
 * ningún reintento por debajo de la ruta y cada llamada contada en el gasto.
 */

import { modeloDe, reservaParaPensar, type UsoDelModelo } from '@core/billing';

import { openAiBaseUrl } from './ai-model';
import { RespuestaTruncada } from './respuesta-truncada';

/** El mismo que el de la API de Anthropic, y por lo mismo (`ask-model.ts`). */
const TIEMPO_MAXIMO_MS = 30_000;

export interface PeticionOpenAI {
  readonly prompt: string;
  readonly system: string;
  readonly schema: Record<string, unknown>;
  /** El tope de la respuesta, sin la reserva para pensar: la suma esto. */
  readonly maxTokens: number;
  readonly model: string;
}

/**
 * Cuánto se le deja razonar, o nada si el modelo no razona.
 *
 * Sale de la misma tabla que los cupos (`core/billing/cost.ts`): mandar
 * `reasoning_effort` a un modelo que no razona es un 400, y mandarle `none` a uno
 * que no lo admite, también. Es el mismo fallo que se tuvo con Haiku y `effort`.
 */
function razonamiento(model: string): { readonly reasoning_effort?: 'none' | 'low' } {
  const modelo = modeloDe(model);
  if (!modelo.esfuerzo) {
    return {};
  }
  return { reasoning_effort: modelo.pensamiento === 'se-apaga' ? 'none' : 'low' };
}

/**
 * El esquema como lo pide el modo estricto de OpenAI: **todas las propiedades
 * obligatorias**, y las que no lo eran, con `null` como valor posible.
 *
 * Es la forma que da su documentación para un campo opcional («Structured
 * Outputs», «Supported schemas»), y lo que permite el modo estricto con el
 * `example` del profesor, que es opcional. Sin estricto el esquema solo guía: un
 * modelo pequeño se salía de él —un `tema` que no estaba en el enumerado, un
 * campo de menos— y la respuesta se tiraba entera. Con él la generación queda
 * atada, como en la API de Anthropic.
 *
 * Un `null` donde iba lo opcional es lo mismo que no traerlo: el validador de la
 * ruta solo lee el campo si es un objeto.
 */
export function esquemaEstricto(esquema: unknown): unknown {
  if (Array.isArray(esquema)) {
    return esquema.map(esquemaEstricto);
  }
  if (typeof esquema !== 'object' || esquema === null) {
    return esquema;
  }
  const nodo = Object.fromEntries(
    Object.entries(esquema).map(([clave, valor]) => [clave, esquemaEstricto(valor)]),
  );
  const propiedades = nodo['properties'] as Record<string, Record<string, unknown>> | undefined;
  if (propiedades === undefined) {
    return nodo;
  }
  const obligatorias = new Set((nodo['required'] as string[] | undefined) ?? []);
  const todas = Object.keys(propiedades);
  return {
    ...nodo,
    properties: Object.fromEntries(
      todas.map((clave) => [
        clave,
        obligatorias.has(clave) ? propiedades[clave] : admiteNulo(propiedades[clave]!),
      ]),
    ),
    required: todas,
    additionalProperties: false,
  };
}

/** Un campo que puede venir `null`, que es como el modo estricto dice «opcional». */
function admiteNulo(propiedad: Record<string, unknown>): Record<string, unknown> {
  const tipo = propiedad['type'];
  return { ...propiedad, type: [...(Array.isArray(tipo) ? tipo : [tipo]), 'null'] };
}

/**
 * Cuánto se ha tenido que rebajar lo que se pide, porque la API lo rechazó.
 *
 * El formato baja en tres escalones, medidos contra la API: **estricto**, que es
 * lo que se quiere; **guía**, el mismo esquema sin atar, para un modelo que no
 * admite el estricto; y **JSON** a secas con el esquema escrito en las
 * instrucciones, porque `gpt-3.5-turbo` rechaza `json_schema` en cualquier forma
 * («not supported with this model») y sí admite `json_object`.
 */
export interface Rebaja {
  readonly sinRazonamiento: boolean;
  readonly formato: 'estricto' | 'guia' | 'json';
}

const SIN_REBAJA: Rebaja = { sinRazonamiento: false, formato: 'estricto' };

/** El formato de la respuesta en cada escalón. */
function formatoDe(peticion: PeticionOpenAI, formato: Rebaja['formato']): Record<string, unknown> {
  if (formato === 'json') {
    return { type: 'json_object' };
  }
  const estricto = formato === 'estricto';
  return {
    type: 'json_schema',
    json_schema: {
      name: 'respuesta',
      schema: estricto ? esquemaEstricto(peticion.schema) : peticion.schema,
      strict: estricto,
    },
  };
}

/**
 * El cuerpo de `POST /v1/chat/completions`.
 *
 * - **`max_completion_tokens`** y no `max_tokens`: los modelos que razonan
 *   rechazan el segundo, y en el primero el razonamiento cuenta dentro, igual
 *   que el pensamiento en Anthropic. Por eso lleva la reserva.
 * - **`strict: true`**, con el esquema traducido (`esquemaEstricto`), mientras la
 *   API no lo rechace (`Rebaja`). En el último escalón el esquema va escrito en
 *   las instrucciones: es la única forma de que lo vea, y `json_object` exige que
 *   la palabra JSON esté en los mensajes.
 */
export function cuerpoOpenAI(
  peticion: PeticionOpenAI,
  rebaja: Rebaja = SIN_REBAJA,
): Record<string, unknown> {
  const sistema =
    rebaja.formato === 'json'
      ? `${peticion.system}\n\nContesta solo con un objeto JSON que cumpla este esquema: ${JSON.stringify(peticion.schema)}`
      : peticion.system;
  return {
    model: peticion.model,
    max_completion_tokens: peticion.maxTokens + reservaParaPensar(peticion.model),
    ...(rebaja.sinRazonamiento ? {} : razonamiento(peticion.model)),
    response_format: formatoDe(peticion, rebaja.formato),
    messages: [
      { role: 'developer', content: sistema },
      { role: 'user', content: peticion.prompt },
    ],
  };
}

/** El escalón siguiente para lo rechazado, o nulo si ya no hay a dónde bajar. */
export function rebajar(rebaja: Rebaja, rechazado: ParametroQueSePuedeSoltar): Rebaja | null {
  if (rechazado === 'reasoning_effort') {
    return rebaja.sinRazonamiento ? null : { ...rebaja, sinRazonamiento: true };
  }
  const siguiente = { estricto: 'guia', guia: 'json', json: null } as const;
  const formato = siguiente[rebaja.formato];
  return formato === null ? null : { ...rebaja, formato };
}

/**
 * Lo que se puede dejar de mandar si la API lo rechaza, sin dejar de preguntar.
 *
 * **Para que una decisión de calidad no tumbe la pregunta.** El modo estricto y
 * el esfuerzo de razonamiento están comprobados contra la documentación, no contra
 * cada modelo: si uno no los admite contesta 400 diciendo qué parámetro, y sin
 * esto todas sus preguntas acabarían en el respaldo. Un 400 no genera nada y no
 * se cobra, así que repetir sin ese parámetro cuesta lo mismo que la pregunta.
 */
const LO_QUE_SE_PUEDE_SOLTAR = ['response_format', 'reasoning_effort'] as const;
type ParametroQueSePuedeSoltar = (typeof LO_QUE_SE_PUEDE_SOLTAR)[number];

/** El parámetro que dice el error de la API, si es uno de los que se pueden soltar. */
export function parametroRechazado(texto: string): ParametroQueSePuedeSoltar | null {
  let error: { param?: unknown; message?: unknown } | undefined;
  try {
    error = (JSON.parse(texto) as { error?: { param?: unknown; message?: unknown } } | null)?.error;
  } catch {
    return null;
  }
  // `response_format.json_schema.schema`, o el nombre a secas.
  const raiz = typeof error?.param === 'string' ? error.param.split('.')[0] : undefined;
  const porParam = LO_QUE_SE_PUEDE_SOLTAR.find((nombre) => nombre === raiz);
  if (porParam !== undefined) {
    return porParam;
  }
  // **Y si no lo dice en `param`, en el mensaje.** Probado contra la API: a un
  // modelo que no razona, `reasoning_effort` le da «Unrecognized request argument
  // supplied: reasoning_effort» con `param: null`, y leyendo solo `param` la
  // pregunta acababa en el respaldo en vez de repetirse sin él.
  const mensaje = typeof error?.message === 'string' ? error.message : '';
  return LO_QUE_SE_PUEDE_SOLTAR.find((nombre) => mensaje.includes(nombre)) ?? null;
}

/** Los tokens que dice la respuesta, o nulo si no lo dice: el peor caso. */
function usoDe(datos: unknown): UsoDelModelo | null {
  const usage = (datos as { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } })
    .usage;
  const entrada = usage?.prompt_tokens;
  const salida = usage?.completion_tokens;
  return typeof entrada === 'number' && typeof salida === 'number' ? { entrada, salida } : null;
}

/**
 * Lo que conteste, ya interpretado. Nulo si no trae texto o no es JSON.
 *
 * Lanza con una negativa y con una respuesta cortada por el tope, igual que la
 * rama de Anthropic: quien llama tiene que distinguirlas de «ha contestado algo
 * que no vale».
 */
export function leerRespuestaOpenAI(datos: unknown): unknown {
  const eleccion = (datos as { choices?: unknown[] } | null)?.choices?.[0] as
    | {
        finish_reason?: unknown;
        message?: { content?: unknown; refusal?: unknown };
      }
    | undefined;

  if (typeof eleccion?.message?.refusal === 'string') {
    throw new Error('refusal');
  }
  if (eleccion?.finish_reason === 'length') {
    throw new RespuestaTruncada();
  }

  const contenido = eleccion?.message?.content;
  if (typeof contenido !== 'string' || contenido === '') {
    return null;
  }
  try {
    return JSON.parse(contenido) as unknown;
  } catch {
    return null;
  }
}

/**
 * Le pregunta a OpenAI.
 *
 * Cuenta lo gastado **antes** de mirar cómo ha acabado, como la rama de
 * Anthropic: una negativa o una respuesta cortada también se cobran. Un error con
 * estado —un 400, un 429— no ha generado nada y no cobra; sin estado —tiempo
 * agotado, red cortada— pudo haber trabajado, y se cuenta como el peor caso.
 */
export async function askOpenAI(
  peticion: PeticionOpenAI,
  clave: string,
  alUsar: (uso: UsoDelModelo | null) => void = () => {},
): Promise<unknown> {
  let rebaja = SIN_REBAJA;
  // Como mucho un escalón por rechazo —uno del razonamiento y dos del formato—, y
  // luego la de verdad.
  for (;;) {
    let respuesta: Response;
    try {
      respuesta = await fetch(`${openAiBaseUrl()}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clave}` },
        body: JSON.stringify(cuerpoOpenAI(peticion, rebaja)),
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      });
    } catch (error) {
      alUsar(null);
      throw error;
    }

    if (!respuesta.ok) {
      alUsar({ entrada: 0, salida: 0 });
      // El texto dice qué ha pasado —modelo que no existe, clave sin saldo— y se
      // queda en el registro del servidor. Al cliente le llega el 502 de siempre.
      const texto = await respuesta.text();
      const rechazado = respuesta.status === 400 ? parametroRechazado(texto) : null;
      const siguiente = rechazado === null ? null : rebajar(rebaja, rechazado);
      if (siguiente !== null) {
        // En el registro, porque es una decisión que no se está cumpliendo y hay
        // que ir a mirar el modelo: no el texto de la pregunta.
        console.warn(
          `[ia] openai rechaza ${rechazado as string} con ${peticion.model}; se pregunta con menos`,
        );
        rebaja = siguiente;
        continue;
      }
      throw new Error(`openai ${respuesta.status}: ${texto}`);
    }

    const datos: unknown = await respuesta.json();
    alUsar(usoDe(datos));
    return leerRespuestaOpenAI(datos);
  }
}
