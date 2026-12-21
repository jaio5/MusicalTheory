# ADR 0254 — Ideas propone repetir la parte un tono arriba

Fecha: 2026-12-21 · Estado: aceptada · Completa:
[ADR 0252](./0252-una-parte-puede-sonar-mas-arriba.md) y
[ADR 0253](./0253-la-parte-se-lee-en-su-tono.md) · Ajusta:
[ADR 0151](./0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)

## Contexto

Una parte ya puede sonar más arriba y se pone a mano en su fila. Ideas no lo
proponía: «Que suba» era la dominante de la dominante o un color de tensión, y
cuando ninguna salida lo cumplía contestaba «Ninguna sube sin cambiar mucho lo
tuyo». El adr/0151 había dejado el cambio de tonalidad como un camino que no
existía.

## Decisión

**En las ideas para seguir una parte de la canción sale una tarjeta más, «Otra
vez, un tono arriba»** (`features/salidas/OtraVezMasArriba.tsx`).

- Enseña los acordes de la parte como están y un tono arriba, dice en qué
  tonalidad queda y se escucha.
- «Repetirla arriba» pone **una copia de la parte justo detrás, con su subida**
  (`repetirMasArriba`): acordes y punteo. Es un paso del deshacer, y la tarjeta
  lo deshace si la canción sigue como la dejó.
- **Va detrás de las ideas; si se pidió «Que suba» —pulsado o leído del texto—,
  va delante y lleva el botón principal.**
- No sale al retocar, ni desde un sonido o una idea sin canción, ni si la parte ya
  sube. Con la canción llena dice que no cabe otra parte.
- **La propone el dominio en la pantalla y no pasa por el menú de salidas**: no
  gasta preguntas ni toca el prompt.

## Alternativas descartadas

- **Una salida más del menú** (`salidasPosibles`): el validador rechaza la parte
  nueva que repite la tuya («las partes nuevas son tu parte otra vez») y el juez
  puntúa los acordes que se añaden; repetir más arriba no añade ninguno. Habría
  que abrir una excepción en el validador, en el juez, en los colores y en el
  contrato entre la ruta y la pantalla.
- **Una novena operación de «Pregúntale por tu canción»**: al prompt le quedan
  nueve tokens antes de que cada pregunta gaste tres del cupo en vez de dos
  (adr/0241). Es una decisión de precio.
- **Medio tono, o elegir cuánto**: un tono es la subida corriente; el medio tono
  se pone después en la fila de la parte.
- **Modular a una tonalidad vecina con su acorde pivote**: es otra cosa, cambia
  los grados y no solo la altura. Sigue sin hacerse.

## Consecuencias

- La IA sigue sin saber que una parte sube: lee la canción en su tonalidad única.
- Se oye antes de ponerla: «Escuchar» toca los acordes de la parte y, detrás, los
  mismos un tono arriba. El punteo no suena ahí; sí en la canción, una vez puesta.
- Comprobado en Chromium a 1280 y a 390 con una cuenta de prueba y la base
  local, sin texto libre: sale detrás de las ideas, y delante al pedir «Que
  suba»; al ponerla, «Escribir» enseña la parte nueva en «A mayor (+1 tono)».
  Sin probar con personas.
