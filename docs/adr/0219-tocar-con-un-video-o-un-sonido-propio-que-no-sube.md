# ADR 0219 — Tocar con un vídeo o un sonido propio, que no sube

Fecha: 2026-12-16 · Estado: aceptada · Amplía:
[ADR 0207](./0207-tocar-canciones-la-tablatura-corre-con-el-video.md) · Se apoya
en: [ADR 0023](./0023-grabar-solo-el-sonido.md) · Ajustada por:
[ADR 0220](./0220-una-cancion-con-fichero-propio-se-guarda-sin-el.md) (ya se
guarda, sin el fichero)

## Contexto

En `/tocar` lo que sonaba era siempre un vídeo de YouTube. Quien no quiere
YouTube, o quiere tocar encima de la grabación de su grupo o de un ensayo, no
tenía cómo: la tablatura solo sabía seguir a ese marco.

## Decisión

**Al montar una canción se puede elegir, en vez del enlace, un vídeo o un sonido
del propio equipo.**

- **Suena desde el aparato y no sube.** El navegador lo lee del disco con una
  dirección `blob:` que solo existe en esa pestaña, y se suelta al cerrar la
  canción. No se le pide nada a ningún tercero: con un fichero propio no hay
  marco de YouTube ni conexión a nadie.
- **Habla la misma interfaz que el de YouTube** (`media/medio-propio.ts`,
  `mandarElMedio`): quien une el medio con la tablatura no sabe cuál tiene
  delante, y todo lo demás —la coincidencia, la velocidad, repetir por compases—
  funciona igual.
- **Una canción así no se guarda en la cuenta**, y la pantalla lo dice al
  elegirlo. Guardarla sin su sonido sería guardar media canción; guardarla con él
  sería subir audio.
- **Con un fichero elegido, el enlace no cuenta.** Si están los dos, suena el
  fichero.
- **Un sonido no deja el hueco del vídeo**: ese sitio se lo queda la tablatura.

## Alternativas descartadas

- **Guardar la canción y volver a pedir el fichero al abrirla.** Es lo que haría
  falta para no perder la coincidencia ajustada, pero pide que el formato de la
  canción guardada admita «sin vídeo» y una pantalla para reponer el fichero. Se
  deja para cuando alguien lo eche en falta.
- **Guardar el fichero en el navegador** (IndexedDB). Un vídeo ocupa cientos de
  megas, el navegador lo borra cuando quiere y la canción seguiría sin estar en
  el otro aparato.
- **Subirlo a la cuenta.** Es subir audio: lo que este proyecto no hace
  ([ADR 0023](./0023-grabar-solo-el-sonido.md)).

## Consecuencias

- Al recargar la página, una canción con fichero propio hay que montarla otra
  vez, y la coincidencia ajustada se pierde.
- El tope es medio giga: por encima no se abre y se dice.
- Lo que el navegador no sepa reproducir —un códec raro, o un fichero que no era
  lo que decía— se dice en pantalla, y el hueco del vídeo se quita.
- Comprobado en un navegador con un WAV de veinticuatro segundos y un MusicXML de
  ocho compases, a 1280, 390 y 320 de ancho: suena, los compases avanzan, repetir
  un compás vuelve, parar para, y la página no pide nada fuera del equipo. No está
  probado con un vídeo de verdad, en un teléfono ni en Safari.
