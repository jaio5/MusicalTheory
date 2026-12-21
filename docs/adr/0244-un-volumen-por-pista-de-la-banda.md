# ADR 0244 — Un volumen por pista de la banda

Fecha: 2026-12-21 · Estado: aceptada · Amplía:
[ADR 0227](./0227-las-pistas-de-la-banda-se-mezclan-mientras-suena.md)

## Contexto

Cada pista de la banda —batería, bajo y acompañamiento— se enciende y se apaga
suelta, también a mitad de canción (adr/0227). Pero su salida valía cero o uno:
no se podía dejar la batería detrás para oírse tocar, ni subir el bajo para
seguirlo. El ADR 0227 lo dejó apuntado como lo que faltaba, y el reproductor ya
tenía una ganancia por instrumento.

## Decisión

- **Cada pista lleva su volumen, de 0 a 1, al lado de su interruptor**, en el
  mando de la banda: un deslizador por pista, de cinco en cinco.
- **El volumen y el interruptor son cosas distintas.** Apagar una pista no le
  quita el volumen que tenía; al encenderla vuelve a él. Con la pista o la banda
  apagadas su deslizador no se mueve.
- **Se oye al momento**, como el interruptor: `mezclaDe` multiplica y `mezclar`
  mueve la salida con su rampa de 30 ms, también sobre lo ya programado.
- **Se guarda con la banda** en las preferencias del navegador
  (`BandaGuardada.volumenes`). Lo guardado antes, sin volúmenes, suena entero, y
  un valor que no sea un número entre 0 y 1 también.

## Consecuencias

- La descarga en MIDI no lleva los volúmenes: sigue llevando las pistas
  encendidas, enteras.
- Los acordes de la canción sin banda y el punteo no tienen mando: el volumen es
  de las tres pistas de la banda.
- Comprobado en Chromium a 1280 y a 390: los tres deslizadores miden 44 px de
  alto, se mueven con el teclado y lo puesto queda guardado. **Sin oír** con
  altavoces —lo que suena lo comprueban las pruebas con el audio falso— ni
  probar en un teléfono.

## Alternativas descartadas

**Un mezclador aparte, con una tira por pista.** Es lo que tendrá sentido cuando
haya capas grabadas; para tres pistas, el mando de la banda ya es el sitio.

**Que el deslizador a cero apague la pista** y se quite el interruptor. Un solo
mando por pista, pero volver «a como estaba» pediría acordarse de dónde estaba.

**Un volumen general de la banda.** Lo que se quiere al tocar encima es bajar
una cosa y no las tres; el volumen general ya lo tiene el aparato.
