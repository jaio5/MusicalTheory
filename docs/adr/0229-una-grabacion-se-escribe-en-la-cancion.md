# ADR 0229 — Una grabación se escribe en la canción

Fecha: 2026-12-20 · Estado: aceptada · Amplía:
[ADR 0154](./0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md),
[ADR 0228](./0228-la-toma-se-lee-sola.md)

## Contexto

Para pasar lo que se toca a tablatura había que tocarlo delante del micro, con la
aplicación abierta. Quien ya tiene la grabación —una nota de voz del ensayo, una
toma del teléfono— no podía usarla: subir un audio existía solo en Ideas, donde
se leen sus acordes para pedirle salidas a la IA y no se escribe nada
(adr/0154).

Desde el adr/0228 una toma se lee sola con el motor de tono. Ese motor corre
igual sobre un fichero.

## Decisión

**En `Tocando` hay «Subir una grabación», y lo que se sube entra en la canción
como una toma.**

- El fichero se lee y se decodifica en el navegador (`leerUnAudio`: MP3, WAV o
  M4A, hasta 5 minutos y 50 MB). **No se sube**: la regla 4 sigue en pie.
- El análisis en diferido da los acordes, como siempre, **y además cada análisis
  del motor de tono** (`tonoDeUnaGrabacion`): el mismo seguidor que en vivo, un
  bloque de 2048 muestras cada 50 ms. Va en el mismo worker
  (`oirLaGrabacionEntera`).
- Con eso se decide si es rasgueo o punteo (`papelDeLoOido`) y se escribe por el
  mismo camino que una toma (`escribirUnaGrabacion` → `apuntarLoTocado`). Se dice
  como qué se leyó y se cambia con un toque, sin volver a subirla.
- **La tonalidad**, si nadie la ha fijado, sale de la grabación: de los acordes,
  o de cuánto suena cada nota en un punteo. Se fija solo si ha entrado algo.
- **El compás uno es el primer sonido**: un fichero no trae cuenta. El tempo era
  el que hubiera puesto; desde el
  [ADR 0230](./0230-el-tempo-de-una-grabacion-sale-del-audio.md) sale del audio.
- La parte se llama como el fichero.

En Chromium, con cuatro tomas de GuitarSet subidas como fichero, las cuatro
entraron como lo que eran, en menos de un segundo y medio cada una.

## Alternativas descartadas

- **Reproducir el fichero por dentro y oírlo con el motor en vivo.** Tarda lo que
  dura el audio y depende de que la pestaña siga delante.
- **Llevar a `Tocando` el flujo de Ideas**, que enseña los acordes para
  revisarlos antes de nada. Aquí la revisión es la hoja: lo dudoso sale con «?»
  y se corrige donde se ve (adr/0191).
- **Calcular el tono en el hilo principal.** Cinco minutos son seis mil
  análisis; en un teléfono se nota. El worker ya estaba.

## Consecuencias

- **El ritmo de lo escrito solo cuadra si la grabación va al tempo puesto.** Sin
  eso los acordes salen en su orden y con duraciones aproximadas, y un punteo,
  con las figuras corridas. Sacar el tempo del audio queda en el ROADMAP.
- Vale lo mismo que una toma: la tríada bien un 55–60 % del tiempo con una
  acústica, casi todo lo dudoso con «?»; y una grabación que mezcla rasgueo y
  punteo se escribe entera como una de las dos cosas.
- Los acordes de un fichero no cuentan para la medalla «De oído», que habla de
  lo que oyó el micro.
- Está pensado para una guitarra sola. Una canción entera con voz y banda se lee
  mejor en Ideas, que tiene su ajuste para mezclas.
