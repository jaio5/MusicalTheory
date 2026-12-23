# ADR 0285 — La IA lee el bajo de una inversión

Fecha: 2026-12-23 · Estado: aceptada · Completa:
[ADR 0281](./0281-un-bloque-guarda-su-bajo.md),
[ADR 0208](./0208-la-ia-lee-la-cancion-entera-y-opina.md)

## Contexto

Un bloque guarda su bajo y la hoja escribe `C/E` (adr/0281), pero la canción que
lee la IA (`cancion-para-la-ia.ts`) llevaba de cada acorde el grado y la especie.
Quien escribe una línea de bajo que baja —`C`, `G/B`, `Am`— y pregunta por su
canción recibía una opinión sobre tres acordes en estado fundamental.

## Decisión

**El acorde que viaja lleva su `bajo`** —`tercera`, `quinta` o `septima`, el mismo
campo del bloque— y en el texto del prompt va **tras una barra, como el intervalo
sobre la fundamental**: `I/3:4`, `V(dominant7)/7:2`. La leyenda lo dice una vez.

**Solo viaja el bajo que el acorde lleva**: la séptima guardada en un bloque que
ya es tríada no se escribe ni suena en el lienzo, y tampoco se le cuenta al
modelo. El servidor acepta en ese campo los tres valores y nada más
(`server/cancion-para-la-ia.ts`).

Sigue siendo un símbolo: no cambia lo que sale del dispositivo.

## Alternativas descartadas

- **El cifrado de conservatorio**, `I6` y `I64`. Es como se enseña, pero en este
  formato la sexta añadida ya es una especie y `I6` se leería de las dos maneras.
- **El nombre de la nota**, `I/E`. Mezcla grados con notas y obliga al modelo a
  deshacer la tonalidad para saber qué inversión es.
- **Subir la versión del formato.** El campo es opcional y no cambia lo que
  significan los demás; una pestaña abierta con el código anterior sigue
  mandando una canción válida.

## Consecuencias

- La leyenda crece en una frase. La canción del ejemplo sigue cabiendo entera
  dentro del tope (lo mide `cancion-para-la-ia.test.ts`).
- Lo que la IA devolvía seguía sin bajo. Desde
  [adr/0301](./0301-la-ia-escribe-el-bajo-de-una-inversion.md) una variante sí lo
  escribe; una corrección sigue escribiendo grado y especie, y el bloque que
  cambia queda en estado fundamental.
- No se ha preguntado al modelo con una canción con inversiones: lo comprobado
  es lo que viaja, no lo que contesta.
