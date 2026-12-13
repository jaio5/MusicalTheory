# ADR 0134 — El oído dicta ritmos y escalas enteras

Fecha: 2026-10-15 · Estado: aceptada

## Contexto

El oído hacía sonar acordes, notas sueltas y el dictado melódico de seis notas.
El ritmo se explicaba y se preguntaba con palabras, sin que sonara nada, y una
escala entera —que ya se toca— no se oía. Faltaban cuatro unidades que el
temario pedía: `e1-oido-ritmo`, `e2-oido-sincopa`, `e3-oido-escalas` y
`p6-oido-modos`. El temario pasa a 86 unidades: 48 de teoría, 19 de oído y 19 de
tocar.

## Decisión

- **Dos tipos de paso nuevos dentro de `degrees`**: `EarRitmo { ritmo: Celda[];
compuesto? }` y `EarEscala { escala, bajando? }`. `Escuchar` y el repaso siguen
  mirando un solo sitio, y `programaDe` coloca cada paso donde acaba el anterior.
- **El ritmo se escribe en celdas con nombre** (`CELDAS`). Una celda da a la vez
  el texto de la opción y los golpes que suenan, así que lo que se lee y lo que
  se oye no pueden separarse. Las opciones se escriben en palabras.
- **Primero suena un compás solo de pulso**; el pulso es la tónica dos octavas
  arriba. En 6/8 se pulsa a la negra con puntillo. Sin ese compás, un contratiempo
  no tiene dónde apoyarse.
- **En un ritmo, la negra dura 1,5 pulsos del reproductor**, para que el tresillo
  no se monte con el mínimo de `scheduleEvents`.
- **Las opciones de ritmo se distinguen por dónde caen los ataques**, no solo por
  la duración total, y lo exige un test.
- **La melódica nunca se pregunta bajando**. En los modos, las opciones malas
  comparten la tercera con la buena, así que el lidio y el mixolidio tienen tres
  opciones y no cuatro.
- **La grafía enarmónica** (`escalaEscrita`): una escala de otro modo que
  necesitaría doble alteración se escribe sobre la tónica enarmónica (Db menor
  pasa a C# menor). Excepción: las menores de la propia tonalidad menor conservan
  su sensible doble (F## en Sol# menor armónica).
- **Cada unidad va detrás de su teoría o de tocarla**: el ritmo en 1.º del
  Elemental, la síncopa en 2.º, las escalas en 3.º y los modos en 6.º del
  Profesional, detrás de los cinco modos tocados.

## Consecuencias

- Cuatro clases de oído más; el repaso las hace sonar como las demás
  ([adr/0131](./0131-lo-fallado-de-oido-vuelve-sonando-en-el-repaso.md)).
- Los ejercicios nuevos se midieron a ciegas: 288 ritmos y 336 escalas y modos,
  sin fallos de sonido ni de sitio. Siguen sin probarse con oídos ajenos.
- Una escala enarmónica enseña una tónica distinta de la que se eligió; es el
  precio de no escribir `Bbb`.

## Alternativas descartadas

- **La escala como `EarNotes`.** Las notas sueltas son alturas, y una escala son
  grados de la armadura.
- **Una duración por paso.** El pulso y los golpes tienen que sonar a la vez, y
  una duración por paso los pone en fila.
- **Un campo aparte en `EarExercise`.** `Escuchar` y el repaso mirarían dos
  sitios, y uno se olvidaría.
- **Opciones con figuras sueltas o con símbolos.** No dicen dónde caen los ataques
  y no se leen a un metro; las celdas con nombre, sí.
- **La negra a un pulso.** El tresillo se emborrona contra el mínimo.
- **Todo en staccato.** La blanca y la negra con silencio suenan igual.
- **Cambiar el mínimo de `playback.ts`.** Lo comparten el lienzo y la melodía.
- **Arrancar el ritmo sin el compás de pulso.** El contratiempo no tendría dónde
  apoyarse.
- **Mantener las dobles alteraciones en las escalas de otro modo.** Nadie lee
  `Bbb` a un metro; la excepción de la sensible doble se queda porque es la
  grafía de la propia tonalidad.
