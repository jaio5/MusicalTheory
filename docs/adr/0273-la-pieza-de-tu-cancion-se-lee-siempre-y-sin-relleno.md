# ADR 0273 — La pieza de tu canción se lee siempre, y sin relleno detrás

Fecha: 2026-12-22 · Estado: aceptada · Ajusta:
[ADR 0271](./0271-el-profesor-lee-tu-cancion-con-una-pieza-mas-del-menu.md) y
[ADR 0127](./0127-el-profesor-elige-y-la-aplicacion-escribe.md)

## Contexto

El profesor lee tu canción con una pieza más del menú (ADR 0271), y el modelo
elige qué piezas se leen (ADR 0127). Probado en el navegador contra el modelo de
pago el 22 de diciembre de 2026, con una canción de estrofa y estribillo, salieron
dos cosas que el examen no había visto:

- A «¿qué cadencia hay al final de mi estribillo?» el modelo eligió solo la
  definición de cadencia del glosario. La pieza «Tu estribillo» estaba la primera
  del menú y no se leyó: quien pregunta por su estribillo recibe una definición.
- A «¿qué acordes llevo en mi canción?» eligió la pieza de la canción y, detrás,
  las progresiones del catálogo y la tabla de acordes de la tonalidad: tres
  párrafos para una pregunta que se contesta con uno.

## Decisión

- **Si la pregunta va de tu canción, su pieza se lee siempre y la primera**, la
  elija el modelo o no (`validarSeleccion`). Lo que el modelo elija además se lee
  detrás, hasta el mismo tope de tres piezas.
- **Con la pieza de la canción en el menú no entran ni las progresiones del
  catálogo ni la tabla de acordes** (`piezasDelProfesor`). Están para que siempre
  haya algo que elegir, y aquí ya lo hay. Las entradas del glosario y lo que la
  pregunta nombre —una nota, un acorde, una fórmula— siguen entrando.

Que la pregunta va de la canción lo decide el dominio con la misma función que
escribe la pieza (`piezaDeLaCancion`), no el modelo.

## Alternativas descartadas

- **Insistir en el prompt** («si hay una pieza de su canción, elígela»). El
  prompt del profesor está a siete tokens de su tope, y una instrucción no es una
  garantía: es justo lo que falló.
- **Leer solo la pieza de la canción y no llamar al modelo.** El modelo sigue
  haciendo falta para decidir si además viene a cuento la definición —en la
  pregunta de la cadencia, sí— y para el tema.
- **Dejar la tabla y quitar solo las progresiones.** La tabla repite los acordes
  de la tonalidad a quien ha preguntado por los suyos.

## Consecuencias

- En las preguntas por la canción el modelo ya no puede dejar fuera lo que se
  preguntó; lo que elige es qué más se lee.
- El menú de esas preguntas es más corto, y el prompt con él.
- Una pregunta que nombra la canción y en realidad quiere otra cosa («¿qué
  progresión pop le iría a mi canción?») ya no tiene las progresiones del catálogo
  en el menú: recibe sus acordes. Para pedir ideas sobre la canción está
  «Pregúntale por tu canción».
- Comprobado en el navegador contra `gpt-6-luna`, en 1280 y en 390: las dos
  preguntas contestan con la pieza de la canción la primera, y la de la cadencia,
  con la definición detrás. Una pasada con una canción.
