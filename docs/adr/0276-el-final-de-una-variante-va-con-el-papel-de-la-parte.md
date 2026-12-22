# ADR 0276 — El final de una variante va con el papel de la parte

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0208](./0208-la-ia-lee-la-cancion-entera-y-opina.md)

## Contexto

El papel de cada parte viaja a «Pregúntale por tu canción» desde el principio.
Medido contra el modelo de pago el 22 de diciembre de 2026
(`pnpm examen:cancion --api --papel 5`, `docs/MEDIR.md`): el modelo lo nombra en
29 de 30 respuestas y propone las mismas variantes con una estrofa, un
estribillo o un puente. De dieciséis variantes, una acababa en la tónica.

El prompt de la canción está en su tope de 2380 tokens, y quien usa la
aplicación eligió probar a hacerle sitio sin subirlo, para no tocar los cupos.

## Decisión

**El prompt de sistema dice cómo acaba una variante según el papel**: «La de un
estribillo acaba en la tónica; la de una estrofa o un puente, no.» Va en el
párrafo de las variantes y habla solo de ellas.

El sitio sale de recortar otras frases sin quitar ninguna instrucción: el prompt
mide seis caracteres menos que antes y el tope no se mueve.

## Consecuencias

Las mismas pasadas, con el prompt nuevo, contra `gpt-6-luna`:

- **El papel**: las variantes de un estribillo acaban en la tónica 5 de 5; las de
  idea, estrofa y puente, 1 de 13.
- **El examen general**: 19 de 19, como antes.
- **La forma**: 74 de 75; el fallo es el de «empieza por el puente», que ya
  fallaba a veces (adr/0268).
- **La conversación**: la tercera respuesta sigue hablando de la parte en 25 de
  25 y conserva lo pedido al principio en 14 de 15.

Una canción por examen, un modelo y pasadas de cinco: dice que el final cambia
con el papel, no que la variante sea mejor. No lo ha leído un músico.

Solo se dice el final. Lo demás que distingue un papel de otro —lo simple de un
estribillo, lo lejos que se va un puente— sigue sin decirse.

## Alternativas descartadas

- **Una frase que describe cada papel** («la estrofa queda abierta, el estribillo
  cierra en la tónica, el puente la evita»). Fue lo primero que se probó: las
  variantes cambiaban igual, pero el modelo recitaba la frase como si describiera
  la canción y dejaba de contestar a lo pedido. En la conversación, conservar lo
  que se pidió al principio bajó a 14 de 30.
- **Subir el tope del prompt.** Baja los cupos de los planes; se eligió no
  hacerlo.
- **Que el dominio descarte las variantes de un estribillo que no cierran.**
  Tiraría propuestas válidas —un estribillo puede acabar abierto a propósito— y
  no cambia lo que el modelo propone.
- **Dejarlo como estaba.** El papel era un dato que se pedía a quien compone y no
  servía para nada de lo que contesta la IA.
