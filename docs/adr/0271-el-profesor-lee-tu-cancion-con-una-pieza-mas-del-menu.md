# ADR 0271 — El profesor lee tu canción con una pieza más del menú

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0127](./0127-el-profesor-elige-y-la-aplicacion-escribe.md)

## Contexto

El profesor contestaba de teoría en tu tonalidad y no sabía nada de lo que llevas
escrito en componer: «¿cómo acaba mi estribillo?» se quedaba en la definición de
una cadencia. Era una línea del ROADMAP, con una pega anotada al lado: el
presupuesto de tokens del profesor se daba por lleno, y subirlo baja los cupos.
Quien usa la aplicación eligió hacerlo, sabiendo que podía subir lo que cuesta
cada pregunta.

Y hay una regla que no se toca: en el profesor **el modelo elige y la aplicación
escribe** (ADR 0127). Ninguna palabra del modelo llega a pantalla.

## Decisión

**Tu canción entra como una pieza más del menú, escrita por la aplicación.**

- **Lo que viaja**: con la pregunta, las partes de tu canción que tienen acordes,
  cada una con su papel, sus acordes en grados —con su especie— y lo que sube de
  tono (`cancionParaElProfesor`, en `core/music/cancion-para-el-profesor.ts`).
  **Sin nombres de parte**: son texto libre, y el profesor sigue teniendo un solo
  canal de texto libre, la pregunta
  ([ADR 0015](./0015-un-solo-canal-de-texto-libre.md)). El servidor la lee campo a
  campo y, si algo no vale, pregunta sin ella.
- **Cuándo entra**: solo si la pregunta va de tu canción —«mi canción», «lo que
  llevo», «mis acordes»— o nombra un papel que tu canción tiene —«mi estribillo»,
  «el puente»—. Entonces es la primera del menú, y el menú sigue siendo de cuatro.
- **Lo que dice**: por una parte, sus acordes con cifrado y grado y en qué acaba,
  con la palabra del papel de ese acorde («Acaba en C (I), que hace de tónica:
  reposo»); por la canción, cada parte en una línea. Un acorde con especie escrita
  no lleva papel, y una parte que sube se lee en su tono y se dice.
- **Un «fuera de tema» del modelo no vale** si la pregunta va de tu canción: se
  reintenta y, si insiste, contesta el respaldo.
- **En pantalla**, con una canción en componer el profesor ofrece una pregunta
  que se pulsa, «¿Qué acordes llevo en mi canción?»: nada decía que se podía.

**No sube lo que cuesta.** El peor prompt del profesor verificado ocupaba 658 de
sus 700 tokens de entrada, no 700: la línea del ROADMAP venía del profesor de
texto libre. La pieza de la canción no pasa de 280 letras
(`MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR`), y con ella el peor prompt queda en 693
(`app/api/teacher/prompt.test.ts`). El presupuesto y los cupos no se mueven, y lo
lee todo el que puede preguntar al profesor, con cualquier plan.

## Alternativas descartadas

- **Mandar la canción entera como en «Pregúntale por tu canción»** y dejar que
  el modelo opine. Es prosa del modelo en el profesor, justo lo que ADR 0127
  cerró; y son 1.200 tokens más de entrada, que sí bajan los cupos.
- **Mandar los nombres de las partes.** Un segundo canal de texto libre al
  profesor, por un nombre que el papel ya dice.
- **Subir el presupuesto a 800** para que quepa una canción larga entera. Una
  canción larga se corta diciendo cuántas partes faltan, y preguntando por una
  parte se ve entera.
- **Poner la pieza siempre que haya canción.** Ocuparía uno de los cuatro
  sitios del menú en preguntas que no van de ella, y echaría la tabla de acordes.
- **Analizar más**: cadencias entre partes, acordes prestados, qué se repite. Cada
  frase nueva es una afirmación que hay que comprobar en todas las tonalidades;
  se empieza por lo que es verdad por construcción.

## Consecuencias

- El profesor dice qué hay y en qué acaba; no dice si está bien ni qué cambiar.
  Para eso sigue estando «Pregúntale por tu canción».
- Si la pregunta nombra dos papeles, la pieza es la del primero de la tabla.
- La canción que se lee es la del lienzo de este navegador, en la tonalidad de la
  sesión.
- Examinado contra `gpt-6-luna` el 22 de diciembre de 2026
  (`pnpm examen:profesor --api --solo cancion`): seis preguntas sobre una canción
  de estrofa, estribillo y puente, 6 de 6. En las cinco que van de la canción el
  modelo elige su pieza la primera —y con «¿qué cadencia hay al final del
  puente?», también la del glosario—; en la que no, la pieza no está en el menú.
  Una pasada, una canción y un modelo, menos de un céntimo.
