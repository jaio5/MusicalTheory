# ADR 0130 — Los acordes se tocan arpegiados

Fecha: 2026-10-15 · Estado: aceptada · Completa:
[ADR 0096](./0096-el-temario-sigue-al-conservatorio.md)

## Contexto

Las unidades de tocar eran escalas, todas: de 4.º del Elemental a 4.º del
Profesional —los cursos de acordes— no había nada que hacer con la guitarra, y se
terminaba el temario sin haber pedido un acorde. `docs/ROADMAP.md` lo anotaba como
bloqueado: tocar un acorde entero lo valida el croma, y **el croma falla con una
guitarra de verdad** (`docs/ROADMAP.md`).

Pero un arpegio son notas sueltas, y el motor monofónico de tono sí las oye, con el
mismo criterio que una escala.

## Decisión

**Cinco unidades de tocar arpegios**, cada una detrás de la teoría y del oído de lo
que arpegia (`core/music/arpegios.ts`):

- `e4-arpegio-tonales`: el I, el IV y el V.
- `p2-arpegio-inversiones`: la tónica en sus tres posiciones.
- `p3-arpegio-septimas`: maj7, 7 y m7 sobre la misma fundamental.
- `p3-arpegio-ii-v-i`: el ii–V–I (en menor, con el ii semidisminuido).
- `p4-arpegio-secundaria`: el V/V y su resolución.

`PlayUnit` deja de ser «una escala» y pasa a ser **escala o arpegio**
(`PlayScaleUnit` con `scaleId`, o `PlayArpegioUnit` con `arpegio`). Unidad de tocar sigue siendo un solo tipo para el
camino, el repaso y la pantalla (`ejercicioDeLaUnidad` en `features/learn/exercise.ts`
construye el ejercicio de cualquiera de las dos).

Un arpegio se escribe **en grados de la tonalidad y con su modo**, no en semitonos:
así el V/V de Do es D7 con F# y el ii–V–i de La menor lleva su Bm7b5. Cada acorde
sube de abajo arriba, sin la vuelta que lleva la escala. Las alturas y el «cuándo
cuenta» son del ejercicio, como en las escalas.

## Consecuencias

- Las unidades de tocar pasan a 19: 14 de escala y 5 de arpegio.
- El repaso de lo fallado de un arpegio es la nota que se atragantó, igual que en
  una escala; la nota lleva el acorde al que pertenece, cifrado (`C/E`).
- **Los arpegios no pasaron por medida a ciegas** y no están probados con una
  guitarra de verdad, solo con el motor y con sus tests.
- Seguir sin poder pedir un acorde plaqueado está en `docs/ROADMAP.md`.

## Alternativas descartadas

- **Acordes plaqueados validados por croma.** Es lo que se quiere el día que el
  motor de acordes acierte con una guitarra real; hoy se pediría una prueba que
  falla a quien toca bien. Se desbloquea arreglando el motor, no el temario.
- **Escalas sobre cada acorde.** Se toca con la guitarra, sí, pero no el acorde:
  una escala de Do mayor sirve igual para el I, el IV y el V, y no enseña lo que
  distingue a uno de otro.
- **Un cuarto tipo de unidad (`arpeggio`).** Habría duplicado la pantalla, el
  repaso, el avance y las pruebas de las de tocar, para hacer lo mismo con otros
  datos. Una unidad de tocar es una secuencia de notas; qué secuencia es un dato.
