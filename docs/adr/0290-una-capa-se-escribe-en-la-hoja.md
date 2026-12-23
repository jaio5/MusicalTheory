# ADR 0290 — Una capa se escribe en la hoja

Fecha: 2026-12-23 · Estado: aceptada · Sigue a:
[ADR 0278](./0278-las-capas-se-graban-encima-de-la-cancion.md) y
[ADR 0229](./0229-una-grabacion-se-escribe-en-la-cancion.md)

## Contexto

Una capa es sonido: una toma grabada encima de la canción, que se mezcla con la
banda (adr/0278). La hoja se lee en tablatura y se rellena con lo que se toca
desde «Tocando» (adr/0193), pero lo tocado en una capa no se veía en ningún
sitio: para tenerlo escrito había que tocarlo otra vez.

## Decisión

**Cada capa lleva «Escribirla en la hoja»**, que la lee entera en el navegador y
la escribe como una parte nueva con su nombre, al final de la canción.

- Es el camino de una grabación que se sube (`escribirUnaGrabacion`, adr/0229):
  sale sola si es rasgueo o punteo, con la tonalidad de la canción.
- **El compás uno no se supone**: una capa se grabó con su cuenta, así que cae
  donde dice su desfase, con lo que se haya movido a mano (`empiezaEn`). Lo
  escrito queda en los compases en que sonó sobre la canción.
- Va al tempo de la canción, que es el de la capa. **A otro tempo no se ofrece**:
  sus compases ya no son los de la canción, y tampoco suena.
- La capa no se toca: sigue sonando, y la parte escrita se edita, se mueve o se
  quita como cualquier otra.
- El sonido no sale del equipo: lo lee el mismo motor que lee una toma.

## Alternativas descartadas

- **Pintar la tablatura dentro del mando de las capas, sin escribir nada.** Sería
  una segunda hoja que no se edita ni se oye, con su propio dibujo, para lo mismo
  que ya hace la hoja con una parte.
- **Pistas paralelas en la canción**, con la capa escrita debajo de los compases
  que acompaña. Es otro modelo de canción —hoy las partes van una detrás de otra—
  y toca el lienzo, el reproductor, lo que se guarda y lo que lee la IA.
- **Escribirla sola al parar de grabar.** Una capa es para oírla; alargar la
  canción con una parte que nadie ha pedido obliga a borrarla casi siempre.

## Consecuencias

- La parte escrita va **detrás** de la canción, no encima: al escuchar suena
  después, y la capa sigue sonando en su sitio. Quien quiera solo una de las dos
  quita la otra.
- En una capa de acordes los bloques no tienen silencio: si entra tarde, el
  primer acorde llena también los compases de antes.
- Acierta lo que acierta el motor: los acordes y el punteo de una capa se leen
  como los de una toma, con sus mismos fallos, y la canción que se cuele por los
  altavoces se lee también.
- Comprobado en Chromium con el micro falso: una capa de punteo se escribe como
  la parte «Capa 1» y sale en la tablatura, sin errores en la consola. Sin probar
  con una guitarra ni en Safari.
