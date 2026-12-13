/**
 * Qué modelo hay puesto, en un solo sitio.
 *
 * Lo leían las dos rutas de IA por su cuenta, cada una con su `?? 'claude-opus-5'`.
 * Ahora lo lee esto, porque el modelo dejó de ser un detalle de cada ruta: **de su
 * precio salen los cupos de todos los planes** (`core/billing/cost.ts`). Dos
 * lecturas con dos valores por defecto distintos serían dos aplicaciones cobrando
 * cosas distintas.
 *
 * Y desde que hay un modelo de casa —Ollama en un contenedor— aquí no se decide
 * solo cuál, sino **quién**: la API de Anthropic, la de OpenAI, el modelo local o
 * nadie. Es la
 * misma forma que el cobrador y el correo, que también son puertos con más de una
 * implementación y un «no hay ninguna» que no rompe la aplicación.
 */

import { DEFAULT_AI_MODEL } from '@core/billing';

/**
 * El modelo de casa por defecto.
 *
 * `qwen3:8b` porque de su tamaño es el que mejor respeta un esquema JSON
 * estricto, que es lo único que se le pide aquí: las tres rutas constriñen la
 * salida a un esquema y validan lo que vuelve contra el dominio. Ocupa unos 5 GB
 * en cuatro bits, así que entra entero en una gráfica de 8 GB.
 */
const DEFAULT_LOCAL_MODEL = 'qwen3:8b';

/**
 * El modelo de OpenAI por defecto.
 *
 * `gpt-6.1-sol` porque cuesta lo mismo que el de Anthropic por defecto —dos y diez
 * por millón, como Sonnet 5.5— y entonces **los cupos de los planes no cambian**
 * al pasar de una clave a otra. Uno más barato daría cupos más grandes que no se
 * sostienen el día que se vuelva a Anthropic (adr/0126).
 */
const DEFAULT_OPENAI_MODEL = 'gpt-6.1-sol';

/** Quién contesta. */
export type ModelProvider = 'anthropic' | 'openai' | 'local' | 'ninguno';

/** Una variable de entorno vacía es una variable que no está. */
function entorno(nombre: string): string | undefined {
  const valor = process.env[nombre];
  return valor === undefined || valor === '' ? undefined : valor;
}

/** Si hay clave para hablar con la API de Anthropic. */
function hasModelKey(): boolean {
  return entorno('ANTHROPIC_API_KEY') !== undefined;
}

/** La clave de OpenAI, si la hay. La lee solo `openai-model.ts`, en el servidor. */
export function openAiKey(): string | undefined {
  return entorno('OPENAI_API_KEY');
}

/** Cómo contesta el profesor: eligiendo piezas comprobadas, o escribiendo él. */
export type ModoDelProfesor = 'verificado' | 'libre';

/**
 * El modo del profesor. **Verificado si no se dice otra cosa** (adr/0127): el
 * modelo elige del menú y la aplicación escribe, así que no puede inventar teoría.
 * `PROFESOR_MODO=libre` vuelve al texto libre comprobado a posteriori, que explica
 * mejor y no lo garantiza: está para comparar.
 */
export function modoDelProfesor(): ModoDelProfesor {
  return entorno('PROFESOR_MODO') === 'libre' ? 'libre' : 'verificado';
}

/**
 * Dónde está la API de OpenAI, sin la barra final: la de OpenAI si no se dice otra.
 *
 * Se puede cambiar porque **la misma API la hablan otros**: un proxy, Azure, o el
 * propio Ollama en `/v1`, que es como se prueba esta rama entera sin pagar —el
 * cuerpo, el esquema estricto y la vuelta atrás— contra un servidor de verdad. La
 * barra se quita aquí por lo mismo que en `localModelUrl`.
 */
export function openAiBaseUrl(): string {
  return (entorno('OPENAI_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
}

/**
 * Dónde escucha el Ollama de casa, sin la barra final.
 *
 * La barra se quita aquí y no en quien lo usa porque el error que provoca
 * —`//api/chat`— sale como un 404 del propio Ollama, que no se parece en nada a
 * «te has dejado una barra en el `.env`».
 */
export function localModelUrl(): string | undefined {
  const url = entorno('OLLAMA_URL');
  return url === undefined ? undefined : url.replace(/\/+$/, '');
}

/**
 * Quién contesta hoy.
 *
 * **La clave gana al modelo local**, y a propósito: `OLLAMA_URL` es una variable
 * que se pone para probar y se olvida puesta. Si ganara ella, un despliegue con
 * las dos configuradas serviría en silencio respuestas de un modelo de ocho mil
 * millones de parámetros a quien ha pagado un plan. Para probar en local se
 * quita la clave, que es lo explícito.
 *
 * **Y con las dos claves gana la de Anthropic**, que es con la que están medidos
 * los exámenes y escritas las decisiones de coste. La de OpenAI se usa cuando es
 * la única puesta: para probar con ella basta con vaciar la otra (adr/0126).
 */
export function modelProvider(): ModelProvider {
  if (hasModelKey()) {
    return 'anthropic';
  }
  if (openAiKey() !== undefined) {
    return 'openai';
  }
  return localModelUrl() === undefined ? 'ninguno' : 'local';
}

/**
 * El identificador del modelo que va a contestar.
 *
 * Depende del proveedor porque **de aquí salen los cupos**: `entitlements.ts` lo
 * guarda en la cuenta y `core/billing/cost.ts` le busca precio. Un modelo local
 * no figura en la tabla de precios, así que se cobra al precio del más caro
 * conocido y los cupos salen pequeños. Es lo que hay que hacer: el cupo defiende
 * de un gasto, y suponer cero gasto sería dividir entre cero.
 */
export function configuredModel(): string {
  const proveedor = modelProvider();
  if (proveedor === 'local') {
    return entorno('OLLAMA_MODEL') ?? DEFAULT_LOCAL_MODEL;
  }
  if (proveedor === 'openai') {
    return entorno('OPENAI_MODEL') ?? DEFAULT_OPENAI_MODEL;
  }
  return entorno('ANTHROPIC_MODEL') ?? DEFAULT_AI_MODEL;
}
