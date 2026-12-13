/**
 * Los fallos del servidor, a Sentry en la UE, **y sin datos de nadie**
 * ([adr/0184](../../docs/adr/0184-los-errores-van-a-sentry-en-la-ue-sin-datos-de-nadie.md)).
 *
 * **Sin `SENTRY_DSN` no hay Sentry**, como sin `MAIL_*` no hay correo y sin
 * `STRIPE_*` no hay cobro: no se importa el SDK, no se arranca nada y no sale
 * nada. Con él, `src/instrumentation.ts` llama a `arrancarSentry` al arrancar y
 * pasa por aquí cada error de petición que Next atrapa (`avisarDeLaPeticion`).
 *
 * El SDK se importa **dentro de las funciones** y no arriba: así, sin DSN, ni se
 * carga. Que dos importaciones vean el mismo SDK arrancado no depende de este
 * módulo: Sentry guarda su cliente en `globalThis`.
 *
 * Además de lo que el SDK atrapa solo, hay **avisos con nombre** (`avisarASentry`):
 * lo que no lanza ninguna excepción y alguien tiene que saber —un webhook de
 * cobro que contesta 500, una devolución que no sale, una deuda apuntada, el
 * gasto de la IA cerca del techo—. Van **con identificadores y nada más**, y el
 * `console.warn` de cada sitio se queda: el registro de la plataforma sigue
 * siendo la primera fuente, y Sentry es quien avisa por correo.
 *
 * Lo que este módulo escribe en el registro empieza por `sentry-`.
 */

import type { NodeOptions } from '@sentry/nextjs';
import type { Instrumentation } from 'next';

import {
  dsnDeLaUE,
  fraccionDeTrazas,
  limpiarEvento,
  limpiarMiga,
  limpiarTramo,
  origenDelDsn,
  RECOGER_NADA,
} from '@core/errores-sin-datos';

type Entorno = Readonly<Record<string, string | undefined>>;

/**
 * Las integraciones de serie que no se quieren: **la consola**, que convierte en
 * migas lo que el código escribe en el registro —y ahí van identificadores de
 * cuentas—, y **las variables locales**. Lo uno lo criba igual `limpiarMiga` y
 * lo otro `RECOGER_NADA`; esto es no juntarlo.
 */
export const INTEGRACIONES_FUERA: ReadonlySet<string> = new Set([
  'Console',
  // Las variables de cada marco de la pila, que se leen con el depurador de Node.
  'LocalVariables',
  'LocalVariablesAsync',
  // La sesión del proceso, la «salud de la versión». Se abre en cuanto hay
  // `release` —en Vercel siempre, y el SDK la saca solo de `GITHUB_SHA`— y lleva
  // en sus atributos el usuario y la IP del ámbito **sin pasar por
  // `limpiarEvento`**, que solo ve eventos. No se mira nunca, así que fuera.
  'ProcessSession',
]);

/** El DSN del servidor si vale, o nulo. Una variable vacía es una que no está. */
export function dsnDelServidor(env: Entorno = process.env): string | null {
  const dsn = env['SENTRY_DSN']?.trim();
  return origenDelDsn(dsn) === null ? null : dsn!;
}

/** Si esta copia manda los fallos a Sentry. */
export function sentryEncendido(env: Entorno = process.env): boolean {
  return dsnDelServidor(env) !== null;
}

/**
 * El DSN al que manda **el navegador**, si vale, o nulo.
 *
 * **Se lee con la forma literal `process.env.NEXT_PUBLIC_SENTRY_DSN`, y no con
 * `env[...]`, a propósito.** Next sustituye esa forma, y solo esa, por el valor
 * que había al construir, también en el código del servidor; es lo que lleva el
 * navegador y lo que abre la CSP de `src/proxy.ts`. Una imagen de Docker hecha
 * con `--build-arg NEXT_PUBLIC_SENTRY_DSN=…` y arrancada sin la variable manda
 * los fallos del navegador a Sentry, y leyéndola de `env[...]` el servidor lo
 * habría negado: la política de privacidad no lo nombraba.
 */
export function dsnDelNavegador(): string | null {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  return origenDelDsn(dsn) === null ? null : dsn!;
}

/**
 * Si esta copia manda algún fallo a Sentry, del servidor o del navegador. Es lo
 * que mira la política de privacidad para nombrarlo, como hace con la pasarela:
 * el del navegador basta, que es el que sale del aparato de quien lee.
 */
export function mandaFallosASentry(env: Entorno = process.env): boolean {
  return sentryEncendido(env) || dsnDelNavegador() !== null;
}

/**
 * Las opciones del SDK en el servidor. **Puras**: reciben el entorno, para que
 * el test las lea sin arrancar nada.
 *
 * - `dataCollection: RECOGER_NADA`, que en esta versión es lo que era
 *   `sendDefaultPii: false` y más: ni usuario ni IP, ni cookies, ni cabeceras,
 *   ni cuerpos, ni consultas, ni lo que va al modelo, ni las variables de la pila.
 * - `includeServerName: false`: el nombre de la máquina no hace falta.
 * - **Sin trazas** salvo `SENTRY_TRAZAS` entre 0 y 1: sin `tracesSampleRate` el
 *   SDK no muestrea ninguna.
 * - Todo evento y toda miga pasan por `limpiarEvento` y `limpiarMiga`.
 */
