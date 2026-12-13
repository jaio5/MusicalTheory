/**
 * Si un entorno está listo para abrir la beta al público, variable a variable.
 *
 * Lo usa `pnpm listo` (`scripts/listo.ts`) contra el fichero de producción, antes
 * de publicar. Existe porque la lista de lo que hace falta vivía repartida entre
 * `docs/DESPLIEGUE.md`, `.env.example` y siete ficheros del servidor, y cada uno
 * de esos sitios **calla** cuando falta lo suyo: sin `TITULAR_*` el aviso legal lo
 * dice solo a quien lo abre, sin `MAIL_*` lo dice `/olvidada`, y sin topes valen
 * los de serie sin que nadie lo haya decidido. Aquí se pregunta todo a la vez y
 * antes de que lo vea nadie.
 *
 * **Es pura: recibe el entorno y no lee `process.env`.** Así el script puede
 * leer un fichero sin mezclarlo con el entorno de quien lo pasa —que es el de
 * desarrollo, y daría por buenas variables que en producción no están—, y los
 * tests no tienen que tocar el entorno del proceso.
 *
 * **Nunca devuelve el valor de un secreto**: dice si está y si tiene buena forma.
 * Las notas solo nombran lo que ya es público —la dirección, el modelo, los
 * topes— y longitudes. El informe se pega en un chat o en una incidencia, y un
 * secreto que sale ahí ya no es secreto.
 *
 * Lo que comprueba se lee **con las mismas constantes que usa la aplicación**
 * —el largo del secreto, los topes de serie, la tabla de precios, los nombres de
 * los precios de Stripe— para que el día que cambie una no haya dos verdades.
 * Lo que no se puede importar sin leer el entorno (qué proveedor contesta, qué
 * datos del titular faltan) lo vigila su test comparando con la función de
 * verdad.
 */

import { DEFAULT_AI_MODEL, MODEL_PRICES, PAID_PLANS, PERIODOS } from '@core/billing';
import { dsnDeLaUE, fraccionDeTrazas, origenDelDsn } from '@core/errores-sin-datos';

import { TOPES_DE_SERIE_USD, VARIABLES_DE_LOS_TOPES } from './ai-gasto';
import { betaEncendida } from './beta';
import { variableDelPrecio } from './billing/stripe';
import { LARGO_MINIMO_DEL_SECRETO } from './secreto';

/** `falta` impide abrir; `aviso` deja abrir y conviene leerlo. */
export type Estado = 'bien' | 'aviso' | 'falta';

export interface Comprobacion {
  readonly variable: string;
  readonly estado: Estado;
  readonly nota: string;
}

/**
 * Por dónde se publica. Cambia qué variables se esperan: en Docker la cadena de
 * la base la escribe `compose.yml` con las contraseñas de Postgres, y delante va
 * Caddy con su dominio.
 */
export type Camino = 'vercel' | 'docker';

export type Entorno = Readonly<Record<string, string | undefined>>;

/** Las cinco del titular, en el orden en que las lista `server/titular.ts`. */
export const VARIABLES_DEL_TITULAR = [
  'TITULAR_NOMBRE',
  'TITULAR_NIF',
  'TITULAR_DOMICILIO',
  'TITULAR_CORREO',
  'TITULAR_ALOJAMIENTO',
] as const;

/** El modelo de OpenAI cuando no se dice otro; lo mismo que `server/ai-model.ts`. */
export const MODELO_OPENAI_DE_SERIE = 'gpt-6.1-sol';

/**
 * Un mensual por encima de esto se pregunta. No es un tope: es la cifra a partir
 * de la cual un ataque que llegue al techo ya es una factura que duele, y en una
 * beta sin cobro no hay clientes que la justifiquen.
 */
export const MENSUAL_QUE_SE_PREGUNTA_USD = 1000;

/** Largo mínimo de una clave que se escribe en una cabecera: lo de `openssl rand`. */
const LARGO_DE_UNA_CLAVE = 32;

