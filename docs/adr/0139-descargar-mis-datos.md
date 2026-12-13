# ADR 0139 — Descargar mis datos

Fecha: 2026-10-15 · Estado: aceptada

## Contexto

Abrir al público con cuentas obliga al derecho de acceso y al de portabilidad (RGPD,
arts. 15 y 20): quien lo pide recibe **todo** lo que hay suyo, en un formato que
otro programa lea. Lo difícil no es leer sino no dejarse nada cuando se añada una
tabla.

## Decisión

- **`GET /api/cuenta/datos`** (`app/api/cuenta/datos/route.ts`): autenticado, cinco
  por minuto y cuenta, `Content-Disposition: attachment` y `no-store`. `GET` porque
  no cambia nada. Si la base falla a mitad, 502 y no un fichero a medias.
- **`server/mis-datos.ts` tiene `CADA_TABLA`**: toda tabla del esquema se exporta
  (con `queEs`, para qué se guarda) o se declara `no-es-de-nadie` con su porqué.
  **Un test recorre `db/schema.ts` y falla si hay una tabla sin entrada**, y si una
  columna con pinta de secreto no está en `sin`.
- **No salen los hashes, los vales ni los intentos de entrar.** No sirven a su dueño
  y en un fichero descargado son material para probar contraseñas; los intentos son
  seguridad ajena a la persona (art. 15.4: no perjudicar derechos de terceros).
- **JSON**, porque es lo que la base ya guarda dentro de `progress` y `songs`.
- **El botón** (`features/account/DescargarMisDatos.tsx`) está en `/cuenta#privacidad`.

## Consecuencias

- Una tabla nueva rompe un test hasta que alguien decide qué hacer con ella.
- Lo que vive solo en el navegador (el lienzo, las sesiones de práctica) no sale: no
  está en la base.

## Alternativas descartadas

1. **Pedirlo por correo al titular.** Sin proceso detrás, y para cuentas es lo que
   una aplicación debe poder hacer sola.
2. **Volcar las tablas sin filtrar.** Entregaba el hash de la contraseña.
3. **Una lista de tablas sin test.** Es la que se queda vieja en silencio.
4. **`POST`.** Obligaba a JavaScript y no aportaba nada: no cambia nada en el servidor.
