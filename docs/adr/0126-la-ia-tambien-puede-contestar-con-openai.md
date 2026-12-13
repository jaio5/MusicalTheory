# ADR 0126 — La IA también puede contestar con la API de OpenAI

Fecha: 2026-10-14 · Estado: aceptada · Completa:
[ADR 0014](./0014-un-modelo-de-casa-para-probar.md) y
[ADR 0103](./0103-los-modelos-vigentes-y-el-de-por-defecto.md)

## Contexto

Quien contestaba a las preguntas era la API de Anthropic o, sin clave, el Ollama de
casa. Faltaba poder servir con la API de OpenAI: una segunda fuente por si la primera
falla o se encarece, sin tocar rutas, cupos ni pantallas.

Había que decidir tres cosas: cómo se habla con OpenAI, quién gana cuando hay más de
una clave y qué modelo se usa por defecto. La tercera pesa más de lo que parece,
porque los cupos de los planes salen del precio del modelo
([ADR 0067](./0067-el-cupo-se-cuenta-en-preguntas.md)).

## Decisión

**`modelProvider()` devuelve `'anthropic' | 'openai' | 'local' | 'ninguno'`, en este
orden de prioridad: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OLLAMA_URL`, ninguno.**

1. **Sin SDK.** `server/openai-model.ts` hace un `fetch` a `/v1/chat/completions`,
   como `local-model.ts` con Ollama. Tope de 30 s y sin reintentos propios.
2. **Mismas reglas de gasto que Anthropic.** Cuenta con `alUsar`: un error con estado
   cuenta cero, y una llamada sin respuesta cuenta el peor caso. Una negativa del
   modelo es `Error('refusal')` y `finish_reason: 'length'` es `RespuestaTruncada`.
3. **El tope y el pensamiento salen de la tabla.** `max_completion_tokens` es el tope
   del presupuesto más una reserva para pensar; `reasoning_effort` es `low`, `none` o
   no se manda según lo que diga `MODEL_PRICES` (`core/billing/cost.ts`).
4. **`response_format` con `json_schema` y `strict: true`**, con el esquema
   traducido por `esquemaEstricto`. El modo estricto exige todas las propiedades
   obligatorias y `additionalProperties: false`; las que el esquema tenía como
   opcionales (el `example` del profesor) pasan a obligatorias y admiten `null`,
   que es como OpenAI documenta lo opcional en «Structured Outputs → Supported
   schemas». Un `null` donde iba lo opcional es lo mismo que no traerlo: el
   validador de la ruta solo lee el campo si es un objeto. `minItems`, `maxItems`
   y `enum` se conservan, porque el modo estricto los admite.
   **Si la API lo rechaza, se vuelve atrás.** El estricto y el esfuerzo están
   comprobados contra la documentación, no contra cada modelo. Con un 400 que
   rechace `response_format…` o `reasoning_effort` (`parametroRechazado`) se repite
   la pregunta con menos, con un `console.warn` en el registro. El esfuerzo se
   suelta de una vez; el formato baja **tres escalones** (`Rebaja`, `rebajar`,
   `formatoDe`): estricto, esquema que guía (`strict: false`, el esquema tal cual) y
   `json_object` con el esquema escrito en las instrucciones, porque
   `gpt-3.5-turbo` rechaza `json_schema` en cualquier forma. **Qué ha rechazado se
   lee en `error.param` y, si ahí no está, en el mensaje**: a un modelo que no
   razona, la API le contesta «Unrecognized request argument supplied:
   reasoning_effort» con `param: null`, y leyendo solo `param` la vuelta atrás
   fallaba. Probado contra la API real: `gpt-3.5-turbo` baja los tres escalones y
   contesta el modelo, `gpt-4.1-mini` baja uno y `gpt-6-luna` ninguno. Un 400 no
   cobra.
5. **`OPENAI_MODEL`, por defecto `gpt-6.1-sol`**, que cuesta 2 y 10 dólares por millón,
   como Sonnet 5.5: **los cupos no cambian al cambiar de clave.** Precio comprobado en
   developers.openai.com/api/docs el 14 de octubre de 2026.
6. **`OPENAI_BASE_URL`** (`openAiBaseUrl()`, por defecto `https://api.openai.com/v1`,
   sin barra final): la llamada va a `${openAiBaseUrl()}/chat/completions`. Vale para
   un proxy, para Azure y para el Ollama de casa en `/v1`, con el que se ha probado
   la rama de punta a punta (`docs/MEDIR.md`).

