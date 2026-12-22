# ADR 0259 — Ideas propone un puente en la tonalidad vecina, con su pivote

Fecha: 2026-12-22 · Estado: aceptada · Completa:
[ADR 0252](./0252-una-parte-puede-sonar-mas-arriba.md),
[ADR 0253](./0253-la-parte-se-lee-en-su-tono.md) y
[ADR 0254](./0254-ideas-propone-repetir-un-tono-arriba.md) · Ajusta:
[ADR 0151](./0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)

## Contexto

Una parte podía sonar medio tono o un tono arriba, y nada más. Modular a una
tonalidad vecina por un acorde pivote estaba descartado «por ahora» en tres
decisiones seguidas (adr/0151, adr/0252, adr/0254). Quien usa la aplicación lo
pidió el 22 de diciembre de 2026: que Ideas proponga una parte nueva en una
tonalidad vecina con su acorde pivote, y que la canción guarde el tono de cada
parte.

## Decisión

**Una parte puede ir además a la tonalidad de la subdominante o de la dominante**:
`Part.sube` admite `5` y `7` (`SUBIDAS`). Es el mismo dato del adr/0252, así que
todo lo que ya leía una parte en su tono —la fila, el pentagrama con su armadura,
la tablatura, el ensayo, lo que suena y lo que se exporta— lo lee igual, y el
selector «Tono» de la fila las ofrece por su nombre («G mayor (dominante)»).

**En las ideas para seguir una parte sale una tarjeta más, «Un puente en otra
tonalidad»** (`features/salidas/ParteEnLaVecina.tsx`), detrás de las ideas y de
«Otra vez, un tono arriba». Ofrece los dos caminos (`modulaciones`) —y un tercero,
a la relativa, que no cambia el tono de la parte
([adr/0261](./0261-el-puente-en-la-relativa-no-cambia-el-tono-de-la-parte.md))—, y
de cada uno:

- **Cuatro acordes, uno por compás, escritos en la vecina**: el pivote, la
  dominante de la tonalidad nueva, su tónica y, al final, la vuelta
  ([adr/0260](./0260-el-puente-acaba-en-la-dominante-de-la-cancion.md)). Desde Do
  mayor, a Sol: Am – Em – D – G; a Fa: Dm – C – F – G. Desde La menor, a Mi menor:
  Am – B – Em – E; a Re menor: F – A – Dm – E.
- **Cuál es el pivote y qué es en cada tonalidad**: «Am es el pivote: el vi de C
  mayor y el ii de G mayor».
- **Se escucha** detrás de lo tuyo, y **«Poner el puente»** añade la parte detrás
  de la tuya (`ponerParteEnLaVecina`), con papel de puente y su tono. Es un paso
  del deshacer, y la tarjeta lo deshace si la canción sigue como la dejó.

No sale al retocar, ni desde un sonido o una idea sin canción, ni si la parte ya
sube. La propone el dominio y no pasa por el menú de salidas: no gasta preguntas
ni toca el prompt.

## Consecuencias

- **La vuelta va escrita**: el puente acaba en la dominante de la tonalidad de la
  canción ([adr/0260](./0260-el-puente-acaba-en-la-dominante-de-la-cancion.md)).
- La parte va **más arriba**, una cuarta o una quinta, no más abajo: el punteo que
  se le escriba se lee donde suena (adr/0253).
- La IA sigue sin saber que una parte está en otro tono (decidido el 22 de
  diciembre de 2026).
- Una canción guardada antes se lee igual.
- Comprobado en Chromium a 1280 y 390 el selector «Tono»: la parte puesta en
  «G mayor (dominante)» lee su I como Sol. La tarjeta de Ideas, también a 1280 y
  390, con una cuenta de prueba en la base local: desde C mayor enseña los dos
  puentes con su pivote, y «Poner el puente» deja la parte «Puente» en «G mayor
  (dominante)», sin errores en la consola. «Escuchar» arranca el sonido, pasa a
  «Parar» y vuelve solo al acabar; nadie lo ha oído.
- Las pruebas comprueban, en las doce tónicas y los dos modos, que el pivote es
  el mismo acorde en las dos tonalidades. Sin probar con personas ni con el oído
  de un profesor.

## Alternativas descartadas

**Las cinco vecinas, con las relativas.** La relativa tiene las mismas notas y
los mismos acordes: una parte que descansa en el vi ya se escribe sin cambiar
nada. Darle tono propio pide que cada parte lleve también su modo, y hoy el modo
es de la canción en todo lo que pinta, suena y exporta.

**Una tonalidad cualquiera por parte.** Fuera de las vecinas no hay pivote
diatónico, que es lo que se pidió, y el selector pasaría de cinco entradas a doce.

**Un campo nuevo, `tono`, en vez de ampliar `sube`.** Serían dos datos para lo
mismo —dónde está la tónica de la parte— y dos caminos en cada lector.

**Bajar una cuarta para ir a la dominante.** Dobla los casos de escritura de las
notas, lo mismo que hizo descartar las bajadas en el adr/0252; los acordes suenan
igual de las dos maneras.

**Que el pivote sea el último acorde de tu parte.** No siempre lo hay —una parte
que acaba en V de Do no tiene acorde común con Fa que no sea ese mismo—, y
cambiaría un acorde tuyo sin pedirlo.

**Una salida más del menú, o una operación de «Pregúntale por tu canción».** Por
lo mismo que en el adr/0254: el validador y el juez miden acordes añadidos a tu
parte, y al prompt no le queda sitio.
