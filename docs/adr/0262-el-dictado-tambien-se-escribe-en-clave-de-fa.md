# ADR 0262 — El dictado también se escribe en clave de fa, y suena en su tonalidad

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md)

## Contexto

El dictado melódico de las prácticas de curso se escribía siempre en clave de sol,
aunque la clave de fa se lee desde 1.º del Elemental. Estaba apuntado en
`docs/ROADMAP.md`, y quien usa la aplicación lo eligió el 22 de diciembre de 2026
como la pieza siguiente.

Al probarlo salió un fallo que ya estaba: **un dictado suena con «Escuchar» en la
tonalidad de quien estudia, no en la suya**. Las melodías de las prácticas de
curso van en la tonalidad que pone el curso, así que un dictado escrito en Mi
menor sonaba en Do mayor, y con el modo cambiado no sonaba: su casa, el `i`, no
existe en mayor y el programa fallaba.

## Decisión

**Desde 3.º del Elemental, el segundo dictado de cada lección va en clave de fa**
(`NivelPractico.melodia.dictadoEnFa`, `dictadoEscrito(…, 'fa')`).

- **Se escribe una o dos octavas más abajo**: una si la tónica es Do o Re, dos
  desde Mi. La tónica cae entre el Mi2 y el Re3, y la melodía ocupa en el
  pentagrama las mismas líneas y espacios que en clave de sol.
- **Suena donde se escribe**: las notas sueltas bajan esas octavas
  (`EarExercise.baja`) y la casa, que es un acorde, se queda donde estaba.
- **El enunciado lo dice**: «Va en clave de fa, y suena grave».

**Un ejercicio puede traer su tonalidad** (`EarExercise.en`), y quien lo hace
sonar la usa en vez de la de la sesión (`tonalidadAlSonar`). La llevan el dictado
escrito y la cadencia de cantar una melodía.

## Consecuencias

- Los ejercicios de `e3-dictado`, `e4-dictado`, `p1-dictado` y `p2-dictado`
  cambian en su segundo paso; no tenían posición guardada.
- El dictado del simulacro sigue en clave de sol.
- Una melodía grave en el altavoz de un teléfono se oye peor: el Mi2 son 82 Hz.
  Sin medir con un teléfono de verdad.
- Comprobado en Chromium a 1280 y 390, en `e3-dictado`: el segundo dictado de
  Aprende sale en clave de fa con su armadura y su primera nota, se escribe en
  él, y «Escuchar» ya no falla con un dictado en menor.
- **El curso en que entra no está contrastado con una programación**: se puso en
  3.º porque la clave lleva dos cursos leyéndose. Sin probar con oídos ajenos.

## Alternativas descartadas

**Una octava abajo siempre.** Con la tónica en Si la melodía sube hasta el Si4,
cuatro líneas adicionales por encima de la clave de fa.

**Dos octavas abajo siempre.** El Do2 queda dos líneas adicionales por debajo y a
65 Hz, que un altavoz pequeño no da.

**Escribirlo en fa y que suene arriba.** Un dictado se escribe donde suena; lo
contrario es transportar, que es otro ejercicio.

**Una unidad nueva de dictado en clave de fa.** Mueve el temario y el avance
guardado por algo que cabe en la unidad de dictado de cada curso (lo mismo que
decidió el adr/0226 con las claves).

**Pasar la tonalidad al hacer sonar desde cada pantalla.** Son tres sitios —la
lección, la sesión de pasos y el repaso— y el dato es del ejercicio.
