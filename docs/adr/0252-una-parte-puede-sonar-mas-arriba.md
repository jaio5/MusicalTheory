# ADR 0252 — Una parte puede sonar medio tono o un tono más arriba

Fecha: 2026-12-21 · Estado: aceptada · Abre lo que
[ADR 0151](./0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)
dejó descartado

## Contexto

La canción tiene una sola tonalidad (`Song.tonic` y `mode`), y todo lo que hay en
ella se escribe relativo a esa tonalidad: un bloque es un grado de un catálogo
cerrado y una nota del punteo es una distancia a la tónica. Por eso no se puede
escribir lo más corriente de una canción que cambia de tono: **el último estribillo
otra vez, un tono arriba**. Hasta hoy había que cambiar de tono la canción entera.

Mirándolo salieron dos fallos del guardado: al abrir una canción guardada cada
parte perdía su papel (`role`), y al guardarla perdía sus vueltas (`repeats`).

## Decisión

**Una parte lleva, si la tiene, su subida** (`Part.sube`): `1` es medio tono y `2`
un tono (`SUBIDAS`). Sin el campo, la parte suena en el tono de la canción.

- **Dentro de la parte nada cambia**: sus grados y sus notas siguen escritos
  relativos, ahora a la tonalidad de la parte. `tonicaDe(tonic, part)` da la
  tónica con la que se leen sus acordes; a una altura que suena se le suma
  `subeDe(part)`, porque dar la vuelta a la tónica bajaría la octava.
- **Lo que suena ya la sigue**: `playbackStepsOf`, `tramosDe` y `soundOf`, y con
  ellos la banda.
- **Se pone y se quita con `setSube`**; el cero quita el campo.
- **Se guarda y se lee** (`SongSection.sube`, `leerParte`), y de paso el guardado
  lleva las vueltas (`SongSection.vueltas`, con el mismo tope de cuatro) y al
  abrir vuelve el papel de cada parte.

Esta decisión cubre el modelo y lo que suena. Las pantallas que enseñan una parte
—pentagrama, tablatura, exportar— y la propuesta desde Ideas siguen leyendo el tono
de la canción y no hay todavía mando para poner la subida.

## Alternativas descartadas

- **Grados cromáticos nuevos en el catálogo** (el `♭II` como tónica de paso):
  habría que doblar el catálogo por cada subida, y el punteo no tiene grados.
- **Una segunda tonalidad en la canción, con un punto de cambio**: las partes se
  reordenan y se repiten, y un punto fijo se queda apuntando a otro sitio.
- **Una distancia cualquiera por parte, con las tonalidades vecinas (+5 y +7)**:
  modular a la vecina pide un pivote y cambia el modo de leer los grados; es otra
  decisión. Medio tono y un tono son la subida que se toca tal cual.
- **Bajar**: no se pide y dobla los casos de escritura de las notas.

## Consecuencias

- Una canción guardada antes se lee igual: sin `sube` ni `vueltas`, suena como
  sonaba.
- Mientras las pantallas no lean la tonalidad de la parte, una parte subida se
  oiría arriba y se vería escrita en el tono de la canción. Por eso el mando no
  sale hasta que la lean.
- La IA sigue recibiendo la canción en su tonalidad única.
