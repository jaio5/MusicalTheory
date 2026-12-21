# ADR 0253 — La hoja lee cada parte en su tono, y la subida se pone en su fila

Fecha: 2026-12-21 · Estado: aceptada · Completa:
[ADR 0252](./0252-una-parte-puede-sonar-mas-arriba.md)

## Contexto

Una parte ya puede sonar medio tono o un tono arriba (adr/0252), pero quien la
pintaba —la tira de bloques, el pentagrama, la tablatura, lo que se exporta, el
ensayo— seguía resolviendo sus grados y sus notas contra el tono de la canción. Y
no había mando para subirla.

Leerla en su tono tiene un tropiezo: todo lo que escribe una nota cuenta sus
semitonos desde la tónica **dentro de una octava fija** (`midiOf`). Una parte que
sube desde Si se lee en Do sostenido, que en esa cuenta cae una séptima abajo de
donde suena.

## Decisión

**Una parte se lee con `enSuTono(part, tonic)`**, que devuelve la parte, su tónica
y una `octava`: cero, o doce cuando la tónica dio la vuelta, y entonces las alturas
de la parte devuelta van con esa octava de más. Quien pinta recibe una parte y una
tónica, como siempre, y no sabe de subidas.

- **La fila de la parte** (`PartRow`) recibe la tónica de la canción y lee la
  suya: tira, pentagrama con su armadura, tablatura y rejilla van en el tono de la
  parte.
- **Quien escribe una altura leída así le resta la `octava` antes de guardarla**:
  la fila (pulsar y arrastrar), las teclas del lienzo, el traste de lo elegido y
  «Qué nota puede seguir».
- **El panel escribe y propone en el tono de la parte que va a recibir el
  acorde**; lo elegido, el mástil y la cejilla nombran cada acorde en el de su
  parte.
- **El ensayo**: cada paso del guion lleva lo que sube su parte, y lo que hay que
  tocar se compara en ese tono.
- **Lo que se exporta**: el MusicXML cambia la armadura en el primer compás de la
  parte y la siguiente la devuelve; la tab en texto lleva los trastes de arriba y
  lo dice junto al nombre («un tono arriba»). El MIDI ya salía de lo que suena.
- **El mando**: un selector «Tono» en la fila de la parte, que dice la tonalidad
  («D mayor (+1 tono)») y no solo la distancia.

Donde solo hace falta nombrar un acorde basta `tonicaDe`.

## Alternativas descartadas

- **Pasar la subida a cada función del punteo** (`midiOf`, `writeNote`, los topes,
  el traste, la tablatura): una docena de firmas nuevas y otros tantos sitios
  donde olvidarla.
- **Leer la parte como si la canción estuviera en su tono, sin más**: desde Si,
  el punteo del estribillo subido sonaría y se escribiría una séptima abajo.
- **Reescribir las alturas al poner la subida**: lo guardado dejaría de ser
  relativo a una sola cosa, y cambiar la tonalidad de la canción en la rueda
  volvería a descolocarlo.
- **El mando en un menú aparte**: la fila ya lleva la sección y los compases, y
  el tono es la misma clase de dato de la parte.

## Consecuencias

- **La IA sigue leyendo la canción en su tonalidad única**: no sabe que una parte
  sube. Lo que Ideas propone para subir está en el
  [ADR 0254](./0254-ideas-propone-repetir-un-tono-arriba.md).
- Una nota en lo más agudo de la guitarra puede no caber en la tablatura al subir
  su parte; la tab en texto lo avisa como cualquier nota que no cabe.
- Lo que se arrastra desde las propuestas enseña el cifrado del tono del panel
  aunque se suelte en otra parte, donde se lee en el de esa.
- El aviso de lo que quita un cambio de modo nombra los acordes en el tono de la
  canción.
- Comprobado en Chromium a 1280 y a 390, con una canción en Do mayor y la parte
  medio tono y un tono arriba; la vuelta de Si a Do sostenido se prueba en los
  tests, no en el navegador. Sin probar con una guitarra ni en un teléfono real.
