# ADR 0215 — La IA propone una parte nueva como una variante más

Fecha: 2026-12-15 · Estado: aceptada · Amplía:
[ADR 0208](./0208-la-ia-lee-la-cancion-entera-y-opina.md) · Se apoya en:
[ADR 0213](./0213-la-pregunta-por-la-cancion-recuerda-la-anterior.md) (el
presupuesto no crece)

## Contexto

«Pregúntale por tu canción» devolvía otra manera de tocar **una parte que ya
existe**: la variante dice `P1`, `P2`… y sus acordes suman lo que mide esa parte.
A «¿le hago un puente?» o «¿qué estribillo le pondrías?» el modelo solo podía
contestar con prosa, y los acordes que nombrara en ella no los comprueba nadie ni
se pueden poner con un botón.

El presupuesto de la pregunta va al borde: 2.300 tokens de entrada, y por encima
cada pregunta pasa de dos unidades del cupo a tres con casi todos los modelos
([adr/0213](./0213-la-pregunta-por-la-cancion-recuerda-la-anterior.md)).

## Decisión

**Una parte nueva es una variante cuya `parte` es `nueva`.** Viaja por el mismo
campo, se comprueba con las mismas reglas y se enseña en la misma lista.

- **El esquema** admite `nueva` junto a `P1`…`Pn`, y el prompt gana una frase: «Si
  pide una parte que no hay, parte es nueva y llena de dos a ocho compases». Para
  hacerle sitio se recortaron palabras de otras tres frases: el peor prompt medido
  son 2.300 tokens de 2.300.
- **El dominio la comprueba** (`leerVariante`): grados del modo, pulsos enteros que
  **llenan compases enteros, de dos a ocho**; que no sea una parte que la canción ya
  tiene; que en la canción quepa otra parte (`MAX_PARTS`); y el porqué, con los
  filtros de siempre. La que no pasa se tira sola.
- **Se pone al final** (`ponerVariante`), con sus compases, sus acordes escritos y
  el nombre que le toca a una parte añadida a mano. Dónde va en la canción lo
  decide quien compone, moviéndola. «Quitarla» la deshace como a cualquier
  variante, y poner otra quita antes la anterior.
- **La pantalla lo dice**: «Una parte nueva: F · G», «Puesta al final de tu
  canción.» y, si entre tanto se llenó, «En tu canción no cabe otra parte.».

## Alternativas descartadas

- **Un campo `partes` aparte**, con nombre, papel y sitio en la forma. Es lo más
  expresivo, pero su descripción en el prompt y en el esquema no cabe en los 2.300
  tokens, y otro contrato son otra validación y otra lista en pantalla.
- **Subir el presupuesto de entrada.** Cada pregunta pasaría de dos unidades a
  tres: cambia lo que da cada plan por una frase.
- **Bajar el tope de la canción** (`TOPE_DE_LA_CANCION_EN_TOKENS`) para hacerle
  sitio al prompt. Quita detalle a las canciones largas, que son las que más
  necesitan que se las lea enteras.
- **Que el modelo diga dónde va la parte.** Pide describir la forma en la
  respuesta; al final se ve y se mueve con lo que ya hay.

## Lo que no arregla

- **Sin examinar contra un modelo de verdad**, como el resto de esta función: no
  se sabe cuántas veces propone una parte nueva cuando se le pide, ni si lo hace
  sin que se le pida.
- **No propone la forma**: ni el orden de las partes, ni cuántas vueltas, ni el
  papel de la nueva. Entra sin papel y con el nombre por defecto.
- **Solo acordes.** Una parte nueva no trae punteo.
- Con la canción llena de partes el esquema sigue admitiendo `nueva`; la tira el
  dominio.
