# ADR 0202 — Componer es la hoja y su transporte

Fecha: 2026-12-14 · Estado: aceptada · Ajusta:
[ADR 0150](./0150-el-marco-de-componer-en-un-solo-sitio.md) (el raíl),
[ADR 0193](./0193-la-hoja-de-la-cancion-en-tablatura.md) (la vista de partida),
[ADR 0195](./0195-los-retos-de-componer.md) (la franja del reto) y
[ADR 0122](./0122-lo-que-se-lee-va-al-cuerpo.md) (la navegación, solo en componer)

## Contexto

Quien usa la aplicación dice que en componer hay demasiada información en
pantalla y pide que la tablatura se vea como en un editor de tablaturas: la hoja
a lo ancho y lo demás fuera de la vista. Mirando Escribir con una canción de
cuatro acordes, antes de la primera nota había seis franjas de mandos —la
navegación, la barra de los espacios, el reto, la barra de exportar y vistas, las
figuras y la cabecera de la parte—, un raíl fijo a la izquierda y la columna de
sugerencias siempre abierta a la derecha.

Medido el 14 de diciembre de 2026 con el mismo guion antes y después, con la
canción escrita y nada elegido: en un portátil de 1280×800 la hoja empezaba a
282 px del borde de arriba y se llevaba el 71 % del ancho; en un teléfono de
390×844 empezaba a 228 px.

Eligió, entre las opciones que se le dieron: **solo la hoja y el transporte**, con
lo demás en paneles que se abren al pedirlos; y que la navegación entre pantallas
vaya **en un menú**.

## Decisión

**En componer se ve la hoja, una barra arriba y un transporte abajo. Lo demás se
abre al pedirlo.**

- **El transporte es una fila al pie de la hoja** (`BarraDelLienzo`): «Hoja»,
  deshacer, escuchar y, a la derecha, lo que pone la pantalla —el tempo y
  «Tocar», que lleva a Tocando—. En un teléfono lo de la izquierda se desplaza de
  lado y lo de la derecha no, para que «Tocar» no quede nunca tras un gesto.
  Tocando y Ensayar, que no tienen lienzo, llevan el metrónomo en el mismo sitio.
- **«Hoja» recoge lo que se toca una vez por canción**: cómo se ve (las cinco
  vistas), «+ Parte», la banda, el capo, y llevársela en MIDI, MusicXML o tab en
  texto. Es un `popover`, como ya lo eran la banda y el capo
  ([ADR 0065](./0065-lo-que-se-abre-desde-una-fila-que-se-desplaza-es-un-popover.md)).
  Las figuras de duración siguen en la barra, y solo en las vistas con pentagrama.
- **El raíl desaparece.** Tonalidad, «A dónde ir», Acorde, Mástil, Canciones y
  Sesiones se abren desde «Más», en la barra de arriba, en todos los anchos —era
  ya así en el teléfono—. Al cerrar un área el foco vuelve a «Más».
- **«Qué poner ahora» se abre al pedirlo.** Con la canción en blanco está a la
  vista, porque pulsar un acorde es lo único que hay que hacer; con canción se
  abre con «+ Siguiente acorde», al final de la hoja, y mientras hay algo
  elegido. Se cierra con «Cerrar». Recogida, una pastilla dice cuántos acordes en
  duda o propuestas de la teoría quedan por revisar.
- **El reto es una píldora** en la barra de arriba —«Reto 1 de 8», con su anillo—
  y su detalle se abre al pulsarla. La enhorabuena flota debajo y no empuja nada.
- **Se entra en la vista «Tab»**, y no en partitura con tab: es la que lee un
  guitarrista sin aprender nada antes. La elegida se sigue recordando.
- **En `/componer` las pantallas van en un menú** junto al nombre, y la fila de
  navegación de abajo del teléfono no se pinta: ese sitio es del transporte. En
  las demás rutas la navegación no cambia.
- **En un teléfono el título «Componer» es solo para quien no ve**: sigue siendo
  el `h1`, y su sitio se lo quedan las cuatro pestañas.

## Consecuencias

- Con el mismo guion, la hoja empieza a **118 px** en los dos tamaños y ocupa
  **todo el ancho**; del alto de la ventana se queda con el 77 % en el portátil y
  el 79 % en el teléfono (eran el 65 % en los dos). En el teléfono los cuatro
  compases se ven sin desplazar. En 320×568, 700×600 y 1024×600 no hay nada fuera
  del transporte ni diana por debajo de 44 px.
- **Arriba quedan dos franjas, no una**: la de la aplicación (nombre, menú,
  micrófono, tema) y la de componer. Juntarlas pedía que la pantalla pintara
  dentro del marco, y el marco lo pinta el servidor sin saber en qué ruta está.
- **«Más» y «Hoja» son dos menús**, uno arriba para lo que se abre al lado de la
  hoja y otro abajo para la hoja misma. Quien busque «MIDI» tiene que saber que es
  de la hoja.
- Lo que antes estaba a un toque está a dos: cambiar de vista, exportar, abrir el
  mástil. Es el precio de la hoja limpia, y los atajos de teclado del banco
  siguen.
- **No está medido con personas** ni en Safari o Firefox: solo en Chromium, con
  capturas y con las sondas del skill `arrancar`.
- Los tests del lienzo buscan también en lo oculto: jsdom da por oculto un
  `popover` cerrado. Lo que tiene que estar a la vista o recogido se comprueba
  aparte.

## Alternativas descartadas

- **Hoja con un panel lateral fijo y fino.** Menos cambio, pero el panel seguía
  quitándole ancho a la tab todo el rato, que es de lo que se quejaba.
- **Paneles flotantes encima de la hoja**, como estaba en el plan. Tapan lo que
  se está escribiendo y rompen el arrastre de una propuesta hasta la canción. Se
  quedan acoplados y recogidos: al abrirse le quitan sitio a la hoja, pero no la
  tapan.
- **Lo elegido en un `popover` junto al acorde.** Mover, estirar y cambiar son
  varios toques seguidos sobre el mismo acorde, y un `popover` se cierra al
  primero que cae fuera. Se queda en el panel, que se abre solo al elegir.
- **Dejar la navegación de abajo en el teléfono, encima o debajo del
  transporte.** Dos barras fijas son 120 px de 844 para algo que se pulsa un par
  de veces por sesión.
- **Quitar el raíl solo en el teléfono.** Ya era así; el ruido estaba en el
  portátil.
- **Seguir entrando en partitura con tab.** Enseña más, pero la mitad es un
  pentagrama que quien pide «como una tablatura» no lee.
