# ADR 0261 — El puente en la relativa se escribe sin cambiar el tono de la parte

Fecha: 2026-12-22 · Estado: aceptada · Ajusta:
[ADR 0259](./0259-una-parte-nueva-en-la-tonalidad-vecina.md) · Completa:
[ADR 0260](./0260-el-puente-acaba-en-la-dominante-de-la-cancion.md)

## Contexto

Ideas proponía un puente en la tonalidad de la dominante o de la subdominante
(adr/0259), y la relativa quedó fuera: darle tono propio a una parte pedía que
cada parte llevara también su modo, y el modo es de la canción en todo lo que
pinta, suena y exporta. Quedó apuntado en `docs/ROADMAP.md` como lo que faltaba.

## Decisión

**El puente a la relativa es el tercer camino de la tarjeta «Un puente en otra
tonalidad», y se escribe con grados de la tonalidad de la canción**: la relativa
tiene las mismas notas, así que la parte no lleva subida ni modo propio. Lo que
la hace sonar a otra tonalidad es su dominante.

- **Desde mayor, a la relativa menor**: `vi – V/vi – vi – V`. Desde Do mayor,
  Am – E – Am – G: el Mi mayor es la dominante de La menor, y el Sol trae de
  vuelta (adr/0260).
- **Desde menor, a la relativa mayor**: `III – VII – III – V`. Desde La menor,
  C – G – C – E: el Sol natural es la dominante de Do, y el Mi mayor devuelve a
  La menor.
- **El pivote es la tónica nueva**: «Am es el pivote: el vi de C mayor y el i de
  A menor». `tonalidadDeLlegada` dice a qué tonalidad se llega y en qué modo.

## Consecuencias

- La parte puesta queda en la tonalidad de la canción: el selector «Tono» de su
  fila no dice que está en la relativa, y la hoja la pinta con la armadura de la
  canción, que es la misma.
- `Modulacion.sube` es opcional, y `ponerParteEnLaVecina` no escribe subida si
  no la hay.
- Las pruebas comprueban, en las doce tónicas y los dos modos, que el puente
  trae la dominante de la tonalidad a la que llega seguida de su tónica, que el
  pivote es el mismo acorde en las dos y que acaba en la dominante de la canción.
- Comprobado en Chromium a 1280 y 390, con una cuenta de prueba en la base
  local: desde C mayor sale «A A menor, la relativa» con Am – E – Am – G, sin
  errores en la consola.
- Sin probar con personas ni con el oído de un profesor.

## Alternativas descartadas

**Un modo por parte.** Es lo que el adr/0259 dejó fuera: tocaría cada lector de
la canción para decir lo mismo que ya dicen los grados.

**Una subida de nueve o de tres semitonos con el modo cambiado.** Los acordes
serían los mismos escritos con otros nombres, y el punteo de la parte se leería
una sexta arriba sin sonar distinto.

**Dejar la relativa fuera.** Una parte que descansa en el vi ya se podía escribir
a mano, pero sin su dominante no suena a otra tonalidad, y Ideas no lo proponía.
