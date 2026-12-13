/**
 * Lo que corre en el navegador antes de que React tome la página.
 *
 * Solo arranca Sentry, y **solo si `NEXT_PUBLIC_SENTRY_DSN` estaba al
 * construir**: Next escribe esa variable en el paquete, así que sin ella esta
 * condición es `false` desde el principio y el SDK no se pide nunca
 * ([adr/0184](../docs/adr/0184-los-errores-van-a-sentry-en-la-ue-sin-datos-de-nadie.md)).
 * **El trozo sí se construye**: Turbopack no tira el `import()` de la rama muerta
 * —se probó leyendo la variable tal cual en la condición, y sigue—, así que queda
 * en `.next/static` y cada página lleva un cargador de 232 bytes que nadie llama.
 *
 * Con ella, el SDK va en un trozo aparte que se pide **sin esperar**: la
 * documentación de esta versión dice que lo asíncrono de aquí no se espera
 * (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation-client.md`),
 * y es lo que se quiere —no retrasar la primera pintura por un SDK—. El precio es
 * que un fallo en el primer instante, antes de que llegue el trozo, no se cuenta.
 */

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn !== undefined && dsn !== '') {
  const trazas = process.env.NEXT_PUBLIC_SENTRY_TRAZAS;
  import('./app/errores-del-navegador')
    .then((m) => m.arrancar(dsn, trazas))
    .catch(() => {
      // Sin el trozo —sin red, un bloqueador— la aplicación funciona igual.
    });
}

// Un módulo y no un guion suelto: así TypeScript deja importarlo en su prueba.
export {};
