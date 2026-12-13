# Errores pedagógicos típicos y cómo cazarlos en el código

Errores de quien enseña o escribe ejercicios de teoría, armonía y dictado, y cómo
se detectan cuando el ejercicio lo **genera código con una semilla** (como en
`lecciones/`, `ear.ts`, `ejercicios/practicos.ts` y `simulacro.ts`). Es **oficio**: no
hay norma que los liste, salvo los criterios de Armonía del RD 1577/2006 («detectar y
corregir errores»), que dan por hecho que existen.

Regla general para el código: **un generador con semilla se prueba barriendo
semillas**. Un test que mira un solo ejemplo no caza el caso raro; uno que recorre
cientos de semillas y todas las tonalidades, sí. Los tests de `core/` son TypeScript
puro y rápidos: permite el barrido.

## Escritura de notas y enarmonía

| Error                                                                                              | Por qué está mal                                                       | Cómo cazarlo                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Escribir la nota por su sonido (clase de altura) y no por su grado: La♭ en Mi mayor en vez de Sol♯ | La escala tiene una nota de cada nombre; el intervalo cambia de nombre | Toda nota mostrada sale de `spelling.ts` (`keyScale`, `spellAbove`), nunca de `PitchClass` a texto. Test: en cada tonalidad, las siete letras de la escala son distintas. |
| Sensible del menor sin alterar en la dominante (Mi menor con Re natural en el V)                   | La dominante del menor es mayor; sin sensible no hay cadencia          | Test: el V y el V7 en menor tienen la tercera a semitono de la tónica. `lecciones/comun.ts` ya separa la dominante en menor.                                              |
| Intervalo nombrado por semitonos y no por número: Do–Mi♭ y Do–Re♯ como «la misma 3.ª menor»        | Do–Re♯ es 2.ª aumentada                                                | Test: el número del intervalo = diferencia de letras + 1; la especie sale después de los semitonos.                                                                       |
| Dobles alteraciones evitadas a la fuerza (Sol♯ menor sin Fa𝄪)                                      | La sensible de Sol♯ menor es Fa𝄪; escribir Sol es otro grado           | Test con las tonalidades de siete alteraciones y sus menores armónicas.                                                                                                   |
| Enarmonía como respuesta «también correcta» en un test de tres opciones                            | Dos opciones correctas invalidan la pregunta                           | Test: entre las opciones, ninguna es enarmónica de la buena si la pregunta es de escritura; si es de sonido, ninguna otra suena igual.                                    |

## Modo menor

| Error                                                                                | Cómo cazarlo                                                                                                   |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Confundir **armónica** (VII alzado) y **melódica** (VI y VII alzados al subir)       | Tabla de intervalos por escala en un test; la armónica tiene una 2.ª aumentada entre VI y VII, la melódica no. |
| La melódica que baja alzada sin decirlo                                              | Si se enseña la forma clásica (baja natural), el generador de dictados y lecturas usa la natural al descender. |
| Melodías en menor armónico con el salto de 2.ª aumentada en un dictado de nivel bajo | En los niveles que no la han visto, el generador evita VI–VII♯ seguidos o lo marca como dificultad.            |
| Llamar «menor» al modo eolio en una lección de modos sin decir que son lo mismo      | Revisión de texto.                                                                                             |

## Ritmo y compás

| Error                                                                                                    | Cómo cazarlo                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Compases o figuras no vistos aún** (un 6/8 en 1.º EE si se enseña en 2.º; un 5/8 antes de la amalgama) | Cada curso declara qué compases, figuras y grupos permite (`NIVELES_PRACTICOS`); test que recorre semillas y comprueba que lo generado está dentro de esa lista. |
| Compás que no suma (un 3/4 con cuatro negras)                                                            | Test: la suma de duraciones de cada compás = numerador × (1/denominador).                                                                                        |
| Agrupar mal las figuras: corcheas de 6/8 en 2+2+2, o una negra que cruza el centro del 4/4 sin ligadura  | Regla de escritura: en compuesto se agrupa por partes de tres; en simple no se oculta el tiempo. Test sobre la grafía generada (`ritmoEscrito`).                 |
| Síncopa y contratiempo confundidos en la teoría                                                          | Revisión de texto con las definiciones de `terminologia.md`.                                                                                                     |
| Tempo imposible para el nivel                                                                            | El tempo sale del curso, no de una constante global; test por curso.                                                                                             |

## Dictado, entonación y oído

