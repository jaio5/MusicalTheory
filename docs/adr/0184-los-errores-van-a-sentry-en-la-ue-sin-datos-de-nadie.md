# ADR 0184 — Los errores van a Sentry en la UE, sin datos de nadie

Fecha: 2026-11-24 · Estado: aceptada, **sin ejecutar contra Sentry** · No cambia
[ADR 0110](./0110-contar-sin-seguir.md)

## Contexto

La aplicación va a publicarse en Vercel y a cobrar desde el primer día. Hasta hoy, lo
que falla en producción solo queda en el registro de la plataforma: un `console.warn`
con `[cobro] ` cuando el webhook no puede atender un aviso, cuando una devolución no
sale o cuando una deuda pasa a `devoluciones_debidas` (adr/0183). **Nadie mira el
registro de Vercel a diario**, y un webhook que contesta 500 durante tres días deja el
plan de alguien mal sin que lo sepa nadie. Lo mismo con el gasto de la IA: el techo
(`IA_TOPE_*_USD`, adr/0114) cierra la IA a todos, también a quien paga, y hoy nadie se
entera de que se acerca hasta que se cierra.

Hacía falta algo que **avise por correo** de un fallo, con su pila, y que no se lleve
datos de quien usa la aplicación.

## Decisión

Decidida por el titular el 24 de noviembre de 2026: **Sentry, en su región de la UE**.

- **Sin DSN no hay Sentry.** `SENTRY_DSN` (servidor) y `NEXT_PUBLIC_SENTRY_DSN`
  (navegador), como el correo y el cobro: sin ellos no se importa el SDK, no se arranca
  y no sale nada. El del navegador lo escribe Next al construir, así que sin él nadie
  pide el SDK (`src/instrumentation-client.ts`); con él, va en un trozo aparte que se
  pide después de pintar. **El trozo se construye igual**: Turbopack no tira el
  `import()` de la rama muerta, y cada página lleva un cargador de 232 bytes.
- **`@sentry/nextjs` fijada a versión exacta**, con `next: ^16.0.0-0` en sus
  dependencias de pares. Entró la 11.11.0, del 5 de noviembre de 2026; hoy es la
  11.26.0, subida el 12 de diciembre porque la vieja arrastraba `vite` y
  `minimatch` con avisos. **Sin `withSentryConfig`**: no se
  envuelve `next.config.ts` ni se suben mapas de fuente; se arranca en
  `src/instrumentation.ts` (`register` y `onRequestError`) y en
  `src/instrumentation-client.ts`, que son las convenciones de esta versión de Next.
- **Nada de nadie**, en tres capas:
  1. **Lo que el SDK recoge, apagado** (`RECOGER_NADA` en
     `core/errores-sin-datos.ts`). **En la versión 11 `sendDefaultPii` ya no existe**: lo
     sustituye `dataCollection`, que **de serie lo recoge todo** —usuario e IP, cookies,
     cabeceras, cuerpos, consultas, lo que entra y sale del modelo y las variables de la
     pila—. Se apaga categoría a categoría.
  2. **Integraciones fuera**: la consola (migas de lo que se escribe en el registro),
     las variables locales, la sesión del proceso en el servidor —lleva el usuario
     del ámbito y no pasa por las cribas, que solo ven eventos—, y en el navegador
     las sesiones (contar visitas es de la analítica propia), el idioma y el huso, y
     las trazas.
  3. **Las cribas, nuestras** (`limpiarEvento`, `limpiarMiga`, `limpiarTramo`), en el
     `beforeSend`, `beforeBreadcrumb` y `beforeSendSpan` de los dos lados: fuera
     `user`; de la petición, solo método y dirección sin consulta; fuera toda clave
     que se llame `pregunta`, `question`, `directrices`, `texto`, `cookie`,
     `headers`… a cualquier profundidad; y en cada texto que queda, recortado antes a
     2.000 caracteres (adr/0115), se tachan correos, claves, IPs y consultas. Las migas, por lista blanca: navegación y red, sin
     cuerpos. Lo vigilan `core/errores-sin-datos.test.ts` y, con el SDK de verdad y un
     transporte que guarda los sobres, `server/errores.sdk.test.ts`.
