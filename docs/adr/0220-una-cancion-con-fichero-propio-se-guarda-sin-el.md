# ADR 0220 — Una canción con fichero propio se guarda sin él

Fecha: 2026-12-16 · Estado: aceptada · Ajusta:
[ADR 0219](./0219-tocar-con-un-video-o-un-sonido-propio-que-no-sube.md) · Se apoya
en: [ADR 0207](./0207-tocar-canciones-la-tablatura-corre-con-el-video.md),
[ADR 0023](./0023-grabar-solo-el-sonido.md)

## Contexto

Una canción montada en `/tocar` con un vídeo o un sonido del equipo no se podía
guardar ([ADR 0219](./0219-tocar-con-un-video-o-un-sonido-propio-que-no-sube.md)).
Al recargar había que montarla otra vez: volver a traer la tablatura, elegir la
pista y ajustar de nuevo dónde empieza y a qué ritmo va, que es lo que más cuesta
y lo único que no se puede sacar de ningún fichero.

## Decisión

**Se guarda todo menos el sonido, y al abrirla se vuelve a pedir el fichero.**

- **A la cuenta va lo de siempre**: el título, la pista de tablatura y la
  coincidencia. El campo del vídeo va vacío (`SIN_VIDEO`, en `core/tutorial`), y
  eso es lo que dice que la canción se toca con un fichero del equipo. Del
  fichero no se guarda nada: ni su contenido, ni su nombre, ni su tamaño.
- **Al abrir una guardada así, antes de sonar, la pantalla pide el fichero**
  («El vídeo o el sonido de esta canción»), con la misma pieza que al montarla
  (`features/tocar/ElegirPropio.tsx`). Elegido, suena con la coincidencia
  guardada. Sin elegirlo se puede volver a las canciones.
- **No se comprueba que sea el mismo fichero.** Quien elige otra grabación de la
  misma canción la toca con la coincidencia de la anterior y la retoca si hace
  falta; guardarla entonces escribe encima.
- **Un dato al que le falta el campo del vídeo no se lee como «sin vídeo»**: es
  un dato roto, como antes.
- La columna `tutoriales.video` ya era texto sin tope: no hay migración.

## Alternativas descartadas

- **Seguir sin guardarla.** Era lo decidido en el 0219, por no guardar «media
  canción». Pero la mitad que se perdía es la que cuesta rehacer.
- **Guardar el nombre o una huella del fichero para reconocerlo al abrir.** El
  nombre de una grabación propia es un dato más de la persona en la base, y una
  huella obliga a leer medio giga antes de sonar. Lo que se ganaría es avisar de
  «este no es el mismo», y tocar con otra toma es un uso tan bueno como el otro.
- **Guardar el fichero en el navegador** (IndexedDB u OPFS). Lo ya descartado en
  el 0219: pesa cientos de megas, el navegador lo borra cuando quiere y no está
  en el otro aparato.
- **Recordar el fichero con la API de acceso a ficheros** (`showOpenFilePicker`
  y su asa guardada). Solo existe en Chromium de escritorio y pide permiso otra
  vez en cada visita: dos caminos para ahorrar un clic en un navegador.

## Consecuencias

- Del 0219 deja de valer «una canción así no se guarda en la cuenta» y la
  consecuencia de que la coincidencia se pierde al recargar.
- Una canción guardada sin vídeo no suena en un aparato donde no esté el
  fichero: se abre, lo pide, y sin él no hay más que volver.
- La política de privacidad y la copia de «mis datos» dicen que el identificador
  del vídeo se guarda solo si la canción se toca con YouTube.
- Comprobado en un navegador contra una base local, con un WAV y un MusicXML de
  ocho compases: guardar sube el título, la coincidencia y la pista, con el vídeo
  vacío; tras recargar, la canción está en la lista, al abrirla pide el fichero y
  con él suena y los compases avanzan. La pantalla que lo pide cabe a 390 y a
  320 de ancho, y la página no pide nada fuera del equipo. No está probado con un
  vídeo de verdad, en un teléfono ni en Safari.
