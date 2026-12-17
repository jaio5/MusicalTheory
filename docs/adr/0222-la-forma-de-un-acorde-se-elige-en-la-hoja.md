# ADR 0222 — La forma de un acorde se elige en la hoja

Fecha: 2026-12-17 · Estado: aceptada · Amplía:
[ADR 0193](./0193-la-hoja-de-la-cancion-en-tablatura.md) · Se apoya en:
[ADR 0171](./0171-la-tablatura-del-punteo-y-el-capo.md),
[ADR 0210](./0210-la-tablatura-se-edita-por-trastes.md)

## Contexto

En la hoja de tablatura, una parte sin punteo enseña cada acorde como una
columna de trastes. La forma la elige la aplicación —la que menos mueve la mano
entre un acorde y el siguiente— y **no es la que se tocó**: el motor oye las
notas, no los dedos. Quien toca el Do con cejilla en el tercer traste veía
`x32010` y no tenía cómo cambiarlo. De una nota del punteo sí se podía elegir la
cuerda y escribir el traste; de un acorde, nada.

## Decisión

**Con un acorde elegido y la tab a la vista, «Lo elegido» ofrece sus formas.**

- **El grupo «Cómo se coge»** enseña hasta seis formas del acorde, escritas como
  en una tab (`x35553`) y dichas con su nombre a quien no las ve («3.ª posición
  con cejilla»). Son las mismas seis que mira la búsqueda (`formasParaElegir`),
  la mejor primero, y la que está puesta en la hoja va marcada.
- **Pulsar una la fija** en ese acorde (`setBlockShape`), con su paso de
  deshacer. **Los acordes de al lado se recolocan alrededor**: la búsqueda entra
  con esa forma sola para ese acorde y elige las demás como siempre.
- **«Que la elija la aplicación» la suelta.**
- **Se guardan los trastes, contados desde el capo, y no «la tercera de la
  lista»**: seis números por acorde, en la canción (`formas`, en paralelo a los
  grados) y en lo que el navegador guarda del lienzo. Una canción sin formas
  elegidas se guarda igual que antes.
- **Una forma solo cuenta mientras dé ese acorde.** Si cambia la tonalidad o el
  capo, los mismos trastes son otro acorde: la tablatura deja de hacerle caso y
  elige sola, y el panel lo dice. Si se vuelve a donde estaba, vuelve a valer.
  Cambiar el acorde por otro es quitarlo y poner uno nuevo, sin forma.
- **Solo donde se ve**: sin tab a la vista no se ofrece, y en una parte con
  punteo tampoco, porque ahí la tab enseña las notas y no la forma.
- **A la IA no viaja**: la canción para el modelo sigue siendo grados y notas.

## Alternativas descartadas

- **Escribir los trastes del acorde a mano, cuerda a cuerda.** Es lo que hace un
  editor de tablaturas, y deja escribir lo que no es el acorde: habría que
  decidir si el cifrado cambia con ellos. Elegir entre formas que sí lo son no
  abre esa puerta.
- **Guardar el índice de la forma en la lista.** Más corto, y se rompe en cuanto
  cambie el orden de la búsqueda: la canción guardada pasaría a decir otra cosa
  sin que nadie la tocase.
- **Borrar la forma al cambiar de tonalidad o de capo.** Probar la canción un
  tono arriba y volver la perdería; ignorarla mientras no encaja no cuesta nada.
- **Elegir la forma pulsando la columna en la hoja**, con un menú encima de la
  tab. La columna ya elige el acorde, y lo que se hace con lo elegido vive en
  «Lo elegido» (adr/0202).

## Consecuencias

- Más de seis formas no se ofrecen: la que no esté entre ellas no se puede
  fijar.
- La forma elegida sale en «Tab» y en «Partitura + tab». La tab en texto, el
  MIDI y el MusicXML no llevan formas de acordes, ni antes ni ahora.
- A la base va, con la canción, una lista de números más por parte que tenga
  alguna forma elegida.
- Comprobado en un navegador con Do, Fa y Sol en Do mayor, a 1280, 390 y 320 de
  ancho: fijar el Do en la octava posición cambia su columna en la hoja
  (`8-10-10-9-8-8`), sigue fijado al recargar la página y «Que la elija la
  aplicación» lo devuelve a `x32010`. Las pastillas caben, ninguna baja de 44 px
  y no hay errores de consola. No está probado con cuenta —guardar la canción y
  abrirla en otro aparato lo cubren las pruebas—, en un teléfono de verdad ni
  con un lector de pantalla.
