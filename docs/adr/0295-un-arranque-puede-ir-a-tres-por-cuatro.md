# ADR 0295 — Un arranque puede ir a tres por cuatro

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0231](./0231-una-cancion-empieza-de-una-idea.md)

## Contexto

Los arranques de «Empezar de una idea» (adr/0231) estaban escritos todos a
cuatro: un compás de cuatro pulsos por acorde, y al elegir uno el compás de la
canción se ponía a cuatro. Quien quería empezar un vals tenía que elegir uno a
cuatro, cambiar el compás y rehacer la duración de cada acorde.

## Decisión

- **Cada arranque trae los pulsos de su compás** (`pulsosPorCompas`), como trae
  su tonalidad y su tempo. Un acorde sin duración dicha ocupa un compás de los
  suyos.
- **Al elegirlo, la canción se pone a ese compás** y la parte ocupa los compases
  que suman sus acordes.
- **Uno de los tres de folk va a tres**: «A tres, como un vals», en Re mayor a
  120, ocho compases. La pantalla lo dice junto a la tonalidad y el tempo: «a tres
  por cuatro».

## Alternativas descartadas

- **Preguntar el compás antes de enseñar los arranques.** Es lo que la pantalla
  quita: una idea no dice el compás, y preguntarlo antes de sonar nada es pedir lo
  que quien empieza todavía no sabe.
- **Un cuarto arranque a tres en cada idea.** Tres se comparan de oído y más no
  (adr/0231); y un blues o un funk a tres no son un giro de uso común.
- **Una idea nueva, «vals».** La lista de ideas es la de Ideas, y el juez de
  estilos no sabe mirar el compás: sería una etiqueta que no se comprueba.

## Consecuencias

- Solo hay un arranque a tres, y está en folk: quien pide otra idea sigue
  recibiéndolos a cuatro.
- El vals sustituye a «Mayor, pasando por el tercero», del que conserva el giro
  por el tercer grado.
- La escucha previa suena los acordes a su duración, sin acentuar el compás.
- Comprobado en Chromium a 1280 y a 390: el vals se enseña con «a tres por
  cuatro», se escribe en ocho compases de tres pulsos y la consola queda limpia.
  **No lo ha oído un músico.**
