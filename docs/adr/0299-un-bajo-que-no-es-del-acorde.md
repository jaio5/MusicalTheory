# ADR 0299 — Un bloque guarda un bajo que no es del acorde

Fecha: 2026-12-23 · Estado: aceptada · Completa:
[ADR 0281](./0281-un-bloque-guarda-su-bajo.md)

## Contexto

Un bloque guarda qué nota **del acorde** va abajo —la tercera, la quinta o la
séptima— (adr/0281), y un `C/D` no se podía escribir: el buscador contestaba «Ese
bajo no es una nota del acorde». Pero el bajo que baja por grados debajo de un
acorde quieto —`C`, `C/B`, `Am`, `Am/G`— y el `F/G` que hace de dominante están en
cualquier cancionero, y quien los toca los quiere escritos.

Lo que frenaba era la razón de adr/0281: guardando la altura, el bajo no sigue al
acorde al cambiar de tonalidad.

## Decisión

- **El bajo que no es del acorde se guarda como su distancia a la fundamental**,
  en semitonos: `+1` a `+11` (`BajoAjeno`, `core/music/bajo.ts`). El Re de un `C/D`
  es `+2`, y en Re mayor ese bloque es un `D/E`. Las inversiones siguen
  guardándose por su nombre.
- **Al teclearlo, la nota que es del acorde es una inversión y la que no, un bajo
  de fuera** (`bajoPara`). El de fuera solo se le pone **al acorde que se ha
  escrito**, el primero que ofrece el buscador: con «C/D» no se ofrece un `Cm/D`.
- **Se escribe por su distancia**, con la letra que le toca sobre la fundamental:
  `C/Bb`, `F#m/E`; el tritono, como cuarta aumentada.
- **Suena debajo, con el acorde entero encima**, y el bajo de la banda lo toca
  donde tocaría la fundamental.
- **En el mástil va solo en la cuerda más grave que suena** y encima van las
  notas del acorde: `C/D` es `xx0010`.
- **En el mando del acorde se ve puesto**, como «D, de fuera del acorde», y se
  quita eligiendo la fundamental o una inversión. Ponerlo es teclearlo.
- **La IA no lo lee**: al opinar de la canción ese acorde viaja en estado
  fundamental. La leyenda del texto solo conoce `/3`, `/5` y `/7` (adr/0285).

## Alternativas descartadas

- **Guardar la altura del bajo.** Es lo que adr/0281 ya descartó: al transportar,
  `C/D` sería `D/D`.
- **Guardarlo como grado de la escala.** Un bajo cromático —`C/Bb` en Do mayor— no
  es un grado, y al pasar de mayor a menor se movería distinto que su acorde.
- **Ofrecer las once notas en el mando del acorde.** Once botones más para algo
  que casi nunca se usa; teclear `C/D` es más corto.
- **Contárselo a la IA con una letra nueva en la leyenda.** Cambia el texto que
  lee en todas las canciones, y eso pide examinarla contra la API antes.

## Consecuencias

- Una canción guardada con un bajo de fuera, abierta en una versión anterior,
  pierde ese bajo y nada más: lo que no reconoce no entra.
- El MusicXML ya lo escribe: parte el cifrado por la barra y pone su `bass`.
- No está oído por un músico ni probado con una guitarra de verdad: las formas
  salen de la búsqueda de siempre con la cuerda grave cambiada.
