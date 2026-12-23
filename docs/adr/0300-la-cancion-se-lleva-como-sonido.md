# ADR 0300 — La canción se lleva como sonido, tal como suena

Fecha: 2026-12-23 · Estado: aceptada · Completa:
[ADR 0298](./0298-las-capas-se-llevan-mezcladas.md)

## Contexto

La canción se descarga en MIDI y en MusicXML (adr/0142, adr/0197), y las capas
grabadas, sueltas o mezcladas entre sí (adr/0283, adr/0298). Lo que no se podía
llevar es **lo que se oye al pulsar «Escuchar»**: los acordes, la banda y lo
grabado encima, juntos. Para mandárselo a alguien había que grabar la salida del
equipo con otro programa. adr/0298 lo dejó pendiente porque pide hacer sonar el
reproductor fuera de tiempo real.

## Decisión

- **«Sonido», en «Hoja» → «Llevársela», baja un WAV de la canción entera** como
  sonaría ahora: con la banda si está encendida, cada pista a su volumen, el
  punteo y las capas que suenan.
- **Lo hace el mismo reproductor, con la misma cuenta** (`enUnFichero`,
  `audio/progression-player.ts`): lo que programa cada sonido contra el reloj es
  una sola función, y aquí el reloj es el de un `OfflineAudioContext`. El fichero
  no puede sonar distinto de lo que se oye porque no hay una segunda manera de
  hacerlo sonar.
- **En un reproductor aparte**, con la mezcla y las capas dichas a mano: hacer el
  fichero no corta ni cambia lo que esté sonando.
- **Un canal, 44,1 kHz y dieciséis bits**, y lo que duran la canción y la cola de
  las capas. Si la suma se pasa del tope baja entera, como la mezcla de las capas.
- **Se queda en el equipo**: se hace en el navegador y se descarga. No se sube.
- Mientras se hace, el botón lo dice y no se deja pulsar; si el navegador no
  tiene con qué hacerlo, se avisa y no se baja nada.

## Alternativas descartadas

- **Grabar la salida mientras suena** (`MediaRecorder` sobre el destino). Tarda
  lo que dura la canción, obliga a oírla entera y da un formato comprimido que
  depende del navegador.
- **Sintetizar las muestras a mano en `core/`**, sin Web Audio. Serían dos
  maneras de hacer sonar un acorde, y la segunda se iría separando de la primera
  con cada cambio del reproductor.
- **Estéreo.** Hoy nada de lo que suena está colocado a un lado; dos canales
  iguales solo doblan el fichero.
- **MP3 u otro comprimido.** Pide un codificador que el navegador no trae o un
  paquete nuevo; un WAV lo abre cualquier programa.

## Consecuencias

- El sonido es el del reproductor: osciladores y ruido filtrado, no una guitarra.
  El fichero sirve para enseñar la idea, no como grabación.
- Al sonar en vivo, lo que se pasa del tope lo recorta la salida del equipo; en
  el fichero baja entero. Con la banda puesta el fichero puede oírse algo más
  bajo que en vivo.
- El compás de entrada no va: es para quien graba encima.
- Comprobado en Chromium, con y sin banda. Sin probar en Safari ni con una capa
  grabada con un micro de verdad.