/** Las contraseñas de Postgres: `openssl rand -hex 24` da 48. */
const LARGO_DE_UNA_CONTRASENA = 20;

/** Las seis de Stripe, que van todas o ninguna (`stripeConfigured`). */
export const VARIABLES_DE_STRIPE: readonly string[] = [
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  ...PAID_PLANS.flatMap((plan) => PERIODOS.map((periodo) => variableDelPrecio(plan.id, periodo))),
];

/** Una variable vacía es una variable que no está, como en el resto del servidor. */
function valor(env: Entorno, nombre: string): string | undefined {
  const crudo = env[nombre]?.trim();
  return crudo === undefined || crudo === '' ? undefined : crudo;
}

function bien(variable: string, nota: string): Comprobacion {
  return { variable, estado: 'bien', nota };
}
function aviso(variable: string, nota: string): Comprobacion {
  return { variable, estado: 'aviso', nota };
}
function falta(variable: string, nota: string): Comprobacion {
  return { variable, estado: 'falta', nota };
}

/**
 * El camino que parece, si no se dice: con contraseñas de Postgres y sin cadena
 * de conexión es el `compose.yml`, que la escribe él.
 */
export function caminoDe(env: Entorno): Camino {
  return valor(env, 'DATABASE_URL') === undefined && valor(env, 'POSTGRES_PASSWORD') !== undefined
    ? 'docker'
    : 'vercel';
}

/** Si un nombre de servidor es este mismo equipo o la red de compose. */
function esLocal(servidor: string): boolean {
  const limpio = servidor.replace(/^\[|\]$/g, '').toLowerCase();
  return (
    limpio === 'localhost' ||
    limpio === '::1' ||
    limpio.startsWith('127.') ||
    limpio === '0.0.0.0' ||
    !limpio.includes('.')
  );
}

function leerUrl(texto: string): URL | null {
  try {
    return new URL(texto);
  } catch {
    return null;
  }
}

/** El correo de dentro de «Nombre <correo>» o el correo suelto, si lo parece. */
export function correoDe(texto: string): string | null {
  const entre = /<([^<>]+)>\s*$/.exec(texto);
  const correo = (entre?.[1] ?? texto).trim();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(correo) ? correo : null;
}

/**
 * Si un NIF español tiene buena forma y su letra cuadra: DNI, NIE o el de una
 * sociedad. La letra de la sociedad no se comprueba; la de un DNI sí, que es el
 * error de tecleo que más se comete y el aviso legal lo enseña a todo el mundo.
 */
export function nifValido(texto: string): boolean {
  const nif = texto.replace(/[\s-]/g, '').toUpperCase();
  const LETRAS = 'TRWAGMYFPDXBNJZSQVHLCKE';
  const persona = /^(?:(\d{8})|([XYZ])(\d{7}))([A-Z])$/.exec(nif);
  if (persona !== null) {
    const [, dni, prefijo, cifras, letra] = persona;
    const numero = Number(dni ?? `${'XYZ'.indexOf(prefijo!)}${cifras!}`);
    return LETRAS[numero % 23] === letra;
  }
  return /^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(nif);
}

