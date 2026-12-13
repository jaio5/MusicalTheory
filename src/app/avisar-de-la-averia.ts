/**
 * Dice a Sentry que una pantalla se ha roto, si esta copia tiene Sentry
 * ([adr/0184](../../docs/adr/0184-los-errores-van-a-sentry-en-la-ue-sin-datos-de-nadie.md)).
 *
 * Lo llaman las tres fronteras de errores (`error.tsx`, `(marco)/error.tsx`,
 * `global-error.tsx`). **Pesa lo que pesa esta función**: el SDK se pide con
 * `import()` y solo si `NEXT_PUBLIC_SENTRY_DSN` estaba al construir.
 *
 * **Un error con `digest` no se manda**: viene del servidor, y allí ya lo ha
 * mandado `onRequestError` (`src/instrumentation.ts`) con la pila de verdad; lo
 * que llega aquí es un mensaje genérico con el mismo `digest`, y mandarlo dos
 * veces abriría dos incidencias de un solo fallo.
 */
export function avisarDeLaAveria(error: Error & { readonly digest?: string }): void {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (dsn === undefined || dsn === '' || error.digest !== undefined) {
    return;
  }
  const trazas = process.env.NEXT_PUBLIC_SENTRY_TRAZAS;
  import('./errores-del-navegador')
    .then((m) => m.avisarDelError(error, dsn, trazas))
    .catch(() => {
      // Si el trozo no llega —sin red, un bloqueador—, la avería se ve igual.
    });
}
