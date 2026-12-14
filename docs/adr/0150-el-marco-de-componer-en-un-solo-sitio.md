# ADR 0150 — El marco de componer, en un solo sitio

> **El raíl lo sustituye [ADR 0202](./0202-componer-es-la-hoja-y-su-transporte.md):** lo que se abre se elige en «Más» en todos los anchos. Que viva en un solo sitio no cambia.

Fecha: 2026-10-27 · Estado: aceptada · Matiza:
[ADR 0031](./0031-componer-es-un-banco-de-trabajo.md) (las áreas plegadas ya no
dejan tira),
[ADR 0065](./0065-lo-que-se-abre-desde-una-fila-que-se-desplaza-es-un-popover.md)
(«Más» existe también en el banco) y
[ADR 0119](./0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md) (la
partitura gana el alto que se llevaban las franjas) · Se apoya en:
[ADR 0142](./0142-menos-chapa.md) (`Area sola`)

## Contexto

El recorrido del rediseño minimalista midió `/componer` en Escribir, a 1440 × 900:
**el marco se llevaba unos 329 px de 900, el 36 %**, en seis franjas —la barra
global (60), `WorkHeader` (57), la cabecera del área «Arreglo» (44), la barra del
lienzo (63), la franja plegada «A dónde ir» (44) y la bandeja Mástil · Salidas ·
Canciones · Sesiones (61)— y dos raíles plegados de 28 px, «Tonalidad» a la
izquierda y «Acorde» a la derecha.

Lo que se abre y se cierra estaba en **cuatro sitios**: los dos raíles, la franja
de debajo de la canción y la bandeja del pie. Siete mandos en cuatro bordes, y dos
de las franjas (105 px) solo servían para eso. Además:

- `WorkHeader` llevaba una línea que repetía el espacio elegido («Escribe la
  canción, mírala acorde a acorde y escúchala» al lado de «Escribir»).
- «Áreas como venían», un mando de reparación, estaba siempre a la vista.
- El metrónomo eran dos pastillas, «▶ Metrónomo» y «100 bpm».
- A 390, la pestaña marcada «Escribir» salía cortada entre la sombra de «hay más
  al lado» y la pastilla de la tonalidad: la fila que se desplaza cargaba además
  las pestañas «A dónde ir» y «Acorde», y la pastilla y «Más» se quedaban fijas a
  su derecha.

## Decisión

**Lo que se abre y se cierra vive en un solo sitio, que en el banco es un raíl a
la izquierda y en un teléfono es la lista de «Más».**

1. **El raíl** (`section` «Qué se ve», 64 px de ancho, de arriba abajo, también al
   lado del área de abajo): Tonalidad, A dónde ir y Acorde; una raya; Mástil,
   Salidas, Canciones y Sesiones. Cada botón lleva su icono y **su nombre a la
   vista**, y lo abierto lleva el piloto de lo que está puesto (`aria-pressed`). El
   de la tonalidad enseña cuál es —«C mayor»— y se llama «Tonalidad, C mayor»; con
   eso sobra la pastilla de la tonalidad que había en la cabecera del banco.
2. **Un área plegada no deja tira.** Plegada no se pinta; se vuelve a abrir desde
   el raíl, o con su atajo (`[` y `]`). Abierta conserva su cabecera, con el botón
   de plegar y la medida.
3. **El arreglo solo no se nombra** (`Area sola`, adr/0142): sin otra área a la
   vista —que es como se entra en Escribir— su franja desaparece y el nombre queda
   para quien navega por títulos.
4. **`WorkHeader` sin línea.** La pestaña marcada ya dice dónde se está, y el
   recorrido de la primera visita explica los tres espacios.