function comprobarBase(env: Entorno, camino: Camino): Comprobacion[] {
  if (camino === 'docker') {
    const hechas: Comprobacion[] = ['POSTGRES_PASSWORD', 'POSTGRES_APP_PASSWORD'].map((nombre) => {
      const v = valor(env, nombre);
      if (v === undefined) {
        return falta(nombre, 'compose no arranca sin ella. `openssl rand -hex 24`.');
      }
      return v.length < LARGO_DE_UNA_CONTRASENA
        ? falta(nombre, `tiene ${v.length} caracteres: corta. \`openssl rand -hex 24\`.`)
        : bien(nombre, 'puesta.');
    });
    if (valor(env, 'DATABASE_URL') !== undefined) {
      hechas.push(
        aviso(
          'DATABASE_URL',
          'compose no la lee: la escribe él con el rol de la aplicación. Sobra en este fichero.',
        ),
      );
    }
    return hechas;
  }

  const cadena = valor(env, 'DATABASE_URL');
  if (cadena === undefined) {
    return [falta('DATABASE_URL', 'sin ella no hay cuentas, y sin cuentas no hay IA.')];
  }
  const url = leerUrl(cadena);
  if (url === null || !/^postgres(ql)?:$/.test(url.protocol)) {
    return [falta('DATABASE_URL', 'no es una cadena `postgres://…`.')];
  }
  if (esLocal(url.hostname)) {
    return [falta('DATABASE_URL', 'apunta a este equipo: desde Vercel no se llega.')];
  }
  const hechas: Comprobacion[] = [];
  if (url.searchParams.get('sslmode') === 'disable') {
    hechas.push(aviso('DATABASE_URL', 'lleva `sslmode=disable` hacia fuera: va sin cifrar.'));
  }
  const usuario = decodeURIComponent(url.username);
  if (usuario === 'postgres' || usuario.endsWith('_owner')) {
    hechas.push(
      aviso(
        'DATABASE_URL',
        `entra como «${usuario}», que es el dueño de la base: la aplicación debería entrar con el rol de mínimos privilegios (scripts/rol-de-la-aplicacion.mjs).`,
      ),
    );
  }
  return hechas.length > 0 ? hechas : [bien('DATABASE_URL', `Postgres en ${url.hostname}.`)];
}

function comprobarSecreto(env: Entorno): Comprobacion {
  const v = valor(env, 'AUTH_SECRET');
  if (v === undefined) {
    return falta('AUTH_SECRET', 'sin él no hay cuentas. `openssl rand -base64 32`.');
  }
  if (v.length < LARGO_MINIMO_DEL_SECRETO) {
    return falta(
      'AUTH_SECRET',
      `tiene ${v.length} caracteres y hacen falta ${LARGO_MINIMO_DEL_SECRETO}: cuenta como ninguno.`,
    );
  }
  // Uno de 32 con cuatro letras distintas lo ha escrito una persona, no `openssl`.
  return new Set(v).size < 12
    ? aviso('AUTH_SECRET', 'tiene el largo, pero repite mucho: no parece aleatorio.')
    : bien('AUTH_SECRET', `${v.length} caracteres.`);
}

function comprobarDireccion(env: Entorno, camino: Camino): Comprobacion[] {
  const v = valor(env, 'APP_URL');
  if (v === undefined) {
    return [falta('APP_URL', 'sin ella los enlaces del correo llevan a http://localhost:3000.')];
  }
  const url = leerUrl(v);
  if (url === null) {
    return [falta('APP_URL', 'no es una dirección.')];
  }
  if (url.protocol !== 'https:') {
    return [falta('APP_URL', 'no es https: sin certificado el navegador no da el micrófono.')];
  }
  if (esLocal(url.hostname)) {
    return [falta('APP_URL', 'apunta a este equipo, no a la dirección pública.')];
  }
  const hechas: Comprobacion[] = [];
  if (url.pathname !== '/' || url.search !== '') {
    hechas.push(aviso('APP_URL', 'lleva ruta o parámetros: tiene que ser solo el origen.'));
  } else {
    hechas.push(bien('APP_URL', url.origin));
  }

  if (camino === 'docker') {
    const dominio = valor(env, 'DOMINIO');
    if (dominio === undefined) {
      hechas.push(falta('DOMINIO', 'Caddy no sabe para qué nombre pedir el certificado.'));
    } else if (dominio.toLowerCase() !== url.hostname) {
      hechas.push(falta('DOMINIO', `no es el de APP_URL (${url.hostname}).`));
    } else {
      hechas.push(bien('DOMINIO', 'el de APP_URL.'));
    }
  }
  return hechas;
}