| Error                                                                                                        | Cómo cazarlo                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dificultad que sube sin preparar**: del dictado en Do al dictado con cuatro alteraciones de un paso a otro | La dificultad la fija el curso (`practica-del-curso.ts`) y crece por escalones; test: la tonalidad de un curso nunca tiene más alteraciones que la del siguiente. |
| Saltos mayores que los vistos (una 7.ª en un dictado de 1.º EE)                                              | El generador limita el intervalo melódico por curso; test que mide el mayor salto en cientos de semillas.                                                         |
| Ámbito fuera de la voz (cantar un La4 franco-belga en 1.º)                                                   | Test del ámbito: lo que se canta en Elemental cabe en algo así como Do3–Mi4 franco-belga (Do4–Mi5 científico); ajústalo a la programación.                        |
| Melodías sin lógica tonal: no empiezan ni acaban en notas del acorde de tónica, terminan en la sensible      | Test: primera nota en I, III o V; última en I (o la cadencia que el ejercicio diga).                                                                              |
| Dictado que se «adivina» porque las opciones lo delatan                                                      | Un dictado se escribe (`dictado-melodico`, `dictado-ritmico`); si se elige entre opciones, las incorrectas difieren en algo que se oye, no en algo que se ve.     |
| Oído que se puede contestar leyendo el enunciado («¿Esto es una 5.ª justa? Do–Sol»)                          | Una pregunta de oído no lleva el nombre de las notas en el texto.                                                                                                 |
| Acordes de referencia en otra tonalidad que la lección                                                       | Test: el I–IV–V–I de antes de cantar está en la tonalidad de la melodía.                                                                                          |

## Armonía (enlace a cuatro voces)

Para cualquier generador que escriba **realizaciones** (cuatro voces) o que juzgue las
del alumno. Cada regla es una función pura y fácil de probar.

| Error                                                                       | Regla                                                                                                                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Quintas y octavas paralelas** (consecutivas) entre dos voces cualesquiera | Entre dos acordes, ningún par de voces pasa de 5.ª justa a 5.ª justa ni de 8.ª (o unísono) a 8.ª por movimiento paralelo. |
| **Quintas y octavas directas** (ocultas) en las voces extremas              | Bajo y soprano no llegan a 5.ª u 8.ª por movimiento directo salvo con grado conjunto en la soprano (según el tratado).    |
| **Cruzamiento** y **superposición** de voces                                | S ≥ C ≥ T ≥ B en cada acorde; y una voz no pasa de la nota que la vecina tenía en el acorde anterior.                     |
| **Separación** excesiva                                                     | Más de una octava entre soprano y contralto o entre contralto y tenor; entre tenor y bajo se permite más.                 |
| **Duplicar la sensible**                                                    | En V y VII la sensible no se duplica.                                                                                     |
| **Sensible que no sube** o **séptima que no baja**                          | En V7–I, la sensible sube a la tónica (salvo excepciones de voz interior) y la séptima baja por grado conjunto.           |
| **2.ª aumentada melódica** en una voz (VI–VII♯ del menor armónico)          | Ninguna voz hace un intervalo aumentado melódico.                                                                         |
| 6/4 mal usado                                                               | La segunda inversión solo como cadencial, de paso o de floreo.                                                            |
| Ámbitos de las voces                                                        | Cada voz dentro de su tesitura (fijar las de la programación de Armonía del centro de referencia).                        |

Aviso: las excepciones (quintas por movimiento contrario, «quintas de Mozart», 5.ª
disminuida a justa) **varían entre tratados**. El juez de la aplicación debe decir
qué tratado sigue y probar con ejemplos que el tratado acepta y rechaza.

## Orden del temario

| Error                                                                            | Cómo cazarlo                                                                                                                                                     |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Usar un concepto antes de explicarlo (hablar de «dominante» antes de los grados) | Cada lección declara lo que necesita; test: lo necesitado está en una unidad anterior de `COURSES`. `curriculum.test.ts` ya vigila el orden de varios conceptos. |
| La práctica antes que su teoría                                                  | Regla de adr/0128; test de orden.                                                                                                                                |
| Un concepto que aparece una vez y no vuelve                                      | Revisión: buscar el concepto en los cursos siguientes (ejercicios mixtos, repaso).                                                                               |
| Contenidos de un curso en otro sin decirlo                                       | Contrastar con `asignaturas-y-cursos.md`; si es a propósito, el porqué en un ADR.                                                                                |
| Llamar Armonía a lo que es Guitarra (pentatónicas, cifrado americano)            | La `asignatura` de la unidad (adr/0160).                                                                                                                         |

## Preguntas de test

| Error                                                                               | Cómo cazarlo                                                                                                          |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Más de una opción correcta                                                          | Test: para cada pregunta generada, evaluar todas las opciones con la misma función que decide la correcta.            |
| Distractores absurdos (una respuesta que no es ni del tipo pedido)                  | Los distractores salen del mismo conjunto (otras especies de intervalo, otras tonalidades), a un paso de la correcta. |
| La correcta siempre en la misma posición                                            | Barajar con la semilla (`baraja.ts`) y test de que la posición varía.                                                 |
| Términos con dos sentidos («cadencia imperfecta», «mordente», «especie de séptima») | Revisión de texto: definir en la lección o evitar el término.                                                         |
| Verdadero o falso que depende del manual                                            | Solo afirmaciones en las que coinciden los tratados.                                                                  |
