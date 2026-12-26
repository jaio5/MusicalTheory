# ADR 0302 — La hoja sacada de un sonido se escribe a tres si se pide

Fecha: 2026-12-23 · Estado: aceptada · Amplía:
[ADR 0245](./0245-la-hoja-de-un-audio-se-escribe-a-la-mitad-o-al-doble.md) y
[ADR 0289](./0289-la-barra-sale-de-donde-cambian-los-acordes.md)

## Contexto

La hoja de acordes que «Tocar» saca de un vídeo o un sonido propio se escribía
siempre a cuatro pulsos por compás (`PULSOS_POR_COMPAS`): un vals salía con las
barras cada cuatro, con los acordes cruzándolas, y no había manera de
arreglarlo. El motor no lee el compás del sonido, y el conjunto con el que se
midió la barra (GuitarSet, adr/0289) no tiene tomas a tres con las que medir una
lectura.

## Decisión

**Debajo de «¿Va a otro tempo?», «Escribirla a tres» vuelve a escribir la hoja
a tres por cuatro, y «Escribirla a cuatro» la devuelve.**

- **Lo dice quien la mira, no el motor.** Es el mismo trato que «La mitad» y «El
  doble»: lo oído se queda con la hoja y solo se vuelve a escribir
  (`escribirLaHoja`, con `CompasDeLaHoja`).
- **La barra se vuelve a buscar con el compás nuevo** (`anacrusaDe`): los
  cambios se cuentan cada tres pulsos y en ocho compases de tres. Quien pidió la
  barra en el primer acorde la conserva.
- **El compás pedido se queda** al cambiar de tempo o de barra, y la frase lo
  dice: «a tres por cuatro».
- **El Guitar Pro lleva su cifra** (`\ts (3 4)`), así que alphaTab pinta los
  compases de tres.

## Consecuencias

- Los tests cubren las tres piezas: la barra y los pulsos a tres, la cifra en el
  fichero y el mando. Mirado en Chromium con un WAV de senos a tres.
- No se ha probado con una canción de verdad a tres ni con oídos ajenos.
- El tempo de una canción a tres puede salir en tresillo —dos tercios o una vez
  y media (adr/0230)—: desde el
  [ADR 0303](./0303-a-tres-el-tempo-se-cambia-tambien-en-tresillo.md) tiene sus
  dos botones, solo a tres.
- El seis por ocho no estaba: desde el
  [ADR 0306](./0306-la-hoja-de-un-sonido-se-escribe-a-seis-por-ocho.md) se
  escribe con dos pulsos de negra con puntillo.

## Alternativas descartadas

- **Leer el compás del sonido.** Es lo que se querría, pero no hay tomas a tres
  con el compás anotado que el motor no haya visto, y una lectura sin medir
  escribiría a tres canciones que van a cuatro.
- **Un selector con todos los compases**, como el del metrónomo. El cinco y el
  seis piden decidir qué es un pulso en la hoja; con tres y cuatro basta un
  botón.
- **Deducirlo de cada cuántos pulsos cambian los acordes.** Un cambio cada tres
  pulsos a cuatro es un ritmo armónico corriente; el dato no distingue.
