/**
 * Lo que sale hacia el servicio de errores, **limpio de datos de nadie**
 * ([adr/0184](../../docs/adr/0184-los-errores-van-a-sentry-en-la-ue-sin-datos-de-nadie.md)).
 *
 * Sentry recibe lo que el SDK junta al fallar algo: el mensaje, la pila, la
 * petición, las migas de lo que pasó antes. Con `RECOGER_NADA` el SDK ya no
 * junta ni la IP ni las cookies, pero **eso es una promesa de una librería de
 * fuera que cambia de versión cada semana** —la 11 cambió `sendDefaultPii` por
 * otra opción que de serie lo recoge todo—; las cribas son la nuestra, y las
 * vigila `errores-sin-datos.test.ts`. Corre en el servidor y en el navegador, en el
 * `beforeSend` y el `beforeBreadcrumb` de los dos, y por eso vive en `core/`:
 * TypeScript puro sobre objetos sueltos, sin el tipo de ningún SDK.
 *
 * Tres cribas, de la más gruesa a la más fina:
 *
 * 1. **Fuera lo que es de alguien por su sitio**: `user`, y de la petición todo
 *    menos el método y la dirección —ni cabeceras, ni cookies, ni cuerpo, ni
 *    consulta, ni el entorno con la IP—. El cuerpo es donde viaja el texto libre
 *    de Ideas y del profesor; sin él, ese texto no tiene por dónde llegar.
 * 2. **Fuera lo que es de alguien por su nombre**, a cualquier profundidad: una
 *    clave que se llame `pregunta`, `texto`, `correo`, `cookie`… se quita entera
 *    (`CLAVES_FUERA`), venga de una miga, de un contexto o de un extra.
 * 3. **Y en cada texto que queda**, se tachan correos, claves de API, IPs y la
 *    consulta de cada dirección (`?…`), que es por donde se cuela un `?email=`.
 *
 * Las migas van **por lista blanca**: solo la navegación y las peticiones de
 * red, y de estas solo método, estado y dirección sin consulta. La consola y los
 * clics no salen, ni el cuerpo de nada.
 */

/** Las claves que no salen, se llamen como se llamen sus padres. En minúscula. */
export const CLAVES_FUERA: ReadonlySet<string> = new Set([
  // Quién es.
  'user',
  'email',
  'correo',
  'nombre',
  'ip',
  'ip_address',
  'remote_addr',
  // Lo que lleva la petición.
  'cookie',
  'cookies',
  'set-cookie',
  'headers',
  'authorization',
  'query_string',
  'body',
  'data',
  'env',
  // El texto libre: el de Ideas (`directrices`) y el del profesor (`question`).
  'pregunta',
  'question',
  'directrices',
  'texto',
  'text',
  'prompt',
  'messages',
  // Las variables de cada marco de la pila: llevan lo que hubiera en ellas.
  'vars',
  // Secretos.
  'password',
  'contrasena',
  'token',
  'secret',
]);

/**
 * Lo que el SDK recoge por su cuenta, **todo apagado**. Es la opción
 * `dataCollection` de la versión 11, que sustituye a `sendDefaultPii` y que **de
 * serie lo recoge todo**: usuario e IP, cookies, cabeceras, cuerpos de las
 * peticiones, consultas, lo que entra y sale del modelo y las variables de cada
 * marco de la pila. Las cribas de abajo quitan lo mismo después; esto es no
 * juntarlo.
 */
export const RECOGER_NADA = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as never[],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

/** Hasta dónde se baja en un objeto: lo que pase de aquí no es un evento normal. */
const HONDO = 12;

/**
 * Un correo de verdad: nombres de dominio con letras al final. Más suelto, una
 * ruta de pnpm como `@vitest+runner@4.1.11/…` se leía como correo.
 */