function comprobarProxy(env: Entorno, camino: Camino): Comprobacion {
  const v = valor(env, 'TRUSTED_PROXY_HOPS');
  const delante = camino === 'vercel' ? 'Vercel' : 'Caddy';
  if (v === undefined || !/^\d+$/.test(v)) {
    return falta(
      'TRUSTED_PROXY_HOPS',
      `${v === undefined ? 'no está' : 'no es un entero'}: todos comparten los topes. Con ${delante} delante, 1.`,
    );
  }
  const saltos = Number(v);
  if (saltos === 0) {
    return falta(
      'TRUSTED_PROXY_HOPS',
      `es 0 y delante está ${delante}: todo el mundo cuenta como una sola dirección. Pon 1.`,
    );
  }
  return saltos === 1
    ? bien('TRUSTED_PROXY_HOPS', `1, ${delante}.`)
    : aviso(
        'TRUSTED_PROXY_HOPS',
        `es ${saltos}: solo vale si hay una CDN delante de ${delante}. Uno de más deja la dirección en manos del cliente.`,
      );
}

function comprobarTitular(env: Entorno): Comprobacion[] {
  return VARIABLES_DEL_TITULAR.map((nombre) => {
    const v = valor(env, nombre);
    if (v === undefined) {
      return falta(nombre, 'sin ella /aviso-legal y /privacidad dicen «sin configurar».');
    }
    if (nombre === 'TITULAR_CORREO' && correoDe(v) !== v) {
      return falta(nombre, 'no parece un correo.');
    }
    if (nombre === 'TITULAR_NIF' && !nifValido(v)) {
      return aviso(nombre, 'no es un NIF, NIE o CIF español válido: mira la letra.');
    }
    return bien(nombre, 'puesta.');
  });
}

/** Qué proveedor contesta y con qué modelo, con las reglas de `server/ai-model.ts`. */
export function modeloQueContesta(
  env: Entorno,
):
  | { readonly proveedor: 'anthropic' | 'openai'; readonly modelo: string }
  | { readonly proveedor: 'local' | 'ninguno' } {
  if (valor(env, 'ANTHROPIC_API_KEY') !== undefined) {
    return { proveedor: 'anthropic', modelo: valor(env, 'ANTHROPIC_MODEL') ?? DEFAULT_AI_MODEL };
  }
  if (valor(env, 'OPENAI_API_KEY') !== undefined) {
    return { proveedor: 'openai', modelo: valor(env, 'OPENAI_MODEL') ?? MODELO_OPENAI_DE_SERIE };
  }
  return valor(env, 'OLLAMA_URL') === undefined ? { proveedor: 'ninguno' } : { proveedor: 'local' };
}

function comprobarModelo(env: Entorno): Comprobacion[] {
  const quien = modeloQueContesta(env);
  if (!('modelo' in quien)) {
    return [
      falta(
        'ANTHROPIC_API_KEY',
        quien.proveedor === 'local'
          ? 'solo está el modelo de casa (OLLAMA_URL): para la beta hace falta una clave de API.'
          : 'ni esta ni OPENAI_API_KEY: en producción el profesor y las salidas contestan 503.',
      ),
    ];
  }

  const { proveedor, modelo } = quien;
  const clave = proveedor === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'OPENAI_API_KEY';
  const variableDelModelo = proveedor === 'anthropic' ? 'ANTHROPIC_MODEL' : 'OPENAI_MODEL';
  const prefijo = proveedor === 'anthropic' ? 'sk-ant-' : 'sk-';
  const hechas: Comprobacion[] = [
    valor(env, clave)!.startsWith(prefijo)
      ? bien(clave, 'puesta.')
      : aviso(clave, `no empieza por \`${prefijo}\`: ¿es la clave de este proveedor?`),
  ];

  if (proveedor === 'anthropic' && valor(env, 'OPENAI_API_KEY') !== undefined) {
    hechas.push(aviso('OPENAI_API_KEY', 'también está, y gana Anthropic: esta no se usa.'));
  }

  hechas.push(
    modelo in MODEL_PRICES
      ? bien(variableDelModelo, `${modelo}, con su precio en MODEL_PRICES.`)
      : falta(
          variableDelModelo,
          `«${modelo}» no está en MODEL_PRICES: se cobra como el peor caso y los cupos salen diminutos.`,
        ),
  );

  if (valor(env, 'PROFESOR_MODO') === 'libre') {
    hechas.push(
      falta(
        'PROFESOR_MODO',
        'es «libre», que es solo para el examen: el profesor podría inventar.',
      ),
    );
  }
  return hechas;
}

