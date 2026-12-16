# ADR 0221 — Puntos de coincidencia en medio de la canción

Fecha: 2026-12-16 · Estado: aceptada · Amplía:
[ADR 0207](./0207-tocar-canciones-la-tablatura-corre-con-el-video.md) · Se apoya
en: [ADR 0218](./0218-el-trozo-que-se-repite-se-elige-por-compases.md)

## Contexto

En `/tocar` la tablatura y el vídeo se hacían coincidir con dos números: dónde
empieza y a qué ritmo va. Vale para una grabación que lleva el tempo del
fichero, o uno parecido y constante. No vale para la que acelera en el
estribillo, la que tiene un calderón, ni para un directo: se ajusta el principio,
y a media canción la marca ya va por otro compás.

## Decisión

**La coincidencia admite, además, compases clavados a su momento del vídeo.**

- **Un punto dice «el compás N empieza aquí».** Se pone con el vídeo en ese
  momento: se elige el compás —sale el que marca la tablatura, y se cambia con
  dos botones— y se pulsa «Aquí empieza el compás N». Está en «Más», debajo de
  «Que coincidan», en «Si más adelante se descoloca».
- **Entre el principio y un punto, y entre dos puntos, el tiempo se reparte por
  igual.** Del último punto en adelante vuelve a mandar el ritmo. Sin puntos,
  todo es como antes (`enLaTablatura` y `enElVideo`, en `core/tutorial`).
- **Manda lo último que se dice.** Un punto que deja de tener sentido con el
  nuevo —un compás anterior que sonaría después— se quita. «Aquí empieza», que
  es el punto del primer compás, se lleva los que quedarían antes.
- **Cada punto se retoca y se quita**: «Antes» y «Después» lo mueven cincuenta
  milésimas, sin cruzarse con sus vecinos, igual que el principio.
- **Caben dieciséis**, y antes del principio no se clava ninguno: la pantalla lo
  dice.
- **Se guardan con la canción**: la columna `tutoriales.puntos`, un `jsonb` con
  el compás y dos números por punto (migración `0015`). Lo que llega se lee sin
  creérselo: en orden, cada uno más tarde que el anterior en los dos relojes, o
  no se guarda.

## Alternativas descartadas

- **Un salto en vez de un reparto**: que el punto corrija de golpe y lo anterior
  quede como estaba. Deja un trozo de vídeo sin tablatura o un trozo de
  tablatura dos veces, y repetir un compás que cruza el salto no tiene vuelta.
- **Marcar el pulso tocando la pantalla** a lo largo de toda la canción. Es lo
  más exacto, y pide tres minutos de atención para arreglar un desajuste que
  casi siempre son dos o tres sitios.
- **Detectar el tempo del sonido.** Del vídeo de YouTube no se puede leer el
  audio —es un marco de otro origen—, y con el fichero propio sería un motor
  nuevo sin medir.
- **Guardar solo el compás y el momento del vídeo**, y sacar su sitio en la
  tablatura del fichero cada vez. Ata las cuentas del dominio a tener la
  tablatura abierta; con el momento guardado son tres números y una regla de
  tres.

## Consecuencias

- Mover el principio con puntos puestos no pasa del primero.
- Un punto mal puesto estropea dos tramos, el de antes y el de después: por eso
  cada uno enseña su momento con centésimas y tiene su «Quitar».
- La copia de «mis datos» los lleva, con el resto de la fila.
- **La columna nueva pide migrar antes de publicar** (`pnpm db:migrate`,
  `docs/DESPLIEGUE.md`): sin ella, listar y guardar canciones para seguir falla.
- En un teléfono el panel «Más» ya tapa casi toda la tablatura al abrirlo entero:
  el apartado nuevo queda debajo y se llega desplazando.
- Comprobado en un navegador con un WAV y un MusicXML de ocho compases de dos
  segundos, a 1280, 390 y 320 de ancho: sin punto, a los 4 s y a los 8 s la marca
  va por los compases 3 y 5; con el compás 4 clavado en 0:03,3, por el 4 y el 6,
  y al segundo 1 por el 2, que es lo que da el reparto; quitado el punto, vuelve
  al 3 y al 5. El panel cabe, sin botones por debajo de 44 px ni errores de
  consola. No está probado con una grabación que cambie de tempo de verdad, con
  YouTube, en un teléfono ni en Safari.
