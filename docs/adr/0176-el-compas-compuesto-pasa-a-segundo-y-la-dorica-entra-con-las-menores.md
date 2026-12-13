# ADR 0176 — El compás compuesto pasa a 2.º y la dórica entra con las menores

Fecha: 2026-11-17 · Estado: aceptada; lo que quedó pendiente se decidió el mismo
día (abajo), salvo la menor mixta · Sigue:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md) (la
dificultad por curso es la de Elda) y
[ADR 0173](./0173-el-repaso-guarda-el-sitio-de-la-pregunta-y-un-candado-impide-moverlo.md)
(el candado del repaso)

## Contexto

El temario de Lenguaje Musical sigue la programación del CPM Ana María Sánchez de
Elda, 2024-25 (programación de centro, no norma; Elemental:
https://portal.edu.gva.es/conservatorioelda/wp-content/uploads/sites/1677/2024/11/LENGUAJE-MUSICAL-EE.pdf).
Contrastada el 17-11-2026, se separaba en tres cosas, y el usuario pidió
alinearlas:

- Elda pone en 2.º de Elemental «Compases: 6/8, 9/8 y 12/8. Compás simple y compás
  compuesto» y el «tresillo de corcheas en un pulso»; la aplicación tenía
  `e3-compuesto` en 1.º.
- Elda pone en 3.º «Escala menor: natural, armónica, melódica, mixta y dórica»; la
  aplicación enseñaba las tres primeras.
- Elda tiene las notas de adorno en 1.º del Profesional; la aplicación, los
  ornamentos (`p2-ornamentos`) en 2.º.

## Decisión

- **`e3-compuesto` pasa a 2.º del Elemental**, con su id (el avance guardado sigue
  valiendo), detrás del dictado melódico y delante del oído de la síncopa y de leer
  la síncopa, el tresillo y el 6/8, que pasan a ser su Úsalo. Nada práctico de 1.º
  pedía el compuesto: `NIVELES_PRACTICOS` de 1.º no tiene celdas compuestas ni
  tresillo, y el dictado rítmico de 1.º (`rhythm`) tampoco.
- **La dórica entra al final de la lección de las menores** (`escalasMenores`), con
  un punto de teoría y una pregunta dibujada que pide reconocerla en el pentagrama.
  Se explica **como modo**: sube solo el VI, no tiene sensible y por eso no hace
  tonalidad; es el dórico sobre esa tónica, que se toca en 1.º del Profesional. Hay
  manuales españoles que la cuentan como cuarta escala menor (Ibáñez y Cursá,
  Barrio); su inclusión en el modo menor la discuten Lasuén, Prados, Alaminos y
  Beato, «La injustificable inclusión de la escala dórica en la explicación del
  modo menor en España», _AV Notas_ 3, 2017
  (https://dialnet.unirioja.es/descarga/articulo/7611377.pdf). La unidad se llama
  «Las escalas menores y la dórica».
- La pregunta va **al final** y el candado del repaso la añade a su referencia: las
  seis de antes siguen en su sitio.

## Lo que quedó pendiente, y cómo se decidió

Esta ADR dejó tres cosas para el usuario: el 6/8 que aún preguntaba 1.º, los
ornamentos en 2.º del Profesional (que eran la única teoría del curso, y la
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md) exige las
cuatro destrezas en cada curso de Lenguaje) y la menor mixta. Las dos primeras las
decidió el mismo día.

Elda pone las notas de adorno en 1.º del Profesional: «Notas de adorno:
apoyaturas, mordentes, grupetos, arpegiado, trinos…» (pág. 19 del PDF de las
Enseñanzas Profesionales,
https://portal.edu.gva.es/conservatorioelda/wp-content/uploads/sites/1677/2024/11/LENGUAJE-MUSICAL-EP.pdf),
en la tercera evaluación, después de los modos (pág. 26); en 2.º, solo
«profundizar en la interpretación de mordentes, apoyaturas y grupetos» (pág. 23).
Y pone en 2.º lo que la aplicación no tenía: la «lectura de notas en las claves Do
en 2ª y Fa en 3ª línea» (pág. 22) y la transposición —«Transporte escrito»,
«Transporte escrito con cambio de clave (mental)», «Instrumentos transpositores»
(pág. 23) y el «Uso de las diferencias» (pág. 26)—.

- **`e1-ritmo` pregunta cuántas corcheas caben en un compás simple** donde
  preguntaba el 6/8, y su teoría ya no explica el compuesto. La opción mala de la
  última pregunta que decía «es compuesto» dice ahora la especie equivocada del
  simple. En la síncopa, «Un tresillo» pasa a «Un calderón» y «solo existe en los
  compases compuestos» a «solo existe en el 4/4». Un test exige que ninguna teoría
  de 1.º nombre el compuesto, el 6/8 ni el tresillo.
- **El candado del repaso se rehace solo en esa huella**: `e1-ritmo`, posición 4.
  `pnpm repaso:huellas --rehacer` rehace el fichero entero, así que la entrada se
  cambió a mano y se comprobó que las otras 720 huellas son las de antes. Quien
  tenga en la cola la pregunta del 6/8 repasará la de las corcheas, que es del
  mismo punto de la lección. Las opciones malas no están en la huella.
- **El 6/8 se pregunta en 2.º**: la primera pregunta de `e3-compuesto` pasa a
  girar entre 6/8, 9/8 y 12/8 según la tónica. En Do mayor siguen el 9/8 y el
  12/8, que es lo que guarda el candado.
- **`p2-ornamentos` pasa a 1.º del Profesional** con su id, detrás de los modos
  tocados y delante de las prácticas, como en Elda. Solo pide las notas vecinas de
  la escala, que se tienen desde 1.º del Elemental. Sigue en el mismo grado, y por
  eso en el mismo plan.
- **2.º del Profesional estrena `p2-claves-y-transporte`** (lección
  `clavesYTransporte`): leer en do en 1.ª, do en 2.ª y fa en 3.ª; el transporte
  escrito (la tonalidad de llegada, una alteración accidental transportada); el
  transporte por cambio de clave y las diferencias; y los instrumentos
  transpositores. No repite `e3-siete-claves`, que dice qué nota da cada clave y
  quién la lee: la usa. Va detrás de la escala de tonos y delante de las
  prácticas, que es donde estaba la de los ornamentos.

### Lo que no se ha hecho

- **Leer deprisa las tres claves nuevas.** `p2-leer-notas` sigue con las cuatro
  del Elemental: `pentagrama.ts` y `ui/Pentagrama` solo dibujan sol, fa en 4.ª y
  do en 3.ª y 4.ª, y añadir tres claves es otro trabajo (el dibujo y la armadura
  de imprenta en cada una). La lección pregunta con palabras, sin pentagrama
  dibujado.
- **La clave de do en 1.ª es de 1.º en Elda** (pág. 18), no de 2.º. Va en la
  lección de 2.º porque lo decidió el usuario y porque 1.º no tiene ninguna teoría
  de claves en la que quepa; mientras 1.º no la lea deprisa, la diferencia no se
  nota en la práctica.
- **La serie armónica y la notación** (de 2.º en Elda) no están.
- **La menor mixta no se añade.** Elda la nombra y no la define, y no se ha
  encontrado una definición publicada que se pueda citar (sin comprobar qué escala
  es). Escribirla sin fuente sería inventarla; queda apuntada en
  `docs/ROADMAP.md`.

## Alternativas descartadas

- **Poner la dórica en otra unidad** (o en los modos de 1.º del Profesional). Elda
  la pone con las menores en 3.º, y ahí se entiende por contraste con la melódica:
  el mismo VI subido, sin el VII.
- **Presentarla como cuarto tipo de escala menor.** Es lo que la crítica de 2017
  señala: sin sensible no hay dominante mayor, y el alumno acaba confundiendo el
  modo menor con el dórico.
- **Dejar el compuesto en 1.º.** Era adelantarse a la programación que sigue la
  aplicación; y su oído y su lectura ya estaban en 2.º.

- **Dejar los ornamentos en 2.º.** Era lo cómodo para la ADR 0169, pero
  contradecía la programación que sigue la aplicación.
- **Partir los ornamentos entre 1.º y 2.º**, como Elda (conocer y luego
  profundizar). Con una lección de seis preguntas, partirla en dos repetía lo
  mismo; y renombrar o dividir `p2-ornamentos` habría borrado el avance de quien
  la hizo.
- **Rellenar 2.º con Armonía.** El decreto valenciano 158/2007 pone Armonía en 3.º
  y 4.º, y el comentario del temario ya lo descartaba: necesita lo que todavía no
  se ha visto.
- **Rehacer el candado entero** con `--rehacer`. Habría aceptado sin mirarlo
  cualquier otro cambio que se hubiera colado; a mano y comprobado, solo cambia lo
  que se quería.