function comprobarTopes(env: Entorno): Comprobacion[] {
  const claves = Object.keys(VARIABLES_DE_LOS_TOPES) as (keyof typeof VARIABLES_DE_LOS_TOPES)[];
  const leidos: Partial<Record<(typeof claves)[number], number>> = {};

  const hechas = claves.map((clave) => {
    const nombre = VARIABLES_DE_LOS_TOPES[clave];
    const deSerie = TOPES_DE_SERIE_USD[clave];
    const v = valor(env, nombre);
    if (v === undefined) {
      return falta(nombre, `sin poner: valdría el de serie, ${deSerie} $. Escríbelo a sabiendas.`);
    }
    const dolares = Number(v);
    if (!Number.isFinite(dolares) || dolares < 0) {
      return falta(nombre, `no es un número de dólares: valdría el de serie, ${deSerie} $.`);
    }
    leidos[clave] = dolares;
    if (dolares === 0) {
      return aviso(nombre, '0: la IA queda cerrada para lo que cuente este tope.');
    }
    if (clave === 'mensual' && dolares > MENSUAL_QUE_SE_PREGUNTA_USD) {
      return aviso(nombre, `${dolares} $ al mes: es lo que podría gastar un ataque. ¿Seguro?`);
    }
    return bien(nombre, `${dolares} $.`);
  });

  const { diario, mensual, gratisDiario, gratisMensual } = leidos;
  const pares: ReadonlyArray<readonly [number | undefined, number | undefined, string, string]> = [
    [diario, mensual, VARIABLES_DE_LOS_TOPES.diario, 'el diario pasa del mensual'],
    [
      gratisDiario,
      gratisMensual,
      VARIABLES_DE_LOS_TOPES.gratisDiario,
      'el gratis diario pasa del gratis mensual',
    ],
    [
      gratisDiario,
      diario,
      VARIABLES_DE_LOS_TOPES.gratisDiario,
      'lo gratis pasa del de todos: no se cierra antes',
    ],
    [
      gratisMensual,
      mensual,
      VARIABLES_DE_LOS_TOPES.gratisMensual,
      'lo gratis pasa del de todos: no se cierra antes',
    ],
  ];
  for (const [menor, mayor, nombre, porque] of pares) {
    if (menor !== undefined && mayor !== undefined && menor > mayor) {
      hechas.push(aviso(nombre, `${porque}.`));
    }
  }
  return hechas;
}

function comprobarCorreo(env: Entorno): Comprobacion[] {
  const hechas: Comprobacion[] = [];
  const clave = valor(env, 'MAIL_API_KEY');
  hechas.push(
    clave === undefined
      ? falta('MAIL_API_KEY', 'sin correo no se verifica la cuenta ni se recupera la contraseña.')
      : clave.startsWith('re_')
        ? bien('MAIL_API_KEY', 'puesta.')
        : aviso('MAIL_API_KEY', 'no empieza por `re_`: el envío está escrito contra Resend.'),
  );

  const remitente = valor(env, 'MAIL_FROM');
  if (remitente === undefined) {
    hechas.push(falta('MAIL_FROM', 'sin remitente el proveedor no manda nada.'));
    return hechas;
  }
  const correo = correoDe(remitente);
  if (correo === null) {
    hechas.push(falta('MAIL_FROM', 'no lleva un correo: «Caos ordenado <hola@tu-dominio>».'));
    return hechas;
  }
  const dominio = correo.slice(correo.lastIndexOf('@') + 1).toLowerCase();
  const app = leerUrl(valor(env, 'APP_URL') ?? '')?.hostname;
  const casa =
    app === undefined ||
    app === dominio ||
    app.endsWith(`.${dominio}`) ||
    dominio.endsWith(`.${app}`);
  hechas.push(
    casa
      ? bien('MAIL_FROM', `desde ${dominio}.`)
      : aviso(
          'MAIL_FROM',
          `es de ${dominio} y la aplicación de ${app}: tiene que ser un dominio verificado en el proveedor.`,
        ),
  );
  return hechas;
}

