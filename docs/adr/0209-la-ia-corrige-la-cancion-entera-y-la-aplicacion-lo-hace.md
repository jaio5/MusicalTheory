# ADR 0209 — La IA entiende la corrección y la aplicación la hace, en toda la canción

Fecha: 2026-12-14 · Estado: aceptada · Sigue a:
[ADR 0208](./0208-la-ia-lee-la-cancion-entera-y-opina.md) · Se apoya en:
[ADR 0171](./0171-la-tablatura-del-punteo-y-el-capo.md) (la cejilla) y
[ADR 0191](./0191-lo-que-no-se-pilla-se-corrige-donde-se-ve.md) (lo dudoso)

## Contexto

Con el ADR 0208 la IA lee la canción y propone otra manera de tocar **una parte**.
Lo que se pide a continuación es poder decirle las correcciones en llano y que las
haga **en toda la tablatura**: «ponle cejilla en el 2», «súbela un tono», «cambia
todos los F por Fmaj7», «arregla lo que se oyó con duda». Hoy cada una existe a
mano y en un sitio distinto —el mando de la cejilla, la rueda de tonalidades,
acorde a acorde en el lienzo, la pregunta de lo dudoso—, y hacerlas en una canción
de seis partes son muchos toques.

## Decisión

La respuesta de `/api/cancion` lleva además **`cambios`**, de cero a tres
**operaciones de una lista cerrada**. El modelo elige cuál y con qué números; la
aplicación la comprueba, **la cuenta con sus propias palabras** y la hace solo al
pulsar «Hacerlo».

1. **Cuatro operaciones** (`Cambio`, en `features/salidas/pregunta-por-la-cancion.ts`):
   - `cejilla`: el traste, de 0 (quitarla) a `MAX_CAPO`;
   - `transportar`: semitonos arriba o abajo, de −11 a 11 y nunca cero. El modo no
     cambia;
   - `sustituir`: todos los acordes de un grado por otro grado, con especie si se
     pide, en toda la canción o en una parte;
   - `corregir`: un acorde **dudoso**, por su referencia del prompt (`?A4`), escrito
     como el grado que es.
2. **Lo que se comprueba** (`validarRespuesta`): enteros y rangos; grados del modo;
   que `sustituir` toque al menos un acorde de lo que viajó y lo deje distinto, y
   que su parte exista si la nombra; que `corregir` señale un acorde que viajó
   **como dudoso** —lo escrito y lo oído con claridad no se corrigen de oficio—.
   Dos cejillas o dos transportes se pisan y vale el primero. **El que no pasa se
   tira solo.**
3. **La frase la escribe la aplicación con la canción de ahora**
   (`CambiosEnLaCancion.tsx`): «Cambiar F por Fmaj7 en toda la canción: 3 acordes»,
   «Subir toda la canción 2 semitonos: de C mayor a D mayor». Si ya no hay nada que
   cambiar —se hizo a mano, se borró la parte— dice «Ya está así» y no hay botón.
4. **Cada cambio es un paso del deshacer** del lienzo. Transportar va por
   `cambiarTonalidad`, que ya apila la tonalidad de antes; los demás, por `replace`.
   «Deshacer» sale solo en el último hecho y solo si la pila sigue como la dejó.
5. **El esquema es un solo objeto con campos opcionales** y `tipo` enumerado, no una
   unión: es lo que aceptan todos los proveedores, y lo que sobra o falta lo decide
   el contrato.
6. **El gasto no cambia de escalón**: la entrada sube de 2.200 a 2.300 tokens por el
   prompt y el esquema, la salida sigue en 700 y preguntar por la canción **sigue
   gastando dos preguntas** con todos los modelos de la tabla. El prompt pide que,
   si hay cambios, no haya variantes, que es lo que hace caber la respuesta.
7. Entre las preguntas hechas entra «Arregla lo que se oyó con duda».

## Alternativas descartadas

- **Que el modelo devuelva la canción corregida entera.** Es lo más general y lo
  menos comprobable: habría que comparar dos canciones para saber qué cambió, el
  punteo viajaría de vuelta con sus trastes, y un acorde movido «de paso» entraría
  sin que nadie lo hubiera pedido. Cuesta además toda la canción en tokens de
  salida, que son los caros.
- **Operaciones acorde a acorde** (una por bloque). «Cambia todos los F» en una
  canción de cuarenta acordes serían cuarenta operaciones y no cabrían en la salida.
  Una regla —de este grado a este otro— dice lo mismo en una línea y se puede
  enseñar antes de hacerla.
- **Hacerlas sin preguntar**, ya que se han pedido. Lo que entiende un modelo no
  siempre es lo que se dijo, y aquí lo entendido se ve en una frase antes de tocar
  la canción. El deshacer está, pero es mejor no necesitarlo.
- **Corregir cualquier acorde por referencia**, no solo los dudosos. Abre la puerta
  a que el modelo «arregle» lo que está bien escrito; para cambiar lo escrito están
  `sustituir` y las variantes, que se ven enteras.
- **Corregir también las notas dudosas del punteo.** La referencia existe (`?N3`),
  pero el motor no guarda qué otra nota pudo ser: el modelo la adivinaría.
- **Un cambio de modo** (de mayor a menor). Traducir los grados por su función ya lo
  hace la rueda (`keepMode`) con sus avisos de lo que se queda fuera; pedirlo por
  aquí lo haría sin ellos.
- **Una ruta aparte para corregir.** Sería otra función de IA con su cupo y otra
  caja en la pantalla para lo mismo: una frase sobre tu canción.

## Consecuencias

- El modelo **no sabe dónde está hoy la cejilla**: no viaja en la canción. Si pide
  la que ya hay, la pantalla dice «Ya está así».
- La cejilla aquí es la de la hoja (adr/0171): cambia cómo se escribe la tablatura,
  no cómo suena. Quien quiera otra altura tiene `transportar`.
- **Sin examinar contra un modelo de verdad**, como el 0208: está probado que lo que
  llegue se comprueba y se hace bien, no que el modelo entienda «súbela un tono».
- Las operaciones son cuatro; «borra el puente», «repite el estribillo» o «pásalo a
  6/8» no están, y lo que el modelo conteste a eso será un consejo sin cambios.
