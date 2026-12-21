# ADR 0245 — La hoja sacada de un sonido se escribe a la mitad o al doble

Fecha: 2026-12-21 · Estado: aceptada · Amplía:
[ADR 0242](./0242-tocar-saca-los-acordes-de-un-video-o-un-sonido-propio.md)

## Contexto

La hoja de acordes que «Tocar» saca de un vídeo o un sonido propio se escribe al
tempo que sale del audio (adr/0242), y ese tempo es el de la canción en dos de
cada tres grabaciones: en el resto sale sobre todo la mitad, el doble o un
tresillo (adr/0230). La hoja corre igual con el sonido, pero con el doble de
tempo lleva el doble de golpes por acorde y de barras, y se lee peor: la toma de
prueba, a 114, salió a 152 y en 16 compases.

Componer ya lo resuelve para una grabación subida con «La mitad» y «El doble»
(adr/0230).

## Decisión

**Debajo de lo que dice haber escrito, «La mitad» y «El doble» vuelven a
escribir la hoja a ese tempo.**

- **No se vuelve a oír el fichero.** Oír y escribir van aparte
  (`sacarLaHoja` y `escribirLaHoja`, en `features/tocar/hoja-de-un-audio.ts`): lo
  oído se queda con la hoja y escribirla otra vez es inmediato.
- Cada botón se apaga si el resultado se sale de lo que se escribe, de 50 a 220
  pulsos por minuto.
- El texto dice el tempo nuevo y cuántos acordes caben: a menos tempo, un acorde
  más corto que un pulso deja de escribirse.

## Consecuencias

- La hoja sigue sin saber dónde cae el compás: cambia cuántas barras hay, no
  dónde empieza la primera.
- Los tresillos (⅔ y 1½) siguen sin botón, por lo mismo que en adr/0230.
- Comprobado en Chromium a 1280 y a 390 con la toma de GuitarSet que salía a 152:
  «La mitad» la deja a 76 y en 8 compases, el botón se apaga, y al tocar el
  compás marcado es el que toca según el reloj del sonido en tres lecturas. Sin
  errores en la consola. **Sin probar** en un teléfono ni en Safari.

## Alternativas descartadas

**Escribir el tempo a mano.** Quien sube una grabación suya no suele saberlo, y
la mitad y el doble cubren los errores que más salen.

**Cambiarlo ya con la canción abierta.** Cambiar el tempo es cambiar la
tablatura, que para una guardada es volver a subirla; antes de abrirla no hay
nada guardado que mover.

**Volver a analizar pidiendo otro tempo al motor.** Tarda lo que tardó la
primera vez y los acordes oídos son los mismos.
