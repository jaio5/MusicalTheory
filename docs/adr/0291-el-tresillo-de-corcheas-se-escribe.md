# ADR 0291 — El tresillo de corcheas se escribe en la hoja

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0049](./0049-la-rejilla-llega-a-la-semicorchea.md)

## Contexto

El punteo vive en una rejilla de semicorcheas (adr/0049): una nota empieza en un
cuarto de pulso y dura una de siete figuras. Un tresillo no cabe ahí —tres notas
en un pulso caen en 0, 1/3 y 2/3—, así que no se podía escribir, y es de lo
primero que toca quien hace un blues o un shuffle.

## Decisión

**Hay una duración más, la corchea de tresillo (`TRESILLO`, un tercio de pulso),
y la nota que la lleva vive en los tercios del pulso.**

- **No entra en `NOTE_LENGTHS`.** Esa lista es la rejilla con la que se redondea
  lo oído, se parten las notas ligadas y se escriben las figuras de un acorde: un
  tercio ahí dentro haría salir tresillos donde alguien tocó una corchea corta.
  `snapLength` solo devuelve el tresillo si le llega tal cual.
- **Una regla, en un sitio** (`inicioDe`): si la nota dura un tresillo empieza en
  el tercio más cercano; si no, en la semicorchea. La siguen escribir, mover,
  cambiar de figura y leer lo guardado, así que las tres notas se quedan en su
  sitio aunque pasen por un JSON.
- **Se pide de dos maneras**: la figura «corchea de tresillo» del selector, que al
  pulsar en el pentagrama cae en el tercio más cercano a donde se pulsó; y
  «Tresillo» en «Lo que dura» de la nota elegida, que es la que hay en un
  teléfono y en la vista «Tab». Las flechas la mueven de tercio en tercio.
- **En el pentagrama**, las de un mismo pulso van unidas por una barra con un «3»
  y las plicas hacia el lado de la mayoría; una suelta lleva su corchete y su
  «3». La etiqueta de cada nota dice «corchea de tresillo».
- **Suena y se exporta a MIDI exacta.** A la IA viaja en semicorcheas —la rejilla
  que conoce y que el servidor comprueba—. Al MusicXML sale escrita
  ([adr/0292](./0292-el-tresillo-sale-escrito-en-el-musicxml.md)) y a la tab en
  texto, en tres columnas ([adr/0293](./0293-el-tresillo-en-la-tab-en-texto.md)).

## Alternativas descartadas

- **Bajar la rejilla a un doceavo de pulso**, que contiene tercios y cuartos. Toda
  nota oída podría caer en un tercio, y la transcripción —medida en semicorcheas—
  empezaría a escribir tresillos que nadie tocó; además pide figuras para
  duraciones que no las tienen.
- **Un grupo «tresillo» como objeto del modelo**, con sus tres notas dentro. Es lo
  que hace un editor de partituras, y aquí obliga a que mover, borrar, ligar,
  exportar y la tablatura sepan de grupos. Con la duración basta: el grupo se
  deduce al dibujar (`gruposDeTresillo`).
- **Una marca `tresillo` en la nota**, con la duración de corchea. Dos campos que
  pueden contradecirse, y el reproductor tendría que mirar la marca para saber
  lo que dura.
- **Que el tresillo también viaje a la IA y al MusicXML.** Cambia el contrato de
  «Pregúntale por tu canción» —y con él lo medido contra el modelo— y la cuenta
  de divisiones del MusicXML; queda apuntado.

## Consecuencias

- Solo el tresillo de corcheas: ni de negras ni de semicorcheas, ni otros grupos.
- **La toma no lo reconoce**: lo tocado se sigue cuadrando en semicorcheas, y un
  tresillo se arregla a mano.
- Un tresillo con huecos se dibuja con las notas que tenga: no hay silencios
  escritos, así que no se completa.
- La IA lo lee en semicorcheas; en el MusicXML sale escrito (adr/0292) y en la
  tab en texto, en tres columnas con su «3» (adr/0293).
- Comprobado en Chromium a 1280: tres corcheas de tresillo escritas pulsando
  caen en 1, 1,33 y 1,67, salen barradas con su «3», la flecha mueve una un
  tercio y la tablatura las enseña; sin errores en la consola. No se ha oído, ni
  probado en un teléfono.
