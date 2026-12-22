# ADR 0213 — La pregunta por la canción recuerda la anterior, sin gastar más cupo

Fecha: 2026-12-15 · Estado: aceptada · Amplía:
[ADR 0208](./0208-la-ia-lee-la-cancion-entera-y-opina.md) · Se apoya en:
[ADR 0115](./0115-la-marca-no-se-adivina-y-lo-libre-se-acota-en-el-peor-alfabeto.md)
(el texto libre, en el peor alfabeto)

## Contexto

En «Pregúntale por tu canción» cada pregunta iba sola. Tras «¿qué le falta?»,
preguntar «¿y otra manera?» o «¿por qué?» no tenía a qué agarrarse: el modelo no
sabía qué había dicho ni si se había puesto alguna de sus variantes.

El servidor no guarda preguntas (`docs/CUENTAS-Y-PLANES.md`), así que lo que se
recuerde tiene que volver del navegador, y lo que vuelve del navegador es texto
ajeno aunque lo escribiera el modelo.

Lo primero que se escribió sumaba la vez anterior al presupuesto de la petición:
120 letras de pregunta y 240 de consejo, a dos tokens por letra como todo el texto
libre. **Medido con la tabla de precios, cada pregunta pasaba de dos unidades del
cupo a tres** con ocho de los once modelos (`unidadesDe`): el presupuesto de la
canción ya iba al borde de las dos. Eso es cambiar lo que da cada plan.

## Decisión

**La siguiente pregunta lleva la anterior: lo que se preguntó, lo que se contestó
y si se puso una de sus variantes.** Una sola vez hacia atrás.

- **La recuerda el navegador**, en el estado del panel: no se guarda en el
  servidor ni en el almacenamiento del navegador, y al salir de Ideas se pierde.
- **Vuelve como texto ajeno** (`leerLoAnterior`): recortada antes de limpiarla, en
  una línea, sin nada con forma de marca, 80 letras de pregunta y 160 de consejo
  contadas en el peor alfabeto. En el prompt va entre las marcas de la pregunta,
  con tres frases de la aplicación fuera de ellas.
- **Solo viaja si cabe en lo que ya se paga** (`cabeLoAnterior`). El presupuesto
  cuenta la canción en su tope de 1.200 tokens; la vez anterior necesita 565
  (`RESERVA_DE_LO_ANTERIOR_EN_TOKENS`: sus letras a dos tokens y 85 de armazón,
  medido). Con una canción de hasta 635 tokens, viaja; con una mayor, la pregunta
  va sola, como antes. Lo comprueba el navegador para no mandarla y otra vez el
  servidor, que no se fía.
- **Solo se sigue lo que dijo el modelo.** Un aviso de la aplicación o un «eso no
  es de tu canción» no son conversación.
- La pantalla lo dice bajo la respuesta: «Si sigues preguntando, la IA recordará
  esta pregunta y lo que te ha contestado».

El presupuesto y el texto libre reservado no cambian (2.300 de entrada, 240
letras): una pregunta sigue costando lo mismo con todos los modelos de la tabla.
El prompt de sistema gana una frase y el peor caso medido se queda dentro.

## Lo que no arregla

- **Sin examinar contra un modelo de verdad**, como el resto de esta función: no
  se sabe si con la vez anterior delante contesta mejor, ni si se repite menos.
- **Las canciones largas no tienen memoria**: por encima de 635 tokens la pregunta
  va sola y la pantalla no dice que recordará. Medido con canciones de acordes
  escritos: doce partes de dieciséis acordes son 627 tokens y la conservan; doce de
  treinta y dos, 867, y no. Con punteos largos no se ha medido.
- **Una vez, no la conversación entera.** A la tercera pregunta ya no sabe de la
  primera. Desde el
  [adr/0264](./0264-la-pregunta-por-la-cancion-recuerda-tambien-la-de-antes.md)
  lleva también la pregunta de antes, en la misma reserva.
- De lo hecho solo cuenta la variante puesta; un cambio a toda la canción
  (adr/0209) no se dice, aunque la canción que viaja ya lo lleva.
- El consejo anterior llega recortado a 160 letras: de uno largo, el principio.

## Alternativas descartadas

- **Sumarlo al presupuesto.** Es lo medido arriba: una unidad más del cupo por
  pregunta. Lo que da cada plan no se cambia por una mejora de la conversación.
- **Guardar la conversación en el servidor.** Sería guardar preguntas, que hoy no
  se guardan, y decirlo en la privacidad.
- **Recortar la canción para hacerle sitio** (`ajustarAlTope` con un tope menor).
  Resumir partes de la canción para recordar una frase es perder lo que más vale
  de la petición.
- **Mandar solo símbolos de lo anterior** —las variantes propuestas, sin prosa—.
  No sirve para «¿por qué?», y habría que volver a comprobarlas contra una canción
  que puede haber cambiado.
- **Una marca propia** (`###ANTERIOR-…###`). Otra palabra que borrar de los nombres
  de las partes y otra frase en un prompt de sistema que no tiene sitio.
