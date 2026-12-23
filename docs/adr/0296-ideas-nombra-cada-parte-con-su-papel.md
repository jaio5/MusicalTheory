# ADR 0296 — Ideas nombra cada parte con su papel

Fecha: 2026-12-23 · Estado: aceptada · Sigue a:
[ADR 0269](./0269-el-papel-de-una-parte-se-lee-donde-no-hay-selector.md)

## Contexto

Donde no hay un selector de «Sección», el nombre de una parte lleva su papel
delante (adr/0269): la tab en texto, el MusicXML, el MIDI y Ensayar. Ideas se
quedó fuera: lo que ya se había recibido —las correcciones a toda la canción,
las variantes de «Pregúntale por tu canción», la parte en la tonalidad vecina— y
el selector «De qué parte» decían solo el nombre. Con una parte llamada «La de la
playa» que hace de estribillo, «Tocar «La de la playa» dos veces seguidas» no
decía que lo que se repite es el estribillo, que es justo por lo que se propone.

## Decisión

**En Ideas, una parte se nombra con `nombreConPapel`**, la misma función y las
mismas dos reglas: no se repite si el nombre ya lo dice, y una idea no lleva
nada. Lo usan el selector «De qué parte», las frases de los cambios en toda la
canción (tocar otra vez, repetir detrás de, quitar, ordenar), la variante de
«Pregúntale por tu canción» y la parte en la vecina.

**Menos al proponer un papel**: «Que «La de la playa» haga de estribillo» lleva
el nombre a secas, porque el papel es lo que se está cambiando.

## Alternativas descartadas

- **Una etiqueta de color con el papel junto al nombre**, como la marca de ensayo
  de la hoja (adr/0275). Son frases, no rótulos: una etiqueta a mitad de frase la
  rompe, y el lector de pantalla la lee dos veces.
- **Que las ideas recibidas se vuelvan a pedir al cambiar el papel.** El papel
  cambia lo que el motor propone, pero pedirlo otra vez borra lo que se estaba
  mirando y, con la IA, gasta cupo sin que nadie lo pida. La idea se queda como
  se recibió.
- **Decir el papel en las lecciones.** Las lecciones no nombran partes de la
  canción: no hay dónde ponerlo.

## Consecuencias

- Lo que se enseña sigue el papel que la parte tiene **ahora**, no el que tenía
  cuando se recibió la idea.
- Una idea ya recibida no se rehace al cambiar el papel de su parte.
- Comprobado con pruebas de pantalla. En Chromium a 1280, con dos partes y la
  segunda de estribillo, el selector dice «Parte 1» y «Estribillo» —la parte sin
  nombre propio toma el del papel y no se repite— y la consola queda limpia; el
  caso de un nombre propio con papel solo lo cubren las pruebas.
