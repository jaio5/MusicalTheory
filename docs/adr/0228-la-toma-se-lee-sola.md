# ADR 0228 — La toma se lee sola

Fecha: 2026-12-20 · Estado: aceptada · Revierte:
[ADR 0048](./0048-una-toma-dice-lo-que-es.md)

## Contexto

Antes de tocar había que decir si la toma era rítmica o punteo. El croma y el
motor de tono corren a la vez sobre la misma entrada, y sin decirlo un punteo
entraba con acordes inventados encima (adr/0048): tras el descuento de armónicos,
una nota sola y su acorde tienen casi la misma forma en el croma.

Quien usa la aplicación decidió el 26 de septiembre de 2026 que tiene que
transcribirse sola, y lo repitió el 20 de diciembre: grabar y que lo reconozca,
sin elegir. Faltaba algo que separase un rasgueo de un punteo sin mirar el croma.

Lo separa el motor de tono. Es de una voz: con una cuerda sola engancha la nota y
la sigue; con varias a la vez la pierde. Medido con GuitarSet —una acústica, seis
guitarristas, cada pieza acompañada y punteada— pasando el motor como corre en
vivo, de lo que suena lleva nota:

| Forma          | 5 % | Mediana | 95 % |
| -------------- | --- | ------- | ---- |
| Acompañamiento | 20  | 43 %    | 66   |
| Punteo         | 67  | 83 %    | 91   |

## Decisión

**La toma empieza en «Lo que toques» y se decide al parar: es un punteo si el
motor de tono oye nota en el 68 % o más de los análisis que suenan**
(`papelDeLoOido`, `PUNTEO_DESDE`, en `core/music/capture.ts`).

- Suena un análisis desde 0,006 de nivel, el mismo umbral con el que el motor
  engancha. Con menos de medio segundo de sonido no se decide y se escribe como
  rítmica, que es la que avisa de que no leyó ni un acorde.
- **Lo que salga se dice y se cambia con un toque**: «Lo he leído como punteo» y
  «Eran acordes», o al revés. Se quita lo escrito y se vuelve a leer la misma
  toma con el otro papel; si la tonalidad salió de la primera lectura, se suelta.
- Mientras suena se enseña lo que parece («Suena a acordes», «Suena a punteo») y
  la nota o el acorde que toca.
- Rítmica, punteo, power chords y solo grabar siguen en las opciones de la toma.
  Los power chords hay que seguir diciéndolos
  ([adr/0205](./0205-una-toma-de-power-chords-solo-busca-quintas.md)).
- En la hoja, «Traer lo tocado» hace lo mismo y dice como qué lo leyó; los
  botones de cada papel siguen al lado.

**Medido** (`pnpm medir:papel`, [docs/MEDIR.md](../MEDIR.md)): el corte se puso
con los guitarristas 00 a 03 —231 de 240 tomas— y se pasó una vez por los 04 y
05, que no se habían mirado para esto: **116 de 120**, con tres acompañamientos
leídos como punteo y un punteo como acompañamiento. Por la pastilla, sobre el
ajuste, 232 de 240. En un navegador, con cuatro de esas tomas como micrófono,
las cuatro salieron como lo que eran.

## Alternativas descartadas

- **Contar cuántas notas suenan con el croma o con los picos del espectro**
  (`enUnaSerie`, adr/0206). Con la ventana del diferido, la parte de análisis que
  caben en una sola serie separa 201 de 240 tomas: un punteo deja sonar la nota
  anterior y en 370 ms entran dos.
- **La claridad mediana del motor sin sus umbrales.** Separa 233 de 240, dos
  más, pero pide que el motor entregue la claridad de lo que no engancha; lo que
  ya entrega basta.
- **Decidir tramo a tramo**, para una toma que mezcla rasgueo y punteo. En
  ventanas de cuatro segundos acierta el 91 %: una de cada once partiría la toma
  donde no toca. Se decide la toma entera.
- **Seguir pidiéndolo.** Es lo que se quería quitar.

## Consecuencias

- Una toma que mezcla acordes y punteo se escribe entera como una de las dos
  cosas. Hay que tocarlas en tomas distintas.
- De cada treinta tomas, una se leerá como lo que no es, y más con lo que la
  medida no cubre: una eléctrica saturada, un micro de teléfono en una sala, un
  arpegio que deja sonar las cuerdas. Para eso está el toque que la cambia.
- El conjunto ciego de GuitarSet queda gastado también para esta pregunta.
