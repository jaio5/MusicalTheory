# ADR 0140 — Preparar la beta: `listo`, dos caminos, `humo` y un rótulo

> **Matizado por [ADR 0147](./0147-el-tema-sigue-al-sistema-y-la-barra-se-queda-con-lo-suyo.md):** «Versión de prueba» ya no sale en la barra; va en el pie de la portada y en `/cuenta`.

Fecha: 2026-10-15 · Estado: aceptada

## Contexto

Publicar pedía una lista de lo que hace falta repartida entre `DESPLIEGUE.md`,
`.env.example` y siete ficheros del servidor, y cada uno **calla** cuando falta lo
suyo. Y de los dos caminos de despliegue, ninguno estaba escrito como ficheros.

## Decisión

- **`pnpm listo [.env.produccion] [--camino=vercel|docker]`**
  (`server/listo-para-publicar.ts` y `scripts/listo.ts`): pregunta todo a la vez,
  variable a variable. Es pura —recibe el entorno— y **nunca imprime un secreto**:
  dice si está y si tiene buena forma. Usa las constantes de la aplicación (largo
  del secreto, topes de serie, `MODEL_PRICES`) para no tener dos verdades.
  `.env.produccion.example` es la plantilla.
- **Vercel**: `vercel.json` con `fra1`. `preferredRegion` está deprecated en Next 16.
- **VPS**: `Caddyfile` y `compose.produccion.yml`
  (`docker compose -f compose.yml -f compose.produccion.yml up -d --build`). Pide
  Compose 2.24 o más por `!reset`; `DOMINIO` obligatorio; solo se publican el 80, el
  443 y el 443/udp, nunca el 3000 ni el 5432. Compresión **zstd y gzip** en Caddy:
  el de serie no trae Brotli. `request_body` de 128 KB da el 413 que Next no da.
- **`pnpm humo https://dominio [--correo=] [--sin-registro]`**
  (`core/humo-publicada.ts`, `scripts/humo-publicada.ts`): sin navegador, comprueba
  páginas, cabeceras, la subida a https, que el 3000 no conteste desde fuera y un
  registro de punta a punta que **borra su cuenta**.
- **El rótulo**: `server/beta.ts`, `enBeta()` encendido salvo `BETA=0`. «Versión de
  prueba» sale en la barra solo desde 80 rem y siempre en el pie de la portada.
  Encendido por omisión: olvidar la variable no puede presentar como terminado lo que
  no lo está. Se lee en cada petición, no al construir.

## Consecuencias

- El paso 5 de `DESPLIEGUE.md` es pasar `pnpm listo` hasta que diga lista; el 8
  empieza con `pnpm humo`.
- **Ensayado en casa** el 15 de octubre de 2026 (`DESPLIEGUE.md`, «El ensayo
  general»): `compose.produccion.yml` levanta, y `humo` pasa contra él. **Sin
  probar** en un servidor público, con su certificado de Let's Encrypt.
- `MAIL_*`, `METRICAS_CLAVE` y los cuatro topes son obligatorios para la beta.

## Alternativas descartadas

1. **La lógica de `listo` en `core/`.** Lee entorno y constantes del servidor.
2. **Ampliar `scripts/humo.mjs`.** Es el de la integración continua, con navegador y
   sin base; mezclarlos los hacía depender uno del otro.
3. **`compress: false` en Next.** Con la cabecera `Accept-Encoding` quitada en Caddy,
   comprime él una sola vez y Next sigue sirviendo bien detrás de cualquier otro proxy.
4. **Una franja fija de beta, un rótulo superpuesto o «beta» en la marca.** El
   rótulo solo cabe donde hay sitio, y la marca no cambia de nombre por una fase.