function comprobarMetricas(env: Entorno): Comprobacion {
  const v = valor(env, 'METRICAS_CLAVE');
  if (v === undefined) {
    return falta('METRICAS_CLAVE', 'sin ella no se puede leer cuánta gente entra en la beta.');
  }
  return v.length < LARGO_DE_UNA_CLAVE
    ? aviso('METRICAS_CLAVE', `tiene ${v.length} caracteres: \`openssl rand -hex 32\`.`)
    : bien('METRICAS_CLAVE', 'puesta.');
}

function comprobarStripe(env: Entorno): Comprobacion {
  const puestas = VARIABLES_DE_STRIPE.filter((nombre) => valor(env, nombre) !== undefined);
  if (puestas.length === 0) {
    return bien('STRIPE_*', 'ninguna: la beta no cobra, y en producción no se regala ningún plan.');
  }
  if (puestas.length < VARIABLES_DE_STRIPE.length) {
    const faltan = VARIABLES_DE_STRIPE.filter((nombre) => !puestas.includes(nombre));
    return falta(
      'STRIPE_*',
      `a medias: faltan ${faltan.join(', ')}. Van las seis o ninguna; para la beta, ninguna.`,
    );
  }
  return aviso('STRIPE_*', 'están las seis: esta copia cobra. La beta se pensó sin cobro.');
}

function comprobarPuertos(env: Entorno): Comprobacion[] {
  return ['APP_ESCUCHA_EN', 'POSTGRES_ESCUCHA_EN', 'OLLAMA_ESCUCHA_EN'].flatMap((nombre) => {
    const v = valor(env, nombre);
    return v === undefined || v === '127.0.0.1'
      ? []
      : [falta(nombre, `es ${v}: Docker se salta el cortafuegos y eso abre el puerto a internet.`)];
  });
}

/**
 * Sentry, que **no se exige**: sin él la aplicación funciona igual y los fallos
 * se quedan en el registro de la plataforma. Por eso lo que falta es aviso y no
 * falta (adr/0184). Lo que sí se mira es que, si está, sea de la región de la UE,
 * que es lo que dice la política de privacidad, y que estén los dos: el del
 * servidor y el del navegador.
 *
 * **El del navegador se mira igual de la UE que el del servidor**, y es el que
 * queda escrito al construir: el servidor lo lee así (`dsnDelNavegador`). En
 * Docker eso es el `--build-arg`, y por eso se recuerda; y
 * `NEXT_PUBLIC_SENTRY_TRAZAS` allí no tiene `ARG` y no enciende nada.
 */
