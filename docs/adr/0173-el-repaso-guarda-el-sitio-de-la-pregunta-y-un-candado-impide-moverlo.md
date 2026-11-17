# ADR 0173 — El repaso guarda el sitio de la pregunta, y un candado impide moverlo

Fecha: 2026-11-17 · Estado: aceptada · Sostiene: la cola de repaso por sitio de
`review.ts` y su vuelta a generar en `practica-del-dia.ts` (`pasoDe`) · Es el
paso de hoy hacia los identificadores estables, que van en la Fase 5 con el
temario como datos

## Contexto

La cola de repaso guarda cada pregunta fallada como **su sitio**, `{unitId, index}`,
y no como su texto: las preguntas se generan en la tonalidad de quien estudia, y
guardar «¿Cuál es el V grado de Sol mayor?» daría una cola que no encaja con nada
al cambiar de tonalidad. `pasoDe` la vuelve a generar en la de hoy: la teoría con
`lessonNotes(...).exercises[index]`, el oído con `earExercises(...)[index]` y lo que
se toca con el paso `index` de la escala o el arpegio. Lo práctico no guarda
posiciones (0169).

El sitio solo vale **mientras la lista no se mueva**. Si alguien reordena las
preguntas de una lección, borra una del medio o cambia lo que pregunta, la posición
3 de quien la falló ayer es otra pregunta, y el repaso le pregunta otra cosa **sin
que falle nada**: ni un test, ni un error, ni una pantalla rara. `posiciones.ts` ya
cubría el caso en que la lista se acorta —lo que no se puede generar se salta—,
pero no el de que siga habiendo algo en ese sitio y sea otra cosa. Ya mordió una
vez: un pentagrama colocado delante movía las posiciones (0135), y quedó escrito
como trampa, no como comprobación.

El usuario decidió el 17-11-2026: **candado ahora, identificadores estables en la
Fase 5**.

## Decisión

- **Una huella por posición** (`core/music/huellas-del-repaso.ts`,
  `huellasDelRepaso`): de cada unidad con preguntas guardables, en Do mayor y en
  orden, algo corto que diga qué hay en ese sitio. En teoría, el enunciado y la
  respuesta buena; en oído, su clase, los grados que suenan y la buena —los grados
  solos no bastan: en los modos suena dos veces I–bVII–I preguntando cosas
  distintas—; en lo que se toca, la nota de cada paso con su sentido o su acorde.
  Los pasos de oído se escriben con sus campos en orden alfabético, para que
  reescribir un objeto no mueva nada.
- **Sin azar y en una sola tonalidad.** Las opciones se reparten con la baraja con
  semilla (`baraja.ts`), que mueve opciones y nunca preguntas, y nada del temario
  usa `Math.random` (el test lo falsea y comprueba que sale lo mismo). Basta Do
  mayor porque ninguna lección tiene en menor una lista de otra longitud, y eso
  también lo vigila un test: si deja de ser así, hay que sacarlas en los dos modos.
- **Una referencia versionada**, `core/music/huellas-del-repaso.json`, con las
  huellas de hoy y un campo `léeme` que dice qué es, porque JSON no admite
  comentarios. Hoy guarda 97 unidades y 720 huellas.
- **El candado es un test** (`huellas-del-repaso.test.ts`): la lista guardada de
  cada unidad tiene que ser **el principio** de la de hoy. Añadir preguntas al final
  pasa; reordenar, borrar o cambiar una falla con la unidad, la posición, lo que
  había y lo que hay, y una unidad que desaparece también. Además exige que toda
  unidad con preguntas guardables esté en la referencia, y `exercise.test.ts`
  comprueba que las huellas de tocar dicen las notas del ejercicio de verdad.
- **Se pone al día con `pnpm repaso:huellas`**, que solo añade al final; si algo se
  ha movido no escribe nada y dice lo mismo que el test. Con `--rehacer` la
  reescribe entera: es la puerta para **corregir una pregunta sin cambiar lo que
  pregunta** —una errata, una palabra mejor—, y se cuenta en el commit.

## Consecuencias

- Una pregunta nueva va **al final de su lista**, aunque en clase se explique antes.
  Si el orden de enseñar importa más, se rehace la referencia a propósito sabiendo
  que las colas de quien ya falló algo de esa unidad apuntan a otro sitio.
- Corregir una errata en un enunciado hace saltar el candado. Es a propósito: el
  test no distingue una errata de un cambio de pregunta, y quien corrige sí.
- Renombrar el id de una unidad también salta, como unidad desaparecida: el avance
  se guarda por él (`curriculum.ts`), así que ya era un error.
- La referencia no viaja al navegador: solo la leen el test y el script.

## Alternativas descartadas

- **Identificadores escritos a mano ya**, uno por pregunta. Son cientos —720
  posiciones hoy— repartidos entre las lecciones, los generadores de oído y los
  ejercicios de tocar, y escribirlos ahora retrasa salir sin cambiar lo que ve
  nadie. Van en la Fase 5, cuando el temario pase a ser datos y cada pregunta tenga
  dónde llevar el suyo.
- **Un identificador derivado del contenido**, un hash del enunciado. Cambia al
  corregir una errata, que es justo lo que se quiere poder hacer sin perder la cola:
  el repaso de quien falló esa pregunta se quedaría sin nada que preguntar.
- **Guardar el texto en la cola.** Ya descartado en `review.ts`: no encaja con la
  tonalidad de hoy.
- **Que el script reescriba siempre la referencia.** Volvería a ser lo de antes con
  un paso más: quien mueve una pregunta regenera, el test pasa y nadie lo ve.
