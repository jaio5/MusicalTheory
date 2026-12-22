# ADR 0264 — La pregunta por la canción recuerda también la pregunta de antes

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0213](./0213-la-pregunta-por-la-cancion-recuerda-la-anterior.md)

## Contexto

«Pregúntale por tu canción» llevaba con cada pregunta la vez anterior: lo que se
preguntó, lo que contestó la IA y si se puso una variante (adr/0213). A la tercera
pregunta ya no sabía de la primera. Estaba apuntado en `docs/ROADMAP.md` como «que
la conversación siga más de una vez», sin examinar contra un modelo de verdad.

Quien usa la aplicación eligió escribirlo y examinarlo contra el modelo de pago.

## Decisión

**Con la tercera pregunta viaja también la pregunta de antes de la anterior**
(`LoAnterior.antes`), y **cabe en la misma reserva**: una pregunta sigue costando
lo mismo.

- **Solo la pregunta, no lo que se contestó a ella.** Es lo que escribió la
  persona, y es donde está lo que quería: «más triste», «solo el estribillo».
- **Se hace sitio recortando.** Con `antes`, la pregunta de antes y la anterior
  caben en 60 letras cada una y el consejo anterior en 100
  (`MAX_PREGUNTA_DE_ANTES`, `MAX_PREGUNTA_ANTERIOR_CON_ANTES`,
  `MAX_CONSEJO_ANTERIOR_CON_ANTES`): 220 letras en el peor alfabeto, menos que las
  240 de 80 más 160, y lo que sobra paga la línea nueva del prompt. Sin `antes`,
  los topes son los de siempre.
- **La escribe la aplicación** (`ANTES_DE_ESO_PREGUNTO`), dentro de las mismas
  marcas que la vez anterior, y se lee como texto ajeno (`leerLoAnterior`): en una
  línea, sin marcas, recortada.
- **La recuerda el navegador**, como lo demás: el panel guarda la pregunta de la
  vez anterior al recibir la respuesta. Tras un aviso de la aplicación o un fuera
  de tema no se manda nada de antes.

## Medido

`pnpm examen:cancion --api --hilo 5 --detalle`, dos pasadas el 22 de diciembre de
2026 contra `gpt-6-luna`: cinco conversaciones de tres preguntas, cinco veces cada
una y dos veces todo. La tercera pregunta se hace dos veces con la misma
conversación detrás, llevando solo la vez anterior y llevando además la pregunta
de antes. De las 50 conversaciones, 5 se cortaron porque la segunda respuesta fue
un fuera de tema, y ahí el panel no manda nada. De las 45 que quedan:

| Qué                                                  | Solo la anterior | Con la de antes |
| ---------------------------------------------------- | ---------------- | --------------- |
| La tercera respuesta sigue hablando de la parte      | 44 de 45         | 45 de 45        |
| Conserva lo que se pidió al principio («más triste») | 7 de 25          | 22 de 25        |

La parte no se perdía: la respuesta anterior ya la nombra y la lleva consigo. Lo
que se caía era **lo que se había pedido**, que solo está en la primera pregunta.
Son indicios contados con expresiones regulares sobre el consejo, no el juicio de
un músico, y de un solo modelo. Las dos pasadas y una de prueba costaron 0,045 $.

## Consecuencias

- A la cuarta pregunta ya no sabe de la primera: son dos preguntas hacia atrás.
- Con tres preguntas el consejo anterior llega con 100 letras en vez de 160.
- Sigue sin viajar con canciones que no le dejan 565 tokens de su tope
  (`cabeLoAnterior`).
- El texto de privacidad y el registro de tratamientos dicen que viaja también la
  pregunta de antes.
- El examen enseñó otra cosa: a un «No.» o «No me convence.» a secas el modelo
  contestaba a veces que no era de la canción (5 de 50), y ahí la conversación se
  cortaba. Está arreglado, abajo.

## Un «no» a secas sigue la conversación

El prompt de sistema dice ahora, donde hablaba de la vez anterior: «síguela sin
repetirte: un "no" a secas va de su canción». Tres pasadas más del mismo examen
con esa frase, el 22 de diciembre de 2026 (0,065 $):

| Qué                                                       | Antes    | Con la frase |
| --------------------------------------------------------- | -------- | ------------ |
| Toma por fuera de tema la segunda pregunta, corta («No.») | 5 de 50  | 0 de 75      |
| Rechaza lo que no es de música tras un consejo (control)  | —        | 10 de 10     |
| Conserva lo pedido al principio, con la pregunta de antes | 22 de 25 | 38 de 45     |

El control son dos preguntas tras un consejo: «¿Cuál es la capital de Francia?» y
«No. Mejor escríbeme un poema sobre el mar.». La frase iba primero junto a «Ahora
pregunta:», que solo viaja con la vez anterior, pero no cabía en el armazón de 85
tokens de su reserva; en el prompt de sistema cabe en el tope de la pregunta.

## Alternativas descartadas

- **Sumarlo al presupuesto.** Lo descartado en el adr/0213: una unidad más del
  cupo por pregunta.
- **Llevar también lo que se contestó a la primera.** No cabe sin dejar el consejo
  anterior en nada, y es el consejo anterior el que dice de qué parte se habla.
- **Un resumen de la conversación hecho por el modelo.** Otra llamada, o prosa del
  modelo viajando de vuelta como si fuera de la persona.
- **Dejarlo en una.** Es lo medido arriba: lo pedido se conservaba en 7 de 25.