const CORREO = /[a-z0-9._%+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi;
const PORTADOR = /\b(Bearer|Basic)\s+[^\s"',;]+/gi;
/**
 * Las claves que esta aplicación maneja, por su prefijo: Stripe (`sk_`, `rk_`,
 * `whsec_`), Anthropic y OpenAI (`sk-`) y Resend (`re_`).
 */
const CLAVE = /\b(?:(?:sk|rk|pk)_(?:live|test)_|whsec_|sk-ant-|sk-|re_)[A-Za-z0-9_-]{8,}/g;
/** Cuatro números con puntos, ni más ni pegados a un guion: «6.6.114.1-microsoft» es un núcleo. */
const IPV4 = /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.-])/g;
/** Una IPv6 con al menos cuatro grupos, que es lo que no se confunde con una hora. */
const IPV6 = /\b(?:[0-9a-f]{0,4}:){3,7}[0-9a-f]{1,4}\b/gi;
/** Una dirección o una ruta, y su consulta. Se queda lo primero. */
const CONSULTA = /((?:\b[a-z][a-z0-9+.-]*:\/\/|(?<![\w.])\/)[^\s?#"'<>]*)\?[^\s#"'<>]*/gi;

/**
 * Lo más largo que se tacha de un texto, y lo más largo que sale. **Se recorta
 * antes de las expresiones**, como pide el adr/0115 para todo texto ajeno: las de
 * aquí prueban desde cada posición, y sobre una cadena de cien mil caracteres sin
 * arroba ni interrogación el coste crece con el cuadrado. Un mensaje de error que
 * pase de aquí ya no se lee entero en el panel, y tampoco hace falta.
 */
export const LARGO_MAXIMO = 2000;

/** Un texto, recortado y con lo que no puede salir tachado. */
export function tacharTexto(entrada: string): string {
  const texto =
    entrada.length > LARGO_MAXIMO ? `${entrada.slice(0, LARGO_MAXIMO)}…[recortado]` : entrada;
  return texto
    .replace(CONSULTA, '$1')
    .replace(CORREO, '[correo]')
    .replace(PORTADOR, '$1 [clave]')
    .replace(CLAVE, '[clave]')
    .replace(IPV4, '[ip]')
    .replace(IPV6, '[ip]');
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Un valor cualquiera, copiado sin las claves de `CLAVES_FUERA` y con cada texto
 * tachado. No toca el original: el SDK puede seguir usándolo.
 */
export function limpiarValor(valor: unknown, hondo = 0): unknown {
  if (typeof valor === 'string') {
    return tacharTexto(valor);
  }
  if (hondo >= HONDO) {
    // Más hondo que cualquier evento de verdad: no se sabe qué es, y no sale.
    return Array.isArray(valor) || esObjeto(valor) ? '[hondo]' : valor;
  }
  if (Array.isArray(valor)) {
    return valor.map((v) => limpiarValor(v, hondo + 1));
  }
  if (esObjeto(valor)) {
    const limpio: Record<string, unknown> = {};
    for (const [clave, dentro] of Object.entries(valor)) {
      if (!CLAVES_FUERA.has(clave.toLowerCase())) {
        limpio[clave] = limpiarValor(dentro, hondo + 1);
      }
    }
    return limpio;
  }
  return valor;
}

/** Una miga de pan del SDK: lo que pasó antes del fallo. */
export interface Miga {
  readonly category?: string;
  readonly message?: string;
  readonly data?: Readonly<Record<string, unknown>>;
  readonly [otra: string]: unknown;
}

/** Las únicas migas que salen: moverse por la aplicación y pedir algo a la red. */
const MIGAS_QUE_SALEN: ReadonlySet<string> = new Set(['navigation', 'fetch', 'xhr', 'http']);

/** De los datos de una miga de red, lo único que sale. */
const DATOS_DE_LA_MIGA = ['method', 'status_code', 'url', 'from', 'to'] as const;

/**
 * Una miga, limpia, o nula si no sale. La consola no sale nunca —ahí va lo que
 * escribe el código, y el código escribe identificadores de cuentas—, ni los
 * clics, ni nada que no esté en `MIGAS_QUE_SALEN`.
 */
export function limpiarMiga<T extends object>(entrada: T): T | null {
  const miga = entrada as Miga;
  if (miga.category === undefined || !MIGAS_QUE_SALEN.has(miga.category)) {
    return null;
  }
  const datos: Record<string, unknown> = {};
  for (const clave of DATOS_DE_LA_MIGA) {
    const valor = miga.data?.[clave];
    if (valor !== undefined) {
      datos[clave] = limpiarValor(valor);
    }
  }
  // `data` está en `CLAVES_FUERA`: sale solo lo de arriba.
  const limpia = limpiarValor(miga) as Record<string, unknown>;
  return { ...limpia, data: datos } as unknown as T;
}

/** Un evento del SDK, con las partes que se tocan aquí nombradas. */
export interface Evento {
  readonly request?: Readonly<Record<string, unknown>>;
  readonly sdkProcessingMetadata?: unknown;
  readonly breadcrumbs?: readonly Miga[];
  readonly [otra: string]: unknown;
}

/**
 * Un evento, limpio. De la petición quedan el método y la dirección sin
 * consulta; las migas pasan por `limpiarMiga`; todo lo demás, por
 * `limpiarValor`.
 */
export function limpiarEvento<T extends object>(entrada: T): T {
  const { request, breadcrumbs, sdkProcessingMetadata, ...resto } = entrada as Evento;
  const limpio = limpiarValor(resto) as Record<string, unknown>;
  // Lo que el SDK se apunta para sí y borra antes de mandar: lleva sus propios
  // objetos —el ámbito de la traza— y copiarlo los rompería. No sale.
  if (sdkProcessingMetadata !== undefined) {
    limpio['sdkProcessingMetadata'] = sdkProcessingMetadata;
  }
  if (request !== undefined) {
    const peticion: Record<string, unknown> = {};
    if (typeof request['method'] === 'string') {
      peticion['method'] = request['method'];
    }
    if (typeof request['url'] === 'string') {
      peticion['url'] = tacharTexto(request['url'].split(/[?#]/, 1)[0]!);
    }
    limpio['request'] = peticion;
  }
  if (breadcrumbs !== undefined) {
    limpio['breadcrumbs'] = breadcrumbs
      .map((miga) => limpiarMiga(miga))
      .filter((miga): miga is Miga => miga !== null);
  }
  return limpio as unknown as T;
}

/**
 * Los atributos de un tramo de traza que no salen, por su nombre: los nombres de
 * las trazas van con puntos (`http.request.header.cookie`, `client.address`,
 * `gen_ai.input.messages`), y una lista de claves exactas no los cogería.
 */
const ATRIBUTO_FUERA =
  /cookie|header|authorization|user\.|client\.address|\bip\b|query|body|prompt|messages|gen_ai\.(?:input|output|request|response)/i;

/**
 * Un tramo de una traza (`beforeSendSpan`), limpio: el nombre tachado y los
 * atributos sin los de `ATRIBUTO_FUERA`. **Las trazas van apagadas** de serie;
 * esto es para el día que se enciendan con `SENTRY_TRAZAS`. Un tramo no se puede
 * tirar desde aquí, solo vaciar.
 */
export function limpiarTramo<T extends object>(entrada: T): T {
  const tramo = entrada as { name?: unknown; attributes?: unknown };
  const atributos: Record<string, unknown> = {};
  if (esObjeto(tramo.attributes)) {
    for (const [clave, valor] of Object.entries(tramo.attributes)) {
      if (!ATRIBUTO_FUERA.test(clave)) {
        atributos[clave] = limpiarValor(valor);
      }
    }
  }
  return {
    ...entrada,
    ...(typeof tramo.name === 'string' ? { name: tacharTexto(tramo.name) } : {}),
    attributes: atributos,
  };
}

/**
 * El origen al que manda un DSN —`https://o1.ingest.de.sentry.io`—, o nulo si no
 * es un DSN que se pueda usar: tiene que ser https y llevar la clave pública.
 * Es lo que se añade a `connect-src` de la CSP (`src/proxy.ts`).
 */
export function origenDelDsn(dsn: string | undefined): string | null {
  const texto = dsn?.trim();
  if (texto === undefined || texto === '') {
    return null;
  }
  try {
    const url = new URL(texto);
    return url.protocol === 'https:' && url.username !== '' ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Si un DSN manda a la región de la UE de Sentry, que es la de Fráncfort: su
 * ingesta acaba en `.de.sentry.io` (`o123.ingest.de.sentry.io`). La de EE. UU. es
 * `ingest.sentry.io` o `ingest.us.sentry.io`.
 */
export function dsnDeLaUE(dsn: string | undefined): boolean {
  const origen = origenDelDsn(dsn);
  return origen !== null && new URL(origen).hostname.endsWith('.de.sentry.io');
}

/**
 * La fracción de trazas que se manda, de una variable: entre 0 y 1, y **0 si no
 * se entiende**. Al revés que los topes de gasto, aquí lo prudente es mandar
 * menos: una traza lleva rutas y tiempos de quien navega.
 */
export function fraccionDeTrazas(texto: string | undefined): number {
  const numero = texto === undefined || texto.trim() === '' ? NaN : Number(texto);
  return Number.isFinite(numero) && numero > 0 ? Math.min(numero, 1) : 0;
}