## Consecuencias

- `MODEL_PRICES` gana `gpt-6.1-sol` (pensamiento `siempre`, esfuerzo sí). **Un
  `OPENAI_MODEL` que no esté en la tabla se cobra como el peor caso**, igual que con
  `ANTHROPIC_MODEL`.
- También gana `gpt-6-luna` (0,10 y 0,50; pensamiento `se-apaga`, que en OpenAI es
  `reasoning_effort: 'none'`). Cuesta décimas de micro-dólar por token, así que los
  costes se redondean **hacia arriba** a micro-dólares enteros (`aMicros`): la
  columna del gasto es `bigint`, y el error, de menos de una millonésima por
  llamada, va del lado caro. Se descartó cambiar la unidad de toda la tabla a
  nano-dólares: tocaba cada precio, cada cupo y la base para ganar una precisión
  que el redondeo no pierde.
- **Con las dos claves puestas gana Anthropic**, sin avisar. Para probar OpenAI se
  vacía la otra.
- La política de privacidad nombra a OpenAI cuando es quien contesta. Ese texto y la
  rama entera están sin ejecutar ni revisar: están en `PARA-PUBLICAR.md`.

## Alternativas descartadas

**El SDK oficial `openai`.** Una dependencia más y un segundo cliente que lleva la
clave. Un `fetch` basta, como con Ollama, y deja el control de tiempos y reintentos
donde ya está.

**Que OpenAI gane a Anthropic con las dos puestas, o una variable `IA_PROVEEDOR`.**
Los exámenes ([ADR 0112](./0112-los-examenes-de-la-ia-van-contra-la-api-solo-con-api.md)) y
las decisiones de coste están medidos con Anthropic. Una variable más es otra cosa
que se olvida puesta; vaciar la otra clave es explícito.

**La Responses API.** No hay herramientas ni estado que la justifiquen: Chat
Completions basta.

**`strict: true` tal cual, con el esquema de Anthropic.** Da 400 porque el `example`
del profesor es opcional y el modo estricto exige todas las propiedades como
obligatorias. Se descartó la salida fácil, `strict: false`, que es lo que llevaba
esta decisión al principio: sin estricto el esquema solo guía, y un modelo pequeño
se salía de él —un `tema` fuera del enumerado, un campo de menos— y la respuesta se
tiraba entera. Se tradujo el esquema en vez de quitar la restricción.

**Dejar que un 400 vaya al respaldo.** Un modelo que no admitiera el estricto o el
esfuerzo mandaría todas sus preguntas al respaldo sin que nadie lo viera. Se repite
con menos, y el aviso en el registro dice que hay que ir a mirar el modelo.

**Quedarse en dos escalones (estricto y esquema que guía), y fiarse de `param`.** Se
probó y no basta: `gpt-3.5-turbo` rechaza `json_schema` en cualquier forma, y a un
modelo que no razona la API no le pone `reasoning_effort` en `param` sino en el
mensaje. Por eso hay un tercer escalón (`json_object`) y se lee también el mensaje.

**Un modelo barato por defecto (`gpt-6-luna`).** Daría cupos más grandes que no se
sostienen el día que se vuelva a Anthropic. Está en la tabla y se elige con
`OPENAI_MODEL`, que es explícito.
