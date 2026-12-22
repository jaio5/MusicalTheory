# ADR 0275 — El nombre de una parte es su marca de ensayo

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0269](./0269-el-papel-de-una-parte-se-lee-donde-no-hay-selector.md)

## Contexto

El papel de una parte lo leen la IA, lo que se exporta y el ensayo (adr/0269).
En la hoja de componer, en cambio, un estribillo y una estrofa se dibujaban
igual: el nombre era un texto gris sin caja y el papel solo lo decía el selector
«Sección», que hay que leer uno a uno. Con una parte llamada «La de la playa», al
recorrer la canción no se veía qué era.

## Decisión

**El nombre de cada parte, en su fila, se dibuja según el papel**
(`marcaDe`, en `features/arrange/PartRow.tsx`):

- **Una idea, sin caja**, como hasta ahora: no haber decidido no se marca.
- **Una parte con papel, en su caja**, como la marca de ensayo de una partitura
  (tono `opcion` de `ui/Chip`).
- **El estribillo, en su caja y en latón** (tono nuevo `realce`): es lo que se
  busca al recorrer una canción larga.
- **El papel va delante si el nombre no lo dice** (`nombreConPapel`):
  «Estribillo: La de la playa». Al pulsar se edita el nombre a secas, y la región
  se sigue llamando como la parte.

No hay color nuevo: el latón es uno de los dieciséis, y el papel se lee en el
texto, no solo en el color.

## Consecuencias

- La forma de la canción se ve sin abrir ningún selector, en las cinco vistas de
  la hoja, porque la fila es la misma.
- Mirado en Chromium, en 390 y 1280, en claro y en oscuro, con una estrofa, un
  estribillo con nombre propio y una idea: las tres marcas miden 44 px de alto,
  la página no se sale del ancho y no hay errores en la consola.
- En un teléfono la fila se desplaza a lo ancho y la marca es lo primero: el
  selector puede quedar fuera, y el papel se lee igual.
- Dos estrofas se dibujan igual entre sí: no se numeran.
- No lo ha mirado nadie que componga.

## Alternativas descartadas

- **Un rótulo aparte dentro de la hoja**, encima del primer compás. Con el nombre
  y el selector al lado, «Estribillo» se leería tres veces en la misma fila.
- **Un color por papel.** Son ocho papeles y la paleta tiene dieciséis colores
  con oficio; y el color solo no lo lee quien no lo distingue.
- **Rellenar el estribillo de latón.** Se leería como el botón principal, que en
  esta pantalla es «Escuchar».
- **Numerar las partes que repiten papel** («Estrofa 2»). El nombre es de quien
  escribe; numerarlo es cambiarle lo que puso.
