# ADR 0132 — Una letra por grado en el mástil y en las cuatríadas de oído

Fecha: 2026-10-15 · Estado: aceptada · Completa:
[ADR 0128](./0128-el-temario-crece-sin-cursos-nuevos-y-la-teoria-va-antes.md)

## Contexto

`docs/DOMAIN-MUSIC.md` manda que en una escala cada grado lleve **una letra
distinta**. La lección de la menor armónica de La lo cumplía —G#—, pero el mástil
pintaba las notas de la escala con **una sola alteración para toda ella**, la de la
tonalidad, y enseñaba **Ab**: dos pantallas de la misma unidad, dos nombres para la
misma nota. Con las escalas nuevas (menor melódica, de tonos, lidio, locrio, blues
mayor) el desacuerdo iba a ser sistemático.

Pasaba lo mismo en el oído: las cuatríadas del ejercicio (`sonidoDe`) se escribían
con la alteración que decidía la armadura sola, y salían `A#7` al lado de `Bb`.

## Decisión

**Cada nota del mástil lleva la letra de su grado** (`scaleNoteNames`, que
`Fretboard` usa en vez de un único nombre por tecla), y **el nombre de la cuatríada
de oído lleva la letra de su grado** (`sonidoDe` pregunta al grado, no a la
armadura), como ya hacían las tríadas.

Dos reglas de escritura que hacen falta para que esto cierre:

- **La menor melódica** sale de la mayor de su tónica, pero su tónica se nombra
  como la de la natural y la armónica: C# melódica y no Db.
- **La escala de tonos**, que tiene seis notas para siete letras, se escribe con un
  solo tipo de alteración, el de la tónica, sin saltar la letra siguiente si hay
  otra manera. La escriben igual la unidad de tocarla y la lección
  (`spellWholeTone`).

**Una excepción: el sustituto tritonal.** En `bII7` la fundamental no se escribe con
la letra de su grado sino con los doce nombres de la rueda, los mismos que usa la
lección de sustituciones: en Do, Db7; en Reb mayor, D7 y no Ebb7. La lección lo
enseña como «el sustituto de la dominante, a un tritono», con el nombre que lleva en
el papel de un jazzista; un `Ebb7` ahí no lo leería nadie.

## Consecuencias

- El mástil y la lección dicen lo mismo en cada escala y en cada tonalidad.
- Una cuatríada de oído y su tríada se escriben con la misma letra.
- El tritonal es el único sitio donde la letra del grado no manda en `sonidoDe`; está
  comentado y lo cubre un test.

## Alternativas descartadas

- **Dejar el mástil con una alteración por escala.** Es lo que había, y sale Ab
  donde la lección dice G#; para una escala de siete notas, una alteración única
  falla en cuanto el modo mezcla sostenidos y bemoles.
- **Escribir las cuatríadas por la armadura.** Daba `A#7`, `D#7` y `G#maj7` al lado
  de `Bb`, `Eb` y `Ab` en Do mayor.
- **Aplicar la letra del grado también al sustituto tritonal.** Es coherente, pero
  deja el único acorde que se llama así en un cifrado que nadie escribe.
