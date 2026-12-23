# ADR 0301 — La IA escribe el bajo de una inversión en sus variantes

Fecha: 2026-12-23 · Estado: aceptada · Completa:
[ADR 0285](./0285-la-ia-lee-el-bajo-de-una-inversion.md)

## Contexto

Al preguntar por la canción, el modelo **lee** las inversiones (`I/3`, adr/0285),
pero lo que devolvía seguía sin bajo: una variante escribía grado, pulsos y
especie, y el bloque quedaba en estado fundamental. Quien pedía «pon la tercera
en el bajo» o «que el bajo baje» recibía un consejo que lo decía y unos acordes
que no lo hacían.

## Decisión

- **Un acorde de una variante puede llevar `bajo`: `3`, `5` o `7`**, el mismo
  número que el modelo lee en la canción detrás de la barra.
- **El dominio lo comprueba**: si ese acorde no lleva esa nota —la séptima de una
  tríada— o no es uno de los tres, el bajo se quita y el acorde se queda, como ya
  pasa con una especie inventada.
- **Lo mismo que ya hay con otro bajo es otra manera de tocarla**: dos acordes
  iguales con distinto bajo no son el mismo al comparar.
- La variante se cifra, se escucha y se pone en la canción con su bajo
  (`bloqueDeLaVariante`).
- **El prompt no sube de su tope**: la frase nueva y el campo del esquema caben
  recortando palabras de otras frases, sin cambiar lo que piden.
- Solo en las variantes. Las correcciones (`sustituir`, `corregir`) siguen sin
  bajo, y el bajo que no es del acorde (adr/0299) no se le ofrece.

## Alternativas descartadas

- **Enumerar los grados con su bajo** (`I/3` como un grado más). Multiplica por
  cuatro el enumerado, que viaja y se paga en cada pregunta.
- **Subir el tope del prompt.** De él salen los cupos (adr/0115); se hace sitio.
- **Tirar la variante entera si un bajo no vale.** Se perdería una propuesta
  buena por un adorno mal puesto.
- **Dejar que escriba la nota del bajo** (`E`). Obliga a deshacer la tonalidad y
  abre la puerta a notas que el acorde no lleva.

## Consecuencias

- Medido contra `gpt-6-luna` el 23 de diciembre de 2026 (`docs/MEDIR.md`): con el
  prompt nuevo, el examen general 21 de 21 —dos casos de inversión incluidos— y
  la forma 73 de 75, como antes.
- **Recortar tiene precio**: quitar «las partes» de la frase de ordenar bajó
  «Empieza por el puente y deja lo demás como está» a 3 de 10; devuelta, 4 de 5.
- Pedida una inversión concreta, la pone (3 de 3 leídas). Pedido un bajo que baje
  por grados, pone inversiones pero en las tres leídas la línea no bajó por
  grados: no lo comprueba nadie, y no lo ha oído un músico.
- No se ha visto en el navegador con una cuenta: lo cubren las pruebas de la
  pantalla y el examen, que va por el camino de la ruta.
