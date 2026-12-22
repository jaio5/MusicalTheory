# ADR 0270 — Quitar una parte preguntando

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0216](./0216-la-forma-son-dos-cambios-mas-ordenar-y-vueltas.md),
[ADR 0241](./0241-la-ia-cambia-el-papel-de-una-parte-y-la-repite.md) y
[ADR 0268](./0268-la-forma-se-examina-y-ordenar-admite-partes-que-vuelven.md)

## Contexto

«Pregúntale por tu canción» sabía ordenar las partes, cambiar sus vueltas y su
papel, repetirlas y proponer una nueva. No sabía quitar una: «quita el puente»
acababa en un consejo y la parte seguía ahí. Quien usa la aplicación eligió
añadirlo y examinarlo contra la API de pago.

## Decisión

**Una operación más, `quitar` con su `parte`**, la novena de las cerradas. Como
las demás, el modelo dice cuál, el dominio la comprueba y la aplicación la escribe
y la hace solo al pulsar «Hacerlo».

- **La frase dice lo que se lleva**: «Quitar «Puente» con sus 4 acordes y sus 2
  notas». Quitar una parte borra lo que tiene escrito, y eso se lee antes de
  pulsar.
- **Se deshace** con el «Deshacer» de la misma fila, como los otros cambios. Y la
  fila de lo hecho guarda la frase de cuando se hizo: la parte ya no está para
  decir cómo se llamaba.
- **La única parte no se quita**: el dominio tira el cambio, y si la canción se
  quedó con una mientras se leía, la fila dice «Es la única parte» sin botón.
- **Un `ordenar` con las mismas partes en su orden y una de menos es quitarla.**
  Es otra manera de escribir «quita el puente», y antes se tiraba. Con dos de
  menos, o con las que quedan movidas, no se sabe qué se quiso y se sigue tirando.

**El presupuesto no sube.** El prompt estaba en su tope (2.380 tokens de entrada,
[ADR 0241](./0241-la-ia-cambia-el-papel-de-una-parte-y-la-repite.md)) y «quitar»
no cabía por diez. Se recortaron cuatro giros del mismo párrafo —«con su traste»,
«todos los acordes», «su papel nuevo» y la frase de quitar, que quedó en «quitar
con parte»— y cabe.

## Lo que dice el examen

`pnpm examen:cancion --api --forma 5`, el 22 de diciembre de 2026 contra
`gpt-6-luna`, con quince peticiones sobre una canción de estrofa, estribillo y
puente:

- «Quita el puente de la canción», «Me sobra la estrofa, fuera» y «Deja solo la
  estrofa y el estribillo»: 15 de 15, la parte dicha y ninguna otra.
- El control, «El puente no me convence, ¿qué le pasa?»: 5 de 5 sin proponer
  quitarlo.
- Los quince casos: 75 de 75. Y los diecinueve generales, pasados después por el
  recorte del prompt: 19 de 19.

Una pasada de cada, 95 llamadas y 0,019 $. Una sola canción y un solo modelo.

## Alternativas descartadas

- **Quitarla sin pulsar nada**, por ser lo que se pidió. Ningún cambio se hace
  solo ([ADR 0209](./0209-la-ia-corrige-la-cancion-entera-y-la-aplicacion-lo-hace.md)), y este es el
  único que borra lo escrito.
- **Un diálogo de «¿seguro?» encima del botón.** La frase ya dice lo que se
  lleva y el «Deshacer» está en la misma fila; un segundo paso sería pedir dos
  veces lo mismo.
- **Subir el presupuesto** a 2.400. Con un token más, una pregunta por la canción
  gasta tres del cupo con casi todos los modelos (`cost.ts`).
- **Quitar varias partes con un cambio** (`partes`). Caben tres cambios por
  respuesta, y cada parte con su frase y su botón se lee mejor que una lista.
- **Dejar que `ordenar` quite las que no nombra**, sin `quitar`. Un orden al que
  le falta una parte por descuido borraría una parte sin decirlo con su nombre.

## Consecuencias

- La frase que cuenta un cambio hecho ya no se relee de la canción: es la de
  cuando se hizo.
- No se ha probado con otras canciones ni con otro modelo, ni con nombres de
  parte puestos por una persona.
