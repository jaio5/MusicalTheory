# ADR 0193 — La hoja de la canción en tablatura, que se rellena al tocar

> **La vista de partida la cambia [ADR 0202](./0202-componer-es-la-hoja-y-su-transporte.md):** se entra en «Tab». Que se recuerde no cambia.

Fecha: 2026-12-11 · Estado: aceptada · Sigue a:
[ADR 0171](./0171-la-tablatura-del-punteo-y-el-capo.md) (la tablatura del punteo y el
capo) y [ADR 0190](./0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md) (se
entra tocando) · Se apoya en:
[ADR 0119](./0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md) (el cabezal,
fuera de React)

## Contexto

Quien usa la aplicación pidió el 11 de diciembre de 2026 que componer se pareciera
a crear una tablatura en un editor de tablaturas: **elegir tablatura o partitura a
gusto, y que la hoja se vaya rellenando mientras tocas**.

Escribir ya tenía «Partitura + tab» (ADR 0171), pero la tab solo llevaba el punteo.
Una canción de acordes, que es lo que escribe la toma de rítmica, salía con la tab
vacía. No había vista de solo tablatura, que es la que lee quien toca la guitarra
y no sabe solfeo. La vista elegida se olvidaba en cada visita. Durante la toma solo
se veía el último acorde, y nada de lo que ya había entrado. Al escuchar la canción
se encendía el bloque que sonaba, pero no había nada que siguiera las notas.

## Decisión

### Cinco vistas, y la elegida se recuerda

La barra del lienzo ofrece **Tab**, Partitura + tab, Partitura, Bloques y Solo
acordes. «Tab» es nueva (`HojaDeTab.tsx`): los cifrados encima, la tab debajo y
nada más. Se parte en sistemas con el mismo reparto que la partitura
(`repartoEnSistemas`), así que un compás no cambia de renglón al cambiar de vista.

La vista es una preferencia de quien lee, como la numeración, y no de la canción:
se guarda en el aparato (`state/vista-de-la-hoja.ts`) y las pestañas se enteran
por el evento `storage`. En el servidor se pinta la de partida, Partitura + tab.

En «Tab» **no se escribe a mano**: escribir una nota pide decir su altura, y eso
lo hace el pentagrama, a un toque. Se elige un acorde o una nota, con el ratón o
con el teclado, y abre lo mismo que en las otras vistas: cada cifrado y cada nota
es un botón, y la etiqueta de la nota dice cuál es, su cuerda y su traste, como la
cabeza del pentagrama en «Partitura + tab». Mover o quitar lo elegido se hace desde
«Lo elegido». Por eso las figuras de duración se esconden en esta vista.

El botón que baja la tablatura en texto pasa a llamarse «Tab en texto»: con la
vista, había dos botones «Tab» en la misma barra.

### Sin punteo, la tab enseña los acordes

Si la parte no tiene punteo, cada acorde sale como **una columna de trastes** en
el pulso donde empieza, como en una tab de rítmica. La forma es la que elige
`digitarAcordes`, que prefiere formas cercanas entre sí (`digitarLosBloques`). Es
la forma más probable, no la que se tocó: el motor oye las notas, no los dedos.
El acorde dudoso va en latón, el color que ya marca la duda en el lienzo, y
pulsar la columna elige el bloque.

Con el capo muy arriba (el 9 es el tope) no queda mástil para formar algunos
acordes. Esos van con un hueco de trazos y un «?», como la nota que no cabe, y
debajo de la hoja una frase dice cuáles y que se baje el capo
(`loQueNoTieneForma`). Desaparecer sin decirlo dejaba un cifrado sin columna.

Con punteo manda el punteo, que es lo que se toca nota a nota.

### La raya que sigue lo que suena

Al escuchar, una raya recorre la hoja de nota en nota (`RayaQueSuena.tsx`), en
las tres vistas con hoja. El reproductor avisa en cada paso, y en cada uno
**vuelve a anclar** un reloj (`cabezal.ts`): el pulso del paso, cuándo sonó y lo
que dura un pulso. Entre paso y paso, la raya cuenta el pulso en cada fotograma
y mueve su `<line>` sin pasar por React, igual que el cabezal no repinta el
lienzo para encender un bloque (ADR 0119). Con el movimiento reducido salta de
paso en paso. Va a medias de opacidad para que los números que cruza se lean.

### La tab de la toma

Durante la toma, debajo de lo que oye, una tira de tab enseña lo último que ha
entrado (`TabEnVivo.tsx`): en rítmica, cada acorde apuntado con su forma; en
punteo, cada nota oída desde que empezó la toma. **Va en orden, no a tiempo**:
el compás de cada cosa se decide al parar, con la toma entera, y pintarlo antes
sería adelantar una cuenta que luego puede salir distinta. Al parar, la hoja de
Escribir la enseña ya en su compás.

La tira no se lee en voz alta, por lo mismo que la toma no anuncia los acordes:
saldría por el altavoz y el micro lo apuntaría. Lo que ha entrado ya se cuenta al
lado («3 acordes apuntados»).

## Lo medido

Con el WAV de acordes como micro, en el portátil (1280×800) y en el teléfono
(390×844):

- Una toma de rítmica escribió Am, F y C. En «Tab» salieron x02210 en latón (dudoso),
  F con cejilla y x32010, y en el teléfono se partió en dos sistemas.
- Una toma de punteo salió en «Tab» con sus números en su cuerda.
- Tras recargar, «Tab» seguía elegida.
- Durante la toma, la tira tenía las formas de los acordes apuntados o los números
  de las notas oídas, y desapareció al parar.
- Al escuchar, la raya avanzó de 78 a 300 px en tres segundos y pico en «Tab»,
  y cruzó pentagrama y tab en «Partitura + tab».

Ningún error en la consola. **No está medido** si la forma elegida es la que toca
quien toca: depende de cómo coja cada uno los acordes.

## Alternativas descartadas

- **Una librería de notación** (VexFlow, alphaTab). La partitura es SVG propio
  desde el ADR 0029, y la tab ya iba dentro del mismo dibujo (ADR 0171); una
  librería traería otro reparto en sistemas y un paquete de cientos de KB a
  `/componer`.
- **Escribir notas a mano en la tab**, pulsando una cuerda y tecleando un traste.
  Es lo que hacen los editores de tablatura, pero aquí la entrada es tocar: lo que
  no se pilla se corrige donde se ve (ADR 0191). Queda para más adelante.
- **Pintar la tab de la toma a tiempo**, con su compás. Ver arriba: la cuenta se
  hace al parar.
- **Guardar la vista en la canción.** La misma canción la leen quien lee
  partitura y quien lee tab; es una preferencia de quien mira.
- **Un estado de React con el pulso** para la raya. Avisaría sesenta veces por
  segundo y repintaría la hoja en cada una.

## Consecuencias

- La toma de rítmica tiene tablatura sin hacer nada más, y quien no lee solfeo
  puede quedarse en «Tab».
- La forma de los acordes es una propuesta: si la que sale no es la que tocas,
  hoy no se cambia desde la hoja.
- La raya y la tira de la toma no se anuncian: quien usa lector de pantalla
  sigue lo que suena por el bloque encendido y lo que entra por el contador.
