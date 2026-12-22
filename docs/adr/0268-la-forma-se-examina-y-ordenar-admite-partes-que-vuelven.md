# ADR 0268 — La forma se examina, y ordenar admite partes que vuelven

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0216](./0216-la-forma-son-dos-cambios-mas-ordenar-y-vueltas.md) y
[ADR 0241](./0241-la-ia-cambia-el-papel-de-una-parte-y-la-repite.md)

## Contexto

Los cambios de forma que «Pregúntale por tu canción» sabe hacer —ordenar las
partes, sus vueltas, el papel de una parte, repetirla en otro sitio y proponer una
parte nueva— estaban escritos y sin examinar contra un modelo de verdad: el examen
solo miraba que el cambio fuera del tipo pedido, no lo que decía. Quien usa la
aplicación eligió examinarlos contra la API de pago.

## Lo que enseñó el examen

`pnpm examen:cancion --api --forma 5`, el 22 de diciembre de 2026 contra
`gpt-6-luna`, con doce peticiones sobre una canción de estrofa, estribillo y
puente. El examen mira lo que dice el cambio —la parte nombrada, las veces, el
sitio— una vez pasado por el dominio.

- **Una forma con partes que vuelven no se hacía nunca** (0 de 5): a «estrofa,
  estribillo, estrofa, estribillo, puente y estribillo» el modelo escribe siempre
  un `ordenar` con las partes repetidas, y el dominio lo tiraba porque ordenar no
  repetía. El consejo decía «probaría ese orden» y no pasaba nada.
- **«Dos veces seguidas» se perdía a veces** (3 de 5 en la peor pasada): el modelo
  lo escribe unas veces como `vueltas` y otras como `repetir` detrás de sí misma,
  o como `repetir` con sus veces y sin sitio, y esas dos se tiraban.
- Lo demás salió bien desde el principio: ordenar, vueltas, papel, repetir en otro
  sitio y parte nueva, 5 de 5 casi siempre.

## Decisión

**El dominio lee esas tres maneras de escribirlo como lo que quieren decir**, sin
tocar el prompt, que no tiene sitio.

- **`ordenar` admite partes repetidas** (`leerCambio`, `ordenaEstasPartes`): la
  primera vez que sale una parte es ella, y cada vez de más es una copia suya
  puesta en ese sitio (`hacerCambio`, con `copyPart`). Sigue nombrando todas las
  partes —ordenar no quita ninguna—, no admite la misma dos veces seguidas, que
  son sus vueltas, y no pasa de las que caben en el lienzo.
- **`repetir` una parte pegada a sí misma es una vuelta más**: detrás de sí misma
  o de la que tiene delante se hace como `vueltas`, con una más de las que tiene.
- **`repetir` con veces y sin sitio son sus vueltas**, las que diga.
- **La tarjeta lo dice**: «Poner las partes en este orden: … Las que vuelven se
  copian como partes nuevas».

## Medido después

La última pasada entera, con los tres cambios: **59 de 60**, y ninguna tirada por
el dominio. La forma con partes que vuelven, 5 de 5 en cada una de las cuatro
pasadas posteriores; «dos veces seguidas», 10 de 10 y 5 de 5. El caso que falla
alguna vez es «Empieza por el puente y deja lo demás como está», que el modelo lee
a veces como cómo empieza el puente (una variante, o nada). A «Quita el puente» no
hace nada más que aconsejar, que es lo que cabe: no hay operación que quite una
parte. Todo el examen costó 0,083 $. Un solo modelo, una sola canción, y contado
por quien escribió el examen.

## Consecuencias

- Una parte que vuelve es una copia: cambiar una no cambia la otra. Sigue sin
  haber una parte que sea la misma en dos sitios.
- Pedir quitar una parte acaba en un consejo y ningún cambio.
- El examen de la forma queda como modo del guion (`--forma`), con `--solo` para
  repetir un caso.

## Alternativas descartadas

- **Explicárselo al modelo en el prompt.** El prompt de sistema está en su tope de
  tokens, y el modelo ya lo escribe de una manera que se entiende: es más barato
  leerla.
- **Una operación nueva para la forma entera.** Sería la novena, con su sitio en
  el esquema y en el prompt, para decir lo mismo que ya dice un orden con partes
  repetidas.
- **Que la parte que vuelve sea la misma parte en dos sitios.** Es lo que pide un
  músico, pero el lienzo no tiene partes enlazadas: es otra pieza, y grande.
- **Una operación para quitar una parte.** Borra trabajo y no hay sitio en el
  prompt; se deja dicho.
