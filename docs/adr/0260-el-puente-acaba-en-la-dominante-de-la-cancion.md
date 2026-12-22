# ADR 0260 — El puente en la vecina acaba en la dominante de la canción

Fecha: 2026-12-22 · Estado: aceptada · Ajusta:
[ADR 0259](./0259-una-parte-nueva-en-la-tonalidad-vecina.md)

## Contexto

El puente que Ideas propone en una tonalidad vecina (adr/0259) acababa dentro de
la vecina y la vuelta no estaba escrita: la parte siguiente empezaba en la
tonalidad de la canción sin nada que la trajera. Desde la de la dominante caía
sola; desde la de la subdominante, no siempre. Quedó apuntado en `docs/ROADMAP.md`
como lo que faltaba.

## Decisión

**El último acorde del puente es la dominante de la tonalidad de la canción**,
escrita como grado de la vecina (`Modulacion.vuelta`, el último de `degrees`). El
puente sigue siendo de cuatro compases: el pivote, la dominante de la tonalidad
nueva, su tónica y la vuelta.

- **Desde la tonalidad de la dominante**, la vuelta es su propia tónica en mayor
  —Sol es el I de Sol mayor y el V de Do mayor—, así que la cadencia nueva se
  retrasa para caer en el último compás: Am – Em – D – G. En menor la tónica
  nueva se hace mayor (`V/iv`): Am – B – Em – E, hacia La menor.
- **Desde la de la subdominante**, la vuelta es su dominante de la dominante
  (`V/V`), que no es de la vecina: Dm – C – F – G desde Do mayor, y F – A – Dm – E
  desde La menor.

La tarjeta lo dice debajo del pivote: «G trae de vuelta: es la dominante de C
mayor».

## Consecuencias

- Los cuatro puentes cambian respecto a los del adr/0259. Un puente ya puesto en
  una canción guardada no cambia: son acordes escritos.
- La vuelta es una tríada, sin séptima: las dominantes secundarias de la tabla de
  grados son tríadas mayores.
- Las pruebas comprueban, en las doce tónicas y los dos modos, que el último
  acorde tiene las mismas notas que el V de la tonalidad de la canción.
- La vuelta lleva a la tónica de la canción; si la parte siguiente empieza por
  otro acorde, la dominante no resuelve donde apunta.
- Comprobado en Chromium a 1280 y 390, con una cuenta de prueba en la base
  local: desde C mayor la tarjeta enseña Am – Em – D – G y Dm – C – F – G con su
  frase de la vuelta, sin errores en la consola.
- Sin probar con personas ni con el oído de un profesor.

## Alternativas descartadas

**Un quinto compás con la vuelta.** Un puente de cinco compases cojea contra
partes de cuatro y de ocho.

**Una parte aparte, de un compás, en la tonalidad de la canción.** Llenaría la
forma de partes que no lo son y gastaría una de las que caben.

**Añadir a la tabla de grados la dominante del IV con su séptima.** En mayor es
la misma tríada que el I, y la tabla la leen las sugerencias, el oído y los
corpus: un grado nuevo se propondría también allí.

**Dejarlo sin escribir.** Desde la subdominante, Fa – Do suena a cadencia plagal
de Fa, no a volver.
