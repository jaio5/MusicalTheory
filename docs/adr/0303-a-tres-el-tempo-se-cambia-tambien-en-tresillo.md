# ADR 0303 — A tres, el tempo de la hoja se cambia también en tresillo

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0245](./0245-la-hoja-de-un-audio-se-escribe-a-la-mitad-o-al-doble.md) ·
Amplía: [ADR 0302](./0302-la-hoja-de-un-sonido-se-escribe-a-tres.md)

## Contexto

El tempo que sale de un sonido es a veces dos tercios o una vez y media del de la
canción: a ciegas, 18 de 120 tomas, más que la mitad y el doble juntos (14)
([MEDIR.md](../MEDIR.md)). El adr/0230 y el adr/0245 dejaron esos dos sin botón:
cuatro botones para un número es más de lo que se lee. Desde el adr/0302 la hoja
de «Tocar» se escribe a tres si se pide, y con tres pulsos por compás ese es
justo el fallo esperable: el motor cuenta de dos en dos lo que va de tres en
tres. El 23 de diciembre de 2026 se decidió reabrirlo.

## Decisión

**Con la hoja a tres, junto a «La mitad» y «El doble» salen «Dos tercios» y «Una
vez y media».**

- **Solo a tres.** A cuatro siguen los dos de siempre, que es lo que se leía
  bien; quien dice que la canción va a tres ya ha abierto la puerta al tresillo.
- Vuelven a escribir la hoja con lo ya oído, como los otros dos, y se apagan si
  el resultado se sale de 50 a 220 pulsos por minuto.
- El compás y la barra pedidos se quedan.

## Consecuencias

- A tres hay cuatro botones de tempo y uno de compás. En un teléfono de 390 la
  fila parte en dos.
- La toma de componer sigue con mitad y doble: ahí el tempo se cambia también en
  la barra (adr/0230).
- Sin probar con una canción de verdad a tres: no se sabe cuántas veces el tempo
  leído necesita estos botones.

## Alternativas descartadas

- **Ofrecerlos siempre.** Es lo que descartó el adr/0230, y a cuatro sigue
  valiendo su razón.
- **Corregir el tempo solo al pasar a tres**, multiplicando por dos tercios o
  por tres medios sin preguntar. No hay con qué saber cuál de los dos, ni si
  hace falta.
- **Escribir el tempo a mano** (adr/0245): quien sube una grabación suya no
  suele saberlo.
