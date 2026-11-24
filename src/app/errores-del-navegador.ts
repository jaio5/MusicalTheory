/**
 * Sentry en el navegador, **que solo se descarga si hay DSN**
 * ([adr/0184](../../docs/adr/0184-los-errores-van-a-sentry-en-la-ue-sin-datos-de-nadie.md)).
 *
 * Nadie importa este fichero de forma estática: lo piden con `import()`
 * `src/instrumentation-client.ts` y `app/avisar-de-la-averia.ts`, y solo cuando
 * `NEXT_PUBLIC_SENTRY_DSN` está. Esa variable la escribe Next **al construir**,
 * así que sin ella nadie pide este trozo y el SDK no llega a ningún navegador
 * —el trozo se construye igual: Turbopack no tira el `import()` de una rama
 * muerta—; con ella, se pide después de pintar.
 *
 * Lo que manda está cribado por `core/errores-sin-datos.ts`, lo mismo que en el
 * servidor —`RECOGER_NADA`, `limpiarEvento`, `limpiarMiga`—, y además aquí:
 *
 * - **Sin Session Replay**: no se añade, y el SDK no lo trae de serie.
 * - **Migas sin consola ni clics**: lo que se escribe en la consola y el selector
 *   de lo que se pulsa no salen; la navegación y las peticiones, sin cuerpo y sin
 *   consulta, sí.
 * - **Sin trazas** salvo `NEXT_PUBLIC_SENTRY_TRAZAS`, y sin la integración que
 *   las haría: sin ella tampoco se añaden cabeceras de traza a las peticiones.
 * - **Sin informes del cliente** (`sendClientReports`), que son recuentos de lo
 *   que el SDK descarta y no le sirven a nadie aquí.
 */

import * as Sentry from '@sentry/nextjs';

import {
  fraccionDeTrazas,
  limpiarEvento,
  limpiarMiga,
  limpiarTramo,
  RECOGER_NADA,
} from '@core/errores-sin-datos';

/**
 * Las integraciones de serie que no se quieren en el navegador:
 *
 * - `Console`: haría migas de lo que se escribe en la consola.
 * - `Breadcrumbs`: se vuelve a poner, abajo, sin clics.
 * - `BrowserSession`: una sesión por visita para la «salud de la versión», que
 *   es contar visitas, y eso lo hace la analítica propia (adr/0110).
 * - `CultureContext`: el idioma y el huso de quien mira, que no hacen falta para
 *   arreglar nada.
 * - `BrowserTracing`: las trazas, que vuelven solo si se piden.
 */
export const FUERA_EN_EL_NAVEGADOR: ReadonlySet<string> = new Set([
  'Console',
  'Breadcrumbs',
  'BrowserSession',
  'CultureContext',
  'BrowserTracing',
]);

/** Las opciones del SDK en el navegador. Las trazas, aparte: si las hay, su integración vuelve. */
export function opcionesDelNavegador(
  dsn: string,
  trazasTexto: string | undefined,
): Sentry.BrowserOptions {
  const trazas = fraccionDeTrazas(trazasTexto);
  return {
    dsn,
    dataCollection: RECOGER_NADA,
    sendClientReports: false,
    ...(trazas > 0 ? { tracesSampleRate: trazas } : {}),
    integrations: (deSerie) => [
      ...deSerie.filter(
        (i) => !FUERA_EN_EL_NAVEGADOR.has(i.name) || (trazas > 0 && i.name === 'BrowserTracing'),
      ),
      Sentry.breadcrumbsIntegration({
        dom: false,
        sentry: false,
        fetch: true,
        xhr: true,
        history: true,
      }),
    ],
    beforeSend: (evento) => limpiarEvento(evento),
    beforeSendSpan: (tramo) => limpiarTramo(tramo),
    beforeBreadcrumb: (miga) => limpiarMiga(miga),
  };
}

let arrancado = false;

/** Arranca el SDK una vez. La llama `instrumentation-client.ts`. */
export function arrancar(dsn: string, trazas: string | undefined): void {
  if (arrancado) {
    return;
  }
  arrancado = true;
  Sentry.init(opcionesDelNavegador(dsn, trazas));
}

/**
 * Un error que ha atrapado una frontera de errores de React (`error.tsx`).
 * Esos no llegan a `window.onerror`, que es lo que vigila el SDK: React los
 * coge antes, así que hay que darlos a mano.
 */
export function avisarDelError(error: unknown, dsn: string, trazas: string | undefined): void {
  arrancar(dsn, trazas);
  Sentry.captureException(error, { mechanism: { handled: true, type: 'frontera-de-errores' } });
}
