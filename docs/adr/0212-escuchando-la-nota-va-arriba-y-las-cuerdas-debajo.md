# ADR 0212 — Escuchando, la nota va arriba y las cuerdas debajo

Fecha: 2026-12-15 · Estado: aceptada · Ajusta:
[ADR 0144](./0144-afinador-profesor-y-legales.md) (el orden de la columna) · Se
apoya en: [ADR 0061](./0061-el-afinador-no-se-mueve-mientras-escucha.md) (lo que
se mira no se mueve) y
[ADR 0211](./0211-las-herramientas-son-una-pantalla-con-pestanas.md)

## Contexto

La columna del afinador era siempre la misma: las seis cuerdas, la afinación y,
debajo, el botón; escuchando, la nota salía en el sitio del botón. Medido el 15 de
diciembre de 2026 con el micrófono falso y un La de 110 Hz, en un teléfono de
390 × 844 la nota empezaba a media pantalla y «Dejar de escuchar» quedaba en
y = 946, fuera de la ventana; en un portátil de 1280 × 800, en y = 898, fuera
también. Lo que se mira a un metro con las dos manos ocupadas —la nota y la
aguja— era lo tercero de la pantalla.

De los bocetos del afinador, quien usa la aplicación eligió el de la nota grande
arriba.

## Decisión

**Escuchando, el orden es nota y aguja, cuerdas, «Dejar de escuchar» y afinación.**
Parado sigue siendo cuerdas, afinación y botón: ahí las cuerdas son el aparato y
dicen qué se va a hacer.

**El orden lo pone el afinador, no la pantalla.** `Tuner` recibe las cuerdas
(`aparato`) y la afinación (`ajustes`) y las coloca con una clave cada una dentro
del mismo padre. Cambiar de sitio no puede ser desmontar: la fila de cuerdas
guarda en su estado cuáles van ya afinadas, y React solo conserva lo que se
reordena con clave entre hermanos.

**Sin margen encima de la nota.** Con él, en el teléfono de 844 la fila de
cuerdas quedaba cortada catorce píxeles por la barra de abajo.

Medido después, con el mismo La: la nota en y = 196 en los cuatro tamaños
(320 × 568, 390 × 844, 700 × 600 y 1280 × 800); en 390 × 844 la fila de cuerdas
acaba en 778 y la barra empieza en 779; en 1280 × 800 las cuerdas acaban en 754.
El CLS de tres segundos y medio escuchando, entre 0 y 0,001. Al parar, la cuerda
afinada sigue marcada y el foco vuelve a «Escuchar la guitarra».

## Lo que no arregla

- **En ventanas bajas las cuerdas quedan bajo el pliegue**: en 320 × 568 y en
  700 × 600 empiezan en y = 684 y 696. La nota y la aguja se ven enteras y a las
  cuerdas se llega desplazando.
- **«Dejar de escuchar» sigue bajo el pliegue** en los cuatro tamaños (y = 814 a
  854). El micro se apaga también en la barra de arriba, que no se desplaza.
- **El cambio de orden llega con el micro, no con el clic.** Con el permiso ya
  dado es inmediato; la primera vez, mientras el navegador pregunta, pasa de medio
  segundo y el salto cuenta como CLS. Medido solo con el permiso dado.
- Medido en Chromium con un tono sintético. Ni con una guitarra ni en Safari.

## Alternativas descartadas

- **Cambiar el orden con CSS (`order`)**. No desmonta nada, pero el orden del
  tabulador y el del lector de pantalla se quedan en el viejo: se vería la nota
  arriba y se leería abajo.
- **Que la pantalla monte las cuerdas en un sitio u otro según se escuche.** Es
  lo primero que se escribió: al parar se desmontaban y se perdían las marcas de
  las cuerdas ya afinadas.
- **Subir el estado de las cuerdas afinadas a un almacén.** Conserva las marcas
  aunque se desmonte, pero es un almacén más para algo que solo mira esa fila.
- **La nota arriba también parado.** Parado no hay nota: quedaría el botón arriba
  y las cuerdas, que explican qué va a pasar, debajo de él.
- **Cuerdas encima de la nota y la afinación debajo.** Deja la nota en segundo
  lugar, bajo la fila y su frase, y no es el boceto elegido.