- **Sin Session Replay** (no se añade) y **sin trazas** salvo `SENTRY_TRAZAS` o
  `NEXT_PUBLIC_SENTRY_TRAZAS` entre 0 y 1.
- **Los avisos que importan, con nombre y con identificadores** (`avisarASentry`),
  además del `console.warn` de siempre: el webhook que contesta 5xx (`cobro-webhook`,
  con el tipo y el `id` del aviso), cortar y devolver que no termina
  (`cobro-cortar-y-devolver`, `cobro-sin-cortar`, `cobro-devolucion-pendiente`), la
  deuda apuntada (`cobro-deuda`, una incidencia por suscripción) y el gasto de la IA al
  pasar del 80 % de un tope (`ia-tope-cerca`, una incidencia por tope y periodo). Ni
  el identificador de la cuenta: con el de Stripe se encuentra todo.
- **El envío va después de contestar** (`after` de Next): en Vercel la función se
  congela al responder y un envío a medias se perdería.
- **El navegador manda directo a Sentry**, así que su origen —uno, el del DSN— entra en
  `connect-src` de la CSP, solo con DSN (`src/proxy.ts`).

## Por qué no contradice el ADR 0110

El 0110 dice que la analítica es nuestra y que no se sigue a nadie. Esto **no es
analítica ni seguimiento**: no cuenta visitas —la integración de sesiones está fuera—,
no identifica a nadie —sin usuario, sin IP guardada, sin cookie, sin identificador en
el aparato— y no guarda nada en el navegador. Recibe **un fallo cuando ocurre**, que es
lo que haría el registro de la plataforma, con lo que hace falta para arreglarlo: qué
ha fallado, en qué parte del código, en qué página. Sí es **un tercero que recibe
datos**, y por eso está en la política, en el registro de tratamientos y en lo que
tiene que revisar el abogado.

## Alternativas descartadas

**GlitchTip alojado por nosotros**, que habla el mismo protocolo que Sentry. Los datos
no saldrían a nadie, pero es un servicio más —su Postgres, su Redis, sus copias, sus
actualizaciones— que mantener para una persona y que, si se cae, se cae callado: justo
lo que se quiere evitar. Se puede pasar después sin tocar el código: basta otro DSN.

**Solo los registros de Vercel.** Sin tercero nuevo, y ya están. No avisan: hay que
entrar a mirarlos, y cuánto guardan depende del plan. La razón de esto es que alguien se
entere sin mirar.

**`@sentry/browser` y `@sentry/node` a mano, o mandar por `fetch` al endpoint de
ingesta.** Más ligero en el navegador, y con un `fetch` sin dependencias. Se queda la
integración oficial porque es compatible con Next 16, porque en el navegador **no pesa
nada sin DSN y con DSN va aparte**, y porque `captureRequestError` y el formato de los
sobres cambian con Next y con Sentry: mantenerlo a mano es seguirles.

**Un túnel por una ruta propia** (`tunnel`), para que el navegador no hable con Sentry
y la IP no le llegue ni en la conexión. Es más privado y no toca la CSP, y es una ruta
pública más que reenvía lo que le manden, con su tope y su validación. **Queda como
alternativa abierta**: hoy la IP llega en la conexión y el proyecto se configura para
no guardarla (`docs/DESPLIEGUE.md`).

## Consecuencias

- Sentry es un encargado nuevo: `docs/REGISTRO-DE-TRATAMIENTOS.md`, la política de
  privacidad —solo si hay DSN— y `docs/LEGAL-PARA-REVISAR.md` (acuerdo de tratamiento y
  transferencias). **Functional Software, Inc. no tiene entidad en la UE**: los datos de
  los eventos se guardan en Fráncfort, y los de la organización —cuentas, ajustes, las
  claves DSN— en EE. UU.
- Un fallo en el primer instante, antes de que llegue el trozo del SDK al navegador, no
  se cuenta.
- El aviso del 80 % es «una vez por periodo» **por proceso**: varias instancias pueden
  mandar un evento cada una, y Sentry los junta en la misma incidencia por su huella.
- `pnpm listo` avisa si falta el DSN, sin exigirlo, y falta si no es de la UE.
- Nada de esto se ha ejecutado contra Sentry: `docs/PARA-PUBLICAR.md`.