5. **«Más» en los dos anchos, fuera de la tira que se desplaza.** En el banco
   guarda «Áreas como venían» (con su atajo, `\`); en un teléfono, la lista: la
   tonalidad —que abre la rueda en su `popover`—, A dónde ir, Acorde y los cuatro
   de abajo, en el mismo orden que el raíl.
6. **En un teléfono la fila lleva solo los espacios, el metrónomo y el cupo**, y al
   cambiar de espacio el marcado se trae a la vista si la tira se desplaza, con
   `scroll-px` para que no quede debajo de la sombra del borde.
7. **El metrónomo es una pastilla con dos mitades**: el triángulo (se llama
   «Metrónomo») y «100 bpm», que abre el tempo y el compás. Pegado a un tempo, el
   triángulo ya no se confunde con el de «Ensayar», que es lo que obligó a escribir
   su nombre a la vista.

**Revisado el 30-10-2026, tras el repaso visual:**

- **El raíl mide 80 px y no 64**: a 64 «A dónde ir» se partía en tres renglones en
  los 55 de dentro. A 80 todos los nombres caben en uno y los botones miden lo
  mismo (57 px).
- **Las áreas llevan el mismo juego de mandos, en el mismo orden**: lo propio de
  cada una (los rótulos de un editor), la medida si se puede cambiar, y cerrar al
  final, siempre una equis («Cerrar Acorde», con su atajo). Acorde llevaba un
  chevron de plegar; Canciones, la equis en medio y la medida detrás; el Mástil, la
  equis sola. Plegar y cerrar ya eran lo mismo desde el punto 2.
- **Entre 640 y 1023 la cabecera va en una fila** (59 px; eran dos, 119): los
  espacios pierden el icono por debajo de `md` y el salto forzado se va. La raya
  entre los espacios y el metrónomo se ve en todos los anchos.
- **La pista de «hay más al lado» funde el contenido** con una máscara movida por
  el desplazamiento; las tapas pintaban el fondo liso sobre la luz de la sala y en
  el tema claro se leían como un bloque gris. Sin `animation-timeline`, o con
  menos movimiento pedido, quedan las tapas, más suaves.

## Consecuencias

- A 1440 en Escribir, con lo que se abre por defecto, el marco pierde la cabecera
  del área, la franja de «A dónde ir» y la bandeja: **149 px de alto** (44 + 44 +
  61), de 329 a unos 180, el 20 %. El raíl ocupa 64 px de ancho donde los dos
  raíles plegados ocupaban 56. **Está contado sumando las franjas que se quitan,
  no medido en un navegador**: falta pasar `auditar-componer.mjs` con el después.
- `auditar-componer.mjs` abre las áreas desde el raíl y, en estrecho, desde «Más».
- Un teléfono ya no ve el nombre de la tonalidad sin abrir «Más». Se acepta: la
  rueda se toca una vez, y la lista «Para empezar» del lienzo ya está en ella.
- Los tests de componer buscan el raíl y la lista por la región «Qué se ve», y el
  panel de la rueda del teléfono por su atributo: un `popover` cerrado se queda sin
  nombre accesible.
- **Queda fuera de este lote**: con la tonalidad elegida, a 390 la lista «Qué poner
  ahora» sigue debajo del vacío del lienzo. El orden lo decide
  `features/arrange/ArrangeCanvas.tsx`, que es de otro lote; basta con
  `max-lg:order-first` en esa sección mientras la canción esté vacía.

## Alternativas descartadas

- **Una bandeja abajo con los siete.** Junta los mandos, pero sigue costando una
  franja de alto en la pantalla donde el alto es lo que falta —el mástil y la
  partitura ya pelearon por él (adr/0037, adr/0040)—, y a 1440 el ancho sobra.
- **Todo en un `popover` («Áreas…»).** Cero píxeles, pero esconde qué está abierto
  y convierte abrir el acorde en dos clics. El estado de cada área es lo que el
  raíl enseña de un vistazo; en un teléfono, donde no hay sitio ni para eso, es lo
  que se hace.
- **Un raíl de iconos solos.** Más estrecho, pero «A dónde ir», «Salidas» y
  «Sesiones» no tienen un dibujo que las diga; ya pasó con los espacios en un
  teléfono, tres iconos que nadie sabía nombrar.
- **El raíl a la derecha.** Quedaba junto al acorde y lejos de la tonalidad. A la
  izquierda la columna que más se abre al empezar —la rueda— sale pegada a su
  botón, y se lee en el orden en que se hace: qué se ve, y luego lo que se ve.
- **Quitar el título «Componer» en un teléfono para que quepan las pestañas.** La
  barra de abajo ya marca dónde se está, pero el `h1` es el mismo en todas las
  pantallas y lo pinta `ui/Screen`; las pestañas caben quitando de la fila lo que
  no es una pestaña.