function comprobarSentry(env: Entorno, camino: Camino): Comprobacion[] {
  const servidor = valor(env, 'SENTRY_DSN');
  const navegador = valor(env, 'NEXT_PUBLIC_SENTRY_DSN');
  if (servidor === undefined && navegador === undefined) {
    return [
      aviso(
        'SENTRY_DSN',
        'sin él nadie avisa de un fallo: ni del webhook de cobro ni de una devolución que no sale. Solo queda el registro.',
      ),
    ];
  }
  const hechas = (
    [
      ['SENTRY_DSN', servidor, 'del servidor'],
      ['NEXT_PUBLIC_SENTRY_DSN', navegador, 'del navegador'],
    ] as const
  ).map(([nombre, dsn, cuales]) => {
    if (dsn === undefined) {
      return aviso(nombre, `no está y el otro sí: los fallos ${cuales} no se mandan.`);
    }
    if (origenDelDsn(dsn) === null) {
      return falta(nombre, 'no es un DSN: https://clave@o….ingest.de.sentry.io/proyecto.');
    }
    const alConstruir =
      camino === 'docker' && nombre === 'NEXT_PUBLIC_SENTRY_DSN'
        ? ' Va con `--build-arg` al construir la imagen: al arrancar no vale.'
        : '';
    return dsnDeLaUE(dsn)
      ? bien(nombre, `a ${new URL(origenDelDsn(dsn)!).hostname}, en la UE.${alConstruir}`)
      : falta(
          nombre,
          `no es de la región de la UE (*.de.sentry.io), y la política dice que sí.${alConstruir}`,
        );
  });
  if (servidor !== undefined && navegador !== undefined && servidor !== navegador) {
    hechas.push(aviso('NEXT_PUBLIC_SENTRY_DSN', 'no es el mismo que SENTRY_DSN: ¿dos proyectos?'));
  }
  for (const nombre of ['SENTRY_TRAZAS', 'NEXT_PUBLIC_SENTRY_TRAZAS']) {
    if (fraccionDeTrazas(valor(env, nombre)) > 0) {
      hechas.push(
        camino === 'docker' && nombre === 'NEXT_PUBLIC_SENTRY_TRAZAS'
          ? aviso(
              nombre,
              'en Docker no hace nada: no tiene `ARG`, y las trazas del navegador quedan apagadas.',
            )
          : aviso(nombre, 'manda trazas: rutas y tiempos de quien navega, y gastan cuota.'),
      );
    }
  }
  return hechas;
}

function comprobarBeta(env: Entorno): Comprobacion {
  return betaEncendida(valor(env, 'BETA'))
    ? bien('BETA', 'el aviso de versión de prueba se ve.')
    : aviso('BETA', 'apagado: nada dice que esto es una versión de prueba.');
}

/** Todas las comprobaciones, en el orden en que se ponen las variables. */
export function comprobarEntorno(env: Entorno, camino: Camino = caminoDe(env)): Comprobacion[] {
  return [
    ...comprobarBase(env, camino),
    comprobarSecreto(env),
    ...comprobarDireccion(env, camino),
    comprobarProxy(env, camino),
    ...comprobarTitular(env),
    ...comprobarModelo(env),
    ...comprobarTopes(env),
    ...comprobarCorreo(env),
    comprobarMetricas(env),
    comprobarStripe(env),
    ...comprobarSentry(env, camino),
    ...(camino === 'docker' ? comprobarPuertos(env) : []),
    comprobarBeta(env),
  ];
}

/** Si se puede abrir: ninguna que falte. Los avisos no paran. */
export function listoParaAbrir(comprobaciones: readonly Comprobacion[]): boolean {
  return comprobaciones.every((c) => c.estado !== 'falta');
}

const MARCA: Readonly<Record<Estado, string>> = { bien: 'bien ', aviso: 'aviso', falta: 'FALTA' };

/** El informe para la terminal: una línea por comprobación y el veredicto. */
export function informe(comprobaciones: readonly Comprobacion[], camino: Camino): string {
  const ancho = Math.max(...comprobaciones.map((c) => c.variable.length));
  const lineas = comprobaciones.map(
    (c) => `${MARCA[c.estado]}  ${c.variable.padEnd(ancho)}  ${c.nota}`,
  );
  const faltan = comprobaciones.filter((c) => c.estado === 'falta').length;
  const avisos = comprobaciones.filter((c) => c.estado === 'aviso').length;
  const veredicto =
    faltan === 0
      ? `Lista para abrir la beta por ${camino}${avisos > 0 ? `, con ${avisos} aviso${avisos === 1 ? '' : 's'} que leer` : ''}.`
      : `No está lista: falta${faltan === 1 ? '' : 'n'} ${faltan} y hay ${avisos} aviso${avisos === 1 ? '' : 's'}.`;
  return [`Camino: ${camino}`, '', ...lineas, '', veredicto].join('\n');
}
