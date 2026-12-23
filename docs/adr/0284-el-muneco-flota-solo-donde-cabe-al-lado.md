# ADR 0284 — El muñeco del profesor flota solo donde cabe al lado

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0149](./0149-el-camino-pliega-lo-que-se-mira-de-pasada.md)

## Contexto

El muñeco del profesor flota abajo a la derecha del camino de aprender, 64 px de
lado. Por debajo de `lg` la columna del camino ocupa el ancho entero y los títulos
de las unidades pasan por debajo de él al desplazar. Medido en Chromium a 390×844
al abrir `/aprender`: tapaba el final de «El pentagrama y las claves» y la línea
de su asignatura. El adr/0149 apartaba solo el resumen del curso y las medallas,
72 px, y dejaba los títulos como estaban.

Con el muñeco solo quedaba el camino: en la lección ya no flota, y la barra de
abajo lleva «Profesor» a un pulgar.

Y a 1024×600, en componer, la columna «Qué poner ahora» enseña cuatro acordes de
seis y se desplaza sin decirlo.

## Decisión

**Por debajo de `lg` el muñeco no flota sobre el camino** (`PathScreen.tsx`,
`max-lg:hidden`). Al profesor se llega por su pestaña. Desde `lg` sigue donde
estaba, con su columna reservada a la derecha. Los 72 px que el resumen del curso
y las medallas le apartaban vuelven al texto, y el hueco del pie de la columna
queda solo desde `lg`.

**Una columna que se desplaza funde el borde por el que sigue**
(`hay-mas-abajo`, en `globals.css`): la misma máscara movida por el
desplazamiento que `hay-mas-al-lado`, de arriba abajo. La lleva «Qué poner
ahora».

## Alternativas descartadas

- **Reservarle 76 px a toda la columna en estrecho.** Es lo que el adr/0149 ya
  descartó: a 390 el título de la unidad más metida en el zigzag se queda en
  82 px.
- **Un muñeco de 48 px.** La mascota es de píxel entero y a 48 no lo es
  (adr/0068); y sigue tapando, solo que menos.
- **Esconderlo mientras se desplaza.** Algo que aparece y desaparece junto a lo
  que se lee distrae más que lo que tapa, y parado sigue encima de un título.
- **Tapas de color para la pista vertical donde no hay `animation-timeline`.** La
  columna tiene superficie propia y su borde; una tapa pintada encima se ve como
  un parche. Ahí, y con menos movimiento pedido, la pista es la fila que queda
  cortada.

## Consecuencias

- En un teléfono, preguntar desde el camino es ir a la pestaña «Profesor»; el
  globo en el sitio queda para pantallas anchas.
- `HUECO_DEL_TUTOR` desaparece: nadie lo usaba desde que la lección dejó de
  llevar al muñeco flotando.
- La pista vertical no se ve en navegadores sin `animation-timeline`. No se ha
  mirado en Safari.
