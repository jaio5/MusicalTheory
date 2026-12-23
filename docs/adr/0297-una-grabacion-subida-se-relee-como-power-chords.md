# ADR 0297 — Una grabación subida se relee como power chords

Fecha: 2026-12-23 · Estado: aceptada · Sigue a:
[ADR 0205](./0205-una-toma-de-power-chords-solo-busca-quintas.md) y
[ADR 0229](./0229-una-grabacion-se-escribe-en-la-cancion.md)

## Contexto

Un power chord no se separa de un acorde abierto mirando el croma: sus armónicos
ponen encima la tercera y la séptima (adr/0205). En una toma se dice antes de
tocar, con el papel «Power chords», y entonces el motor solo busca quintas. Una
grabación que se sube (adr/0229) no tenía ese papel: se leía sola como acordes o
como punteo, y una rítmica de quintas salía escrita con séptimas sin manera de
arreglarlo que no fuera acorde a acorde.

## Decisión

- **Junto a «Lo he leído como acordes» va «Eran power chords»**, al lado de «Era
  un punteo». Solo en una grabación subida: la toma en vivo ya tiene su papel.
- **Al pulsarlo, la grabación se oye otra vez buscando solo quintas** —la misma
  opción `especies` que usa la toma— y se escribe en el sitio de lo anterior, como
  power chords. La tonalidad se vuelve a deducir de lo nuevo.
- Después dice «Lo he leído como power chords» y no lo ofrece otra vez; «Era un
  punteo», «La mitad» y «El doble» siguen a un toque y conservan las quintas.
- Si no se puede volver a oír, lo escrito se queda como estaba y se dice.

## Alternativas descartadas

- **Preguntar el papel antes de subir**, como en la toma. Subir una grabación no
  pide nada (adr/0228): se lee sola y lo que no acierta se corrige después, donde
  se ve.
- **Detectar solo que son quintas.** Es lo que el croma no permite (adr/0205); con
  el modelo de acordes tampoco, que no tiene la quinta entre sus especies.
- **Convertir lo ya leído en quintas sin volver a oír.** La fundamental que se
  leyó buscando acordes abiertos no es siempre la de la quinta: buscando solo
  quintas, lo único que se decide es la fundamental, y se decide mejor.

## Consecuencias

- Buscando solo quintas leen las plantillas, no el modelo (adr/0233).
- Volver a oír tarda lo que tardó la primera lectura.
- Comprobado en Chromium a 1280 y a 390 con un WAV **sintético** de `E5 G5 A5 E5`
  con armónicos y saturación: primero se lee como acordes en Re mayor y, tras el
  botón (156×44), la hoja escribe `E5 G5 A5 E5` en Mi menor, con su «?»; consola
  limpia. **No está medido con power chords tocados de verdad ni con
  distorsión.**
