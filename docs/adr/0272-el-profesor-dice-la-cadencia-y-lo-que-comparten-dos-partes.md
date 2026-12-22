# ADR 0272 — El profesor dice la cadencia de una parte y lo que comparten dos

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0271](./0271-el-profesor-lee-tu-cancion-con-una-pieza-mas-del-menu.md)

## Contexto

El profesor ya lee tu canción (ADR 0271): de una parte dice sus acordes y en qué
acorde acaba. Se quedaba corto en las dos preguntas que más se hacen con una
canción delante: «¿qué cadencia hay al final?» —contestaba el último acorde y la
definición del glosario, sin juntarlas— y «¿en qué se parecen la estrofa y el
estribillo?» —contestaba solo por una—. Quien usa la aplicación eligió que dijera
más, comprobado por el dominio y sin subir el presupuesto.

## Decisión

Dos cosas más en la misma pieza del menú, escritas por la aplicación:

- **La cadencia con la que acaba una parte**, si sus dos últimos acordes hacen
  una: «Acaba con G (V) → C (I), una cadencia auténtica: cierra la frase». Se
  reconoce con **las mismas tablas que usan las entradas del glosario**
  (`cadenciaDe`, en `core/music/glossary.ts`): auténtica, plagal, rota y
  semicadencia, en mayor y en menor. Si no hacen ninguna, se queda como estaba: el
  último acorde y la palabra de su papel.
- **Dos partes a la vez**, cuando la pregunta nombra dos papeles que tu canción
  tiene: lo que lleva cada una y qué acordes comparten, o que no comparten
  ninguno. Se comparan por el acorde que suena, no por el grado: con una de las
  dos subida de tono, el mismo grado ya no es el mismo acorde.

Lo que se cuida para no decir una media verdad:

- **«Auténtica» y no «perfecta».** Perfecta o imperfecta depende de cómo van
  colocados los acordes, y aquí solo se sabe cuáles son.
- **Con una especie escrita encima no hay cadencia**, salvo el V con su séptima
  de dominante, que sigue siendo el V. Un IV con séptima mayor yendo al I no es
  la plagal de la tabla.
- **Un solo acorde no es una cadencia**, ni ir de una dominante a la otra en
  menor (v → V).

La pieza sigue sin pasar de 280 letras, así que el peor prompt sigue en 693 de
700 tokens y el presupuesto no se mueve.

## Alternativas descartadas

- **Decir «perfecta»**, que es la palabra que más se busca. Sería afirmar la
  colocación de las voces, que no viaja.
- **La andaluza y la frigia**, que también están en el glosario. Son de cuatro
  acordes o dependen del bajo; se empieza por las que se reconocen con dos.
- **Decir si las dos partes «se parecen» o «contrastan».** Es una opinión; lo
  comprobable es qué acordes comparten.
- **Comparar por grados.** Daría por compartido un acorde que, con una parte
  subida de tono, suena distinto.
- **Más de dos partes a la vez.** No caben en 280 letras con sus acordes; para
  eso está la pieza de la canción entera.

## Consecuencias

- Si la pregunta nombra tres papeles, se contesta por los dos primeros de la
  tabla de papeles, no por los dos primeros que se dicen.
- Con dos estrofas, «mi estrofa y mi estribillo» compara la primera estrofa.
- Examinado contra `gpt-6-luna` el 22 de diciembre de 2026
  (`pnpm examen:profesor --api --solo cancion`): siete preguntas, 7 de 7. A «¿cómo
  acaba mi estribillo?» sale la cadencia auténtica, a «¿qué cadencia hay al final
  del puente?» la semicadencia con la entrada del glosario detrás, y a «¿qué
  acordes comparten mi estrofa y mi estribillo?» la pieza de las dos partes. Una
  pasada, una canción y un modelo, menos de un céntimo.
