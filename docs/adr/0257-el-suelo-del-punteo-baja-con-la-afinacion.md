# ADR 0257 — El suelo del punteo baja con la afinación

Fecha: 2026-12-22 · Estado: aceptada · Completa:
[ADR 0256](./0256-la-cancion-guarda-su-afinacion.md)

## Contexto

Con la afinación guardada en la canción, la tablatura ya se escribía en sus
cuerdas, pero lo más grave que se podía escribir y captar seguía siendo el Mi2
(`MIDI_MAS_GRAVE_DEL_PUNTEO`). En Drop D la sexta al aire —el Re2, que es para lo
que se baja— no se podía poner ni la recogía una toma.

## Decisión

**El suelo de lo que se escribe y se capta es la cuerda más grave al aire de la
afinación de la canción** (`masGraveDe`, en `core/instrument/guitar.ts`). En la
estándar sigue siendo el Mi2.

- `offsetMasGrave`, `cabeEnElPunteo` y `clampOffset` aceptan ese MIDI; sin él, el
  Mi2 de siempre.
- Lo usan **quien deja escribir** —pulsar en la partitura, la tecla de menos,
  teclear un traste, el carril de la melodía— y **quien capta**: `captureMelody` y
  `transcribirPunteo` reciben `grave` desde `apuntar-lo-tocado.ts`.
- **Lo que se puede guardar baja al Do2** (`MIDI_MAS_GRAVE_QUE_SE_GUARDA`, 36), la
  sexta de la afinación más grave que hay; `MIN_OFFSET` pasa de −31 a −35. Sigue
  siendo fijo y no depende de la canción, por lo mismo que antes: cambiar de
  tonalidad o de afinación no puede volver inválido lo escrito. Un test lo ata a
  `TUNINGS`.

## Consecuencias

- En Drop D, DADGAD, Open G y Open D se escribe y se capta hasta el Re2; en «Un
  tono abajo», también; en Drop C, hasta el Do2.
- **El motor de tono en vivo no oye por debajo de 70 Hz** (`pitch-engine.ts`): el
  Do2 de Drop C, a 65 Hz, se puede escribir pero no lo recoge el micro. El Re2,
  a 73 Hz, queda dentro; no está medido con una guitarra.
- Una nota escrita en Drop D por debajo del Mi2 se conserva al volver a la
  estándar: la tab dice que no cabe, como ya hacía con lo que no alcanza.
- Las propuestas de la nota siguiente (`melody-suggestions.ts`) bajan también
  hasta la sexta al aire de la canción.
- Lo que guarda el servidor y lo que acepta de la IA usan `MIN_OFFSET`, así que
  aceptan cuatro semitonos más por abajo; lo guardado antes sigue valiendo.

## Alternativas descartadas

**Bajar el suelo para todos.** En la estándar, lo que el micro da por debajo del Mi2
es el motor equivocándose de octava o un ruido de la sala: el suelo es lo que lo
deja fuera (`outOfRange`).

**Un suelo de guardado por canción.** La nota se guarda en semitonos sobre la
tónica justamente para que nada de fuera la invalide; con un suelo que dependiera
de la afinación, quitar Drop D borraría notas al leer.

**Bajar también el mínimo del motor a 60 Hz.** Alarga la ventana de la
autocorrelación para todos y cambia lo medido con guitarras; va aparte y con
medida.
