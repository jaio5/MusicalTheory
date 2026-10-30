# ADR 0158 — Tres cabos del rediseño: pedir a la vista, un latón y la rueda en 44

Fecha: 2026-10-30 · Estado: aceptada · Matiza:
[ADR 0153](./0153-ideas-es-un-espacio-de-componer.md) (la acción fija abajo, en
todos los anchos) · Aplica:
[ADR 0142](./0142-menos-chapa.md) (el latón relleno es la acción)

## Contexto

Los repasos del rediseño dejaron tres cosas medidas y sin decidir:

1. **«Pedir ideas» quedaba debajo del pliegue a 1440 × 900**: con una canción de
   cuatro acordes, el botón empezaba en el píxel 904, detrás de los diez rumbos,
   el texto libre y diecisiete inspiraciones. En el teléfono ya iba fijo abajo
   (`max-lg:sticky`).
2. **Tres «Usar esta» de latón a la vez**, uno por tarjeta. El ADR 0142 dice que el
   latón relleno es la acción; tres seguidos son tres acciones principales, que es
   como no tener ninguna.
3. **La rueda de quintas medía 41 px de diana en el banco de `/componer`**, de 1024
   a 1440: el área de la tonalidad, 20 rem con su relleno, la dejaba en 295 px. Y a
   1024 la columna del profesor, `minmax(20rem,32%)`, la dejaba en 286 y 40 px, un
   sitio que `ESTILO.md` no contaba. La diana mide `36 × ancho / 260`, así que pide
   318 px de rueda.

## Decisión

**1. La acción de pedir va fija abajo en todos los anchos.** La caja de
`Ideas.tsx` pasa de `max-lg:sticky max-lg:bottom-0 max-lg:border-t` a `sticky
bottom-0 border-t`. A 1440 el botón queda en el píxel 844 de 900, y al llegar a su
sitio se queda en él.

**2. Un solo latón entre las ideas: el «Usar esta» de la primera, y ninguno si ya
hay una puesta.** La primera es la que el dominio pone delante por lo que pides
(`lasTresQueCumplen`, adr/0155). Las demás llevan el mismo botón y el mismo nombre
en contorno (`quiet`). Con una puesta, la acción ya está hecha, y lo que queda
(«Deshacer», «Usar esta» en otra) va en contorno. `Idea` gana `destacada`.

**3. La rueda llega a 44 en escritorio.**

- El área de la tonalidad mide 22 rem de fábrica (327 px de rueda, 45 de diana) y
  **no baja de 21,5** (318 + 25 de relleno y borde): más estrecha se pliega, no se
  encoge. Un reparto guardado más estrecho se lee ya en el tope (`medida`).
- La columna de al lado de `Screen` con `completo`, que solo usa el profesor, pasa a
  `minmax(22.5rem,32%)`: 326 px de rueda y 45 de diana a 1024.
- `ESTILO.md` deja de contar la columna de componer como excepción. Queda la del
  teléfono de 320, que no tiene arreglo: dos anillos de doce no caben en 288 px con
  dianas de 44.

Medido en Chromium, en oscuro: componer a 1024 y 1440, 45,3 px; el profesor a 1024,
45,1; el repaso, 46,5 a 1024 y 53,2 a 1440; a 390, de 44,3 a 50,7.

## Consecuencias

- A 1440 la acción tapa unos 70 px de lo que se desplaza, como en el teléfono.
  Sin plan, lo que va fijo es el aviso del plan con sus enlaces, que es más alto.
- Sin datos de uso por estilo (adr/0110), ninguna tarjeta ni ningún chip se
  esconde por suponer que se usa menos.
- En Tocando a 1024, el lienzo pierde 32 px (de 640 a 608). Quien estrechaba el
  área por debajo de 21,5 rem la ve un poco más ancha.
- Lo vigilan `Ideas.test.tsx` (la caja fija sin variante de ancho y un solo latón)
  y `wheel-geometry.test.ts` (las columnas, contadas: jsdom no mide).

## Alternativas descartadas

- **Pedir en una columna lateral, a la derecha de los chips.** Rompe la columna de
  lectura del ADR 0153, y le quita ancho a los chips para dárselo a un botón.
- **Plegar los estilos menos usados tras «Más estilos».** No se sabe cuáles se usan
  menos, y adivinarlo esconde opciones. Además el pliegue depende del alto de la
  ventana y de la canción: plegar acerca el botón, pero no asegura que se vea.
- **«Usar esta» en contorno en todas y latón en la que tiene el foco o el puntero.**
  El latón saltaría de tarjeta en tarjeta al moverse, y con el dedo no hay puntero.
- **Un único «Usar la elegida» al pie.** Pide elegir antes, con una selección que no
  existe, y aleja la acción de la idea que se está leyendo.
- **Sin latón entre las ideas.** Ninguna acción destacada, cuando el dominio sí sabe
  cuál va delante.
- **Quitar el relleno del área para que la rueda quepa en 20 rem.** Quedaba en 319
  px, a una centésima de 44, y el aro del foco de las dianas de los lados se
  cortaba contra el borde del área.
- **Dianas mayores que 36 unidades del lienzo.** Es el máximo que cabe sin que las
  dianas se pisen (`WheelOfFifths.tsx`).