export function opcionesDelServidor(dsn: string, env: Entorno = process.env): NodeOptions {
  const trazas = fraccionDeTrazas(env['SENTRY_TRAZAS']);
  const release = env['VERCEL_GIT_COMMIT_SHA']?.trim();
  return {
    dsn,
    environment: env['VERCEL_ENV'] ?? env['NODE_ENV'] ?? 'development',
    ...(release ? { release } : {}),
    dataCollection: RECOGER_NADA,
    includeServerName: false,
    ...(trazas > 0 ? { tracesSampleRate: trazas } : {}),
    integrations: (deSerie) => deSerie.filter((i) => !INTEGRACIONES_FUERA.has(i.name)),
    beforeSend: (evento) => limpiarEvento(evento),
    beforeSendSpan: (tramo) => limpiarTramo(tramo),
    beforeBreadcrumb: (miga) => limpiarMiga(miga),
  };
}

/**
 * Lo que se escribe al arrancar: a dónde manda cada uno, sin la clave, y si es
 * de la UE. **Los dos**, el del servidor y el del navegador —que es el escrito al
 * construir—, porque la política de privacidad promete la UE para ambos y en
 * Docker pueden no ser el mismo.
 */
export function lineasDeArranque(
  servidor: string | null,
  navegador: string | null = dsnDelNavegador(),
): string[] {
  const lineas: string[] = [];
  for (const [dsn, quien, variable] of [
    [servidor, 'del servidor', 'SENTRY_DSN'],
    [navegador, 'del navegador', 'NEXT_PUBLIC_SENTRY_DSN'],
  ] as const) {
    if (dsn === null) {
      continue;
    }
    lineas.push(
      `sentry-arranque: los fallos ${quien} van a ${new URL(origenDelDsn(dsn)!).hostname}.`,
    );
    if (!dsnDeLaUE(dsn)) {
      lineas.push(
        `sentry-region: ${variable} no es de la región de la UE (*.de.sentry.io); la política de privacidad dice que lo es (docs/DESPLIEGUE.md).`,
      );
    }
  }
  return lineas;
}

/**
 * Arranca el SDK si hay DSN del servidor, y dice a dónde mandan los dos. Lo
 * llama `register` de `src/instrumentation.ts`. Sin el del servidor no se carga
 * el SDK, pero si el navegador manda se dice igual: es quien comprueba al
 * arrancar que va a la UE.
 */
export async function arrancarSentry(env: Entorno = process.env): Promise<void> {
  const dsn = dsnDelServidor(env);
  if (dsn !== null) {
    const Sentry = await import('@sentry/nextjs');
    Sentry.init(opcionesDelServidor(dsn, env));
  }
  for (const linea of lineasDeArranque(dsn)) {
    if (linea.startsWith('sentry-region: ')) {
      console.warn(linea);
    } else {
      console.info(linea);
    }
  }
}

/**
 * Un error que Next ha atrapado en una petición —una página, una ruta, una
 * acción—. Es el `onRequestError` de `src/instrumentation.ts`. Lo que lleva la
 * petición lo quita `limpiarEvento` antes de salir.
 */
export async function avisarDeLaPeticion(
  ...argumentos: Parameters<Instrumentation.onRequestError>
): Promise<void> {
  if (!sentryEncendido()) {
    return;
  }
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...argumentos);
}

/** Lo que identifica un aviso: números y nombres de Stripe o de la aplicación. */
export type Identificadores = Readonly<Record<string, string | number | null>>;

export interface Aviso {
  /** El nombre del aviso, que es también la etiqueta `aviso` en Sentry. */
  readonly clave: string;
  /** Una frase fija, sin nada dentro que cambie: así Sentry los agrupa. */
  readonly mensaje: string;
  readonly ids: Identificadores;
  readonly nivel?: 'error' | 'warning';
  /**
   * Cómo se agrupa. Por defecto, por la clave. El techo de la IA lo agrupa por
   * periodo, y así cada periodo abre una incidencia y manda un correo.
   */
  readonly huella?: readonly string[];
}

/**
 * Hace `tarea` cuando se haya contestado, si hay petición, o ya.
 *
 * En Vercel la función se congela al contestar, y un envío a medias se pierde:
 * `after` le dice a la plataforma que espere (`node_modules/next/dist/docs/`,
 * `after.md`). Fuera de una petición —un test, un guion— `after` lanza, y
 * entonces se hace en el momento.
 *
 * **`next/server` se importa aquí dentro y no arriba**: este módulo lo carga
 * `ai-gasto.ts`, y a ese lo lee `pnpm listo` desde Node a pelo, donde
 * `next/server` sin `.js` no se resuelve y el guion entero se caía. Dentro de
 * Next lo resuelve el empaquetador, y el contexto de la petición sigue vivo
 * después del `await`.
 */
export function programar(tarea: () => Promise<void>): void {
  void (async () => {
    try {
      const { after } = await import('next/server');
      after(tarea);
    } catch {
      await tarea();
    }
  })();
}

/**
 * Manda un aviso con nombre a Sentry, si hay DSN. **No lanza nunca**, ni tarda
 * a quien lo llama: el envío va después de contestar.
 */
export function avisarASentry(aviso: Aviso): void {
  if (!sentryEncendido()) {
    return;
  }
  programar(async () => {
    try {
      const Sentry = await import('@sentry/nextjs');
      Sentry.captureMessage(aviso.mensaje, {
        level: aviso.nivel ?? 'error',
        tags: { aviso: aviso.clave },
        extra: { ...aviso.ids },
        fingerprint: [...(aviso.huella ?? [aviso.clave])],
      });
      await Sentry.flush(2000);
    } catch {
      console.warn(`sentry-envio: no ha salido el aviso ${aviso.clave}.`);
    }
  });
}
