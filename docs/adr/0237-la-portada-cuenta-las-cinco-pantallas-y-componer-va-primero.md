# ADR 0237 — La portada cuenta las cinco pantallas, y componer va primero

Fecha: 2026-12-20 · Estado: aceptada · Ajusta:
[ADR 0143](./0143-la-portada-en-cuatro-apartados.md)

## Contexto

El apartado de pantallas de la portada se había quedado atrás respecto a la
aplicación:

- Decía «Cuatro pantallas, cuatro cosas» y enseñaba cuatro tarjetas; la
  aplicación tiene cinco, y faltaba «Tocar» (adr/0207).
- De componer decía «Pulsa acordes y te dice por dónde puede seguir la canción»,
  que es como se componía antes de entrar tocando (adr/0190), de subir una
  grabación (adr/0229) y de empezar de una idea (adr/0231).
- A «¿Reconoce acordes?» contestaba «a medias», de antes del modelo de acordes
  (adr/0233).
- Las cuatro tarjetas medían lo mismo: componer, que es lo que se viene a hacer,
  pesaba lo que la cejilla.

## Decisión

- **Cinco tarjetas en cinco celdas.** Componer y aprender, arriba y más anchas;
  profesor, tocar y herramientas, debajo. En dos columnas, componer ocupa su
  fila. Componer lleva la superficie alzada; las demás, la de siempre.
- **El titular no cuenta**: «Cada cosa en su pantalla». Un número en un titular
  se ha quedado viejo dos veces.
- **Componer dice lo de hoy**: tocar, subir una grabación o partir de una idea,
  que sale escrito en acordes y tablatura, y la IA propone por dónde seguir.
- **«¿Reconoce acordes?»** contesta con la cifra medida a ciegas: el acorde
  exacto, algo más de seis de cada diez veces con guitarra acústica (63 %,
  adr/0233), y que marca los que duda.

## Lo comprobado

- `paginas.test.tsx`: las cinco tarjetas llevan a su pantalla.
- Capturas en 1280×800 y 390×844 con Chromium.

## Alternativas descartadas

- **Añadir «Tocar» como quinta tarjeta igual.** En cuatro columnas deja una
  sola en la segunda fila, con tres cuartos de pantalla vacíos al lado.
- **«Cinco pantallas, cinco cosas».** Es el titular que ya se quedó viejo.
- **Un apartado nuevo para componer con una captura.** Una foto de la
  aplicación en vez de la aplicación; lo que se prueba en la portada es el
  afinador y la rueda, que funcionan ahí mismo (adr/0143).

## Consecuencias

- Si cambia la cifra del modelo, cambia la respuesta de la portada: está escrita
  a mano, no sale de un fichero de medidas.
